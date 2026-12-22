# TASK-108 Completion Evidence - CR-042

**Task:** Live TV taxonomy decision + Create Channel & Stream module
**CR:** CR-042 (approved)
**Date:** 2026-12-22
**Branch/state:** working tree on `main` (uncommitted, layered on slices 1-3 of the Live TV module and pre-existing taxonomy/persons WIP)

## Decision: Live TV Collections, Genres & Tags

**Keep** Collections, Genres and Tags for Live TV, consistent with the shared
CR-036/CR-037 taxonomy across all five libraries including `live_tv`.

- **Genres** are operationally meaningful: managed, assign-only names; the
  public `GET /api/v1/live-tv/schedule` response derives each channel's
  `category` from its first genre (falling back to `Live`) and returns the
  ordered `genres` list.
- **Collections** and **Tags** remain editorial/Admin catalog metadata attached
  via per-title metadata (`categoryId`, `collectionIds`, `tagIds`); they are
  not part of the public schedule payload.
- Per-library management pages (`/content/collections?from=live`,
  `/content/genres?from=live`, `/content/tags?from=live`) and the Live TV
  level-3 navigation entries stay unchanged.

## What changed

- Added dedicated route `/content/live/create` rendering
  `LiveTvCreateScreen` (`applications/web/admin/src/components/live-tv/live-tv-create-screen.tsx`).
- Form fields: Channel name, URL slug (auto-slug from name until manually
  edited), Channel number, Stream URL (optional; `http(s)` validation),
  Synopsis, Maturity rating.
- Assign-only taxonomy pickers loaded in parallel from `adminListCategories`,
  `adminListCollections`, `adminListGenres`, `adminListTags`: Category select,
  Collections checkboxes, ordered managed-genre picker showing the guide
  category note (first selected genre or fallback `Live`), Tags toggles, and
  links to the Live TV-scoped management pages (`?from=live`).
- Loading skeleton, taxonomy load error + retry, client validation, API error
  toast, success toast and result links to Edit channel (`/content/:id`), Open
  schedule (`/content/live/schedule?channel=:id`) and Back to Live TV
  (`/content/live`).
- Submit uses the existing `adminCreateTitle` (`POST /api/v1/admin/titles`)
  with `type: "live_tv"`, channel/stream fields, `genres`, and metadata
  `categoryId`, `collectionIds`, `tagIds` (flattened by the API client). No
  backend/API/schema/desktop changes.
- Entry points: nav `cnt-live-channels` -> `/content/live/create`; Live TV
  library toolbar "New draft" and `?section=create` redirect -> `/content/live/create`;
  schedule empty-state CTA -> `/content/live/create`; `/content/new?library=live`
  renders the same dedicated screen for back-compat.
- Updated `contracts/ui_contracts.md` Admin Console route row for
  `/content/live/create` and the taxonomy decision.

## Tests added / updated

- New `applications/web/admin/tests/admin-live-tv-create.test.tsx`: taxonomy
  loading and management links, auto-slug, ordered genre guide-category note,
  Category/Collections/Tags assignment, POST body assertions, validation
  (required fields + non-http(s) stream URL blocks the request), taxonomy
  error/retry and create API error toast, `/content/new?library=live`
  back-compat render, and axe-core zero violations.
- `admin-cr032-navigation.test.ts`: Live TV Create entry now expected at
  `/content/live/create`; added CR-042 test for the nav entry, route
  resolution under Live TV, and retention of the three Live TV taxonomy entries.
- `admin-live-tv-schedule.test.tsx`: empty-channels CTA href updated to
  `/content/live/create`.

## Verification results

| Check | Result |
| --- | --- |
| `pnpm --filter @tongdontv/admin test -- tests/admin-live-tv-create.test.tsx tests/admin-live-tv-schedule.test.tsx tests/admin-cr032-navigation.test.ts tests/admin-cr032-libraries.test.tsx tests/admin-content-new-title.test.tsx` | 5 files, 24 tests passed |
| Related regression run (`admin-cr016-content-edit`, `admin-ui-cleanup`, `admin-cr007-module2`, `admin-cr009-shell`) | 4 files, 16 tests passed |
| `pnpm --filter @tongdontv/admin typecheck` | clean |
| `pnpm --filter @tongdontv/admin lint` | 0 errors, 3 pre-existing warnings (`ASSET_KINDS`, `handleUploadAsset` in `content/[id]/page.tsx`; `<img>` in `content/page.tsx`) |
| `pnpm --filter @tongdontv/admin build` | passed; `/content/live/create` built as a static route |
| `bash .specs/tools/specs.sh check` | `check complete (profile: Deep): 0 failure(s), 0 warning(s)` |
