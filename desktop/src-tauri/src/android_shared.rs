use crate::{backup, clear_pending, pending_path, progress_path, read_progress, write_bytes, write_progress, Progress};
use serde_json::{json, Value};
use std::{fs, io, sync::Mutex};
use tauri::{plugin::{Builder, PluginHandle, TauriPlugin}, AppHandle, Manager, Wry};

const NO_ACCESS: &str = "Нет доступа на запись. Выберите исходный файл в облачном хранилище, а не скачанную копию.";
const NOT_SAVED: &str = "Ответы сохранены на телефоне. Не удалось подтвердить запись в общий файл.";

#[derive(Default)]
struct Session {
    started: bool,
    choice: Option<(String, String)>,
    baseline: Option<String>,
    warning: Option<String>,
}

struct SharedAndroid {
    plugin: PluginHandle<Wry>,
    state: Mutex<Session>,
}

pub fn init() -> TauriPlugin<Wry> {
    Builder::new("shared-progress")
        .setup(|app, api| {
            let plugin = api.register_android_plugin(
                "io.github.s2005.polskitrainer.shared", "SharedProgressPlugin",
            )?;
            app.manage(SharedAndroid { plugin, state: Mutex::default() });
            Ok(())
        })
        .build()
}

fn call(shared: &SharedAndroid, cmd: &str, data: Value, error: &str) -> Result<Value, String> {
    let value: Value = shared.plugin.run_mobile_plugin(cmd, data).map_err(|_| {
        crate::shared_errors::message("native_unavailable").unwrap_or(error).to_owned()
    })?;
    if let Some(code) = value.get("failure").and_then(Value::as_str) {
        return Err(crate::shared_errors::message(code).unwrap_or(error).to_owned());
    }
    Ok(value)
}

fn config_path(app: &AppHandle) -> Result<std::path::PathBuf, String> {
    Ok(progress_path(app)?.with_file_name("progress-document.json"))
}

pub fn configured(app: &AppHandle) -> Result<Option<String>, String> {
    match fs::read(config_path(app)?) {
        Ok(bytes) => serde_json::from_slice(&bytes).map_err(|e| e.to_string()),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

fn raw(shared: &SharedAndroid, uri: &str) -> Result<String, String> {
    let v = call(shared, "read", json!({"uri":uri}), NO_ACCESS)?;
    Ok(v["text"].as_str().ok_or(NO_ACCESS)?.to_owned())
}

fn local_with_remote(local: &Progress, remote: &str) -> Result<Progress, String> {
    let mut next = local.clone();
    backup::replace_learning(&mut next, backup::decode(remote.as_bytes())?);
    Ok(next)
}

fn send(shared: &SharedAndroid, doc: &str, baseline: Option<&str>, local: &Progress) -> Result<String, String> {
    let next = String::from_utf8(backup::encode(&backup::learning(local))?).map_err(|_| NOT_SAVED)?;
    let v = call(shared, "writeChecked", json!({"uri":doc,"expected":baseline,"next":next}), NOT_SAVED)?;
    match v["status"].as_str() {
        Some("saved") => Ok(next),
        Some(code) => Err(crate::shared_errors::message(code).unwrap_or(NOT_SAVED).into()),
        _ => Err(NOT_SAVED.into()),
    }
}

fn load_remote(shared: &SharedAndroid, session: &mut Session, doc: &str, path: &std::path::Path, local: &Progress) -> Result<Progress, String> {
    let previous = pending_path(path);
    if previous.try_exists().map_err(|e| e.to_string())? {
        // A later reload must not discard local edits which never reached the provider.
        session.baseline = serde_json::from_slice(&fs::read(previous).map_err(|e| e.to_string())?)
            .map_err(|e| e.to_string())?;
        let saved = send(shared, doc, session.baseline.as_deref(), local)?;
        clear_pending(path)?;
        session.baseline = Some(saved);
        return Ok(local.clone());
    }
    let text = raw(shared, doc)?;
    let next = local_with_remote(local, &text)?;
    write_progress(path, &next)?;
    session.baseline = Some(text);
    Ok(next)
}

pub fn load(app: &AppHandle, local: Progress) -> Result<Progress, String> {
    let shared = app.state::<SharedAndroid>();
    let path = progress_path(app)?;
    let mut state = shared.state.lock().map_err(|e| e.to_string())?;
    if state.started { return Ok(local); }
    state.started = true;
    if let Some(doc) = configured(app)? {
        match load_remote(&shared, &mut state, &doc, &path, &local) {
            Ok(next) => return Ok(next),
            Err(error) => state.warning = Some(format!("Общий файл не загружен. {error}")),
        }
    }
    Ok(local)
}

pub fn save(app: &AppHandle, data: &Progress) -> Result<(), String> {
    let shared = app.state::<SharedAndroid>();
    let path = progress_path(app)?;
    let mut state = shared.state.lock().map_err(|e| e.to_string())?;
    let doc = configured(app)?;
    if doc.is_some() {
        let marker = serde_json::to_vec(&state.baseline).map_err(|e| e.to_string())?;
        write_bytes(&pending_path(&path), &marker, true)?;
    }
    write_progress(&path, data)?;
    if let Some(doc) = doc {
        state.warning = match send(&shared, &doc, state.baseline.as_deref(), data) {
            Ok(text) => {
                state.baseline = Some(text);
                clear_pending(&path).err()
            }
            Err(error) => Some(error),
        };
    }
    Ok(())
}

pub fn info(app: &AppHandle) -> Result<Value, String> {
    let shared = app.state::<SharedAndroid>();
    let state = shared.state.lock().map_err(|e| e.to_string())?;
    Ok(json!({
        "path": configured(app)?.map(|_| "polish-trainer-progress.json"),
        "warning": state.warning, "document": true,
    }))
}

pub fn choose(app: &AppHandle) -> Result<Option<Value>, String> {
    let shared = app.state::<SharedAndroid>();
    let choice = call(&shared, "choose", json!({}), NO_ACCESS)?;
    let Some(uri) = choice["uri"].as_str() else { return Ok(None); };
    let text = choice["text"].as_str().ok_or(NO_ACCESS)?;
    backup::decode(text.as_bytes())?;
    shared.state.lock().map_err(|e| e.to_string())?.choice = Some((uri.into(), text.into()));
    Ok(Some(json!({"exists": true, "document":true})))
}

pub fn connect(app: &AppHandle) -> Result<(), String> {
    let shared = app.state::<SharedAndroid>();
    let mut state = shared.state.lock().map_err(|e| e.to_string())?;
    let (doc, expected) = state.choice.take().ok_or("Сначала выберите файл.")?;
    let before = configured(app)?;
    let path = progress_path(app)?;
    let local = read_progress(&path)?;
    let text = raw(&shared, &doc)?;
    if text != expected { return Err("Файл изменился. Выберите его ещё раз.".into()); }
    let next = local_with_remote(&local, &text)?;
    call(&shared, "persistGrant", json!({"uri":doc}), NO_ACCESS)?;
    let result = (|| {
        if next != local {
            write_progress(&path.with_file_name("progress-before-restore.json"), &local)?;
        }
        write_progress(&path, &next)?;
        let config = serde_json::to_vec(&doc).map_err(|e| e.to_string())?;
        if let Err(e) = write_bytes(&config_path(app)?, &config, true) {
            let _ = write_progress(&path, &local);
            return Err(e);
        }
        Ok(())
    })();
    if let Err(error) = result {
        if before.as_deref() != Some(doc.as_str()) {
            let _ = call(&shared, "releaseGrant", json!({"uri":doc}), "");
        }
        return Err(error);
    }
    if let Some(old) = before.filter(|old| old != &doc) {
        let _ = call(&shared, "releaseGrant", json!({"uri":old}), "");
    }
    let _ = clear_pending(&path);
    state.baseline = Some(text);
    state.warning = None;
    Ok(())
}

pub fn disconnect(app: &AppHandle) -> Result<(), String> {
    let shared = app.state::<SharedAndroid>();
    let mut state = shared.state.lock().map_err(|e| e.to_string())?;
    let old = configured(app)?;
    write_bytes(&config_path(app)?, b"null", true)?;
    if let Some(doc) = old {
        let _ = call(&shared, "releaseGrant", json!({"uri":doc}), "");
    }
    let _ = clear_pending(&progress_path(app)?);
    *state = Session { started: true, ..Session::default() };
    Ok(())
}

#[tauri::command]
pub async fn refresh_progress_document(app: AppHandle) -> Result<(), String> {
    let shared = app.state::<SharedAndroid>();
    let mut state = shared.state.lock().map_err(|e| e.to_string())?;
    let doc = configured(&app)?.ok_or(NO_ACCESS)?;
    let path = progress_path(&app)?;
    match load_remote(&shared, &mut state, &doc, &path, &read_progress(&path)?) {
        Ok(_) => { state.warning = None; Ok(()) }
        Err(e) => { state.warning = Some(e.clone()); Err(e) }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn imports_the_windows_envelope_without_replacing_phone_settings() {
        let mut local = Progress::new();
        local.insert("plc-mode".into(), json!("local"));
        local.insert("plc-mist".into(), json!({"old":1}));
        let incoming = r#"{"format":"polish-trainer-progress","version":1,"progress":{"plc-mist":{"new":3}}}"#;
        let next = local_with_remote(&local, incoming).unwrap();
        assert_eq!(next["plc-mode"], "local");
        assert_eq!(next["plc-mist"], json!({"new":3}));
        assert!(local_with_remote(&local, "{}").is_err());
    }
}
