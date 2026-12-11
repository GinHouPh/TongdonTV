---
task: TASK-002
session: ag-20261211-214352
completed_at: 2026-12-11T21:48:00Z
pr: branch agent/ag-20261211-214352
---

### Verification Evidence: TASK-002
- **Files created:** `.github/workflows/ci.yml`, `.github/workflows/security.yml`
- **Files modified (within scope):** none
- **Files modified outside scope:** NONE (`.specs/coordination/sessions/ag-20261211-214352.md`, `.specs/coordination/messages/ag-20261211-214352.messages.md`, `.specs/state/completed/TASK-002.md` are implicit allowed paths)
- **Tests seen failing first:** Scratch validation suite (`verify_task002.mjs`: `3 failed, 0 passed`, `TEST_EXIT=1`) prior to authoring `.github/workflows/ci.yml` and `.github/workflows/security.yml`.
- **Commands run:**
  - `node --test .../scratch/verify_task002.mjs` (PyYAML parse + step/permission assertions + MIT/`(MIT OR Apache-2.0)` pass / `GPL-3.0` & `BUSL-1.1` fail tests) → `4 passed, 0 failed`
  - `bash .specs/tools/specs.sh check --strict` → `0 failure(s), 0 warning(s)`
  - `bash .specs/tools/specs.sh scope TASK-002 origin/main` → `scope OK`
  - `pnpm install --frozen-lockfile` → exit `0`
  - `pnpm run lint`, `pnpm run typecheck`, `pnpm run build`, `pnpm run test` → exit `0` (`foundation.test.mjs`: `5 passed, 0 failed`)
  - `pnpm run scan:secrets`, `pnpm run scan:cleanroom`, `pnpm audit --prod --audit-level=high`, `docker compose config --quiet` → exit `0`
  - Negative gate check (`__ci_neg_test.tmp` with PEM private key + `design-evidence/home.html` ref, deleted after test) → `scan:secrets` exit `1`, `scan:cleanroom` exit `1`; clean state restored exit `0`.
- **Rules & invariants:** `DR-006` enforced via `scan:cleanroom` in `security.yml`; `DR-005` enforced via `scan:secrets` and `permissions: contents: read`; `A-006` enforced via explicit MIT-compatible SPDX production license allowlist check.
- **Acceptance criteria (`US-001` CI portion):**
  - [x] Deterministic `pnpm install --frozen-lockfile`, lint, typecheck, build, test, Docker Compose validation, and `specs.sh check --strict` configured in `.github/workflows/ci.yml`.
  - [x] Secret scan, `design-evidence/` clean-room scan, dependency vulnerability audit, and MIT-compatible license check configured in `.github/workflows/security.yml`; existing `.github/workflows/specs-check.yml` preserved untouched.
- **Demo (integration tasks only):** N/A
- **Assumptions & limitations:** `gh` CLI is not installed on this local host, so live GitHub Actions runner execution happens on GitHub when pushed/opened as a PR; YAML parsing, positive CI commands, and deliberate failure gates were verified locally.
- **Spec impact:** none
