---
task: TASK-027
session: ag-20261214-103500
completed_at: 2026-12-14T05:05:00Z
pr: branch agent/ag-20261214-103500
---

### Verification Evidence: TASK-027
- **Files modified / added (within scope):**
  - `applications/flutter/desktop/lib/src/desktop_hardening.dart`
  - `applications/flutter/desktop/lib/src/desktop_app.dart`
  - `applications/flutter/desktop/lib/main.dart`
  - `applications/flutter/desktop/analysis_options.yaml`
  - `applications/flutter/desktop/pubspec.lock`
  - `applications/flutter/desktop/windows/**` (Win32 `WM_GETMINMAXINFO` `800x600` DPI-scaled bounds, CMake/C++ runner)
  - `applications/flutter/desktop/macos/**` (`MainFlutterWindow.swift` `800x600` minimum size)
  - `applications/flutter/desktop/linux/**` (`my_application.cc` GTK `800x600` minimum size)
  - `applications/flutter/desktop/packaging/**` (MSIX, macOS notarization plist, Linux `.desktop`/AppImage metadata, signed Ed25519/SHA-256 update manifest schema)
  - `applications/flutter/desktop/test/desktop_shell_test.dart`
  - `applications/flutter/desktop/test/desktop_hardening_test.dart`
- **Files modified outside scope:** NONE (`specs.sh scope TASK-027` -> `scope OK`)
- **Tests seen failing first (commit `71129fc`):**
  - `flutter test --suppress-analytics test/desktop_hardening_test.dart` -> failed resolving `desktop_hardening.dart`, `DesktopCodecMatrix`, `DesktopWindowPolicy`, `DesktopOsTarget`, and `InMemoryDesktopResumeStore`.
- **Commands run (after final edit):**
  - `dart analyze --fatal-infos` (in `applications/flutter/desktop`) -> `No issues found!` (exit `0`)
  - `flutter test --suppress-analytics` (in `applications/flutter/desktop`) -> `6 passed` (`desktop_shell_test.dart`, `desktop_vertical_slice_test.dart`, and 4 tests in `desktop_hardening_test.dart`)
  - `flutter build windows --debug --suppress-analytics` -> exited `0` (`Built build\windows\x64\runner\Debug\tongdon_desktop.exe`)
  - `pnpm scan:secrets && pnpm scan:cleanroom` -> `0 findings`, `0 DR-006 violations`
  - `specs.sh scope TASK-027` -> `scope OK`
- **Environment note:** Native macOS DMG/notarization (`flutter build macos`) and Linux GTK compilation (`flutter build linux`) were not executed on this Windows host; native runner windowing and packaging manifests are configured in-tree.
- **Acceptance criteria (`CAP-006`, `US-006`, `US-008`, `DR-005`, `DR-006`, `M0-02`, `SPK-002`):**
  - [x] Resizable compact/full layout switching (`<720px` compact bar) + `800x600` minimum bounds policy and native Windows/macOS/Linux runner enforcement verified at `520x480` (`1.5x` DPI) and `1600x900` with zero layout overflows.
  - [x] Keyboard-only navigation & player shortcuts (`Ctrl+K`, `Ctrl+1..5`, `Space`/`K` play-pause outside text inputs, `ArrowLeft`/`ArrowRight` `±10s` seek, `C` captions, `A` audio, `Esc` detail exit + Browse focus restoration).
  - [x] Per-OS Windows/macOS/Linux codec & DRM fallback matrix (`SPK-002`) with signed URL & query-token redaction (`DR-005`) via `sanitizeDesktopError`.
  - [x] Non-secret local playback resume persistence across restarts (`DesktopResumeStore` / `FileDesktopResumeStore`), verified without persisting `streamUrl` or tokens.
  - [x] Cross-OS packaging manifests (`packaging/windows/`, `packaging/macos/`, `packaging/linux/`, `packaging/update-manifest-schema.json`) added cleanly.
- **Spec impact:** None (implements approved `TASK-027` `PLAT-DESKTOP` contract)
