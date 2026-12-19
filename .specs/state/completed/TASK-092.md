---
task: TASK-092
slice: S-010
title: Complete Desktop Main Hero Banner Renderer (`main_banner`/`hero_banner`) (`CR-030`)
session: xx-20261219-120000
branch: agent/xx-20261219-120000
completed_at: 2026-12-19
status: done
---

# TASK-092 Completion Evidence

## What was delivered

Second Desktop-only App Experience widget (CR-030): **Main Hero Banner** completion.

- `applications/flutter/desktop/lib/src/desktop_renderer.dart` (`_DesktopHeroBanner`, `main_banner`/`hero_banner`):
  - Canonical widget fallback rules (mirroring the parked Web `MainHeroBanner`, TASK-089): Admin `headline`/`subheadline`/`ctaLabel`/`ctaHref`/`artworkUrl` overrides win; otherwise the first bound title drives copy (headline = title, subheadline = synopsis, type/maturity pills) with a contextual `Watch {title}` CTA whose href is `/watch/{titleId}` when no Admin href is set.
  - The actions row is no longer gated on an Admin `ctaLabel`: the CTA renders whenever a label resolves, and `More Info` renders whenever a bound title exists and `onTitleSelected` is wired. Previously both disappeared when Admin left `ctaLabel` unset, leaving bound-title heroes unactionable.
  - Preserved: leading-banner full-viewport sizing behind the floating header (`fillViewport`), non-leading framed sizing (half-viewport clamped 320–560, bottom-rounded 24px clip), backdrop chain (`artworkUrl` network image → mock section banner → gradient/initials placeholder), eyebrow/pills/scrims, and all other Desktop renderers.

## Tests first (failing before implementation)

- `applications/flutter/desktop/test/desktop_main_hero_test.dart` (new) — first-title copy/pills/eyebrow with contextual `Watch {title}` href `/watch/t1` + More Info routing; Admin overrides winning (headline/subheadline/label/href) with More Info still bound to the first title; leading hero full-viewport rect (1400×900) vs later framed hero (1400×450); `artworkUrl` rendering a network image; no-items title-only state without pills/actions. Confirmed red before implementation (contextual Watch CTA missing), green after.

## Verification evidence

- `flutter analyze --fatal-infos lib test` in `applications/flutter/desktop` — **No issues found**.
- `flutter test` — **53/53 passed** (full Desktop suite incl. the 5 new hero tests and all fallback-page hero rect/CTA assertions).
- `flutter build windows --debug` — **built** `build/windows/x64/runner/Debug/tongdon_desktop.exe` (after stopping the previously running instance that locked the exe).

## Live preview evidence

- Bound `Horizon Signal` (`05521810-…`) to the published `home`/`all` `main_banner` section (Admin headline `Mix`, CTA `Watch Now` → `/p/home`) in the shared local PostgreSQL — demo data only, not a migration.
- `GET /api/v1/experience/home?platform=desktop` returns the hero with 1 hydrated item, followed by the slider and vertical thumbnail banner.
- Relaunched the new Windows debug build (`tongdon_desktop.exe`, window `TongdonTV Desktop`); the leading hero fills the window behind the floating header with Admin copy, pills, Watch Now and More Info.

## Scope compliance

Changed only: `applications/flutter/desktop/**`, plus its own claim/evidence files and the already-registered `.specs` CR-030/TASK-092 entries. No backend, contract, OpenAPI, shared-package, Admin, or Web changes. TASK-089/TASK-090 Web work remains parked unmerged per the Desktop-only redirection. `claim/TASK-092` created manually (same Windows Git Bash worktree limitation as TASK-089–091) and pushed.

## Assumptions & limitations

- The contextual CTA href `/watch/{titleId}` is passed through the existing `onCtaSelected` → `_handleCta` path (page-target parsing); admins who want in-app routing set `ctaHref` explicitly, as the seeded home hero does (`/p/home`).
- Heroes remain single-title spotlights (first bound item): multi-title promotion stays with the Main Card Slider / Vertical Thumbnail Banner widgets.
- Remaining Admin widget types still need their own Desktop component tasks.
