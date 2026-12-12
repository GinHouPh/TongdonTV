# SPK-001 Smart TV Feasibility Matrix (`ADR-005` / M2 Prep)

Non-blocking PoC isolated under `applications/tv/**`. Consumer MVP release (`TASK-022`) excludes proprietary TV store SDK dependencies by design (`ADR-005`).

## Candidate Platform Matrix

| Target | Recommended Stack | Media / DRM | Code Reuse Boundary | Store & Local SDK Status |
|---|---|---|---|---|
| Samsung Tizen | Tizen Web App (HTML5 + AVPlay) | HLS / DASH + PlayReady / Widevine | OpenAPI DTOs + design tokens JSON + shared spatial focus module | Requires Tizen Studio SDK & Samsung Seller Office cert |
| LG webOS | webOS TV Web App (HTML5 + MSE/EME) | HLS / DASH + Widevine / PlayReady | Shares HTML5 focus shell (`tizen-webos/`) + `design_tokens` | Requires webOS TV CLI (`ares-*`) & LG Content Store approval |
| Android TV / Google TV | Kotlin + Jetpack Compose TV + Media3 | HLS / DASH + Widevine L1/L3 | Shared OpenAPI schema; dedicated Leanback/Compose UI | Requires Android TV Studio emulator & Google Play TV track |
| Amazon Fire TV / Stick | Fire OS Android APK + Media3 | HLS / DASH + Widevine / PlayReady | Shares Android TV module minus GMS dependencies | Requires Amazon Appstore IAP / entitlement validation |
| Apple tvOS | SwiftUI + AVPlayer | HLS + FairPlay Streaming | Native Apple stack + backend FairPlay license endpoint | Requires macOS Xcode + Apple TV Developer account |
| Roku | BrightScript + SceneGraph | HLS / DASH + PlayReady / Widevine | Independent Roku channel consuming REST OpenAPI | Requires Roku Developer mode device & Channel Store RAF check |
| Chromecast with Google TV | Google TV APK (+ optional CAF Receiver) | HLS / DASH + Widevine | Android TV build targets Google TV directly | Follows Android TV matrix; Cast receiver scoped separately |

## PoC Verification Summary

- Verified 2D D-pad spatial focus navigation (`ArrowLeft/Right/Up/Down`, `Enter`, and focus restoration on `Escape`/`Back`) via `applications/tv/poc/dpad-focus.test.mjs`.
- Hardware DRM playback (`Widevine L1`, `PlayReady`, `FairPlay`) and vendor store submission require physical certified devices + vendor developer accounts during M2 (`PLAT-TV`).
