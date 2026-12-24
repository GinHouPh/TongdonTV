# Completion Evidence — TASK-116

- **Change Request:** CR-047
- **Branch / Worktree:** `feat/tv-seasons-episodes` (`D:\PROJECTS\wt-tv-seasons-episodes`)
- **Changes:**
  - Added forward migration `applications/backend/api/migrations/20261224000000_tv_season_episode_numbers.sql` and down migration `.down.sql` (`season_number`, `episode_number`, and parent-scoped indexes).
  - Updated `packages/shared/api_contracts/openapi.json` with `seasonNumber`, `episodeNumber`, `GET /api/v1/admin/titles/{id}/hierarchy`, `includeSeasonsAndEpisodes` on metadata import, and `seasons` on `TitleDetail`.
- **Verification:** `node --test packages/shared/api_contracts/openapi.test.mjs` passed (1/1).
