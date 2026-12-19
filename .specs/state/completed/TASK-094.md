---
task: TASK-094
slice: S-011
title: Content Studio Backend — live_tv Type, Type-Filtered List, Delete/Bulk-Delete, CSV Import (CR-032)
session: xx-20261219-151605
branch: agent/xx-20261219-151605
completed_at: 2026-12-19
status: done
---

# TASK-094 Completion Evidence

## What was delivered

Backend foundation for the CR-032 per-media Content Studio libraries:

- `live_tv` added to the shared `TitleType` union, Zod title schemas, and OpenAPI enums
  (no DB migration needed: `titles.type` is `varchar(24)` with no check constraint).
- `GET /admin/titles?type=` — repeatable/comma-separated OR type filter, applied
  server-side in both repository implementations (in-memory and Postgres) via a `types`
  filter in `content.service.ts`/`content.repository.ts`; the API client comma-joins
  arrays to keep the scalar query contract.
- `DELETE /admin/titles/:id` — hard delete with the published guard (`409`, unpublish
  first) and a `HAS_CHILDREN` guard for titles with child rows (`409`); Postgres
  dependents (`media_assets`, `territory_rights`, `collection_items`) cascade from `titles`.
- `POST /admin/titles/bulk-delete` — per-id results (`deleted`/`error`), audited; the batch
  continues past blocked rows (e.g. published titles).
- `POST /admin/titles/import/csv` — normalized rows (`TitleWrite[]`, ≤500), per-row results
  including `DUPLICATE_SLUG` failures that do not abort the batch; audited.
- DTOs/client methods `adminDeleteTitle`, `adminBulkDeleteTitles`, `adminImportTitlesCsv`
  in `@tongdontv/react-api-client`; new operations/schemas in `openapi.json`.

## Tests first (failing before implementation)

- `applications/backend/api/src/modules/content/content-libraries.test.ts` — 6 tests
  (red first): type-filtered list (comma + repeatable), single delete + published `409`,
  bulk-delete mixed results, CSV import per-row results, role checks.

## Verification evidence

- `pnpm --filter @tongdontv/api test` — 35 passed; typecheck/lint/build pass.
- `pnpm --filter @tongdontv/services test` — 23 passed.
- `pnpm --filter @tongdontv/react-api-client test` — 8 passed.

## Scope compliance

Changed only TASK-094 INCLUDED paths (backend content module, shared contracts/models,
API client, OpenAPI) plus protocol/spec files. Manual scope check (`specs.sh` fails
under WSL on the Windows-path worktree): all non-spec changed files are inside INCLUDED.

## Assumptions & limitations

- The CSV endpoint accepts already-normalized rows; file parsing/preview is client-side
  in the TASK-097 wizard.
- Delete is a hard delete; the server-side `archived` status enum is retained, only the
  Admin UI affordance is removed (TASK-096).
