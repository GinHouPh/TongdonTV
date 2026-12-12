---
task: TASK-006
session: cx-20261212-031500
completed_at: 2026-12-12T08:27:48Z
pr: agent/cx-20261212-031500
---

### Verification Evidence: TASK-006
- **Files created:** `packages/shared/api_contracts/openapi.json`, `applications/backend/api/drizzle.config.ts`, `applications/backend/api/migrations/20261212040000_baseline.sql`, `applications/backend/api/migrations/20261212040000_baseline.down.sql`, `applications/backend/api/migrations/meta/_journal.json`, `applications/backend/api/src/db/rollback.ts`, `applications/backend/api/src/db/openapi.test.ts`
- **Files modified (within scope):** `applications/backend/api/package.json`, `applications/backend/api/src/db/migrations.integration.test.ts`, `pnpm-lock.yaml` (implicit workspace-manifest allowance), `pnpm-workspace.yaml`
- **Files modified outside scope:** NONE; `specs.sh scope TASK-006 origin/agent/codex-cr-003` returned `scope OK`. Own coordination message/session and this evidence file are permitted protocol files.
- **Tests seen failing first:** `applications/backend/api/src/db/openapi.test.ts::OpenAPI contract` and `applications/backend/api/src/db/migrations.integration.test.ts::baseline PostgreSQL migration` failed for missing contract/migration files in tests-first commit `ca93975`.
- **Commands run:**
  - `pnpm install --frozen-lockfile` -> passed after approved esbuild build permission.
  - `pnpm -r build` -> passed.
  - `pnpm -r lint` -> passed.
  - `pnpm -r typecheck` -> passed.
  - `pnpm -r test` -> passed; 16 tests across API, services, and design tokens.
  - `pnpm --filter @tongdontv/api test:integration` -> passed; 3 integration tests across API readiness and database migration suites.
  - `pnpm --filter @tongdontv/api db:migrate` and `db:rollback` -> passed against local `task006_test`; migration created 27 tables, rollback left zero public tables and zero migration records.
  - `specs.sh scope TASK-006 origin/agent/codex-cr-003` -> `scope OK`.
- **Rules & invariants:** Migration uses sentinel tenant IDs for top-level aggregates, partial uniqueness for active tenant emails, uniqueness for provider event IDs, and revokes PUBLIC UPDATE/DELETE on append-only audit events.
- **Acceptance criteria:**
  - [x] OpenAPI JSON covers all 36 contracted paths and methods with unique operation IDs; verified by `openapi.test.ts`.
  - [x] PostgreSQL baseline applies and rolls back cleanly on a dedicated database; verified by migration integration test and CLI smoke run.
- **Demo (integration task):** `pnpm --filter @tongdontv/api test:integration` passed against local PostgreSQL 16 and Redis 7.
- **Assumptions & limitations:** Integration database must be disposable and named for TASK-006; rollback command is restricted to local PostgreSQL.
- **Spec impact:** Approved change requests CR-002 and CR-003.
- **Review:** Pending; TASK-006 must not be marked done until reviewer approval and evidence is merged to main.
