---
task: TASK-073
session: cx-20261216-024803
completed_at: 2026-12-15T21:46:00Z
pr: https://github.com/GinHouPh/TongdonTV/pull/17
---

### Verification Evidence: TASK-073
- **Files created:** NONE
- **Files modified (within scope):** `packages/flutter/networking/lib/src/api_client.dart`, `packages/flutter/networking/lib/src/models.dart`, `packages/flutter/networking/test/api_client_test.dart`
- **Files modified outside scope:** NONE; session, message stream, and this evidence file are permitted coordination files. The repository `specs.sh scope TASK-073` helper falsely flags the allowed networking test path because its parsed INCLUDED glob retains a CRLF carriage return. A direct changed-path audit confirms all code/test files are under `packages/flutter/networking/**`.
- **Tests seen failing first:** Bootstrap tests in `api_client_test.dart` failed before implementation because `TongdonDioClient.getExperienceBootstrap` did not exist; test-first commit `68db377`.
- **Commands run:**
  - `flutter test --no-pub` in `packages/flutter/networking` → 6 passed, 0 failed (full package test suite).
  - `dart analyze --fatal-infos` in `packages/flutter/networking` → no issues found.
  - `git diff --check origin/main...HEAD` → passed.
  - GitHub `Specs Strict Check & Docker Compose Validation` → passed; `specs` → passed.
  - GitHub workspace CI → failed at E2E TypeScript imports for `@tongdontv/services/core`, `identity`, and `commerce`; these are existing main-branch failures and no TypeScript files changed here.
  - GitHub production dependency audit → failed on four existing PostCSS vulnerabilities (2 moderate, 2 high); this task does not modify dependency manifests or lockfiles.
  - Desktop networking consumer check → no Desktop-specific command is defined in `implementation/infrastructure.md`; not run.
- **Rules & invariants:** `DR-002` backend remains authoritative for publication/territory filtering; this client only decodes the returned bootstrap payload and does not grant playback access. `DR-006` implementation uses typed JSON models and imports no `design-evidence/` content.
- **Acceptance criteria:**
  - [x] `US-008`: typed bootstrap decoding preserves page metadata, Admin section order and title bindings, hierarchical navigation, header, theme, popups, and footer; covered by `api_client_test.dart` bootstrap model tests.
  - [x] Twelve Admin widget discriminators are preserved, and unknown future values remain decodable for client fallback handling.
  - [x] Optional bootstrap fields, malformed required fields, and URL-encoded `platform`, `pageSlug`, and `profileId` are covered by tests.
- **Demo (integration tasks only):** N/A
- **Assumptions & limitations:** Desktop-specific consumer checks are not declared in the infrastructure command table. Remote workspace CI stopped at existing E2E TypeScript import errors before full build/test stages. Coverage was not measured; the targeted Flutter suite is complete. Scope helper false-positive is described above.
- **Spec impact:** none