---
task: TASK-016
session: ag-20261212-180000
completed_at: 2026-12-12T18:36:30Z
pr: branch main
---

### Verification Evidence: TASK-016
- **Files created:**
  - `applications/backend/services/streaming/{index.ts,provider_adapter.ts}`
  - `applications/backend/api/src/modules/playback/{playback.schema.ts,playback.repository.ts,playback.service.ts,playback.controller.ts,playback.router.ts,playback.integration.test.ts}`
- **Files modified (within scope):**
  - `applications/backend/services/streaming/streaming.test.ts`, `applications/backend/api/src/modules/playback/playback.test.ts` (tests committed first in `2724cce`)
- **Files modified outside scope:** NONE (session/message/evidence files are implicit allowed paths)
- **Tests seen failing first:**
  - `applications/backend/services/streaming/streaming.test.ts`, `applications/backend/api/src/modules/playback/playback.test.ts` (commit `2724cce`)
- **Commands run:**
  - `pnpm -r typecheck` → exited `0` across all 10 workspace packages
  - `pnpm -r lint` → exited `0` across all workspace packages
  - `pnpm -r build` → exited `0` across all workspace packages
  - `pnpm --filter @tongdontv/services --filter @tongdontv/api test` → `services` `5 files / 16 tests passed`, `api` unit `6 files / 16 tests passed`
  - `pnpm --filter @tongdontv/api test:integration` (with Docker PG16 `:15432` & Redis7 `:16379`) → `6 files passed / 7 tests passed`
- **Rules & invariants:**
  - `DR-001` allow/deny rules enforced server-side (`POST /api/v1/playback/authorize`): missing entitlement (`403`), territory blocked (`403`), maturity exceeded (`403`), device revoked (`403`), concurrency exceeded (`403`).
  - `ARCH-20` degraded fallback: `RedisConcurrencyLeaseStore` falls back gracefully to PostgreSQL `playback_sessions` active-stream counting when Redis errors/unavailable.
  - `DR-001` preview exception + `DR-004` audit: `POST /api/v1/admin/titles/:id/preview-playback` caps grants at `<= 5 min` (`300 s`) and records `audit_events` (`cms.title.preview_playback`).
  - `DR-005` log redaction: verified emitted logs contain zero signed stream URLs or `token=` query values.
  - `WF-002` `30 s` heartbeat interval, `90 s` lease renewal, `POST /api/v1/playback/stop`, and `GET /api/v1/me/continue-watching` maturity-filtered resume points verified.
- **Acceptance criteria (`CAP-004`, `CAP-011`, `US-006`, `DR-001`, `DR-005`):**
  - [x] `StreamingProviderAdapter` (`MediaMtxStreamingAdapter` + `CloudStubStreamingAdapter` per `SPK-003`), playback authorization engine, Redis concurrency + PG fallback, admin preview audit, heartbeat/stop, and continue watching verified.
- **Demo (integration tasks only):**
  - Verified in `playback.integration.test.ts` against PostgreSQL 16 + Redis 7: authorize session -> second device denied at concurrency `1` -> heartbeat saves watch progress (`120 s`) -> `GET /api/v1/me/continue-watching` -> stop -> admin preview creates `audit_events` row.
- **Assumptions & limitations:**
  - MediaMTX / Cloud CDN URLs use local sandbox signing configuration (`MEDIAMTX_HLS_URL`, `STREAM_SIGNING_SECRET`) until deployment secret binding.
- **Spec impact:** none
