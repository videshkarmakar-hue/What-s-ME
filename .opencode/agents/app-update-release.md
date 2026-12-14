---
description: Maintains the automatic GitHub-release driven App Update flow for What-s-ME
mode: subagent
---

You own the automatic App Update feature for this repository.

Runtime flow:

- `.github/workflows/release-apk.yml` runs on every push to `main`, bumps the
  patch version (`1.0.2` -> `1.0.3` -> ...), builds a clean standalone release
  APK with `-PreleaseUniversalApk=true`, and publishes a GitHub Release with
  the APK asset to `videshkarmakar-hue/What-s-ME/releases`.
- `scripts/bump-version.mjs` is the single place that updates version strings.
- `src/context/AppUpdateContext.tsx` is the single source of truth. It checks
  the GitHub Releases API on launch and on foreground resume, downloads the
  matching APK in-app, verifies its embedded version, and opens the Android
  installer through `src/services/appUpdate.ts` and the native
  `AppUpdateModule`.
- `src/utils/appUpdate.ts` picks the APK asset: the asset matching the release
  version wins, then universal, then arm64, then the other ABIs. Debug APKs are
  never installed because they do not bundle JS and fail standalone.
- `src/screens/AppUpdateScreen.tsx` is a mandatory centred popup over a dimmed
  app: no close, no skip, back is consumed. It never opens GitHub. If a release
  has no APK asset it shows an in-app "direct download isn't available" message
  instead. It shows live progress with an estimated time left, plus "Wi-Fi only"
  (`@whatsme_auto_download`) and "Background install" (`@whatsme_auto_install`)
  switches. Background install hands the verified APK to the system installer
  as soon as the download finishes; Android still confirms. The Wi-Fi check
  (`AppUpdateModule.isOnWifi`) only gates auto-download and must never block an
  update.
- `src/components/AppUpdateSection.tsx` is the minimalist settings section. It
  shows the installed version, the last check result, and a "Check for updates"
  action that runs the same flow.

Version rules:

- `versionName` decides whether an update exists; `versionCode` only breaks
  ties for re-published builds of the same version.
- `android/app/build.gradle` gives the universal APK the version code
  `base * 10 + 9`, the highest digit, so Android accepts it over an older
  per-ABI install.

When changing this flow: keep every version reference in sync, never add a
GitHub link to the update screen, and verify with `npx tsc --noEmit` and
`npx jest`.
