# Ćwiczenia z polskiego: программа для компьютера

Отдельная версия тренажёра на Tauri 2: весь интерфейс внутри программы. Ошибки, выученные задания, настройки и счёт по дням сохраняются в файле `progress.json` в локальной папке данных приложения. Claude Desktop, браузер и аккаунт Google не нужны. При первом запуске прогресс пустой. «Ile słów?» в программу не входит, звука в ней пока нет.

## Загрузка

Установщик для Windows x64 и предварительная версия для macOS лежат в [GitHub Releases](https://github.com/s2005/polski-czasowniki/releases).

- **Windows:** установщик не подписан.
- **macOS:** универсальный DMG для macOS 13.0 и новее, Intel и Apple silicon. Сборка подписана ad-hoc, без нотариального заверения Apple, поэтому Gatekeeper может заблокировать первый запуск.
- **Что проверено на macOS:** упражнения и сохранение прогресса после перезапуска, на Intel с macOS 13.7.8. Установка в «Программы», работа с отключённой сетью и Apple silicon вручную не проверялись.
- **Контрольная сумма:** сравните файл с `SHA256SUMS.txt`. Это подтверждает, что файл не повреждён и не изменён, но не подтверждает, кто его выпустил.

## Сборка и проверка

Команды запускаются из папки `desktop/`. Сначала установите [всё необходимое для Tauri 2](https://v2.tauri.app/start/prerequisites/).

Тесты хранения на JavaScript:

```sh
node --test tests/*.test.cjs
```

Тесты хранения на Rust:

```sh
cargo test --manifest-path src-tauri/Cargo.toml
```

Сборка для Windows:

```sh
npx --yes --package '@tauri-apps/cli@2' -- tauri build --bundles nsis
```

Сборка для macOS (сначала добавляются обе платформы Rust и создаётся иконка):

```sh
rustup target add aarch64-apple-darwin x86_64-apple-darwin
npx --yes --package '@tauri-apps/cli@2' -- tauri icon src-tauri/icons/macos-source.svg --output src-tauri/icons/macos
npx --yes --package '@tauri-apps/cli@2' -- tauri build --target universal-apple-darwin --bundles dmg
```

Вместо этого DMG можно собрать в GitHub Actions: запустите вручную workflow для macOS, когда он появится в основной ветке.
