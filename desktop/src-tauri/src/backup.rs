use crate::{progress_path, read_progress, write_progress, Progress};
use serde_json::{json, Value};
use std::io::{Read, Write};
use tauri_plugin_dialog::DialogExt;
#[cfg(target_os = "android")]
use tauri_plugin_fs::{FsExt, OpenOptions};

const FORMAT: &str = "polish-trainer-progress";
#[cfg(target_os = "android")]
const FILTER: &[&str] = &["application/json"];
#[cfg(not(target_os = "android"))]
const FILTER: &[&str] = &["json"];
const LIMIT: usize = 2 * 1024 * 1024;
const LEARNING_KEYS: &[&str] = &["plc-done", "plc-mist", "plc-bmist", "plc-days"];
const INVALID: &str = "Это не поддерживаемая копия прогресса тренажёра.";

fn is_count(value: &Value) -> bool {
    value.as_u64().is_some_and(|n| n <= 1_000_000_000)
}

fn safe_key(key: &str) -> bool {
    !key.is_empty() && key.len() <= 512 && !matches!(key, "__proto__" | "constructor" | "prototype")
}

fn count_map(value: &Value) -> bool {
    value.as_object().is_some_and(|m| m.iter().all(|(k, v)| safe_key(k) && is_count(v)))
}

fn validate(data: &Progress) -> Result<(), String> {
    let valid = data.iter().all(|(key, value)| match key.as_str() {
        "plc-mist" | "plc-bmist" => count_map(value),
        "plc-done" => value.as_object().is_some_and(|m| {
            m.iter().all(|(k, v)| matches!(k.as_str(), "forms" | "sent" | "words") && count_map(v))
                && m.contains_key("forms") && m.contains_key("sent")
        }),
        "plc-days" => value.as_object().is_some_and(|m| m.iter().all(|(day, v)| {
            day.len() == 10 && day.bytes().enumerate().all(|(i, b)| {
                if i == 4 || i == 7 { b == b'-' } else { b.is_ascii_digit() }
            }) && v.as_object().is_some_and(|counts| {
                counts.len() == 2 && counts.get("n").is_some_and(is_count)
                    && counts.get("ok").is_some_and(is_count)
                    && counts["ok"].as_u64() <= counts["n"].as_u64()
            })
        })),
        _ => false,
    });
    if valid { Ok(()) } else { Err(INVALID.into()) }
}

pub(crate) fn encode(data: &Progress) -> Result<Vec<u8>, String> {
    validate(data)?;
    let bytes = serde_json::to_vec_pretty(&json!({"format": FORMAT, "version": 1, "progress": data}))
        .map_err(|e| e.to_string())?;
    if bytes.len() > LIMIT { return Err("Копия слишком большая.".into()); }
    Ok(bytes)
}

pub(crate) fn decode(input: impl Read) -> Result<Progress, String> {
    let mut bytes = Vec::new();
    input.take((LIMIT + 1) as u64).read_to_end(&mut bytes).map_err(|e| e.to_string())?;
    if bytes.len() > LIMIT { return Err("Копия слишком большая.".into()); }
    let mut doc: Value = serde_json::from_slice(&bytes).map_err(|_| INVALID.to_owned())?;
    if doc.get("format").and_then(Value::as_str) != Some(FORMAT)
        || doc.get("version").and_then(Value::as_u64) != Some(1) {
        return Err(INVALID.into());
    }
    let Value::Object(data) = doc["progress"].take() else { return Err(INVALID.into()); };
    validate(&data)?;
    Ok(data)
}

pub(crate) fn learning(data: &Progress) -> Progress {
    data.iter().filter(|(key, _)| LEARNING_KEYS.contains(&key.as_str()))
        .map(|(key, value)| (key.clone(), value.clone())).collect()
}

pub(crate) fn replace_learning(target: &mut Progress, data: Progress) {
    target.retain(|key, _| !LEARNING_KEYS.contains(&key.as_str()));
    target.extend(data);
}

fn safety_file(path: &std::path::Path) -> std::path::PathBuf {
    path.with_file_name("progress-before-restore.json")
}

fn restore(path: &std::path::Path, data: &Progress) -> Result<(), String> {
    encode(data)?;
    let existing = read_progress(path)?;
    let mut next = existing.clone();
    replace_learning(&mut next, data.clone());
    write_progress(&safety_file(path), &existing)?;
    write_progress(path, &next)
}

fn undo(path: &std::path::Path) -> Result<bool, String> {
    let safety = safety_file(path);
    if !safety.try_exists().map_err(|e| e.to_string())? { return Ok(false); }
    let before = read_progress(&safety)?;
    write_progress(path, &before)?;
    // If cleanup fails, the already-restored progress is still safe.
    let _ = std::fs::remove_file(safety);
    Ok(true)
}

#[tauri::command]
pub async fn export_progress_backup(app: tauri::AppHandle) -> Result<bool, String> {
    let live = progress_path(&app)?;
    let mut data = read_progress(&live)?;
    data.retain(|key, _| LEARNING_KEYS.contains(&key.as_str()));
    let bytes = encode(&data)?;
    let Some(target) = app.dialog().file().set_title("Сохранить копию прогресса")
        .set_file_name("polish-trainer-progress.json").add_filter("JSON", FILTER)
        .blocking_save_file() else { return Ok(false); };
    #[cfg(target_os = "android")]
    {
        if crate::android_shared::configured(&app)?.as_deref() == Some(target.to_string().as_str()) {
            return Err("Для резервной копии выберите другой файл.".into());
        }
        let mut file = app.fs().open(target, OpenOptions::new().write(true).truncate(true).to_owned())
            .map_err(|e| e.to_string())?;
        file.write_all(&bytes).and_then(|_| file.flush()).map_err(|e| e.to_string())?;
    }
    #[cfg(not(target_os = "android"))]
    {
        let path = target.into_path().map_err(|e| e.to_string())?;
        let normalized = path.canonicalize().unwrap_or_else(|_| path.clone());
        let mut protected_paths = vec![live.clone(), safety_file(&live)];
        #[cfg(desktop)]
        {
            protected_paths.push(crate::folder_config(&app)?);
            protected_paths.push(crate::pending_path(&live));
            if let Some(dir) = crate::configured_folder(&app)? {
                protected_paths.push(dir.join("polish-trainer-progress.json"));
            }
        }
        for protected in &protected_paths {
            if &path == protected || protected.canonicalize().ok().as_ref() == Some(&normalized) {
                return Err("Выберите другое имя для копии.".into());
            }
        }
        let dir = path.parent().ok_or("Не удалось определить папку.")?;
        let mut temp = tempfile::NamedTempFile::new_in(dir).map_err(|e| e.to_string())?;
        temp.write_all(&bytes).and_then(|_| temp.as_file().sync_all()).map_err(|e| e.to_string())?;
        temp.persist(path).map_err(|e| e.to_string())?;
    }
    Ok(true)
}

#[tauri::command]
pub async fn choose_progress_backup(app: tauri::AppHandle) -> Result<Option<Progress>, String> {
    let Some(source) = app.dialog().file().set_title("Открыть копию прогресса")
        .add_filter("JSON", FILTER).blocking_pick_file() else { return Ok(None); };
    #[cfg(target_os = "android")]
    let file = app.fs().open(source, OpenOptions::new().read(true).to_owned()).map_err(|e| e.to_string())?;
    #[cfg(not(target_os = "android"))]
    let file = std::fs::File::open(source.into_path().map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    decode(file).map(Some)
}

#[tauri::command]
pub fn restore_progress_backup(app: tauri::AppHandle, data: Progress) -> Result<(), String> {
    #[cfg(target_os = "android")]
    if crate::android_shared::configured(&app)?.is_some() {
        return Err("Для восстановления сначала выберите хранение на этом устройстве.".into());
    }
    #[cfg(desktop)]
    if crate::configured_folder(&app)?.is_some() {
        return Err("Для восстановления сначала выберите хранение на этом устройстве.".into());
    }
    restore(&progress_path(&app)?, &data)
}

#[tauri::command]
pub fn has_restore_undo(app: tauri::AppHandle) -> Result<bool, String> {
    safety_file(&progress_path(&app)?).try_exists().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn undo_progress_restore(app: tauri::AppHandle) -> Result<bool, String> {
    #[cfg(target_os = "android")]
    if crate::android_shared::configured(&app)?.is_some() {
        return Err("Для восстановления сначала выберите хранение на этом устройстве.".into());
    }
    #[cfg(desktop)]
    if crate::configured_folder(&app)?.is_some() {
        return Err("Для восстановления сначала выберите хранение на этом устройстве.".into());
    }
    undo(&progress_path(&app)?)
}

#[cfg(test)]
mod tests {
    use super::*;
    fn sample() -> Progress {
        json!({
            "plc-done":{"forms":{"pisać|0":1},"sent":{"intro":1},"words":{}},
            "plc-mist":{"czytać|1":2},"plc-days":{"2026-12-06":{"n":3,"ok":2}}
        }).as_object().unwrap().clone()
    }

    #[test]
    fn backup_roundtrip_and_undo_preserve_all_progress() {
        let folder = tempfile::tempdir().unwrap();
        let path = folder.path().join("progress.json");
        let before = sample();
        let incoming = decode(&encode(&Progress::new()).unwrap()[..]).unwrap();
        write_progress(&path, &before).unwrap();
        assert_eq!(decode(&encode(&before).unwrap()[..]).unwrap(), before);
        restore(&path, &incoming).unwrap();
        assert_eq!(read_progress(&path).unwrap(), incoming);
        assert!(undo(&path).unwrap());
        assert_eq!(read_progress(&path).unwrap(), before);
        assert!(!undo(&path).unwrap());
    }

    #[test]
    fn rejects_invalid_or_oversized_backups_and_keeps_old_data() {
        let d = tempfile::tempdir().unwrap();
        let path = d.path().join("progress.json");
        let before = sample();
        write_progress(&path, &before).unwrap();
        let invalid = json!({"plc-mist":{"bad":-1}}).as_object().unwrap().clone();
        assert!(restore(&path, &invalid).is_err());
        assert_eq!(read_progress(&path).unwrap(), before);
        assert!(!safety_file(&path).exists());
        for bad in [br#"{}"#.as_slice(), br#"{"format":"polish-trainer-progress","version":2,"progress":{}}"#, br#"{"format":"polish-trainer-progress","version":1,"progress":{"plc-mist":{"__proto__":1}}}"#] {
            assert!(decode(bad).is_err());
        }
        assert!(decode(&vec![b' '; LIMIT + 1][..]).is_err());
    }
}
