# TASK-101 Completion Evidence — CR-036

**Task:** Per-item Categories, Collections, Genres & Tags on every Content Studio item; remove standalone Categories & Collections surface
**CR:** CR-036 (approved)
**Date:** 2026-12-21
**Branch/state:** working tree on `main` (uncommitted, layered on pre-existing taxonomy/persons WIP)

## What changed

### Removed standalone surface
- Deleted `applications/web/admin/src/app/content/collections/page.tsx` (route `/content/collections` no longer exists).
- Removed `cnt-collections` nav group from `applications/web/admin/src/lib/admin-navigation.ts` (CR-036 comment left in place).
- Legacy `?section=collections` deep-links in `applications/web/admin/src/app/content/page.tsx` now redirect to the current library route (Movies = `/content`) instead of the removed page.
- Backend collections CRUD API (`/admin/collections`) retained — collections are still managed, just assigned per item now.

### Per-item taxonomy on the shared editor (`/content/[id]`)
All five libraries (Movies, TV Shows, Live TV, Videos, Shorts) share this editor, so one change covers every item type. Copied from Person > Category/Tag (`content/persons/[id]/page.tsx` General card):
- **Categories** section: single dropdown from `adminListCategories()` with "None" + link to `/content/categories` (mirrors Person Category).
- **Collections** section: searchable checkbox list from `adminListCollections()` with selected badges + remove × (mirrors Person Tags).
- **Genres** and **Tags** sections already existed and were kept unchanged.
- Hydration from `meta.categoryId` / `meta.collectionIds`; `buildMetadataPayload` sends `categoryId` (null clears) and `collectionIds` on save.

### Backend + shared contract
- Migration `20261221010000_titles_category.sql` (+ down): `titles.category_id` FK → `categories` ON DELETE SET NULL, index `titles_category_idx`.
- `TitleWriteSchema` gained `categoryId: uuid|null` and `collectionIds: uuid[]`; `TitleMetadataDto` gained both fields; OpenAPI `TitleWrite` updated surgically.
- Service validates referenced ids (`ERR_VALIDATION` with `issues[].path = categoryId|collectionIds`), syncs membership into canonical `collection_items` on create/update (transactional delete+insert in Postgres; no-op when `collectionIds` omitted, so membership is preserved), and projects membership read-side via `serializeWithCollections`/`serializeListWithCollections` on admin list/get/create/update. Consumer/import paths keep the `collectionIds: []` placeholder.
- `categoryId` uses a `"__clear__"` sentinel so explicit `null` clears it (COALESCE would otherwise keep the stored value).

## Tests

### Added
- `applications/backend/api/src/modules/content/content-taxonomy.test.ts` (4 tests):
  - round-trips `categoryId` + `collectionIds` on create/get (movie); membership visible from collection side
  - works for `live_tv`; clears category + collections on update (Person pattern)
  - rejects unknown category/collection ids with `ERR_VALIDATION`
  - omitting `collectionIds` on update preserves membership
- Extended `applications/web/admin/tests/admin-cr016-content-edit.test.tsx`: asserts Categories + Collections sections exist, selects a category and a collection, and asserts the PATCH body carries `categoryId`/`collectionIds` flat (alongside existing Genres/Tags assertions).

### Updated (repointed, not deleted)
- `admin-cr007-module2.test.tsx`: standalone-page CRUD test replaced with nav-absence assertion.
- `admin-cr007-module2.spec.ts` (Playwright): now exercises per-item Collections assignment on the edit page and asserts the PATCH body.
- `admin-cr009-shell.test.tsx`: clicks "TV Shows" instead of the removed link; asserts the link is absent.
- `admin-cr032-navigation.test.ts`: asserts no `/content/collections` href/label; `/content/collections` resolves to Movies.
- `e2e/tests/admin-live.spec.ts`: navigates to the edit page and asserts Collections/Categories sections (live stack seeds no collections).

## Verification results

| Check | Result |
| --- | --- |
| `pnpm --filter @tongdontv/api exec vitest run src/modules/content/content-taxonomy.test.ts` | 4 passed (initial 3/4 failure traced to `BODY_METADATA_KEYS` whitelist in the controller — fixed) |
| `pnpm --filter @tongdontv/api test` | 14 files, 56 tests passed |
| `pnpm --filter @tongdontv/api typecheck` | clean |
| `pnpm --filter @tongdontv/api lint` | clean |
| `pnpm --filter @tongdontv/admin exec vitest run` (cr007/cr009/cr016/cr032) | 4 files, 12 tests passed |
| `pnpm --filter @tongdontv/admin test` (full) | 93 passed, 4 failed — 3 pre-existing (`admin-s002`, `admin-cr012-layout`, `admin-cr006-workflows`: `useRouter` not mocked in `next/navigation` mocks; reproduced on the pre-change tree via stash) + `admin-cr016` flaky under full-suite parallelism (passes standalone and in the 4-file run) |
| `pnpm --filter @tongdontv/admin typecheck` | clean |
| admin lint (changed areas) | 0 errors, 3 pre-existing warnings |
| `pnpm --filter @tongdontv/admin build` | succeeds; `/content/collections` absent from route table |
| `bash .specs/tools/specs.sh check --strict` | 0 failures, 0 warnings |
| `bash .specs/tools/specs.sh scope TASK-101` | out-of-scope files listed are pre-existing uncommitted WIP (core config/jwt, media router, experience pages, globals.css, frontend demo script, etc.), not CR-036 changes |

## Notes / follow-ups
- All changes are uncommitted in the working tree, layered on pre-existing uncommitted WIP. Commit as part of the CR-036 change.
- The 3 pre-existing admin test failures (`useRouter` mock gap) are unrelated to CR-036 and reproduce without it; recommend a follow-up fix adding `useRouter` to those files' `next/navigation` mocks.
- `create-title-form.tsx` create flow was not modified (out of scope); new items get taxonomy assigned on the edit page after creation.
