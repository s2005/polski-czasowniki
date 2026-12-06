mod backup;
#[cfg(any(test, target_os = "android"))]
mod shared_errors;
#[cfg(target_os = "android")]
mod android_shared;
#[cfg(desktop)]
mod folder;

use serde_json::{Map, Value};
use std::{fs, io::{self, Write}, path::{Path, PathBuf}};
use tauri::Manager;

type Progress = Map<String, Value>;

fn progress_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    app.path().app_local_data_dir()
        .map(|dir| dir.join("progress.json"))
        .map_err(|err| err.to_string())
}

fn read_progress(path: &Path) -> Result<Progress, String> {
    match fs::read(path) {
        Ok(bytes) => serde_json::from_slice(&bytes).map_err(|err| err.to_string()),
        Err(err) if err.kind() == io::ErrorKind::NotFound => Ok(Map::new()),
        Err(err) => Err(err.to_string()),
    }
}

fn write_progress(path: &Path, data: &Progress) -> Result<(), String> {
    let bytes = serde_json::to_vec(data).map_err(|e| e.to_string())?;
    write_bytes(path, &bytes, true)
}

fn write_bytes(path: &Path, data: &[u8], replace: bool) -> Result<(), String> {
    let dir = path.parent().ok_or("Missing progress directory")?;
    fs::create_dir_all(dir).map_err(|err| err.to_string())?;
    let mut pending = tempfile::NamedTempFile::new_in(dir).map_err(|err| err.to_string())?;
    pending.write_all(data).map_err(|err| err.to_string())?;
    pending.flush().map_err(|err| err.to_string())?;
    pending.as_file().sync_all().map_err(|err| err.to_string())?;
    if replace { pending.persist(path) } else { pending.persist_noclobber(path) }
        .map_err(|err| err.to_string())?;
    Ok(())
}

#[cfg(desktop)]
#[derive(Default)]
struct FolderState {
    session: folder::Session,
    pending: Option<PathBuf>,
    warning: Option<String>,
}

#[cfg(desktop)]
fn folder_config(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    Ok(progress_path(app)?.with_file_name("progress-folder.json"))
}

#[cfg(desktop)]
fn configured_folder(app: &tauri::AppHandle) -> Result<Option<PathBuf>, String> {
    match fs::read(folder_config(app)?) {
        Ok(bytes) => serde_json::from_slice(&bytes).map_err(|e| e.to_string()),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

#[cfg(any(desktop, target_os = "android"))]
fn pending_path(path: &Path) -> PathBuf {
    path.with_file_name("progress-not-synced")
}

#[cfg(any(desktop, target_os = "android"))]
fn clear_pending(path: &Path) -> Result<(), String> {
    match fs::remove_file(pending_path(path)) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
async fn load_progress(app: tauri::AppHandle) -> Result<Progress, String> {
    let path = progress_path(&app)?;
    let local = read_progress(&path)?;
    #[cfg(desktop)]
    {
        let state = app.state::<FolderLock>();
        let mut state = state.lock().map_err(|e| e.to_string())?;
        let mut local = local;
        // Never re-read the shared file on a WebView reload. A reload after
        // changing folders uses the state prepared by that command instead.
        if !state.started {
            state.started = true;
            if let Some(dir) = configured_folder(&app)? {
                state.folder.warning = if pending_path(&path).try_exists().map_err(|e| e.to_string())? {
                    Some("Есть ответы, сохранённые только на этом устройстве.".into())
                } else {
                    match state.folder.session.load(&dir, &mut local) {
                        Ok(()) => { write_progress(&path, &local)?; None }
                        Err(e) => Some(e),
                    }
                };
            }
        }
        Ok(local)
    }
    #[cfg(target_os = "android")]
    return android_shared::load(&app, local);
    #[cfg(not(any(desktop, target_os = "android")))]
    Ok(local)
}

#[tauri::command]
async fn save_progress(app: tauri::AppHandle, data: Progress) -> Result<(), String> {
    let path = progress_path(&app)?;
    #[cfg(desktop)]
    {
        let state = app.state::<FolderLock>();
        let mut state = state.lock().map_err(|e| e.to_string())?;
        let dir = configured_folder(&app)?;
        if dir.is_some() { write_bytes(&pending_path(&path), b"1", true)?; }
        write_progress(&path, &data)?;
        if let Some(dir) = dir {
            state.folder.warning = match state.folder.session.save(&dir, &data) {
                Ok(()) => clear_pending(&path).err(),
                Err(e) => Some(e),
            };
        }
        Ok(())
    }
    #[cfg(target_os = "android")]
    return android_shared::save(&app, &data);
    #[cfg(not(any(desktop, target_os = "android")))]
    write_progress(&path, &data)
}

#[cfg(desktop)]
#[derive(Default)]
struct Runtime {
    started: bool,
    folder: FolderState,
}
#[cfg(desktop)]
type FolderLock = std::sync::Mutex<Runtime>;

#[tauri::command]
async fn progress_folder_info(app: tauri::AppHandle) -> Result<Value, String> {
    #[cfg(desktop)]
    {
        let state = app.state::<FolderLock>();
        let state = state.lock().map_err(|e| e.to_string())?;
        Ok(serde_json::json!({"path": configured_folder(&app)?, "warning": state.folder.warning}))
    }
    #[cfg(target_os = "android")]
    return android_shared::info(&app);
    #[cfg(not(any(desktop, target_os = "android")))]
    { let _ = app; Ok(Value::Null) }
}

#[cfg(desktop)]
#[tauri::command]
async fn choose_progress_folder(app: tauri::AppHandle) -> Result<Option<Value>, String> {
    use tauri_plugin_dialog::DialogExt;
    let Some(dir) = app.dialog().file().set_title("Выберите папку прогресса").blocking_pick_folder()
        else { return Ok(None); };
    let dir = dir.into_path().map_err(|e| e.to_string())?;
    if !dir.is_absolute() { return Err("Не удалось определить путь к папке.".into()); }
    let exists = folder::inspect(&dir)?;
    let state = app.state::<FolderLock>();
    state.lock().map_err(|e| e.to_string())?.folder.pending = Some(dir.clone());
    Ok(Some(serde_json::json!({"path":dir, "exists":exists})))
}

#[cfg(desktop)]
#[tauri::command]
async fn use_progress_folder(app: tauri::AppHandle, existing: bool) -> Result<(), String> {
    let state = app.state::<FolderLock>();
    let mut state = state.lock().map_err(|e| e.to_string())?;
    let dir = state.folder.pending.take().ok_or("Сначала выберите папку.")?;
    let path = progress_path(&app)?;
    let local = read_progress(&path)?;
    if !existing { folder::initialize(&dir, &local)?; }
    let mut session = folder::Session::default();
    let mut next = local.clone();
    session.load(&dir, &mut next)?;
    if next != local {
        write_progress(&path.with_file_name("progress-before-restore.json"), &local)?;
    }
    write_progress(&path, &next)?;
    let config_bytes = serde_json::to_vec(&dir).map_err(|e| e.to_string())?;
    if let Err(e) = write_bytes(&folder_config(&app)?, &config_bytes, true) {
        let _ = write_progress(&path, &local);
        return Err(e);
    }
    let _ = clear_pending(&path);
    state.folder.session = session;
    state.folder.warning = None;
    Ok(())
}

#[cfg(desktop)]
#[tauri::command]
async fn clear_progress_folder(app: tauri::AppHandle) -> Result<(), String> {
    let state = app.state::<FolderLock>();
    let mut state = state.lock().map_err(|e| e.to_string())?;
    write_bytes(&folder_config(&app)?, b"null", true)?;
    let _ = clear_pending(&progress_path(&app)?);
    state.folder = FolderState::default();
    Ok(())
}

#[cfg(target_os = "android")]
#[tauri::command]
async fn choose_progress_folder(app: tauri::AppHandle) -> Result<Option<Value>, String> {
    android_shared::choose(&app)
}

#[cfg(target_os = "android")]
#[tauri::command]
async fn use_progress_folder(app: tauri::AppHandle, existing: bool) -> Result<(), String> {
    if !existing { return Err("Выберите существующий файл прогресса.".into()); }
    android_shared::connect(&app)
}

#[cfg(target_os = "android")]
#[tauri::command]
async fn clear_progress_folder(app: tauri::AppHandle) -> Result<(), String> {
    android_shared::disconnect(&app)
}

#[tauri::command]
fn uses_desktop_window_lifecycle() -> bool {
    cfg!(desktop)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default().plugin(tauri_plugin_dialog::init());
    #[cfg(target_os = "android")]
    let builder = builder.plugin(tauri_plugin_fs::init()).plugin(android_shared::init());
    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.set_focus();
            }
        }));
    #[cfg(desktop)]
    let builder = builder.manage(FolderLock::default()).invoke_handler(tauri::generate_handler![
        load_progress, save_progress, uses_desktop_window_lifecycle, progress_folder_info,
        backup::export_progress_backup, backup::choose_progress_backup,
        backup::restore_progress_backup, backup::has_restore_undo, backup::undo_progress_restore,
        choose_progress_folder, use_progress_folder, clear_progress_folder
    ]);
    #[cfg(target_os = "android")]
    let builder = builder.invoke_handler(tauri::generate_handler![
        load_progress, save_progress, uses_desktop_window_lifecycle, progress_folder_info,
        backup::export_progress_backup, backup::choose_progress_backup,
        backup::restore_progress_backup, backup::has_restore_undo, backup::undo_progress_restore,
        choose_progress_folder, use_progress_folder, clear_progress_folder,
        android_shared::refresh_progress_document
    ]);
    #[cfg(not(any(desktop, target_os = "android")))]
    let builder = builder.invoke_handler(tauri::generate_handler![load_progress, save_progress, uses_desktop_window_lifecycle, progress_folder_info,
        backup::export_progress_backup, backup::choose_progress_backup,
        backup::restore_progress_backup, backup::has_restore_undo, backup::undo_progress_restore]);
    builder
        .run(tauri::generate_context!())
        .expect("Could not start the Polish trainer");
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn overwrites_progress_without_leaving_a_partial_file() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("nested").join("progress.json");
        assert!(read_progress(&path).unwrap().is_empty());
        let mut data = Map::new();
        data.insert("plc-done".into(), serde_json::json!({"forms":{"pisać|0":1}}));
        write_progress(&path, &data).unwrap();
        assert_eq!(read_progress(&path).unwrap(), data);
        write_progress(&path, &Map::new()).unwrap();
        assert!(read_progress(&path).unwrap().is_empty());
        assert_eq!(fs::read_dir(path.parent().unwrap()).unwrap().count(), 1);
    }

    #[test]
    fn corrupt_data_is_not_treated_as_empty_progress() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("progress.json");
        fs::write(&path, b"{").unwrap();
        assert!(read_progress(&path).is_err());
    }
}
