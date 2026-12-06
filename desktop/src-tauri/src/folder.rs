use crate::{backup, write_bytes, Progress};
use std::{fs, io::{self, Read}, path::{Path, PathBuf}};

const NAME: &str = "polish-trainer-progress.json";
const CHANGED: &str = "Файл в общей папке изменился. Новые ответы сохранены на этом устройстве, но общая копия не обновлена.";
const UNAVAILABLE: &str = "Общая папка недоступна. Прогресс сохранён на этом устройстве.";
const MAX: u64 = 2 * 1024 * 1024;

#[derive(Default)]
pub struct Session {
    baseline: Option<(PathBuf, Vec<u8>)>,
}

fn read_raw(file: &Path) -> Result<Option<Vec<u8>>, String> {
    let source = match fs::File::open(file) {
        Ok(source) => source,
        Err(e) if e.kind() == io::ErrorKind::NotFound => return Ok(None),
        Err(_) => return Err(UNAVAILABLE.into()),
    };
    let mut bytes = Vec::new();
    source.take(MAX + 1).read_to_end(&mut bytes).map_err(|_| UNAVAILABLE.to_owned())?;
    if bytes.len() as u64 > MAX { return Err("Файл прогресса слишком большой.".into()); }
    Ok(Some(bytes))
}

pub fn inspect(dir: &Path) -> Result<bool, String> {
    if !dir.is_dir() { return Err(UNAVAILABLE.into()); }
    match read_raw(&dir.join(NAME))? {
        Some(bytes) => { backup::decode(&bytes[..])?; Ok(true) }
        None => Ok(false),
    }
}

pub fn initialize(dir: &Path, local: &Progress) -> Result<(), String> {
    if !dir.is_dir() { return Err(UNAVAILABLE.into()); }
    let bytes = backup::encode(&backup::learning(local))?;
    write_bytes(&dir.join(NAME), &bytes, false).map_err(|_| {
        "Не удалось создать файл. Если он уже появился, выберите папку ещё раз.".into()
    })
}

impl Session {
    pub fn load(&mut self, dir: &Path, local: &mut Progress) -> Result<(), String> {
        self.baseline = None;
        let path = dir.join(NAME);
        let bytes = read_raw(&path)?.ok_or(UNAVAILABLE)?;
        let incoming = backup::decode(&bytes[..])?;
        backup::replace_learning(local, incoming);
        self.baseline = Some((path, bytes));
        Ok(())
    }

    pub fn save(&mut self, dir: &Path, data: &Progress) -> Result<(), String> {
        let path = dir.join(NAME);
        let (expected, previous) = self.baseline.as_ref().ok_or(CHANGED)?;
        let next = backup::encode(&backup::learning(data))?;
        let actual = read_raw(&path)?.ok_or(UNAVAILABLE)?;
        if *expected != path || &actual != previous { return Err(CHANGED.into()); }
        if actual != next {
            write_bytes(&path, &next, true).map_err(|_| UNAVAILABLE.to_owned())?;
            self.baseline = Some((path, next));
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn sample(n: u32) -> Progress {
        json!({"plc-mist":{"czytać|1":n},"plc-mode":"local"}).as_object().unwrap().clone()
    }

    #[test]
    fn moves_learning_but_not_device_settings_between_sessions() {
        let dir = tempfile::tempdir().unwrap();
        assert!(!inspect(dir.path()).unwrap());
        initialize(dir.path(), &sample(1)).unwrap();
        assert!(inspect(dir.path()).unwrap());
        let mut a = Session::default();
        a.load(dir.path(), &mut Progress::new()).unwrap();
        a.save(dir.path(), &sample(2)).unwrap();
        let mut device = sample(0);
        device.insert("plc-mode".into(), json!("other-device"));
        Session::default().load(dir.path(), &mut device).unwrap();
        assert_eq!(device["plc-mist"]["czytać|1"], 2);
        assert_eq!(device["plc-mode"], "other-device");
    }

    #[test]
    fn never_replaces_existing_file_on_initial_setup_or_after_external_change() {
        let dir = tempfile::tempdir().unwrap();
        initialize(dir.path(), &sample(1)).unwrap();
        assert!(initialize(dir.path(), &sample(2)).is_err());
        let (mut a, mut b) = (Session::default(), Session::default());
        a.load(dir.path(), &mut Progress::new()).unwrap();
        b.load(dir.path(), &mut Progress::new()).unwrap();
        a.save(dir.path(), &sample(3)).unwrap();
        assert!(b.save(dir.path(), &sample(4)).is_err());
        let mut read = Progress::new();
        Session::default().load(dir.path(), &mut read).unwrap();
        assert_eq!(read["plc-mist"]["czytać|1"], 3);
    }

    #[test]
    fn does_not_recreate_missing_file_or_read_an_invalid_file() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join(NAME);
        initialize(dir.path(), &sample(1)).unwrap();
        let mut a = Session::default();
        a.load(dir.path(), &mut Progress::new()).unwrap();
        fs::remove_file(&file).unwrap();
        assert!(a.save(dir.path(), &sample(2)).is_err());
        assert!(!file.exists());
        fs::write(&file, "{}").unwrap();
        let mut local = sample(3);
        assert!(a.load(dir.path(), &mut local).is_err());
        assert_eq!(local, sample(3));
        assert!(a.save(dir.path(), &local).is_err());
        assert_eq!(fs::read_to_string(file).unwrap(), "{}");
    }
}
