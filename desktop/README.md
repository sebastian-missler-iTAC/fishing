# Driftwood Cove - desktop (Steam) shell

A thin Electron wrapper around the web game. The repo root holds the game files. `npm run assemble` copies the GitHub Pages asset set into `desktop/app/` and checks the staged files, including both stylesheets. Game code never imports Electron.

## Run and build

```
cd desktop
npm install
npm start          # assemble + run in a window
npm run build      # assemble + package for the current OS -> desktop/out/<os>-unpacked/
npm run build:win | build:linux | build:mac   # explicit target (mac/linux builds need that OS)
```

Dev smoke test (loads `?debug`, saves into a throwaway temp folder, never your real saves, checks MP3 range support, quits): `DRIFTWOOD_SELFTEST=1 DRIFTWOOD_QUERY="?debug" npx electron .` (PowerShell: set the env vars first).

## How it works

- `main.js` serves the game from a privileged `app://driftwood/` protocol (secure, fetch-capable) instead of `file://`, so ES modules, the import map, IndexedDB and localStorage have a stable origin and saves persist (stored in the Electron userData folder, e.g. `%APPDATA%/Driftwood Cove`). It answers byte-range requests with 206 for the MP3 music and sets MIME types.
- The service worker is not supported on the custom scheme on purpose (the game is local, so offline caching is pointless). `index.html` only registers it on http(s) origins, so the desktop console stays clean.
- `preload.js` (sandboxed, contextIsolation on) exposes `window.desktop` to the page: `quit()`, `setFullscreen(bool)`, `isFullscreen()` and `onFullscreenChange(cb)`. `main.js` handles these over IPC and only accepts them from the game window on `app://driftwood`. Game code only feature-detects `window.desktop` and never imports Electron; the web/PWA build has no `window.desktop`, so it shows no Quit buttons and no Fullscreen toggle.
- Quit: the title screen and the Esc pause menu show a Quit button in the desktop build. The pause menu saves first and quits only if the save worked.
- Closing the window (X button, Alt+F4, Quit): `main.js` holds the first `close`, sends `desktop:before-close` to the page and closes for real when the page answers `desktop:close-ready` (via `window.desktop.onBeforeClose(cb)`, whose promise the game uses to finish its pending save). A 3 s timeout, a crashed renderer or a page without a handler never block closing.
- Fullscreen: the desktop build starts fullscreen by default. The choice (Settings toggle or F11) is written to `desktop-settings.json` in the userData folder (`%APPDATA%/Driftwood Cove`) and read at the next start. It is not part of the game save.
- Save export/import: Load Game exports a save through a plain `<a download>` blob link and imports through a normal `<input type="file">`, so neither needs the preload bridge. Electron shows its native Save dialog for the download (no `will-download` handler is needed; verified that the download fires with the right file name on `app://driftwood`), and the file chooser is not affected by `setPermissionRequestHandler`.
- Window: 1280x720, resizable, no menu bar, F11 toggles fullscreen, contextIsolation on, nodeIntegration off, sandbox on. External http(s) links open in the system browser; all other navigation and new windows are blocked.
- `steam.js` is a no-op stub. See its header for where `steamworks.js` (achievements, overlay) would plug in. Not required for the first release.

## Steam steps you still have to do

1. Register a Steamworks partner account and pay the app fee (about 100 USD per app, recoverable after sales threshold).
2. Create the app in Steamworks to get the App ID; fill in the store page, age ratings, tax/bank info.
3. Store assets: capsule images (header, small, main, vertical), library hero/logo, screenshots, trailer, icon. Build icons: replace `icons/icon-512.png` with a proper multi-size `.ico` for Windows if wanted (electron-builder `win.icon`).
4. Local testing with Steam: put `steam_appid.txt` (containing only the App ID) next to the executable (only needed once steamworks.js is added).
5. Upload with SteamPipe: install the Steamworks SDK `steamcmd`, create an app build script (`app_build_<id>.vdf`) and a depot script (`depot_build_<id>.vdf`) whose `ContentRoot` is `desktop/out/win-unpacked` (one depot per OS), then `steamcmd +login <builder> +run_app_build app_build_<id>.vdf`.
6. In Steamworks set launch options (executable `Driftwood Cove.exe`), set the build live on a branch, and submit the store page and build for review.
7. Optional: code-sign the exe (unsigned builds trigger SmartScreen warnings outside Steam), and add achievements via steamworks.js.
