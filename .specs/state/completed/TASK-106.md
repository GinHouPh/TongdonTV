---
task: TASK-106
session: 2026-12-22-live-tv-guide
completed_at: 2026-12-22T00:00:00Z
pr: pending
---

# TASK-106 Verification Evidence - CR-040

## Delivered
- Schema/migration: additive `live_tv_programmes` table (`id`, `tenant_id`, `channel_title_id -> titles(id) ON DELETE CASCADE`, `title`, `description`, `episode`, `starts_at`, `ends_at`, `is_movie`, timestamps, `CHECK (ends_at > starts_at)`) plus indexes `(channel_title_id, starts_at, ends_at)` and `(starts_at, ends_at)`. Files `applications/backend/api/migrations/20261222000000_live_tv_schedule.sql` and `.down.sql`. Drizzle journal intentionally untouched.
- Repository: `ContentRepository` gains `listPublishedLiveTvSchedule`, `listLiveTvProgrammes`, `replaceLiveTvProgrammes` with in-memory and PostgreSQL implementations; deleting a title removes its programmes (in-memory explicit delete, Postgres FK cascade/explicit delete).
- Public API: `GET /api/v1/live-tv/schedule?from=&to=&channel=`. Defaults `from=now-2h`, `to=now+26h`; `from >= to` -> `400 ERR_VALIDATION`. DR-002 filters published + publish_at-due + territory-right-visible `live_tv` channels (country via `x-country-code`, default `US`) with at least one programme overlapping `[from, to)`, ordered by channel number then name. Returns `{ data: LiveTvChannel[], window: { from, to } }`; `category` = first genre or `Live`; `artworkUrl` = backdrop ?? thumbnail ?? poster; programmes ordered by start.
- Admin API (EDITOR_ROLES): `GET /api/v1/admin/live-tv/schedule?channelId=` returns channel metadata + all programmes (`404` missing, `400` non-`live_tv`); `PUT /api/v1/admin/live-tv/schedule` replaces a channel's programmes (max 500, each `start < end`), writes success audit `cms.live_tv.schedule.replace` with targetType `live_tv_channel` and redacted `{ programmeCount }` (DR-004), and returns the saved schedule.
- Contracts: `packages/shared/api_contracts/openapi.json` (paths + `LiveTvScheduleReplace`, `LiveTvProgrammeInput`, `LiveTvProgramme`, `LiveTvChannel`, `LiveTvScheduleResponse`, `AdminLiveTvSchedule`, `AdminLiveTvScheduleEnvelope`); `.specs/contracts/api_contracts.md` and `.specs/contracts/database_schema.md` updated.
- Networking: `LiveTvProgrammeDto`, `LiveTvChannelDto`, `LiveTvScheduleDto` and `TongdonDioClient.getLiveTvSchedule({from, to, channel})` with UTC ISO query values.
- Desktop: `desktopLiveChannelsFromSchedule` maps fetched channels into `DesktopLiveChannel` (category artwork mapped onto bundled clean-room banners via `desktopLiveHeroArtworkForCategory`, deterministic bundled stills for programmes, invalid/empty channels skipped). `buildDesktopLiveTvGuideChannels` accepts optional fetched `available` channels; explicit bindings match by id/slug/name and unmatched explicit bindings are skipped for fetched data. `desktop_app.dart` fetches the schedule when the page is the built-in Live TV template or contains `live_tv_guide`, uses fetched channels when non-empty, and falls back to the bundled mock when the request fails or yields no scheduled channels. Fixed renderer structure untouched.

## Tests added
- `applications/backend/api/src/modules/content/content.test.ts`: CR-040 round-trip/replacement, public window/channel filtering, DR-002 visibility (draft, future publish, territory, non-`live_tv`), `from >= to` / `start >= end` / non-`live_tv` validation, role denial and success audit redaction (plus delete cascade).
- `packages/flutter/networking/test/api_client_test.dart`: schedule query encoding (`from`/`to`/`channel`) and DTO parsing incl. empty schedule.
- `applications/flutter/desktop/test/desktop_live_tv_test.dart`: fetched schedule mapping (fields, sorting, movie episode null, bundled stills, skipped empty/invalid channels), category hero artwork mapping, guide filters/bindings over fetched channels with unmatched bindings skipped, `DesktopLiveTvPage` rendered with fetched schedule override.
- `applications/flutter/desktop/test/desktop_experience_test.dart`: stub serves `/api/v1/live-tv/schedule`; built-in Live TV page renders published schedule instead of mock, `live_tv_guide` bindings resolve against published channels, and failed schedule falls back to bundled mock.

## Verification
- Tests were added alongside the implementation in an uncommitted working tree; they were not observed failing on a parent commit first.
- `flutter analyze` (`applications/flutter/desktop`): No issues found.
- `flutter test` (`applications/flutter/desktop`): 102 passed, 0 failed.
- `flutter test` (`packages/flutter/networking`): 7 passed, 0 failed.
- `pnpm --filter @tongdontv/api test`: 14 files, 59 passed, 0 failed.
- `pnpm --filter @tongdontv/api typecheck`: passed.
- `pnpm --filter @tongdontv/api build`: passed (used to serve the new route from the local dist bundle).
- OpenAPI validity: `openapi.test.ts` passes within the API suite.
- `bash .specs/tools/specs.sh check`: `check complete (profile: Deep): 0 failure(s), 0 warning(s)` (info only: 16 spec files still carry the template date placeholder, pre-existing).

## Local migration and live demo
- Applied `20261222000000_live_tv_schedule.sql` to Docker container `tongdontv-postgres` (host port `15432`) via `psql -v ON_ERROR_STOP=1`; verified `live_tv_programmes` exists.
- Seeded local demo data directly into the developer database (not a migration, consistent with TASK-090/091): published `live_tv` titles `tongdon-news` (#2, News), `tongdon-cinema` (#3, Movies/Drama, movie slots) and `tongdon-family` (#4, Kids/Family), US territory rights, and 28/15/28 hourly/2-hourly programme slots spanning `now-3h`/`now-4h` to `now+24h`.
- Rebuilt API and restarted local server against the Docker Postgres (`DATABASE_URL` port `15432`). Live checks:
  - `GET http://127.0.0.1:4000/api/v1/live-tv/schedule` -> `200`, window `now-2h..now+26h`, channels ordered `tongdon-news` (#2), `tongdon-cinema` (#3), `tongdon-family` (#4) with overlapping programmes (27/14/27).
  - `?channel=tongdon-cinema` -> 1 channel.
  - `from >= to` -> `400 ERR_VALIDATION` "Schedule window requires from before to".
  - `GET /api/v1/admin/live-tv/schedule` without auth -> `401`.

## Rules & invariants
- `DR-002` verified by `content.test.ts` CR-040 public schedule visibility tests.
- `DR-004` verified by `content.test.ts` CR-040 role-denial and redacted success-audit tests.
- Contract additive only; schema and contracts documented; no weakened/deleted tests.

## Limitations
- Admin schedule editor UI is intentionally out of scope (later slice); admin read/replace API is ready for it.
- Desktop maps fetched channels to bundled clean-room artwork rather than remote `artworkUrl`; stream playback wiring for fetched channels is unchanged from slice 1.
- Migration is not in the drizzle journal (kept at 4 entries to satisfy existing integration expectation), so it is applied ad hoc locally.
- Local root `.env` `DATABASE_URL` points to host port 5432 while Docker Postgres is mapped to 15432; the running local API was started with a `15432` override. This was pre-existing environment setup, not changed in the repo.

## Spec impact
- `CR-040` (approved) - `TASK-106`.
