# SteamPipe Windows depot preview

These templates map the contents of the Windows Electron package to the root of one Windows depot. The install launch option is `Driftwood Cove.exe`.

1. Copy both VDF files into `output/release/steampipe`. That directory is ignored by Git and sits at the same depth as the templates, so the relative paths keep working.
2. Replace `REPLACE_WITH_APP_ID` with the Steamworks App ID. Replace `REPLACE_WITH_WINDOWS_DEPOT_ID` in both files with the same Windows depot ID from Steamworks.
3. Use a fresh release candidate under `desktop/out/win-unpacked`. Check the packaged executable and `resources/app.asar` and keep the Electron and Chromium license notices with the build. The template excludes the developer-only `steam_appid.txt` file.
4. In the Steamworks SDK's SteamCMD, sign in as the build account with access to this app. Run `run_app_build "<absolute path to the working app_build.vdf>"` in the authenticated session. Keep `Preview` set to `1`. Inspect the file manifest and logs in `desktop/out/steampipe-preview`.

The preview writes a local manifest and logs. A real depot upload requires a separate build run after review. [SteamPipe documentation](https://partner.steamgames.com/doc/sdk/uploading#advanced_build_scripts)
