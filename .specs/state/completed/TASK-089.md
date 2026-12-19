---
task: TASK-089
slice: S-010
title: Reusable Main Hero Banner Component for Web (`main_banner`/`hero_banner`) with Consumer Web SDUI Renderer & Admin Preview (`CR-027`)
session: xx-20261219-120000
branch: agent/xx-20261219-120000
completed_at: 2026-12-19
status: done
---

# TASK-089 Completion Evidence

## What was delivered

Reusable App Experience widget rollout, first component: **Main Hero Banner**.

- `packages/react/design_system/src/main-hero-banner.tsx` — `MainHeroBanner` renders a typed `main_banner`/`hero_banner` `ExperienceSectionDto`:
  - Artwork (`artworkUrl` `<img data-testid="main-hero-artwork">`) or deterministic gradient placeholder (`hashPaletteForId`, initials) matching the Flutter Desktop hero.
  - Eyebrow (section title) shown only when it differs from the headline; headline = `headline` ?? first item title ?? section title; subheadline = `subheadline` ?? first item synopsis (mirrors Desktop `_DesktopHeroBanner`).
  - Type + maturity pills from the first bound title.
  - Curated CTA (`ctaLabel`/`ctaHref`) or contextual `Watch {title}` → `/watch/{id}`; `More Info` → `/title/{slug}` when a title is bound. Optional `onCtaSelected`/`onTitleSelected` host callbacks.
  - `fillViewport` leading-hero mode (`100vh`, no radius) vs framed banner (`clamp(320px, 50vh, 560px)`, bottom-rounded).
- `packages/react/design_system/src/styles.css` — Crimson-Obsidian hero styles (dual scrim, accent eyebrow/CTA gradient, pills, `prefers-reduced-motion`).
- `packages/react/design_system/src/index.ts` — exports `MainHeroBanner` + `MainHeroBannerProps`.
- `applications/web/frontend/src/lib/experience-sections.ts` — `resolveHeroSection()`: first `main_banner`/`hero_banner` section, else synthesized from legacy `hero.titleId` matched against hydrated items (backend-compatible fallback).
- `applications/web/frontend/src/components/experience-renderer.tsx` — Consumer Web SDUI section renderer (hero live; other widget types return `null` until their component task lands).
- `applications/web/frontend/src/app/browse/page.tsx` — renders the resolved hero at the top of `/browse` (`fillViewport`) above existing Continue Watching / rails / catalog (unchanged).
- `applications/web/admin/src/app/experience/studio/page.tsx` — Device Layout Preview now renders the real `MainHeroBanner` for `main_banner`/`hero_banner` sections (resolving bound titles via `resolvePreviewItemsForSection`), falling back to the previous hero chip when none exists.

## Tests first (failing before implementation)

- `packages/react/design_system/src/main-hero-banner.test.tsx` — populated hero (artwork, eyebrow, pills, CTA, More Info, axe-clean), empty-field fallback (first-item copy + gradient placeholder + contextual Watch CTA), curated promo hero (no title, fill-viewport), `onCtaSelected` callback.
- `applications/web/frontend/tests/consumer-cr027-hero.test.tsx` — `resolveHeroSection` for `main_banner`, legacy `hero_banner`, legacy `hero.titleId` synthesis, non-hero passthrough; renderer axe-clean.

Confirmed red before implementation (4 design-system failures + consumer suite import failure; existing suites green), green after.

## Verification evidence

- `pnpm --filter @tongdontv/react-design-system test` — 2 files / 6 tests passed (axe 0 violations).
- `pnpm --filter @tongdontv/web-consumer test` — 6 files / 21 tests passed (axe 0 violations).
- `pnpm --filter @tongdontv/admin test` — 17 files / 51 tests passed.
- `pnpm --filter @tongdontv/web-consumer typecheck && lint` — pass.
- `pnpm --filter @tongdontv/admin typecheck && lint` — pass (fixed `synopsis` null typing in preview mapping).
- `pnpm --filter @tongdontv/react-design-system typecheck && lint` — pass.
- `pnpm --filter @tongdontv/web-consumer build` — pass (`/browse` static).
- `pnpm --filter @tongdontv/admin build` — pass (`/experience/studio` static).
- `pnpm -r build` — pass (all workspaces).

## Live preview evidence

- Started shared Docker PostgreSQL (`15432`) + Redis (`16379`) and the built Fastify API on `127.0.0.1:4000` (`/health/ready` = ready) and Consumer Web (`next start` on `127.0.0.1:3000`, `/browse` HTTP 200) from this worktree.
- `GET /api/v1/experience/home?platform=web` returns the Admin-published page: `sections[0].type = "main_banner"`, headline `Mix`, CTA `Watch Now` — the exact DTO the new renderer consumes. Opened `http://127.0.0.1:3000/browse` in the workspace browser for visual confirmation (hero content is client-fetched, so SSR HTML alone does not contain it).

## Scope compliance

Changed only: `packages/react/design_system/**`, `applications/web/frontend/**`, `applications/web/admin/**`, plus its own session/message/evidence files. No backend, contract, OpenAPI, shared-models, api-client, Flutter, or e2e changes. `claim/TASK-089` created manually (specs.sh claim cannot run inside the Windows worktree under Git Bash — gitfile path mismatch); push accepted as unique claim.

## Assumptions & limitations

- Only `main_banner`/`hero_banner` render through the new SDUI renderer; the remaining 10 Admin widget types still need their own component tasks (renderer returns `null` for them so pages fall back to legacy rails/catalog).
- Hero artwork comes only from section `artworkUrl`; there is no per-title backdrop in the frozen DTO, so bound titles without Admin artwork use the deterministic gradient placeholder (same behavior as Flutter Desktop).
- `getExperienceBootstrap` is the mobile/desktop/tv path; Web uses `getHomeExperience` (already wired in `/browse`), consistent with current Consumer Web behavior.
