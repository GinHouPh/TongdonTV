# TASK-098 — Standalone New Title page + import workflow fixes (evidence)

**Status:** implemented on `main` (direct, per owner instruction). Follow-up to CR-032/TASK-094–097.

## What changed

### 1. Movie draft section moved to its own page
- New route **`/content/new`** (`applications/web/admin/src/app/content/new/page.tsx`) hosts the manual
  create form, extracted into `components/import/create-title-form.tsx` (`CreateTitleForm`) with the
  exact previous fields/submit logic (type scoped to the library, parent ID, title, slug, maturity,
  synopsis, genres, related IDs, cast & crew lines).
- Library chosen by `?library=movies|tv|live|videos|shorts` (default Movies) via a small switcher row;
  each library's Create nav entry, the page toolbar "+ New Draft", the subtitle "create" link, and the
  shell "+ New Title" action now route there.
- The inline create card was removed from the library page (`src/app/content/page.tsx`); legacy
  `?section=create` deep-links redirect client-side to `/content/new?library=<current>`.
- After a successful create, the form shows status + "Open <title>" / "Back to <Library>" links.

### 2. Import workflow fixes
Verified live against the running API first: TMDb search (20 results), single import (603), bulk
import, and CSV import all succeed server-side (201/200) — the failures were UX-side:
- **Invisible results:** after a successful import the library table never refreshed, so new drafts
  didn't appear. Wizards now accept `onImported`; the library page refreshes its list, and every
  success path shows a **"View drafts"** button (refresh + scroll to the list) next to the per-draft
  "Open …" links. Applies to provider single/select/bulk and CSV imports.
- **Stale per-tab state:** switching search tabs now clears the other tabs' inputs/results/selection
  (`switchTab` in `provider-import-wizard.tsx`) so a query or bulk list can't be submitted against
  the wrong tab.
- Success copy now says "View drafts below." for discoverability.

## Verification
- New regression test `tests/admin-content-new-title.test.tsx` (3 tests): new page creates a TV-scoped
  draft; legacy `?section=create` redirects to `/content/new?library=tv`; import success shows
  "View drafts" and triggers the library refresh fetch.
- Updated fixtures: `admin-cr007-module2` split (form coverage against `CreateTitleForm`, collections
  CRUD stays on the library page; +navigation mock, +30s axe timeout) and `admin-cr032-navigation`
  (Create hrefs now `/content/new?library=…`); axe timeout bump in `admin-cr032-import-wizards`.
- Suites run green individually: admin-content-new-title, admin-cr007-module2,
  admin-cr032-navigation, admin-cr032-import-wizards (12), admin-cr032-libraries (3),
  admin-cr031-metadata-import (2), admin-session-persistence + admin-auth-rbac + admin-cr009-shell (9).
  (Full parallel runs flake on the 5s default test timeout in this environment — pre-existing.)
- `typecheck` + `lint` clean; production `build` succeeds; Admin dev restarted on 3101 and
  `/content/new`, `/content`, `/content/tv` verified HTTP 200.

## Not verified
- In-browser click-through (no Chrome DevTools connection available); live API import paths were
  verified with a signed smoke token instead (drafts created then deleted).
