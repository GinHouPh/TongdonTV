---
task: TASK-020
session: ag-20261212-180000
completed_at: 2026-12-12T18:51:00Z
pr: branch main
---

### Verification Evidence: TASK-020
- **Files created:**
  - `applications/flutter/desktop/test/desktop_vertical_slice_test.dart` (committed first in `99c89b8`)
- **Files modified (within scope):**
  - `applications/flutter/desktop/lib/src/desktop_app.dart`
- **Files modified outside scope:** NONE (session/message/evidence files are implicit allowed paths)
- **Tests seen failing first:**
  - `applications/flutter/desktop/test/desktop_vertical_slice_test.dart` (`desktop-nav-browse` missing, commit `99c89b8`)
- **Commands run:**
  - `dart analyze --fatal-infos` in `applications/flutter/desktop` → `No issues found!`
  - `flutter test --suppress-analytics` in `applications/flutter/desktop` → `2 passed, 0 failed` (`desktop_shell_test.dart` + `desktop_vertical_slice_test.dart`)
- **Rules & invariants:**
  - `SPK-002` & `M0-02`: Clear HLS/DASH desktop playback via `PlaybackController` + `TongdonVideoPlayer` with `Space` play/pause & `Ctrl+K` / `Ctrl+1..5` shortcuts.
  - `DR-005`: Unsupported codec exception on `PlaybackEngineAdapter.open` strips signed URLs and query secrets cleanly.
  - `UF-001` & `WF-003`: Geo-block denial banner (`403`), authorized playback, and checkout pending state verified.
- **Acceptance criteria (`CAP-006`, `US-006`, `US-007`, `US-008`):**
  - [x] Consumer Desktop browse rails, search, title details, sandbox checkout pending state, keyboard controls, and authorized clear HLS playback verified cleanly.
- **Demo (integration tasks only):** N/A
- **Assumptions & limitations:** Full Windows/macOS/Linux native packager (`flutter build windows`) attaches `media_kit` binaries at release packaging (`M2`).
- **Spec impact:** none
