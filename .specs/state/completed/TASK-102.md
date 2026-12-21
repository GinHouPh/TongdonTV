# TASK-102 Completion Evidence — CR-037

**Task:** Manage Collections, Genres & Tags from every library menu; media edit only assigns existing items
**CR:** CR-037 (approved)
**Date:** 2026-12-21
**Branch/state:** working tree on `main` (uncommitted, layered on CR-036 + pre-existing taxonomy/persons WIP)

## What changed

### Model (per user decision)
Collections, Genres, Tags are **shared sets** reached from every library menu
(scope confirmed: not per-library silos). Items are **created once** on the
shared management pages; media edit mode only **assigns** existing items.
Category management stays under Person (CR-037 directive names only
Collections, Genres, Tags).

### Navigation (`admin-navigation.ts`)
Each of the five library level-2 groups (Movies, TV Shows, Live TV, Videos,
Shorts) gains level-3 entries — **Collections**, **Genres**, **Tags** —
linking to the shared pages scoped by `?from=<libraryId>`.

### Management pages
- **Collections** (`/content/collections`): restored after CR-036 removed it.
  Full CRUD (title/slug/kind/sort-order/title-IDs) plus a library chip row
  with per-library usage counts ("Used in: Movies · TV Shows…") and
  `?from=` scoping derived from collection membership projected onto titles.
- **Genres** (`/content/genres`): new page mirroring Tags (create/edit/
  search/bulk-delete) with the library chip row and per-library usage counts
  derived from `titles.genres`.
- **Tags** (`/content/tags`): gained the same library chip row with counts
  and `?from=` scoping (usage from `metadata.tagIds`).
- Shared chip component: `src/app/content/taxonomy-library-chips.tsx`.
- Legacy `?section=collections` deep-links now redirect to
  `/content/collections?from=<libraryId>` (CR-036 redirected to the list).

### Editor becomes assign-only (`content/[id]/page.tsx`)
- **Genres**: free-text creation removed (typed-on-Enter + Add button gone).
  Suggestions now come from `adminListGenres()` (managed items only), with a
  "Manage genres" link. Legacy assigned names not in the managed set remain
  removable but cannot be re-added.
- **Tags**: already assign-only (managed picker) — kept; empty state links to
  the Tags page.
- **Collections**: picker unchanged; empty state now links to the restored
  Collections page.
- **Categories**: unchanged (Person pattern, CR-036).

### Backend
- New `genres` table (migration `20261221020000_genres.sql` + down),
  seed-if-missing from distinct stored `titles.genres` names so existing
  assignments stay valid.
- `/admin/genres` CRUD + bulk-delete mirroring Tags in the taxonomy module
  (schema/service/controller/router, both repositories), with roles
  `cms.genre.*` and audit events.
- Title writes validate `genres[]` against managed genres
  (`ContentRepository.listGenreNames()`; `ERR_VALIDATION` with
  `issues[0].path = "genres"` on unknown names) on both create and update —
  assignment is by name into the existing `titles.genres` jsonb.
- Shared contract: `GenreDto`/`GenreWriteDto` in shared_models, genre client
  methods in api_client, OpenAPI `/admin/genres*` endpoints + `Genre` schemas
  + TitleWrite genres note (surgical edits only).

## Tests

### Added
- `content-taxonomy.test.ts`: CR-037 test — managed genre assignment
  round-trip; unknown genre rejected on create with `ERR_VALIDATION`
  (`path: genres`); unknown genre rejected on update too.
- `admin-cr032-navigation.test.ts`: CR-037 test — Collections/Genres/Tags
  level-3 entries (`?from=`) exist under all five libraries.

### Updated (repointed, not deleted)
- `admin-cr016-content-edit.test.tsx`: mocks `/api/v1/admin/genres`; genre
  flow now asserts free-text Enter does **not** create a chip and picking the
  managed "+ Drama" chip does; PATCH body assertion unchanged.
- `applications/backend/api/src/modules/identity/admin-cr007.test.ts`: seeds
  the managed genres the legacy test assigns (CR-037 validation).
- `admin-cr032-navigation.test.ts` / `admin-cr007-module2.test.tsx`: CR-036
  "route removed" assertions repointed to CR-037 semantics (no standalone
  level-2 entry; per-library level-3 entries; route resolution).

## Verification results

| Check | Result |
| --- | --- |
| `pnpm --filter @tongdontv/api test` | 14 files, 57 tests passed (was 56; +1 CR-037 genre validation test) |
| `pnpm --filter @tongdontv/api typecheck` | clean |
| `pnpm --filter @tongdontv/api lint` | clean |
| `pnpm --filter @tongdontv/admin test` (full) | 95 passed, 3 failed — the 3 pre-existing failures (`admin-s002`, `admin-cr012-layout`, `admin-cr006-workflows`: `useRouter` not mocked; see TASK-101 evidence). CR-016 passes in the full run this time. |
| Targeted admin run (cr016 + cr032 + cr007-module2) | 3 files, 11 tests passed |
| `pnpm --filter @tongdontv/admin typecheck` | clean (after rebuilding shared_models/api_client dist) |
| `pnpm --filter @tongdontv/admin lint` | 0 errors, 3 pre-existing warnings (`ASSET_KINDS`, `handleUploadAsset`, `<img>`) |
| `pnpm --filter @tongdontv/admin build` | succeeds; `/content/collections`, `/content/genres`, `/content/tags` in route table |
| `bash .specs/tools/specs.sh check --strict` | 0 failures, 0 warnings |
| `bash .specs/tools/specs.sh scope TASK-102` | CR-037 files in scope; listed out-of-scope files are pre-existing WIP (core config/jwt, media router, experience pages, globals.css, frontend demo script, api.ts/markdown.ts) plus TASK-101 evidence and the one-line genre seed in the identity test (noted above) |

## Notes / follow-ups
- All changes are uncommitted in the working tree, layered on CR-036 WORK +
  pre-existing uncommitted WIP. Commit as part of the CR-037 change.
- The 3 pre-existing admin test failures (`useRouter` mock gap) are unrelated
  to CR-037; recommend a follow-up fix adding `useRouter` to those files'
  `next/navigation` mocks.
- Usage counts are computed client-side from the first 500 titles per
  library (same pattern as other admin pages); large catalogs may undercount.
- `create-title-form.tsx` create flow was not modified (out of scope); new
  items get taxonomy assigned on the edit page after creation — but note the
  create form should not send free-text genres (API now rejects unmanaged
  names with 400), consistent with the assign-only model.
