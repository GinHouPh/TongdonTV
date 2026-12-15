---
task: TASK-073
session: cx-20261216-024803
completed_at: 2026-12-15T21:40:00Z
pr: https://github.com/GinHouPh/TongdonTV/pull/17
---

### Verification Evidence: TASK-073
- **Files created:** NONE
- **Files modified (within scope):** `packages/flutter/networking/lib/src/api_client.dart`, `packages/flutter/networking/lib/src/models.dart`, `packages/flutter/networking/test/api_client_test.dart`
- **Files modified outside scope:** NONE; session and message stream are permitted coordination files. The repository `specs.sh scope TASK-073` helper currently reports the allowed test path as out of scope because its parsed INCLUDED glob retains a CRLF carriage return. A direct changed-path check confirms all code/test files are under `packages/flutter/networking/**`.
- **Tests seen failing first:** Bootstrap tests in `api_client_test.dart` failed before implementation because `TongdonDioClient.getExperienceBootstrap` did not exist; test-first commit `68db377`.
- **Commands run:**
  - `flutter test --no-pub` in `packages/flutter/networking` → 6 passed, 0 failed (full package test suite).
  - `dart analyze --fatal-infos` in `packages/flutter/networking` → no issues found.
  - `git diff --check origin/main...HEAD` → passed.
  - Desktop networking consumer check → no Desktop-specific command is defined in `implementation/infrastructure.md`; not run.
- **Rules & invariants:** `DR-002` backend remains authoritative for publication/territory filtering; this client only decodes the returned bootstrap payload and does not grant playback access. `DR-006` implementation uses typed JSON models and imports no `design-evidence/` content.
- **Acceptance criteria:**
  - [x] `US-008`: typed bootstrap decoding preserves page metadata, ordered sections and title bindings, hierarchical navigation, header, theme, popups, and footer; covered by `api_client_test.dart` bootstrap model tests.
  - [x] Twelve Admin widget discriminators are preserved, and unknown future values remain decodable for client fallback handling.
  - [x] Optional bootstrap fields, malformed required fields, and URL-encoded `platform`, `pageSlug`, and `profileId` are covered by tests.
- **Demo (integration tasks only):** N/A
- **Assumptions & limitations:** Desktop-specific consumer checks are not declared in the infrastructure command table. The remote workspace CI did not reach full build/test stages because the existing E2E TypeScript import errors stopped the typecheck job. Coverage was not measured; this task's targeted Flutter suite is complete. Scope helper false-positive is described above.
- **Spec impact:** none