# Completion Evidence — TASK-117

- **Change Request:** CR-047
- **Branch / Worktree:** `feat/tv-seasons-episodes` (`D:\PROJECTS\wt-tv-seasons-episodes`)
- **Changes:**
  - Added `mapTmdbSeasonDetailToDraft` and `mapOmdbSeasonDetailToDraft` in `applications/backend/services/content/metadata-import.ts`.
  - Extended `MetadataImportClient.getDraft` in `applications/backend/api/src/modules/content/metadata-import.client.ts` to recursively fetch TMDb `/tv/{id}/season/{n}` and OMDb `&Season={n}` payloads.
  - Updated `content.schema.ts`, `content.repository.ts`, `content.service.ts`, `content.controller.ts`, and `content.router.ts` with `seasonNumber`/`episodeNumber`, parent-type validation, `GET /api/v1/admin/titles/:id/hierarchy`, recursive TV import, CSV `parentSlug`, and `getCatalogTitle` nested `seasons`.
- **Verification:**
  - `pnpm --filter @tongdontv/services test`: 5 files, 24 tests passed.
  - `pnpm --filter @tongdontv/api exec vitest run --config src/core/vitest.config.ts src/modules/content/tv-hierarchy.test.ts`: 3/3 passed.
