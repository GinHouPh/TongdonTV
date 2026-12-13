---
task: TASK-030
session: ag-20261213-101200
completed_at: 2026-12-13T04:45:00Z
pr: branch agent/ag-20261213-101200
---

### Verification Evidence: TASK-030
- **Files created:**
  - `packages/shared/api_contracts/openapi.test.mjs` (committed failing-first in `46fbbdd`)
- **Files modified (within scope):**
  - `packages/shared/api_contracts/openapi.json`
- **Files modified outside scope:** NONE
- **Tests seen failing first:**
  - `packages/shared/api_contracts/openapi.test.mjs` (failed `Missing OpenAPI path /api/v1/admin/titles/summary`, commit `46fbbdd`)
- **Commands run:**
  - `node --test packages/shared/api_contracts/openapi.test.mjs` → `1 passed, 0 failed`
  - `pnpm --filter @tongdontv/api test src/db/openapi.test.ts` → `1 passed (1)`
- **Rules & invariants:**
  - `CR-006`: Added OpenAPI 3 paths and schemas for `POST /api/v1/admin/titles/{id}/territories`, `GET /api/v1/admin/titles/summary`, `GET /api/v1/admin/jobs`, `POST /api/v1/admin/jobs/{id}/retry`, `GET /api/v1/admin/users/{id}`, `GET /api/v1/admin/users/{id}/billing`, `GET /api/v1/admin/commerce/summary`, and `GET /api/v1/admin/providers` (`DR-005` secret masking noted).
- **Acceptance criteria (`CAP-002`, `CAP-003`, `CAP-005`):**
  - [x] `openapi.json` covers all 8 `CR-006` Admin operational endpoints with valid schema refs and passes both contract suites.
- **Demo (integration tasks only):** N/A
- **Assumptions & limitations:** none
- **Spec impact:** implements `CR-006`
