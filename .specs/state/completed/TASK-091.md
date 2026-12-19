---
task: TASK-091
slice: S-010
title: Dedicated Desktop Vertical Thumbnail Banner Renderer (`vertical_thumbnail_banner`) (`CR-029`)
session: xx-20261219-120000
branch: agent/xx-20261219-120000
completed_at: 2026-12-19
status: done
---

# TASK-091 Completion Evidence

## What was delivered

First Desktop-only App Experience widget (CR-029 pivot): **Vertical Thumbnail Banner**.

- `applications/flutter/desktop/lib/src/desktop_renderer.dart`:
  - `vertical_thumbnail_banner` now routes to a dedicated `_DesktopVerticalThumbnailBanner` instead of the generic portrait rail (`_buildRailSection(context, posterWidth: 176)`). All other section renderers are unchanged.
  - Stateful widget showing a landscape backdrop banner for the active title: section `artworkUrl` when Admin sets it (first slot), else deterministic mock banner for the active title (`DesktopMockArtwork.bannerFor`), else gradient/initials placeholder, with hero-style scrims.
  - Active copy: Admin `headline`/`subheadline` overrides win, then the active bound title/synopsis; type + maturity pills; accent CTA (Admin `ctaLabel`/`ctaHref`, else contextual `Watch {title}`) wired to `onCtaSelected`; `More Info` wired to `onTitleSelected(active)`.
  - Vertical portrait switcher rail beside the backdrop: selecting a thumbnail (tap/click, focus, or ArrowUp/ArrowDown on a focused thumb) activates that title's backdrop/copy/actions; the focused thumb receives focus. `maxItems` caps the rail; empty sections render the centred title + `No titles available yet.` (legacy empty message).
  - Keys: `desktop-vertical-banner-{id}`, `desktop-vertical-headline-{id}`, `desktop-vertical-thumb-{id}-{titleId}`, `desktop-vertical-cta-{id}`, `desktop-vertical-info-{id}`, `desktop-vertical-rail-{id}`.

## Tests first (failing before implementation)

- `applications/flutter/desktop/test/desktop_vertical_thumbnail_test.dart` (new) — first-title backdrop copy with Admin CTA override + More Info routing; thumbnail selection switching headline/synopsis/pills/`Watch {title}`/More Info target; ArrowDown on a focused thumb; `maxItems` cap; empty state. Confirmed red before implementation (4 of 5 failing; empty-state case already passed against the legacy rail), green after.
- `applications/flutter/desktop/test/desktop_experience_test.dart` — updated the 12-section integration expectation from the legacy card key (`desktop-card-s-vertical-t-vertical`) to the new banner/switcher keys.

## Verification evidence

- `flutter analyze --fatal-infos lib test` in `applications/flutter/desktop` — **No issues found**.
- `flutter test` — **48/48 passed** (full Desktop suite incl. the 5 new vertical-banner tests).
- `flutter build windows --debug` — **built** `build/windows/x64/runner/Debug/tongdon_desktop.exe`.

## Live preview evidence

- Seeded a `vertical_thumbnail_banner` section (title `Vertical Thumbnail Banner`, `maxItems: 2`, bound to published titles `Horizon Signal` + `Neon Meridian`) into the published `home`/`all` experience config in the shared local PostgreSQL — demo data only, not a migration.
- `GET /api/v1/experience/home?platform=desktop` returns 3 sections: `main_banner` (Mix), `main_card_slider`, then `vertical_thumbnail_banner` with 2 hydrated items.
- Relaunched the new Windows debug build (`tongdon_desktop.exe`, window `TongdonTV Desktop`); the home page pulls the vertical banner + switcher from the API (user navigates between Horizon Signal / Neon Meridian in the running app).

## Scope compliance

Changed only: `applications/flutter/desktop/**`, plus its own claim/evidence files and the already-registered `.specs` CR-029/TASK-091 entries. No backend, contract, OpenAPI, shared-package, Admin, or Web changes. TASK-089/TASK-090 Web work remains parked unmerged per the Desktop-only redirection. `claim/TASK-091` created manually (same Windows Git Bash worktree limitation as TASK-089/TASK-090) and pushed.

## Assumptions & limitations

- Section-level `artworkUrl` is applied to the first (default active) slot only; switching titles uses each title's deterministic mock banner (or placeholder), matching the hero banner's existing approach — per-title artwork URLs are not in the frozen DTO.
- Up/Down arrows move within the rail without wrap-around; the rail scrolls vertically when items overflow the banner height.
- Remaining Admin widget types still need their own Desktop component tasks.
