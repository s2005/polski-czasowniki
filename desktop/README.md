# Ćwiczenia z polskiego: standalone desktop app

The Tauri 2 trainer bundles its interface and saves mistakes, completed exercises, settings, and daily counts in `progress.json` in the OS-local app data directory. No Claude Desktop, browser storage, or Google sign-in is required. The first launch starts with a fresh profile. The separate Ile słów? web app is not included.

## Downloads

See [GitHub Releases](https://github.com/s2005/polski-czasowniki/releases) for the unsigned Windows x64 installer and the macOS preview. The universal DMG targets macOS 13.0 or later on Intel and Apple silicon. The preview is ad-hoc signed, not notarized, and Gatekeeper may block first launch. Exercise and quit/reopen checks passed on Intel macOS 13.7.8; an Applications install, an actually disconnected session, and Apple silicon usage have not been tested manually. Compare downloads against the accompanying `SHA256SUMS.txt`; this verifies integrity, not publisher identity.

## Build and test

Run commands from `desktop/` with the [Tauri 2 platform prerequisites](https://v2.tauri.app/start/prerequisites/).

- JavaScript storage tests: `node --test tests/*.test.cjs`
- Native storage tests: `cargo test --manifest-path src-tauri/Cargo.toml`
- Windows: `npx --yes --package '@tauri-apps/cli@2' -- tauri build --bundles nsis`
- macOS: install both Rust targets with `rustup target add aarch64-apple-darwin x86_64-apple-darwin`. Generate the icon with `npx --yes --package '@tauri-apps/cli@2' -- tauri icon src-tauri/icons/macos-source.svg --output src-tauri/icons/macos` before building. Run `npx --yes --package '@tauri-apps/cli@2' -- tauri build --target universal-apple-darwin --bundles dmg`, or manually run the macOS workflow in GitHub Actions once it is on the default branch.
