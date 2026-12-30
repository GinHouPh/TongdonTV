# Completion Evidence: TASK-135

- **Task:** TASK-135 — Web Client Live TV & EPG Guide (`CR-058`)
- **Session:** `ag-20261231-050846`
- **Branch:** `agent/ag-20261231-050846`
- **Completed at:** 2026-12-30T23:59:30Z

## Summary of Changes
- Added `getLiveTvSchedule()` (`GET /api/v1/live-tv/schedule`) to `TongdonApiClient` in `packages/react/api_client/src/index.ts`.
- Implemented `desktop-live-tv.ts` (`desktopLiveChannelsFromSchedule`, `buildDesktopLiveTvSchedule` 29-hour 5-channel deterministic mock schedule, `buildDesktopLiveTvGuideChannels` filtering).
- Implemented `DesktopLiveTvPage` (`src/components/desktop-live-tv.tsx`) with hero preview, live progress bar + marker, Next Programme, `Now on Live TV` / `Movies` tabs, channel filter dropdown, 4-hour EPG timeline (`-1h`/`+1h`), proportional cells with `LIVE`/`REPLAY`/`UPCOMING` badges, and floating 16:9 preview card.
- Wired `live_tv_guide` in `src/components/experience-renderer.tsx` and added `/live-tv` route (`src/app/live-tv/page.tsx`).

## Verification
- `pnpm --filter @tongdontv/react-api-client test`: 1 file passed, 9 tests passed.
- `pnpm --filter @tongdontv/web-consumer typecheck`: passed (0 errors).
- `pnpm --filter @tongdontv/web-consumer lint`: passed (0 errors, 0 warnings).
- `pnpm --filter @tongdontv/web-consumer test -- tests/desktop-live-tv.test.tsx tests/desktop-renderers.test.tsx tests/desktop-shell.test.tsx tests/consumer-mvp.test.tsx tests/m2-hardening.test.tsx tests/auth-profile.test.tsx tests/consumer-cr027-hero.test.tsx tests/consumer-cr028-slider.test.tsx tests/tv-series-detail.test.tsx tests/readiness.test.ts`: 10 files passed, 34 tests passed.
