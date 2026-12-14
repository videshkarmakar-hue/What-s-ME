# App Update

The app checks GitHub Releases on launch and on foreground resume. When a newer
release is published, a mandatory App Update screen blocks the app until the
new version is installed.

## In-app behavior

1. `GET https://api.github.com/repos/videshkarmakar-hue/What-s-ME/releases`.
2. Compare the newest published tag with the installed version from Android's
   `PackageManager`.
3. If newer, download the APK asset into app-private storage with progress,
   then open the Android installer through a `FileProvider` URI.
4. If the release has no `.apk` asset, the screen shows an in-app message:
   "A direct download isn't available for this release." It never opens GitHub.
5. Back button is consumed; there is no close or skip control.

### Which APK is downloaded

The release asset whose file name contains the release version wins. Within
those, a universal APK is preferred, then arm64-v8a, then the other ABIs. Debug
APKs are never installed: they do not bundle JS and only show the red
"Unable to load script" screen. A release with only debug APKs is treated as
having no direct download.

### Version comparison

`versionName` decides whether an update exists. `versionCode` only breaks ties
for re-published builds of the same version. The universal APK gets the version
code `base * 10 + 9` (the highest ABI digit) so Android accepts it over an older
per-ABI install.

## App Update settings section

`src/components/AppUpdateSection.tsx` adds a minimal "App Update" section in
Settings. It shows the installed version, the last check result and a
"Check for updates" action that runs the same mandatory in-app flow.

## Update popup

`src/screens/AppUpdateScreen.tsx` is a centred popup card over the dimmed app
(the React Native `Modal` is `transparent`, so the home screen stays visible
behind the scrim). It shows a version pill, a required marker, live download
progress (downloaded / total, percentage, estimated time left), two option rows
and one primary action. There is no close control.

- **Wi-Fi only** (`@whatsme_auto_download`, on by default): when enabled and
  the device is on Wi-Fi, the APK downloads on its own. Off Wi-Fi, the popup
  opens immediately and the download starts on tap. The connection type comes
  from `AppUpdateModule.isOnWifi` and only gates auto-download; it never blocks
  an update.
- **Background install** (`@whatsme_auto_install`, on by default): as soon as
  the downloaded APK's version is verified, hand it to the system installer
  without waiting for another tap. Android still shows its own confirmation, so
  this is not a silent install.

`extractHighlights` is still available for turning release notes into short
lines if the popup grows a "What's new" section, but the compact design does
not show it.

## Automatic publishing

`.github/workflows/release-apk.yml` runs on every push to `main`:

- bumps the patch version (`1.0.2` → `1.0.3` → …),
- updates all version strings via `scripts/bump-version.mjs`,
- builds a clean standalone release APK (`assembleRelease -PreleaseUniversalApk=true`),
- commits the bump with `[skip ci]` to avoid a loop,
- publishes the APK asset to the GitHub Release.

### APK export watcher

`scripts/watch-apk-export.ps1` watches `android/app/build/outputs/apk`. Every
exported APK bumps the patch version, commits with `[apk-export]` and pushes to
`main`. The workflow detects that marker, reuses the already-bumped version,
builds a fresh APK and publishes the release with its own `GITHUB_TOKEN`.
No GitHub credentials are needed locally.

```
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/watch-apk-export.ps1
```

The OpenCode agent definition is `.opencode/agents/apk-export-releaser.md`.

## Files

- `src/context/AppUpdateContext.tsx` — lifecycle, mandatory gate, settings state
- `src/components/AppUpdateSection.tsx` — minimalist settings section
- `src/screens/AppUpdateScreen.tsx` — non-closable UI
- `src/services/appUpdate.ts` — GitHub API, download, install
- `src/utils/appUpdate.ts` — pure parsing/version helpers
- `android/.../AppUpdateModule.java` — native version/install bridge
- `.github/workflows/release-apk.yml` — release automation
