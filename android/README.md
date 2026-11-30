# Android / Google Play (Trusted Web Activity)

The Play build is a thin Trusted Web Activity (TWA) that opens the deployed PWA fullscreen. No Android code lives in the game. Everything here is packaging only.

- Package id (single source of truth: `twa-manifest.json` -> `packageId`, mirrored in `assetlinks.json`): `io.github.sebastian_missler_itac.driftwoodcove`
- Game URL: `https://sebastian-missler-itac.github.io/fishing/`

## Decision you must make first: where does assetlinks.json live?

Android only trusts a TWA (and hides the browser URL bar) if Digital Asset Links are served at the **domain root**:

`https://sebastian-missler-itac.github.io/.well-known/assetlinks.json`

A GitHub *project* Pages site (`/fishing/`) cannot serve that path. Options:

a) **User Pages repo** named exactly `sebastian-missler-itac.github.io` that only hosts `.well-known/assetlinks.json` (add an empty `.nojekyll` file, otherwise the dot-folder is not published). Cheapest, free, keeps the game URL as is. Caveat: that root domain is then tied to this package id; anything else you host on the same user site shares it.
b) **Custom domain** for the game (Pages repo setting). Then the game lives at the root of your domain, `.well-known/assetlinks.json` is served from the repo itself, `startUrl` becomes `/`, and you must update `host` and the URLs in `twa-manifest.json`, plus the sub-path assumptions around `deploy.yml`. Cleanest long term, costs a domain.
c) **No asset links**: the TWA falls back to a Custom Tab with a visible URL bar. Works for local testing, **not acceptable for a Play release** (looks like a browser, may be rejected, breaks fullscreen).

Recommended: (a) now, (b) if you ever want a branded domain. Verify with: `https://digitalassetlinks.googleapis.com/v1/statements:list?source.web.site=https://sebastian-missler-itac.github.io&relation=delegate_permission/common.handle_all_urls`

`assetlinks.json` in this folder is a template: replace the fingerprint placeholders before publishing it. The deploy workflow deliberately does not publish it (it would land under `/fishing/.well-known/`, where Android never looks).

## Prerequisites (not installed by this repo)

- JDK 17 (Bubblewrap supports 17; this machine has JDK 25, which Gradle/Android tooling may reject). Point Bubblewrap at a JDK 17 when it asks.
- `npm i -g @bubblewrap/cli`
- Android SDK: Bubblewrap offers to download it on first run. Say yes only if you are fine with that download.

## Build steps

Run from `android/` (generated project files are git-ignored):

1. Create the upload keystore yourself (never commit it; choose and store the passwords yourself):
   `keytool -genkeypair -v -keystore android.keystore -alias driftwoodcove-upload -keyalg RSA -keysize 2048 -validity 10000`
   Back it up. The alias must match `signingKey.alias` in `twa-manifest.json`.
2. Generate the project. Either:
   - `bubblewrap init --manifest=https://sebastian-missler-itac.github.io/fishing/manifest.webmanifest` (interactive; answers should match `twa-manifest.json`; it overwrites that file), or
   - keep the supplied `twa-manifest.json` and run `bubblewrap update` (regenerates the Android project from it).
3. `bubblewrap build` produces `app-release-bundle.aab` (upload to Play) and `app-release-signed.apk` (sideload test).
4. Local test: `adb install app-release-signed.apk`. The URL bar only disappears once asset links verify against the key that signed the APK (your upload key). For that, temporarily add the upload key's SHA-256 (`bubblewrap fingerprint` or `keytool -list -v -keystore android.keystore`) to the published `assetlinks.json`.
5. Each new Play upload needs a higher `appVersionCode` (and a matching `appVersion`).

## Play App Signing and the SHA-256

Play re-signs your app with an app signing key. Digital Asset Links must list **that** key's fingerprint:
Play Console -> your app -> Test and release -> App integrity -> App signing -> "App signing key certificate" -> SHA-256. Put it in `assetlinks.json` (keep the upload key fingerprint too if you want sideloaded builds to verify), publish the file per the hosting option above, and check it with the Google API URL from that section.

## Play Console checklist

- Developer account: one-time US$25 fee, identity verification.
- New **personal** accounts must run a closed test with at least **12 testers for 14 continuous days** before applying for production. Rules change, so check the current Play requirement.
- Privacy policy URL (mandatory, publicly reachable): the game has no backend or accounts and stores saves only locally on the device (browser storage). It collects no data and sends none to a server. State exactly that.
- Data safety form: answer "no data collected / shared" if still true when you submit.
- Content rating: IARC questionnaire (fishing game, no violence beyond harpooning a whale; answer honestly).
- Target audience and content: choose age groups; including under 13 triggers Families policy requirements.
- Ads declaration: no ads. App category: Game. Contact email required.
- Store listing: 512x512 icon (`icons/icon-512.png` can serve), 1024x500 feature graphic, at least 2 phone screenshots, plus 7-inch and 10-inch tablet screenshots (landscape). These images are not in the repo and must be produced.
- Target API level: Play requires new apps to target a recent API level. Check `targetSdkVersion` in the generated `android/app/build.gradle` against the current Play requirement and update Bubblewrap if needed.
- Upload the `.aab` to the closed testing track first.

## Notes

- The TWA needs the site to pass Chrome's PWA criteria (manifest, service worker, HTTPS); it does.
- `display: fullscreen` and `orientation: landscape` are mirrored from the web manifest; keep them in sync.
- Not verified: no Bubblewrap/Android SDK was installed or run, and no APK/AAB was built.
