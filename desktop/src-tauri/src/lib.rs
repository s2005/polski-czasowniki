mod backup;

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
    let dir = path.parent().ok_or("Missing progress directory")?;
    fs::create_dir_all(dir).map_err(|err| err.to_string())?;
    let mut pending = tempfile::NamedTempFile::new_in(dir).map_err(|err| err.to_string())?;
    serde_json::to_writer(&mut pending, data).map_err(|err| err.to_string())?;
    pending.flush().map_err(|err| err.to_string())?;
    pending.as_file().sync_all().map_err(|err| err.to_string())?;
    pending.persist(path).map_err(|err| err.to_string())?;
    Ok(())
}

#[tauri::command]
fn load_progress(app: tauri::AppHandle) -> Result<Progress, String> {
    read_progress(&progress_path(&app)?)
}

#[tauri::command]
fn save_progress(app: tauri::AppHandle, data: Progress) -> Result<(), String> {
    write_progress(&progress_path(&app)?, &data)
}

#[tauri::command]
fn uses_desktop_window_lifecycle() -> bool {
    cfg!(desktop)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default().plugin(tauri_plugin_dialog::init());
    #[cfg(target_os = "android")]
    let builder = builder.plugin(tauri_plugin_fs::init());
    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.set_focus();
            }
        }));
    builder
        .invoke_handler(tauri::generate_handler![load_progress, save_progress, uses_desktop_window_lifecycle,
            backup::export_progress_backup, backup::choose_progress_backup,
            backup::restore_progress_backup, backup::has_restore_undo, backup::undo_progress_restore])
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
