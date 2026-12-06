/// Turn only known native stage codes into user-visible messages. Never pass
/// provider exception text, account details, document IDs or URLs to the UI.
pub fn message(code: &str) -> Option<&'static str> {
    Some(match code {
        "picker_unavailable" => "Не удалось открыть окно выбора файла. [OD-01]",
        "not_a_document" => "Выбранный объект не является доступным файлом. [OD-02]",
        "read_grant_missing" => "Окно выбора не предоставило доступ к чтению файла. [OD-03]",
        "write_grant_missing" => "Окно выбора не предоставило доступ к записи. Подключить файл для синхронизации нельзя. [OD-04]",
        "read_failed" => "Разрешение получено, но прочитать файл не удалось. [OD-05]",
        "persist_failed" => "Android не смог сохранить разрешения для следующего запуска. [OD-06]",
        "durable_write_missing" => "Android не сохранил оба разрешения: на чтение и запись. [OD-07]",
        "read_before_write_failed" => "Ответы сохранены на телефоне. Не удалось прочитать общий файл перед записью. [OD-08]",
        "open_for_write_failed" => "Ответы сохранены на телефоне. Хранилище не открыло общий файл для записи. [OD-09]",
        "write_failed" => "Ответы сохранены на телефоне. Запись в общий файл не завершилась. [OD-10]",
        "unverified" => "Ответы сохранены на телефоне. Проверка общего файла после записи не удалась. [OD-11]",
        "changed" => "Общий файл изменился. Ответы сохранены на телефоне, общий файл не перезаписан. [OD-12]",
        "native_unavailable" => "Не удалось связаться с модулем доступа к файлам Android. [OD-13]",
        _ => return None,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn distinguishes_no_write_grant_from_persist_and_actual_write_failures() {
        for (stage, id) in [
            ("write_grant_missing", "OD-04"),
            ("persist_failed", "OD-06"),
            ("durable_write_missing", "OD-07"),
            ("open_for_write_failed", "OD-09"),
            ("write_failed", "OD-10"),
            ("unverified", "OD-11"),
        ] {
            assert!(message(stage).unwrap().ends_with(&format!("[{id}]")));
        }
        assert_eq!(message("some provider's private exception"), None);
    }
}
