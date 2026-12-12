---
task: TASK-014
session: ag-20261212-180000
completed_at: 2026-12-12T18:30:00Z
pr: branch main
---

### Verification Evidence: TASK-014
- **Files created:**
  - `applications/backend/services/content/{index.ts,editorial.ts,s3_presigner.ts}`
  - `applications/backend/workers/{package.json,tsconfig.json,media/{index.ts,packager.ts,transcode_worker.ts,eslint.config.mjs,tsconfig.typecheck.json,vitest.config.ts}}`
  - `applications/backend/api/src/modules/media/{media.schema.ts,media.repository.ts,media.service.ts,media.controller.ts,media.router.ts}`
  - `applications/backend/api/src/modules/content/{content.schema.ts,content.repository.ts,content.service.ts,content.controller.ts,content.router.ts,content.integration.test.ts}`
- **Files modified (within scope + `CR-001`):**
  - `pnpm-lock.yaml` (`CR-001` due to `applications/backend/workers/package.json`)
  - `applications/backend/services/content/content.test.ts`, `applications/backend/workers/media/transcode_worker.test.ts`, `applications/backend/api/src/modules/content/content.test.ts` (tests committed first in `c6980b4`)
- **Files modified outside scope:** NONE (session/message/evidence files are implicit allowed paths)
- **Tests seen failing first:**
  - `applications/backend/services/content/content.test.ts`, `applications/backend/workers/media/transcode_worker.test.ts`, `applications/backend/api/src/modules/content/content.test.ts` (commit `c6980b4`)
- **Commands run:**
  - `pnpm install --frozen-lockfile` → exited `0`
  - `pnpm -r typecheck` → exited `0` across all 10 workspace packages
  - `pnpm -r lint` → exited `0` across all workspace packages
  - `pnpm -r build` → exited `0` across all workspace packages
  - `pnpm --filter @tongdontv/services --filter @tongdontv/workers --filter @tongdontv/api test` → `services` `12 passed`, `workers` `1 passed`, `api` unit `14 passed`
  - `pnpm --filter @tongdontv/api test:integration` (with Docker PostgreSQL 16 `:15432` and Redis 7 `:16379`) → `4 files passed, 5 tests passed`
- **Rules & invariants:**
  - `WF-001` enforces `draft -> review -> approved/scheduled/published -> archived`; direct `draft -> published` rejected (`400`), `content_editor` blocked from publishing (`403`), and server publish blockers reject missing ready video source, artwork, or active territory right (`400 ERR_PUBLISH_BLOCKED`).
  - `DR-002` filters `/api/v1/experience/home`, `/api/v1/catalog/titles`, and `/api/v1/catalog/search` by `editorial_status = 'published'`, active `publish_at`, active territory right (`country_code`), and profile `maturity_rating`.
  - Worker `processTranscodeJob` deduplicates duplicate `idempotency_key` runs against PostgreSQL/in-memory state and writes HLS `.m3u8` + DASH `.mpd` manifests.
- **Acceptance criteria (`CAP-003`, `CAP-011`, `US-004`, `US-005`, `DR-002`, `DR-004`):**
  - [x] Title creation/update with optimistic locking (`409` on stale version), AWS SigV4 upload URL issuance, Redis queue + FFmpeg/packager adapter worker, territory rights, editorial transitions, and homepage experience verified end-to-end.
- **Demo (integration tasks only):**
  - Verified in `content.integration.test.ts`: Title `horizon-zero-dawn` created -> upload URL + Redis stream enqueue -> worker completion -> publish blocker check -> US territory right -> published -> visible for `US` and filtered for `JP`.
- **Assumptions & limitations:**
  - Host Windows environment does not have native `ffmpeg` binary installed on PATH; `CliFfmpegPackagerAdapter` targets `ffmpeg` runtime in container/Linux worker deployments while `DeterministicTestPackagerAdapter` verifies manifest emission and idempotent `transcode_jobs` tracking locally.
  - Redis Streams adapter (`RedisMediaQueueAdapter`) replaces external `bullmq` package so `pnpm install --frozen-lockfile` succeeds without triggering unapproved native `msgpackr-extract` build scripts.
- **Spec impact:** none
