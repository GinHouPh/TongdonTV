# TASK-100 — Root Import menu, CSV-only libraries, header removal, standalone Collections page, sample CSVs (evidence)

**Status:** implemented on `main` (direct, per owner instruction). Follow-up to TASK-099 (library
list / import-page split) and CR-032.

## What changed

### 1. Import is a root level-2 sidebar group (Content Studio > Import)
- New level-2 entry `cnt-import` (`/content/import-wizard`) with level-3s per library:
  Import Movies / TV Shows (TMDb, OMDb, CSV) and Import Live TV / Videos / Shorts (CSV only).
- The per-library nested Import entries (`cnt-*-import`) were removed from Movies/TV/Live/Videos/Shorts.
- `resolveActiveLevel2` longest-prefix matching now resolves `/content/import-wizard` to Import.
- Every library also gained a symmetric list level-3 (`cnt-tv-list`, `cnt-live-list`,
  `cnt-vid-list`, `cnt-short-list`) pointing at its own route, matching Movies > Movies.

### 2. Live TV, Videos and Shorts import by CSV only
- `csvOnlyImport: true` added to the live/videos/shorts library configs.
- The import-wizard page hides the TMDb/OMDb tabs for those libraries, forces the CSV source,
  ignores any provider `?source=` param, and says so in the subtitle. Movies/TV keep all three tabs.
- The provider wizard's unsupported-library notice is now unreachable from the page (kept as a guard).

### 3. Library page headers removed
- The `<section data-testid="content-library-heading">` block (h1 + "Browse, edit, and manage…"
  subtitle) was deleted from all five library routes; lists open straight into the
  filter/action toolbar. The wizards' "View drafts" fallback no longer looks for the heading —
  it navigates straight back to `library.route`.

### 4. Categories & Collections on its own routed page
- Extracted verbatim from the library page: state, `loadCollections`, `handleSaveCollection`,
  `handleDeleteCollection`, and the card/form → new `/content/collections` page.
- Sidebar `cnt-collections` (+ CRUD / Title Assignment level-3s) now point at `/content/collections`.
- Legacy `/content?section=collections` redirects to `/content/collections`.
- Static segment wins over `/content/[id]` in Next.js routing (build confirms both routes).

### 5. Sample CSV for every CSV import feature
- `SAMPLE_CSV_BY_LIBRARY` in `csv-import-wizard.tsx`: one sample per library (movies, tv
  series/season/episode, live_tv w/ `channelNumber`+`streamUrl`, trailer/audio, short) covering
  required columns plus key TMDb-aligned metadata (`;` lists, `castCrew Name:Role;…`, numerics, booleans).
- "Use sample CSV" loads it into the paste box and runs the real preview;
  "Download sample (.csv)" downloads `sample-<library>.csv`.

## Verification
- Suites green individually: `admin-cr032-navigation` (root Import, list entries, no nested Import,
  collections route, active-level-2 resolution), `admin-cr032-import-wizards` (14 — CSV-only tabs for
  live/videos/shorts, every sample parses cleanly), `admin-cr007-module2` (Collections CRUD on the new
  page + axe 0), `admin-content-new-title`, `admin-cr031-metadata-import`, `admin-cr032-libraries`,
  `admin-cr009-shell`, `admin-session-persistence`. Playwright spec `admin-cr007-module2.spec.ts`
  updated to navigate via the sidebar to `/content/collections`.
- `typecheck` + `lint` clean; production `build` succeeds (shows `/content/collections` static route);
  dev restarted on 3101; `/content`, `/content/tv`, `/content/live`, `/content/videos`,
  `/content/shorts`, `/content/collections`, import-wizard (movies/videos/live), `/content/new`,
  legacy `?section=collections` all verified HTTP 200.
- **Pre-existing failures (unchanged, verified on clean `main` in TASK-099):** `admin-cr016`,
  `admin-cr006-workflows`, `admin-cr012-layout`, `admin-m2-hardening`, `admin-s002` — same five.

## Not verified
- In-browser click-through (no Chrome DevTools connection available).
