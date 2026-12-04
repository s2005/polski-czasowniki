# Ćwiczenia z polskiego: standalone desktop prototype

A Windows-first Tauri 2 proof of concept based on s2005/polski-czasowniki at c4b312c779bdba40a70cb8324f23357925ee0c23. The trainer UI is bundled, external fonts and Claude integrations are removed, and the trainer keeps mistakes, completed exercises, settings, and daily counts in `progress.json` in the OS-local app data directory. No Claude Desktop, browser storage, or Google sign-in is used. Expect a clean profile on first launch.

Scope: the main trainer only, not the separate Ile słów? app. Google Drive, import/export, migration of existing Claude/browser progress, and a signed installer are not part of this prototype. Install the unsigned Windows x64 prototype from this branch’s GitHub Actions artifact. There is no published GitHub Release. Windows may show a SmartScreen warning; use the SHA-256 file to verify integrity, not publisher identity.

- JavaScript bridge tests: `node --test tests/*.test.cjs`
- Native tests (requires Rust and Tauri platform prerequisites): `cargo test --manifest-path src-tauri/Cargo.toml`
- On Windows with Rust, Microsoft C++ Build Tools, WebView2, and the Tauri CLI v2: `cargo tauri dev` from the project directory.
- Verify with an actual Windows build before relying on this: complete exercises, view daily stats, close/reopen, simulate a disk-write failure, and launch while offline.

Reference: https://v2.tauri.app/start/prerequisites/
