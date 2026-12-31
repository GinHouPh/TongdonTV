# Completion Evidence: TASK-137

- **Task:** TASK-137 — Web Client Title Detail, Accordion Inspector, Fact Strip & Inline Playback (`CR-058`)
- **Session:** `ag-20261231-050846`
- **Branch:** `agent/ag-20261231-050846`
- **Completed at:** 2026-12-31T00:07:00Z

## Summary of Changes
- Implemented `desktop-resume.ts` (`loadDesktopResume`, `saveDesktopResume`) persisting playback positions per title slug in `localStorage`.
- Upgraded `TitleDetailClient` (`src/components/title-detail-client.tsx`) to match `DesktopTitleDetailPage`: full-bleed backdrop + dual scrims, title/metadata/synopsis (`Read More`/`Read Less` at `> 150` chars), IMDb & maturity badges, resume banner, inline playback (`authorizePlayback` + `stopPlayback`), action bar (`Start Watching`, `Watch Now`, `Subscribe or View Plans`, `Watch List`, `Favourite`, `Share` clipboard, `Add to Playlist`, `Download` notice), bottom 5-cell fact strip, season/episode selector, and right accordion panel (`Overview`, `Episodes`, `Casts`, `Crew`, `Recommended Menu`, `Related Movies`, `Reviews`).

## Verification
- `pnpm --filter @tongdontv/web-consumer typecheck`: passed (0 errors).
- `pnpm --filter @tongdontv/web-consumer lint`: passed (0 errors, 0 warnings).
- `pnpm --filter @tongdontv/web-consumer test -- tests/desktop-title-detail.test.tsx tests/desktop-playlists.test.tsx tests/desktop-live-tv.test.tsx tests/desktop-renderers.test.tsx tests/desktop-shell.test.tsx tests/consumer-mvp.test.tsx tests/m2-hardening.test.tsx tests/auth-profile.test.tsx tests/consumer-cr027-hero.test.tsx tests/consumer-cr028-slider.test.tsx tests/tv-series-detail.test.tsx tests/readiness.test.ts`: 12 files passed, 36 tests passed.
