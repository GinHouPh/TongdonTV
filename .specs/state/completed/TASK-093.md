---
task: TASK-093
slice: S-010
title: TMDb & OMDb Metadata Import Into Content Studio (`CR-031`)
session: xx-20261219-151605
branch: agent/xx-20261219-151605
completed_at: 2026-12-19
status: done
---

# TASK-093 Completion Evidence

## What was delivered

Server-proxied TMDb/OMDb metadata import in Admin Content Studio (CR-031, Option A). API keys
never reach the browser, DTOs, logs, or error bodies (`DR-005`); import always creates a
**draft** title through the existing create path.

- `applications/backend/services/content/metadata-import.ts` — pure mappers
  (`slugifyImportTitle`, `mapTmdbSearchResults`, `mapTmdbDetailToImportDraft`,
  `mapOmdbSearchResults`, `mapOmdbDetailToImportDraft`): TMDb `/search/multi` (people skipped),
  w500/w1280 images, US certification → `g/pg/pg13/r/adult` (fallback `pg13`), cast capped at
  20, Directors-only crew; OMDb `N/A` cleanup, `Rated` normalization, Actors→Cast + Director→Director.
- `applications/backend/api/src/modules/content/metadata-import.client.ts` — outbound client with
  8s `AbortSignal.timeout`; TMDb detail fans out credits/external_ids/ratings (sub-failures
  degrade to null, main detail failure → redacted `503 ERR_PROVIDER_UNAVAILABLE`); OMDb
  no-match → `404 ERR_NOT_FOUND`.
- `content.service.ts` — `resolveMetadataProviderKey` (env `TMDB_API_KEY`/`OMDB_API_KEY` first,
  then encrypted provider-config store `metadata_tmdb`/`metadata_omdb` `apiKey` field via
  `APP_ENCRYPTION_KEY`), `adminSearchMetadataImport`, `adminImportMetadataTitle` (EDITOR_ROLES +
  audit `cms.title.metadata_import`; synopsis gains `[Imported from …]` facts line; slug collision
  retry `{slug}-{source}-{externalId}` then `409 ERR_CONFLICT`; returns `importedFrom`).
- `content.repository.ts` — `getMetadataProviderApiKey` on both repositories (in-memory Map;
  Postgres `streaming_providers` decrypt, fail-closed to null).
- `content.controller.ts` / `content.router.ts` / `content.schema.ts` — strict Zod schemas,
  `POST /admin/titles/import/search` + `POST /admin/titles/import` registered before
  `GET /admin/titles`; injectable `metadataImportFetch` for tests.
- `packages/shared/api_contracts/openapi.json` — two operations + `MetadataImport*`
  requestBodies/schemas; `content.test.ts`/`openapi.test.ts` extended (`requiredOperations`).
- `packages/react/shared_models/src/index.ts` — `MetadataImportSource/MediaType/SearchResultDto/
  SearchRequestDto/RequestDto/TitleDetailDto`.
- `packages/react/api_client/src/index.ts` — `adminSearchMetadataImport`, `adminImportMetadataTitle`.
- `applications/web/admin/src/app/content/page.tsx` — **Import Metadata** card above Create
  Draft: source toggle (TMDb/OMDb), search input + results (poster/title/year/type/source id),
  per-result *Import as Draft*, OMDb IMDb-id direct lookup, success/error toasts via existing
  status/error messages, library refresh after import.
- `.env.example`, `.specs/implementation/infrastructure.md`, `.specs/contracts/api_contracts.md`,
  `.specs/contracts/ui_contracts.md` — env schema rows + contract rows for the new operations/UI.

## Tests first (failing before implementation)

- `applications/backend/services/content/content.test.ts` — 7 new CR-031 mapping tests
  (red first: `mapOmdbDetailToImportDraft is not a function`).
- `applications/backend/api/src/modules/content/metadata-import.test.ts` — 7 endpoint tests with
  stubbed upstream fetch (red first: routes 404'd): TMDb search (key in outbound URL only, never
  echoed), TMDb import-as-draft, OMDb search+import+IMDb lookup, missing-key `503`, upstream `503`,
  OMDb no-match `404`, viewer `403`.
- `packages/react/api_client/src/client.test.ts` — CR-031 search/import method coverage.
- `applications/web/admin/tests/admin-cr031-metadata-import.test.tsx` — search→results→import→
  library refresh and OMDb IMDb-id direct import, `0` axe-core violations (red first: card absent).

## Verification evidence

- `pnpm --filter @tongdontv/api test` — 9 files / 29 tests passed (incl. OpenAPI contract test).
- `pnpm --filter @tongdontv/api typecheck && lint && build` — pass.
- `pnpm --filter @tongdontv/services test` — 5 files / 23 tests passed.
- `pnpm --filter @tongdontv/react-api-client test` — 7 passed; typecheck/lint pass.
- `pnpm --filter @tongdontv/react-shared-models test` — no test script defined (exits 0);
  typecheck/lint/build pass.
- `pnpm --filter @tongdontv/admin test` — 18 files / 53 tests passed (axe 0 violations in new tests).
- `pnpm --filter @tongdontv/admin typecheck && lint && build` — pass (`/content` static).

## Scope compliance

Changed only TASK-093 INCLUDED paths (`modules/content/**`, `services/content/**`,
`react/shared_models/**`, `react/api_client/**`, `shared/api_contracts/**`,
`applications/web/admin/**`, `.env.example`) plus protocol/spec files (CR-031, TASK-093,
contract/infra doc rows, session/messages/evidence) and `openapi.test.ts` (required-operations
extension named in the task's Tests first). Manual scope check (`specs.sh` fails under WSL on the
Windows-path worktree, same limitation as the claim): all non-spec changed files are inside
INCLUDED; no EXCLUDED paths touched.

## Assumptions & limitations

- OMDb search is movie-only (`type=movie`); series results are still mapped if returned. TMDb
  search covers movie+tv via `/search/multi`.
- Year filter is TMDb-only (OMDb search has no year parameter); DTO accepts `year` for both.
- Imported poster/backdrop URLs are stored as synopsis facts (no asset upload in this task), so
  editors still upload real media via the existing asset flow.
- Live upstream calls were not exercised with real keys (no keys in this environment); behavior
  is covered by stubbed-fetch tests asserting key placement/redaction.
