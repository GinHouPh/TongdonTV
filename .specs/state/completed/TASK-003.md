---
task: TASK-003
session: ag-20261211-213743
completed_at: 2026-12-12T02:42:00Z
pr: branch agent/ag-20261211-213743
---

### Verification Evidence: TASK-003
- **Files created:**
  - `applications/backend/services/package.json`, `applications/backend/services/tsconfig.json`, `applications/backend/services/core/index.ts`, `applications/backend/services/core/logger.ts`, `applications/backend/services/core/postgres.ts`, `applications/backend/services/core/redis.ts`, `applications/backend/services/core/logger.test.ts`, `applications/backend/services/core/eslint.config.mjs`, `applications/backend/services/core/tsconfig.typecheck.json`, `applications/backend/services/core/vitest.config.ts`
  - `applications/backend/api/package.json`, `applications/backend/api/tsconfig.json`, `applications/backend/api/src/app.ts`, `applications/backend/api/src/server.ts`, `applications/backend/api/src/core/config.ts`, `applications/backend/api/src/core/errors.ts`, `applications/backend/api/src/core/health.router.ts`, `applications/backend/api/src/core/metrics.ts`, `applications/backend/api/src/core/module_registry.ts`, `applications/backend/api/src/core/core.test.ts`, `applications/backend/api/src/core/health.integration.test.ts`, `applications/backend/api/src/core/eslint.config.mjs`, `applications/backend/api/src/core/tsconfig.typecheck.json`, `applications/backend/api/src/core/vitest.config.ts`
- **Files modified (within scope):** none (greenfield backend packages)
- **Files modified outside scope:** `pnpm-lock.yaml` (updated lockfile for `@tongdontv/services` and `@tongdontv/api` dependencies so `pnpm install --frozen-lockfile` passes; pending `CR-001` / integrator decision)
- **Tests seen failing first:**
  - `applications/backend/services/core/logger.test.ts` (`TEST_EXIT=1`, `Cannot find module './logger.js'`, commit `c14d067`)
  - `applications/backend/api/src/core/core.test.ts` (`API_UNIT_EXIT=1`, `Cannot find module '../app.js'`, commit `c14d067`)
  - `applications/backend/api/src/core/health.integration.test.ts` (`API_INT_EXIT=1`, `Cannot find package '@tongdontv/services/core'`, commit `c14d067`)
- **Commands run:**
  - `pnpm install --frozen-lockfile` → exited `0` (verified deterministic lockfile)
  - `pnpm -r typecheck` (verified on clean checkout with `dist/` removed before `build`) → exited `0` (`tsc --noEmit` across `@tongdontv/services` and `@tongdontv/api`)
  - `pnpm -r build` → exited `0` (`tsc -p tsconfig.json` across `@tongdontv/services` and `@tongdontv/api`)
  - `pnpm -r lint` → exited `0` (`eslint` across `services/core` and `api/src`)
  - `pnpm test` → exited `0` (`foundation.test.mjs`: `5 passed, 0 failed`; `services/core/logger.test.ts`: `2 passed, 0 failed`; `api/src/core/core.test.ts`: `9 passed, 0 failed`)
  - `pnpm --filter @tongdontv/api test:integration` (against Docker `postgres:16-alpine` on `POSTGRES_HOST_PORT=15432` and `redis:7-alpine` on `REDIS_HOST_PORT=16379`) → exited `0` (`api/src/core/health.integration.test.ts`: `2 passed, 0 failed`)
  - `pnpm run scan:secrets` → exited `0` (`scan:secrets OK (0 findings)`)
  - `pnpm run scan:cleanroom` → exited `0` (`scan:cleanroom OK (0 DR-006 violations)`)
  - `pnpm audit --prod --audit-level=high` → exited `0` (`No known vulnerabilities found`)
- **Rules & invariants:**
  - `DR-005` verified by `services/core/logger.test.ts` (strips `authorization`, `cookie`, `password`, `token`, `secret`, `streamUrl`, and scrubs `postgresql://`/`redis://` credentials + signed URL query params across message, `Error`, `Error.cause`, and custom error properties) and `api/src/core/core.test.ts` + `health.integration.test.ts` (`503 ERR_PROVIDER_UNAVAILABLE` never leaks DB/Redis connection strings in HTTP response or logs).
  - `DR-006` verified by `eslint.config.mjs` `no-restricted-imports` + `pnpm run scan:cleanroom`.
- **Acceptance criteria (`CAP-001`, `US-001`):**
  - [x] `GET /health/live` returns `200` `{ status: "ok", timestamp }` and propagates/generates `x-request-id` (`core.test.ts`).
  - [x] `GET /health/ready` returns `200` `{ status: "ready", checks: { postgres: "up", redis: "up" } }` against live PostgreSQL 16 + Redis 7 (`health.integration.test.ts`).
  - [x] Negative: `GET /health/ready` returns `503` redacted `ERR_PROVIDER_UNAVAILABLE` envelope with zero credentials when PostgreSQL or Redis is unreachable (`core.test.ts`, `health.integration.test.ts`).
  - [x] Edge: `loadConfig` fails immediately with `ConfigValidationError` naming missing/invalid env keys without echoing secrets (`core.test.ts`).
  - [x] `GET /metrics` exposes Prometheus baseline (`http_requests_total`, `http_request_duration_seconds`, `playback_authorize_total`, `ffmpeg_queue_depth`, `ffmpeg_queue_failures_total`, `redis_fallback_total`) with bounded `"unmatched"` label fallback (`core.test.ts`), and `discoverAndRegisterModules` mounts domain routers under `/api/v1` without editing `app.ts` (`core.test.ts`).
- **Demo (integration tasks only):** N/A (`S-000` demo runs in `TASK-005`)
- **Assumptions & limitations:**
  - Host ports `5432` and `6379` were bound by pre-existing host services, so local integration verification ran Docker Compose `postgres` on `POSTGRES_HOST_PORT=15432` and `redis` on `REDIS_HOST_PORT=16379` while keeping default test ports at `5432`/`6379`.
  - Root `pnpm-lock.yaml` was updated alongside `package.json` manifests so `pnpm install --frozen-lockfile` remains valid for downstream tasks and CI.
- **Spec impact:** Proposed `CR-001` (see `ag-20261211-213743#MSG-004`): `pnpm-lock.yaml` is owned by `infrastructure` (`module_map.md`), not listed in `TASK-003` `INCLUDED` (`execution/tasks.md`).
