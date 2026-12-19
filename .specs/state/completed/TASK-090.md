---
task: TASK-090
slice: S-010
title: Reusable Main Card Slider Component for Web (`main_card_slider`/`hero_carousel`) with Consumer Web SDUI Renderer & Admin Preview (`CR-028`)
session: xx-20261219-120000
branch: agent/xx-20261219-120000
completed_at: 2026-12-19
status: done
---

# TASK-090 Completion Evidence

## What was delivered

Second reusable App Experience widget for Web: **Main Card Slider**, stacked on TASK-089 (`agent/xx-20261219-120000`).

- `packages/react/design_system/src/main-card-slider.tsx` — `MainCardSlider` renders a typed `main_card_slider`/`hero_carousel` `ExperienceSectionDto` as an interactive landscape carousel:
  - Active slide stage with hero-style copy (Admin `headline`/`subheadline`/`ctaLabel`/`ctaHref`/`artworkUrl` overrides win, then the bound title — same fallback rules as `MainHeroBanner`), type/maturity pills, contextual `Watch {title}` CTA and `More Info`.
  - Thumbnail strip (`role="tablist"`, roving tabindex) with gradient covers/initials; prev/next buttons with wrap-around; ArrowLeft/ArrowRight on the slider and thumbnails; live slide counter (`aria-live`).
  - `maxItems` caps visible slides; empty-slider state (`No slides available yet.`).
- `packages/react/design_system/src/styles.css` — Crimson-Obsidian slider styles (stage/scrim shared with hero, thumb cards with active accent outline, reduced-motion handling).
- `packages/react/design_system/src/index.ts` — exports `MainCardSlider` + `MainCardSliderProps`.
- `applications/web/frontend/src/lib/experience-sections.ts` — `SLIDER_SECTION_TYPES` + `isSliderSection()`.
- `applications/web/frontend/src/components/experience-renderer.tsx` — maps slider sections to `MainCardSlider` (hero branch unchanged).
- `applications/web/frontend/src/app/browse/page.tsx` — renders non-hero sections in authored order via the renderer (hero still first, deduped by section id); legacy rails/catalog fallbacks unchanged.
- `applications/web/admin/src/app/experience/studio/page.tsx` — Device Layout Preview renders the real `MainCardSlider` for `main_card_slider`/`hero_carousel` sections (bound titles resolved via `resolvePreviewItemsForSection`).

## Tests first (failing before implementation)

- `packages/react/design_system/src/main-card-slider.test.tsx` — populated slides (active copy/pills/CTA/More Info, axe-clean), thumbnail + prev/next (wrap-around) + ArrowLeft/ArrowRight selection, `maxItems` cap + Admin overrides (headline/CTA/artwork), empty state, `onTitleSelected`.
- `applications/web/frontend/tests/consumer-cr028-slider.test.tsx` — `main_card_slider` mapping, legacy `hero_carousel`, hero regression (TASK-089), unbuilt-type passthrough with `0` axe-core violations.

Confirmed red before implementation (5 design-system failures + 2 consumer failures; existing suites green), green after.

## Verification evidence

- `pnpm --filter @tongdontv/react-design-system test` — 3 files / 11 tests passed (axe 0 violations).
- `pnpm --filter @tongdontv/web-consumer test` — 7 files / 24 tests passed (axe 0 violations).
- `pnpm --filter @tongdontv/admin test` — 17 files / 51 tests passed.
- `pnpm --filter @tongdontv/react-design-system typecheck && lint` — pass.
- `pnpm --filter @tongdontv/web-consumer typecheck && lint` — pass.
- `pnpm --filter @tongdontv/admin typecheck && lint` — pass.
- `pnpm --filter @tongdontv/web-consumer build` — pass (`/browse` static).
- `pnpm --filter @tongdontv/admin build` — pass (`/experience/studio` static).

## Live preview evidence

- Seeded a `main_card_slider` section (title `Main Card Slider`, `maxItems: 3`, bound to published titles `Horizon Signal` + `Neon Meridian`) into the published `home`/`all` experience config in the shared local PostgreSQL — demo data only, not a migration.
- `GET /api/v1/experience/home?platform=web` now returns 2 sections: `main_banner` (Mix, TASK-089) followed by `main_card_slider` (2 hydrated items).
- Rebuilt and restarted Consumer Web (`next start` on `127.0.0.1:3000`, `/browse` HTTP 200) and opened it in the workspace browser — the slider renders below the hero with both Admin titles.

## Scope compliance

Changed only: `packages/react/design_system/**`, `applications/web/frontend/**`, `applications/web/admin/**`, plus its own claim/session/message/evidence files. No backend, contract, OpenAPI, shared-models, api-client, Flutter, or e2e changes. Depends on TASK-089 (same branch, stacked until its PR merges); `claim/TASK-090` created manually (same Windows Git Bash worktree limitation as TASK-089) and pushed.

## Assumptions & limitations

- Slider auto-advance is intentionally absent (manual thumbnail/button/keyboard selection only), matching the Admin toolbox description of an interactive showcase carousel.
- Remaining 8 Admin widget types still need their own component tasks; the renderer returns `null` for them so pages keep legacy fallbacks.
- Per-title backdrop artwork is not in the frozen DTO; slides use `artworkUrl` when Admin sets it, otherwise the deterministic gradient (same as hero/Desktop).
