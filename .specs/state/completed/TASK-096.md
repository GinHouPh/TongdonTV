---
task: TASK-096
slice: S-011
title: Admin Per-Media Content Libraries — Parameterized List/Edit, Delete & Bulk Delete (CR-032)
session: xx-20261219-151605
branch: agent/xx-20261219-151605
completed_at: 2026-12-19
status: done
---

# TASK-096 Completion Evidence

## What was delivered

Five libraries from one parameterized component (`applications/web/admin/src/app/content/page.tsx`),
driven by `MEDIA_LIBRARIES` in `content-helpers.ts` (Movies=`movie`, TV=`series|season|episode`,
Live=`live_tv`, Videos=`trailer|audio`, Shorts=`short`):

- Routes: `/content` (Movies), `/content/tv`, `/content/live`, `/content/videos`,
  `/content/shorts` — thin route pages re-exporting the parameterized component;
  the library resolves from the pathname by longest-prefix match.
- Server-side `type` filter on list/refresh (`adminListTitles({ type: "series,season,episode" })`);
  per-media heading, create-draft form scoped to the library's types with
  `defaultCreateType`, and the Advanced Filter type dropdown scoped likewise.
- Delete: row Archive button replaced with Delete (`TrashDeleteIcon`, new in
  `admin-icons.tsx`) → confirm dialog → `adminDeleteTitle`. Toolbar "Delete Selected"
  → bulk-confirm dialog → `adminBulkDeleteTitles`, reporting deleted/blocked counts
  (published-blocked ids surfaced as errors). Selection resets on library switch.
- The CR-031 Import Metadata card is removed from `/content` (rebuilt as wizards in TASK-097).
- Edit page (`/content/[id]/page.tsx`): type select scoped to the title's library;
  parent picker shown for season/episode; stream URL + channel number fields for
  `live_tv`; Back/Cancel links return to the title's media library
  (`mediaLibraryForType`). `/content/[id]` URLs are unchanged.

## Tests first (failing before implementation)

- `applications/web/admin/tests/admin-cr032-libraries.test.tsx` — 2 tests (red first):
  TV library sends `type=series%2Cseason%2Cepisode`, Delete present / Archive and import
  card absent, bulk-delete confirm + blocked reporting, single-delete confirm + `DELETE`
  request, `0` axe violations.
- Legacy updates preserving intent: `admin-cr016-content-edit.test.tsx` now expects the
  Back link to resolve to `/content/tv` for a series title.

## Verification evidence

- `pnpm --filter @tongdontv/admin test` — 21 files / 61 tests passed (axe 0 in new tests).
- `pnpm --filter @tongdontv/admin typecheck && lint && build` — pass; new library routes
  prerender statically.

## Scope compliance

Changed only TASK-096 INCLUDED paths (Admin content pages/helpers/icons/tests) plus
protocol/spec files. Manual scope check as in TASK-094: no EXCLUDED paths touched.

## Assumptions & limitations

- One parameterized component with per-media config instead of five duplicated pages;
  per-media "extra columns" are represented by the type scoping and form defaults.
- Live TV stream/channel values are read from the title record fields when present;
  the backend title contract has no dedicated live fields yet (no new DTO invented).
