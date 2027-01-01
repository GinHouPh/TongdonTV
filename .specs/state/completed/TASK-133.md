# Completion Evidence: TASK-133

**Task:** `TASK-133` â€” Remove Standalone Media Assets Manager (`CR-058`)
**Date:** 2026-12-31
**Status:** complete

## Summary of Changes
- Removed `applications/web/admin/src/app/content/assets/page.tsx` (and the `assets/` directory).
- Removed `cnt-assets` (`Media Assets Manager`) and its Level-3 items (`cnt-ast-upload`, `cnt-ast-status`) from `applications/web/admin/src/lib/admin-navigation.ts`, and removed its icon mappings from `applications/web/admin/src/components/admin-shell.tsx`.
- Updated `applications/web/admin/tests/admin-cr032-navigation.test.ts` and `applications/web/admin/tests/admin-ui-cleanup.test.tsx` to assert `/content/assets` is removed while `/content/media-manager` and per-title `/content/[id]?section=assets` remain.

## Verification
- `pnpm --filter @tongdontv/admin test -- tests/admin-cr032-navigation.test.ts tests/admin-ui-cleanup.test.tsx tests/admin-cr052-unique-icons.test.tsx` â†’ passed.
- `pnpm --filter @tongdontv/admin typecheck` â†’ passed.
- `pnpm --filter @tongdontv/admin lint` â†’ passed.

---

- **Task:** TASK-133 â€” Web Client Shell, Floating 3-Capsule Header, Experience Bootstrap, Section Map & Keyboard Shortcuts (`CR-058`)
- **Session:** `ag-20261231-050846`
- **Branch:** `agent/ag-20261231-050846`
- **Completed at:** 2026-12-30T23:52:00Z

## Summary of Changes
- Implemented `desktop-experience.ts` (`parseDesktopPageTarget`, `dramas-<region>`, `buildDesktopNavigation`, `defaultDesktopNavigation`, `desktopPageIsLinked`, `desktopHeaderActions`, `desktopAccentColor`, `buildDesktopFallbackSections`).
- Implemented 3-capsule floating `DesktopHeader` with screen-centered nav, active expand-to-label, multi-column Mega Menu with region code watermarks, `DesktopAnnouncementBar`, `DesktopPopupModal` (session-deduplicated), and `DesktopExperienceFooter` in `desktop-chrome.tsx`.
- Implemented right-edge hover/pin `DesktopSectionMap` rail with scroll-spy & smooth scroll-to-section (`desktop-section-map.tsx`), `DesktopShell` with scroll auto-hide & global shortcuts (`Ctrl+1..5`, `Ctrl+K`, `Esc`) (`desktop-shell.tsx`), `DesktopPageClient` with `getExperienceBootstrap` + `Map` cache (`desktop-page-client.tsx`), and dynamic `/p/[slug]` route.
- Wired `refreshAccessToken` 401 retry in `lib/api.ts` and safe `activeProfileId` persistence in `stores/session-store.ts` (keeping auth tokens strictly in memory per `TASK-025`).

## Verification
- `pnpm --filter @tongdontv/web-consumer typecheck`: passed (0 errors).
- `pnpm --filter @tongdontv/web-consumer lint`: passed (0 errors, 0 warnings).
- `pnpm --filter @tongdontv/web-consumer test -- tests/desktop-shell.test.tsx tests/consumer-mvp.test.tsx tests/m2-hardening.test.tsx tests/auth-profile.test.tsx tests/consumer-cr027-hero.test.tsx tests/consumer-cr028-slider.test.tsx tests/tv-series-detail.test.tsx tests/readiness.test.ts`: 8 files passed, 29 tests passed.
  *(Note: pre-existing `tests/consumer-cr023-studio.test.tsx` fails on `main` due to `Pure Contrast` dark-mode preservation introduced in `01bb46f`.)*
