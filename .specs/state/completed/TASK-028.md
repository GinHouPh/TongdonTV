---
task: TASK-028
session: ag-20261214-110000
completed_at: 2026-12-14T05:11:30Z
pr: branch agent/ag-20261214-110000
---

### Verification Evidence: TASK-028
- **Files modified / added (within scope):**
  - `applications/tv/feasibility-matrix.mjs`
  - `applications/tv/webos/appinfo.json`
  - `applications/tv/webos/index.html`
  - `applications/tv/webos/webos-client.mjs`
  - `applications/tv/webos/webos-client.test.mjs`
  - `applications/tv/webos/packaging/lg-content-store-manifest.json`
  - `applications/tv/android-tv/.gitignore`
  - `applications/tv/android-tv/settings.gradle.kts`
  - `applications/tv/android-tv/build.gradle.kts`
  - `applications/tv/android-tv/gradle.properties`
  - `applications/tv/android-tv/app/build.gradle.kts`
  - `applications/tv/android-tv/app/src/main/AndroidManifest.xml`
  - `applications/tv/android-tv/app/src/main/kotlin/com/tongdontv/tv/TvModelsAndPolicy.kt`
  - `applications/tv/android-tv/app/src/main/kotlin/com/tongdontv/tv/MainActivity.kt`
  - `applications/tv/android-tv/app/src/test/kotlin/com/tongdontv/tv/TvAppHardeningTest.kt`
  - `applications/tv/android-tv/packaging/google-play-tv-manifest.json`
- **Files modified outside scope:** NONE (`specs.sh scope TASK-028` -> `scope OK`)
- **Tests seen failing first (commit `dc82d3d`):**
  - `node --test applications/tv/webos/webos-client.test.mjs` -> failed (`ERR_MODULE_NOT_FOUND` for `webos-client.mjs`).
  - `gradle.bat testDebugUnitTest` (in `applications/tv/android-tv`) -> failed compiling `TvAppHardeningTest.kt` (`Unresolved reference 'TvDpadFocusModel'`, `TvSessionCoordinator`, `Media3SandboxDrmAdapter`).
- **Commands run (after final edit):**
  - `node --test applications/tv/poc/dpad-focus.test.mjs applications/tv/webos/webos-client.test.mjs` -> `5 passed (5)` (`0` failed)
  - `gradle.bat testDebugUnitTest assembleDebug` (in `applications/tv/android-tv`) -> `BUILD SUCCESSFUL` (`:app:testDebugUnitTest` + Android TV debug APK built cleanly via AGP `9.3.1` + Kotlin + Android SDK 35 + JDK 17)
  - `pnpm scan:secrets && pnpm scan:cleanroom` -> `0 findings`, `0 DR-006 violations`
  - `specs.sh scope TASK-028` -> `scope OK`
- **Environment note:** Physical LG webOS hardware / `ares-package` CLI and Widevine L1 certified TV hardware were not attached; MediaMTX/sandbox streams (`ADR-009`) and simulator/unit harnesses verified all remote D-pad, session recovery, capability probe, and redaction flows.
- **Acceptance criteria (`CAP-007`, `US-008`, `ADR-009`, `DR-005`, `DR-006`, `SPK-001`):**
  - [x] Gate-approved `ADR-009` launch targets (`Android TV / Google TV` and `LG webOS`) implemented under `applications/tv/**` with 10-foot overscan-safe margins (`5%` / `48dp`–`96px`).
  - [x] Remote D-pad navigation (`37..40`, `Enter`, LG `461` / Android `KEYCODE_BACK`), overlay focus stacking, and exact focus restoration verified across both platforms.
  - [x] Device activation, profile selection, 401 session-expiry recovery, Media3/MSE-EME sandbox stream validation, and `DR-005` signed URL error redaction verified.
  - [x] LG Content Store (`webos/packaging/lg-content-store-manifest.json`) and Google Play TV (`android-tv/packaging/google-play-tv-manifest.json`) packaging manifests added.
- **Spec impact:** None (implements approved `TASK-028` `PLAT-TV` contract)
