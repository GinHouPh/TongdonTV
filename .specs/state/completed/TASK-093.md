---
task: TASK-093
slice: S-010
title: Astral-Style Desktop Main Hero Banner Redesign (`main_banner`/`hero_banner`) (`CR-031`)
session: xx-20261219-120000
branch: agent/xx-20261219-120000
completed_at: 2026-12-24
status: done
---

# TASK-093 Completion Evidence

## What was delivered

Astral-reference redesign of the Desktop Main Hero Banner (owner supplied `uploads/image-4.webp`):

- `applications/flutter/desktop/lib/src/desktop_renderer.dart` — `_DesktopHeroBanner` is now stateful (`_DesktopHeroBannerState`, active index over the `maxItems`-capped bound items):
  - **Details area:** large thin outlined two-digit index number (`01`, `02`, …; key `desktop-hero-number-{id}`) beside the bold headline; meta line with type/maturity pills plus `Genre: A, B, C` from the section's authored `genres`. The eyebrow is gone; there are NO session-schedule chips and NO book-session button. Exactly two actions remain: Watch CTA (`desktop-cta-{id}`, Admin override or contextual `Watch {title}` → `/watch/{id}`) and More Info (`desktop-hero-info-{id}`).
  - **Slider:** numbered portrait poster cards (`desktop-hero-card-{id}-{titleId}`) with the two-digit number above the card (`desktop-hero-card-number-{id}-{titleId}`) and the title label below, plus circular prev/next pagination buttons (`desktop-hero-prev-{id}` / `desktop-hero-next-{id}`) with wrap-around. Selecting a card or button re-targets backdrop, number, copy and actions to that item; artwork follows the active item (Admin `artworkUrl` on the first slot, else per-title mock banner, else placeholder). Slider + pagination hidden with fewer than 2 items. No `Today`/`Tomorrow` headers and no in-hero top section header.
  - Preserved CR-030 rules: Admin headline/subheadline/ctaLabel/ctaHref/artworkUrl overrides win; leading full-viewport vs non-leading framed sizing; all other Desktop renderers untouched.

## Honest-data notes (documented follow-ups, not faked)

- **Stars/ratings:** the frozen `TitleSummaryDto` and every API serializer carry no score field, so no star row renders. The meta line shows pills + genres only.
- **Per-title genres:** titles have `genres` in PostgreSQL, but experience hydration drops them (`toTitleSummaryDto` in `content.service.ts` omits `genres`) and the Flutter DTO has no field. The hero therefore reads genres from the section's authored `genres` list. Surfacing per-title genres needs a DTO + hydration change (separate task).

## Tests first (failing before implementation)

- Extended `applications/flutter/desktop/test/desktop_main_hero_test.dart`: number marker per active item + eyebrow removed + no `Session schedule`/`book` strings; genre line from section genres; numbered cards + pagination present; card selection switching number/copy/Watch/More Info target; next/prev wrap-around (incl. CTA href `/watch/t3`); single-item hero hides slider/pagination. Confirmed red before implementation (3 failures), green after.

## Verification evidence

- `flutter analyze --fatal-infos lib test` — **No issues found**.
- `flutter test` — **55/55 passed**.
- `flutter build windows --debug` — **built** `build/windows/x64/runner/Debug/tongdon_desktop.exe`.

## Live preview evidence

- Bound three published titles (Spider-Man 2, Spider-Man: Across the Spider-Verse, Spider-Man 3) plus section genres `Action, Adventure, Science Fiction` to the published `home`/`all` `main_banner` in the shared local PostgreSQL — demo data only, not a migration (the earlier slider/vtb demo sections were no longer present in this config).
- `GET /api/v1/experience/home?platform=desktop` returns the hero with 3 hydrated items and the genre list.
- Relaunched the new Windows debug build; the Astral-style hero (numbered cards, `01` marker, genre line, Watch Now + More Info, prev/next) renders from Admin content in the running app.

## Scope compliance

Changed only: `applications/flutter/desktop/**`, plus its own claim/evidence files and the already-registered `.specs` CR-031/TASK-093 entries. No backend, contract, OpenAPI, shared-package, Admin, or Web changes. `claim/TASK-093` created manually (same Windows Git Bash worktree limitation) and pushed.
