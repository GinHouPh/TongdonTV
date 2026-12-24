# Completion Evidence — TASK-118

- **Change Request:** CR-047
- **Branch / Worktree:** `feat/tv-seasons-episodes` (`D:\PROJECTS\wt-tv-seasons-episodes`)
- **Changes:**
  - Added `seasonNumber`, `episodeNumber`, `TitleSeasonHierarchyDto`, `TitleHierarchyDto`, `seasons` on `TitleDetailDto`, and `includeSeasonsAndEpisodes` / `importedSeasons` / `importedEpisodes` in `packages/react/shared_models/src/index.ts`.
  - Added `adminGetTitleHierarchy(id)` and CSV `parentSlug`/`seasonNumber`/`episodeNumber` support in `packages/react/api_client/src/index.ts`.
- **Verification:** `pnpm --filter @tongdontv/react-shared-models build`, `pnpm --filter @tongdontv/react-api-client build`, and `pnpm --filter @tongdontv/react-api-client test` (9/9 passed).
