---
task: TASK-125
session: xx-20261229-034802
completed_at: 2026-12-29T20:55:26Z
pr: https://github.com/GinHouPh/TongdonTV/compare/main...agent/xx-20261229-034802
---

# Completion Evidence: TASK-125

## Change (CR-052)

`getExperienceConfig` in `applications/backend/api/src/modules/content/content.repository.ts` now ranks candidate pages (requested platform + `all`) by the most recent effective timestamp (`published_at ?? created_at`) first, with exact-platform preference only as a tie-break. Both the in-memory and Postgres implementations were updated, covering public bootstrap/page reads (published only) and Admin Studio reads (drafts included). An explicit platform-specific publish saved after an `all` publish still overrides `all`; a newer `desktop` draft is visible in Admin Studio but does not shadow the published public `all` page. No API, DTO, schema, OpenAPI, Admin or Desktop changes.

## Root cause

Local DB showed Movies published from Admin Widget Studio under `all` (`v11`, published 2026-12-29T20:31:59Z, `main_banner`, 10 items) shadowed in Desktop bootstrap by a stale `desktop|published|v1` placeholder (2026-12-28T03:42:07Z, empty collection rail). The old ORDER BY preferred the exact platform unconditionally, so Admin `all`-platform publishes never reached Desktop once an older platform row existed. The same shadowing affected `web|home|v1` vs `all|home|v6` and `web|videos|v1` vs `all|videos|v7`.

## Files modified (task scope)

- `applications/backend/api/src/modules/content/content.repository.ts` - `getExperienceConfig`: in-memory comparator and Postgres `ORDER BY COALESCE(published_at, created_at) DESC, CASE WHEN platform = $1 THEN 0 ELSE 1 END, version DESC, created_at DESC LIMIT 1`.
- `applications/backend/api/src/modules/content/content.test.ts` - added regression test "CR-052 resolves the freshest page across exact platform and all so newer Admin page-builder pages reach Desktop" (older exact desktop vs newer all; bootstrap + admin GET; newer desktop draft; newer desktop publish override).
- `.specs/state/change_requests.md` - added CR-052.
- `.specs/execution/tasks.md` - added TASK-125.
- `.specs/state/completed/TASK-125.md` - this evidence file.

## Verification results

- `pnpm --filter @tongdontv/api test -- src/modules/content/content.test.ts`: 1 file passed, 6 tests passed.
- `pnpm --filter @tongdontv/api test`: all unit files passed (15 files, 65 tests, 0 failed).
- `pnpm --filter @tongdontv/api typecheck`: passed (exit 0).
- `pnpm --filter @tongdontv/api lint`: passed (exit 0).
- `pnpm --filter @tongdontv/services run build` then `pnpm --filter @tongdontv/api build`: both passed (exit 0).
- Live Postgres check (`experience_configs`, `page_slug = 'movies'`, `platform IN ('desktop','all')`, `status = 'published'`):
  - new ORDER BY -> `all|published|11|2026-12-29 20:31:59.975+00`
  - old ORDER BY -> `desktop|published|1|2026-12-28 03:42:07.09+00`
- Live fixed API build on temporary port 4011 (same local DB):
  - `GET /api/v1/experience/bootstrap?platform=desktop&pageSlug=movies` -> `page.platform=all`, `status=published`, `version=11`, `sections=1`, first section `main_banner` / "Featured Hero Banner" / 10 items.
  - `platform=desktop&pageSlug=home` -> `all` v6; `videos` -> `all` v7; `platform=web&pageSlug=movies` -> `all` v11 `main_banner` 10 items.
- Temp API process stopped after verification.

## Notes / limitations

- The already-running local API on port 4000 was left untouched; it must be rebuilt/restarted (main checkout) to serve the fixed resolver to the Desktop app.
- Other agent worktree `wt-ag-20261228-091116` and unrelated WIP in the main checkout were not included.
