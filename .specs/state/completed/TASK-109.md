# TASK-109 Completion Evidence - CR-043

**Task:** Content Studio routing, taxonomy scope & navigation stability
**CR:** CR-043 (approved)
**Date:** 2026-12-22
**Branch/state:** working tree on `main` (uncommitted, layered on slices 1-4 of the Live TV module and pre-existing taxonomy/persons WIP)

## Root causes fixed

- `resolveActiveLevel2` hardcoded `/content/collections`, `/content/genres`,
  `/content/tags` and `/content/categories` to Person and ignored
  `?library=` / `?from=`; `/content/new?library=tv` fell through to Movies.
- AdminShell snapshotted `module`/`section` from `window.location.search` in an
  effect keyed only on pathname, so query-only navigation left stale L2/L3 and
  resets caused active-item flicker; active L3 matching was path-only, so
  same-path taxonomy entries picked the wrong library.
- Collections/Genres/Tags read `?from=` once on mount via `window.location`
  and chips only changed local state without updating the URL; headers and
  cross-links hardcoded Content Studio/Person and lost the scope.
- Every page renders its own `<AdminShell>`, so client navigation remounted the
  shell and replayed CSS entry animations (`.admin-main > *`,
  `.admin-subsidebar`, `.admin-sidebar-module-meta`, `.admin-sidebar-link-label`,
  `.admin-logo-text`), producing the visible blink/refresh.

## What changed

- `src/lib/admin-navigation.ts`
  - Added `NavQueryContext`, `parseNavQuery(search)` and `hrefMatchesLocation`.
  - `resolveActiveLevel2` now accepts a query context (or the legacy
    `?section=` string): shared taxonomy resolves to the `?from=` library
    (bare defaults to Movies), Person resolves only for `/content/persons*`,
    `/content/categories` and `/content/tags?from=persons`; `/content/new?library=`
    resolves to that library's level-2; `/content/import-wizard` stays under
    root Import.
  - Added `resolveActiveLevel3` matching pathname + all href query params
    (preferring the most specific), honoring `selectedLevel3Id` only while it
    still matches the current URL.
  - Removed `cnt-person-collections`; Person keeps Category and Tag only.
- `src/lib/use-location-search.ts` (new) and `src/components/admin-shell.tsx`
  - `useLocationSearch()` subscribes to patched History API
    `pushState`/`replaceState` plus `popstate`/`hashchange` via
    `useSyncExternalStore` (SSR snapshot `""`), so the shell reacts to
    query-only navigation without extra page mocks.
  - Transient dock/L3 overrides reset on `pathname + search` changes; active
    L2/L3, breadcrumbs, sub-sidebar and context CTA derive from the live URL.
- Taxonomy pages (`collections`, `genres`, `tags`) now wrap inner content in
  `Suspense` and use `useSearchParams`/`useRouter`/`usePathname`:
  - `parseFromParam` shared helper; chips call
    `router.replace(pathname + qs, { scroll: false })`.
  - Collections/Genres treat legacy `?from=persons` as unscoped; Tags keeps
    Person scope (`?from=persons`) as the full shared tag list.
  - Context-aware headers/sibling links: media scope links back to the library
    route/label and preserves `?from=`; Person Tag scope links to
    `<< Persons` + Categories with no Collections; unscoped links to
    `<< Content Studio`.
- Content edit page taxonomy links append `?from=<libraryId>` computed from the
  title's media library; Person directory, Person edit and Categories link Tags
  to `/content/tags?from=persons`.
- `src/app/globals.css`: removed replaying entry `animation` declarations from
  `.admin-logo-text`, `.admin-sidebar-module-meta`, `.admin-sidebar-link-label`,
  `.admin-subsidebar` and `.admin-main > *`; keyframes and reduced-motion rules
  remain.
- Updated `.specs/contracts/ui_contracts.md` Admin route row for CR-043.

## Tests added / updated

- New `tests/admin-cr043-routing.test.tsx`: Collections/Genres/Tags URL-driven
  scope and chip `router.replace`, header/sibling link scoping, Person Tag scope
  without Collections, AdminShell `?from=`/`?library=` resolution and query-only
  navigation via `history.replaceState` (breadcrumb, sidebar, sub-sidebar),
  and CSS assertion that shell chrome has no replaying animations.
- `tests/admin-cr032-navigation.test.ts`: updated shared taxonomy expectations
  (resolve to `?from=` library / Movies bare, never Person), added
  `parseNavQuery`/`resolveActiveLevel3`/Person-no-Collections coverage.
- `tests/admin-ui-cleanup.test.tsx`: Person no longer has
  `/content/collections?from=persons`; keeps `/content/tags?from=persons`.
- `tests/admin-cr016-content-edit.test.tsx`: asserts taxonomy links are scoped
  to the title's library (`/content/collections|genres|tags?from=tv`).

## Verification results

| Check | Result |
| --- | --- |
| `pnpm --filter @tongdontv/admin test -- tests/admin-cr043-routing.test.tsx tests/admin-cr032-navigation.test.ts tests/admin-ui-cleanup.test.tsx tests/admin-person-taxonomy.test.tsx tests/admin-cr016-content-edit.test.tsx tests/admin-cr009-shell.test.tsx tests/admin-content-new-title.test.tsx tests/admin-live-tv-create.test.tsx tests/admin-live-tv-schedule.test.tsx tests/admin-cr032-libraries.test.tsx tests/admin-cr007-module2.test.tsx tests/admin-cr007-module1.test.tsx tests/admin-cr032-import-wizards.test.tsx` | 13 files, 67 tests passed |
| `pnpm --filter @tongdontv/admin typecheck` | clean |
| `pnpm --filter @tongdontv/admin lint` | 0 errors, 3 pre-existing warnings (`ASSET_KINDS`, `handleUploadAsset` in `content/[id]/page.tsx`; `<img>` in `content/page.tsx`) |
| `pnpm --filter @tongdontv/admin build` | passed; all Content Studio routes built including `/content/collections`, `/content/genres`, `/content/tags` |
| `bash .specs/tools/specs.sh check` | `check complete (profile: Deep): 0 failure(s), 0 warning(s)` |
