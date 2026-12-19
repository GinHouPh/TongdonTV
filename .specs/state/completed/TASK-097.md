---
task: TASK-097
slice: S-011
title: Admin Import Wizards — TMDb, OMDb & CSV (CR-032)
session: xx-20261219-151605
branch: agent/xx-20261219-151605
completed_at: 2026-12-19
status: done
---

# TASK-097 Completion Evidence

## What was delivered

New page `applications/web/admin/src/app/content/import/page.tsx` (Content Studio > Import)
with three stepped wizards, reusing the CR-031 search/import endpoints and the TASK-094
CSV endpoint; provider keys remain server-side only:

- **TMDb wizard**: search by title → results list → Review → confirm dialog → import as draft.
- **OMDb wizard**: same search flow plus direct import by IMDb id (`tt…` validated client-side).
- **CSV wizard**: file picker or paste → client-side parse (quoted-cell aware; header must
  include `slug`/`title`; unknown types and missing required cells reported per row) →
  preview table with target library per row → submit normalized rows via
  `adminImportTitlesCsv` (≤500 server-side) → per-row results panel
  (`created`/`error` with messages, e.g. `DUPLICATE_SLUG`).

Success messages name the created draft slug; wizard tabs are proper tablist/tab/tabpanel
with `0` axe violations.

## Tests first (failing before implementation)

- `applications/web/admin/tests/admin-cr032-import-wizards.test.tsx` — 3 tests:
  TMDb search → review → confirm → draft (endpoint body asserted, axe 0);
  OMDb IMDb-id import; CSV paste → preview → import with normalized rows and per-row results.
- `admin-cr031-metadata-import.test.tsx` repointed from the removed `/content` card to the
  wizard page, preserving the CR-031 search/import assertions (fetch indices adjusted for
  the card's initial library load no longer existing).

## Verification evidence

- `pnpm --filter @tongdontv/admin test` — 21 files / 61 tests passed (incl. CR-031 repointed).
- `pnpm --filter @tongdontv/api test` — 35 passed; services 23; react-api-client 8.
- `pnpm --filter @tongdontv/admin typecheck && lint && build` — pass; `/content/import`
  route builds statically.

## Scope compliance

Changed only TASK-097 INCLUDED paths (Admin import page + tests) plus protocol/spec files.
Manual scope check as in TASK-094.

## Assumptions & limitations

- CSV genres inside a cell are `;`-separated (documented on the page) since commas are the
  column delimiter; quoted CSV cells with commas are supported.
- CSV import creates drafts only; editors then open each draft in its media library to
  complete metadata/assets. Live provider calls were not exercised with real keys
  (stubbed-fetch tests cover the request/response contract).
