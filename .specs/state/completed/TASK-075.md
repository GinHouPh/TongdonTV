---
task: TASK-075
session: cx-20261216-024803
completed_at: 2026-12-15T22:55:41Z
pr: https://github.com/GinHouPh/TongdonTV/pull/20
---

### Verification Evidence: TASK-075
- **Files created:** `applications/flutter/mobile/test/mobile_experience_routes_test.dart`
- **Files modified (within scope):** `applications/flutter/mobile/lib/src/mobile_app.dart`, `applications/flutter/mobile/test/mobile_experience_routes_test.dart`, `applications/flutter/mobile/test/mobile_hardening_test.dart`, `applications/flutter/mobile/test/mobile_vertical_slice_test.dart`
- **Files modified outside scope:** NONE for application code. All implementation and test files are under `applications/flutter/mobile/**`, the task's INCLUDED scope. Session/message and this evidence file are coordination artifacts. `specs.sh scope TASK-075` -> scope OK.
- **Tests seen failing first:** `mobile_experience_routes_test.dart` failed before implementation because Mobile called `/api/v1/experience/home` and did not request/render the Admin bootstrap structure; tests-first commit `8862c3c`.
- **Commands run:**
  - `dart analyze --fatal-infos` in `applications/flutter/mobile` -> no issues found.
  - `flutter test --no-pub` in `applications/flutter/mobile` -> 37 passed, 0 failed (10 route integration tests).
  - `specs.sh scope TASK-075` -> scope OK.
  - `git diff --check` -> passed.
  - GitHub Specs Strict Check & Docker Compose Validation -> passed; GitHub `specs` -> passed.
  - GitHub workspace CI -> failed on the existing E2E unresolved imports for `@tongdontv/services/core`, `identity`, and `commerce`; this task changes no TypeScript files.
  - GitHub production dependency audit -> failed on 4 existing PostCSS advisories (2 moderate, 2 high); this task changes no dependencies.
- **Rules & invariants:** Mobile now requests `platform=mobile`, the active page slug, and optional active profile. The backend remains authoritative for publication, territory, maturity, and entitlement filtering. Existing profile/auth guards, playback authorization, checkout flow, and token-backed client layout remain in place. No backend or shared API contract was changed.
- **Acceptance criteria:**
  - [x] Published default and nested custom `pageSlug` routes request bootstrap and render native ordered sections.
  - [x] Admin-authored navigation, header actions, footer links and company content, banner appearance, and supported light/dark token themes are rendered.
  - [x] Loading, empty page, missing/unpublished (404), and recoverable network error/retry states are covered.
  - [x] Sign-in guard and existing auth/profile, deep-link, playback, and checkout tests continue to pass.
  - [x] `dart analyze --fatal-infos` and the full Mobile Flutter suite pass.
- **Demo (integration tasks only):** N/A
- **Assumptions & limitations:** Theme surface mode supports `light` and `dark`; unknown values fall back to the dark Flutter token theme. External URI actions are ignored because this task adds no URL launcher. Per-title artwork remains unavailable in the frozen DTO and is tracked separately in proposed CR-021. PR #20 has the same unrelated workspace and dependency-audit failures seen on baseline; strict spec checks pass. First independent review requested clearing prior page data and testing retry after a custom-page failure; both are implemented and second review is pending.
- **Spec impact:** none; no contract change.
