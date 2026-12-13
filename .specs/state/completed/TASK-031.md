---
task: TASK-031
session: ag-20261213-101500
completed_at: 2026-12-13T04:51:00Z
pr: branch agent/ag-20261213-101500
---

### Verification Evidence: TASK-031
- **Files created:**
  - `applications/backend/api/src/modules/identity/admin-ops.test.ts` (committed failing-first in `ec91e13`)
  - `applications/backend/api/src/modules/identity/admin-ops.integration.test.ts` (committed failing-first in `ec91e13`)
- **Files modified (within scope):**
  - `applications/backend/api/src/modules/identity/{identity.repository.ts,identity.service.ts,identity.controller.ts,identity.router.ts}`
  - `applications/backend/api/src/modules/content/{content.repository.ts,content.service.ts,content.controller.ts,content.router.ts}`
  - `applications/backend/api/src/modules/media/{media.schema.ts,media.repository.ts,media.service.ts,media.controller.ts,media.router.ts}`
  - `applications/backend/api/src/modules/commerce/{commerce.schema.ts,commerce.repository.ts,commerce.service.ts,commerce.controller.ts,commerce.router.ts}`
- **Files modified outside scope:** NONE
- **Tests seen failing first:**
  - `applications/backend/api/src/modules/identity/admin-ops.test.ts` (failed `404` vs `403` on `/api/v1/admin/providers`, commit `ec91e13`)
- **Commands run:**
  - `pnpm --filter @tongdontv/api typecheck` → exited `0`
  - `pnpm --filter @tongdontv/api lint` → exited `0`
  - `pnpm --filter @tongdontv/api build` → exited `0`
  - `pnpm --filter @tongdontv/api test` → `7 passed (7)` files, `17 passed (17)` tests
  - `vitest run --config src/core/vitest.config.ts` across `health`, `identity`, `admin-ops`, `content`, `commerce`, `playback` integration suites against Docker PG16 (`:15432`) & Redis7 (`:16379`) → `6 passed (6)` files, `7 passed (7)` tests
- **Rules & invariants:**
  - `module_map.md`: Zero cross-module repository imports; `identity`, `content`, `media`, `commerce` each serve their owned domain tables.
  - `DR-004` & `DR-005`: Role-scoped RBAC (`403 ERR_FORBIDDEN`), audited `media.job.retry`, and decrypted+masked (`••••`) `GET /api/v1/admin/providers` responses verified in both unit and PG16 integration suites.
- **Acceptance criteria (`CAP-002`, `CAP-003`, `CAP-005`, `CR-006`):**
  - [x] All 7 new operational endpoints (`GET /admin/providers`, `GET /admin/users/:id`, `GET /admin/users/:id/billing`, `GET /admin/commerce/summary`, `GET /admin/jobs`, `POST /admin/jobs/:id/retry`, `GET /admin/titles/summary`) pass unit and PG16 integration checks.
- **Demo (integration tasks only):** N/A
- **Assumptions & limitations:** `migrations.integration.test.ts` requires a `DATABASE_URL` pointing to a disposable `/task006` database (migrations untouched by `TASK-031`).
- **Spec impact:** implements `CR-006`
