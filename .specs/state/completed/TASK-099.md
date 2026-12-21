# TASK-099 — Separate List / Edit / Import surfaces; resolve WF-001 menu (evidence)

**Status:** implemented on `main` (direct, per owner instruction). Follow-up to CR-032 / TASK-093–098.

## What changed

### 1. Library route is now list-only (Movies > Movies)
- The singleton Content Studio library page (`src/app/content/page.tsx`, all five library routes
  re-export it) now hosts only: heading, filter + action toolbar, advanced filter drawer,
  Editorial Catalog (table/cover grid + pagination), delete/bulk-delete confirms, preview player,
  and Categories & Collections.
- The embedded Import section (source tabs + wizards) was removed; the toolbar "Import" button and
  subtitle link now go to the import page. Legacy `?section=import` deep-links redirect to
  `/content/import-wizard?library=<current>` carrying `?source=` through; `?section=create` still
  redirects to `/content/new`.
- Editing stays where it already was: `/content/[id]` (metadata/assets/territories/publishing tabs).

### 2. Import lives on its own clean page
- New route **`/content/import-wizard`** (`src/app/content/import-wizard/page.tsx`): compact header,
  library switcher (`?library=movies|tv|live|videos|shorts`, default Movies), and the TMDb/OMDb/CSV
  source tabs with the existing wizards, unchanged. Source preselected via `?source=tmdb|omdb|csv`.
- Wizards gained a standalone fallback: with no embedded list to scroll to, "View drafts" now
  navigates back to the library list (`library.route`); per-draft "Open …" links unchanged.
- Legacy `/content/import`, `/content/import/tmdb|omdb|csv` redirects retargeted at the new page.

### 3. Navigation
- Added **Movies > Movies** level-3 entry (`cnt-mov-list` → `/content`, the Editorial Catalog list).
- All per-library Import entries now point at `/content/import-wizard?library=<id>`.

### 4. Publishing Workflow (WF-001) — removed from the menu, kept where it works
- Removed the `cnt-mov-workflow` / `cnt-tv-workflow` sidebar entries: they pointed at
  `?section=workflow`, a section that never existed on the library page (dead links).
- WF-001 itself is **not** removed as a feature: the complete workflow surface already lives in the
  title editor's "Publishing & WF-001" tab (`/content/[id]?section=publishing`) — current-state and
  blocker strip, ready-asset count, schedule `publishAt`, and Submit Review / Approve / Schedule /
  Publish transitions via `adminTransitionTitle`, with server blockers surfaced. The list page keeps
  its Publish icon and bulk "Submit Selected for Review". A sidebar link to a per-title workflow
  made no sense without a title context, so removal (not completion) is the correct call.

## Verification
- Updated suites (run green individually): `admin-cr032-navigation` (new hrefs, Movies list entry,
  WF entries gone), `admin-cr032-import-wizards` (12, re-pointed at the import page; fetch indices
  adjusted since the page makes no titles fetch), `admin-cr031-metadata-import` (2, same),
  `admin-content-new-title` (now 4 incl. `?section=import` redirect + list-only assertion),
  `admin-session-persistence` (5), `admin-cr032-libraries` (3), CR-016 editor tests (2 of 3).
- `typecheck` + `lint` clean; production `build` succeeds; Admin dev restarted on 3101 and
  `/content`, `/content/tv`, `/content/import-wizard?library=movies|live`, `/content/new`,
  `/content/import`, `/content/import/tmdb` all verified HTTP 200.
- **Pre-existing failures (verified identical on clean `main` via stash):**
  `admin-cr016` toolbar test, `admin-cr006-workflows`, `admin-cr012-layout`, `admin-m2-hardening`,
  `admin-s002` — library-page suites that fail on the session-restore gate / missing-router-mock,
  unrelated to this split. Not weakened or skipped; flagged here for a follow-up.

## Not verified
- In-browser click-through (no Chrome DevTools connection available).
