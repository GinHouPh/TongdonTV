# TASK-104 Completion Evidence - CR-038

**Task:** Admin Panel UI cleanup — global shell, Content Studio toolbar & Media Assets Manager, App Experience Widget Studio rework
**CR:** CR-038 (approved)
**Date:** 2026-12-21
**Branch/state:** `main` working tree (layered on pre-existing TASK-101/TASK-102 WIP; nothing reverted)

## What changed

### Global shell (`admin-shell.tsx`, `admin-navigation.ts`, `globals.css`)
- Removed the "Admin Studio" sub-logo (`admin-logo-sub`); sidebar shows brand mark + "TongdonTV" only.
- Removed every `description` from Level-2/Level-3 navigation entries (field removed from
  `Level3NavItem`; roadmap page no longer renders `l3.description`). Menu links are label-only.
- Removed the "Level 3 · Sections" kicker from the sub-sidebar header; item descriptions removed.
- Header is breadcrumbs-only: the duplicated visible H1 title row is gone. `<h1 className="sr-only">`
  remains for document semantics and keeps the dock-override label when switching modules.
- More breathing room: sidebar padding `18px 16px` (collapsed `18px 12px`), roomier sidebar/sub-sidebar
  links and gaps, header padding `10px 20px`, main padding `10px 12px 28px`, stack gaps `16/14px`.
  Twin sidebar columns stay at the TASK-072 184px contract.
- Context CTA is library-aware: `/content/new?library=<movies|tv|live|videos|shorts>` derived from the
  active Level-2/path; Person resolves to `+ New Person` → `/content/persons/new`.

### Content Studio (`content/page.tsx`, `content/assets/page.tsx`, `taxonomy-library-chips.tsx`)
- Toolbar is one row (`flex-wrap: nowrap`, overflow-x auto) with icon-only actions using
  `.admin-icon-action` (`aria-label`, `title`, `data-hint`, count badge): Select all matching,
  Submit for review, Bulk approve, Bulk publish, Send to draft, Territorial rights, Delete selected,
  Advanced filter, Import `<library>` titles, New draft.
- Status select + search are compact single-line controls (still labelled "Editorial Status" /
  "Search titles").
- Person independence in `resolveActiveLevel2`: `/content/person*`, `/content/categories`,
  `/content/tags`, `/content/collections`, `/content/genres` resolve to `cnt-person`; Person gains a
  `Collections` level-3 entry and `?from=persons` support in `taxonomy-library-chips.tsx`.
- New `/content/assets` **Media & Assets Manager**: catalog title list with search, asset processing
  drawer per title (existing assets + presigned multi-kind upload via `/admin/assets/upload-url` and
  PUT to storage). Old `/content?section=assets` links replaced with `/content/assets`.

### App Experience (`experience/page.tsx`, `experience/pages/page.tsx`, `experience/studio/page.tsx`)
- Pages directory / Header & Menus use full-width containers (`exp-pages-fullwidth`), full-width
  grid/table.
- Widget Studio wording: "Widget Toolbox", "Widget Stack", "Widget Properties".
- Toolbox and properties panes are sticky/static (`exp-pane-sticky`) while the stack scrolls.
- Widget categories expand/collapse (`.exp-category-head`, chevron icons, `aria-expanded`);
  search auto-expands matches.
- Widgets render as square 2-column thumbnails (`.exp-toolbox-grid` / `.exp-widget-thumb`: glyph,
  name, `+` add button; still draggable to the stack).
- Page stack stays drag-reorderable with visible drag handle + drop indicators
  (`exp-stack-dragging`, `exp-stack-drop-before/after`).
- Properties grouped into tabs: Content / Layout / Data / Media (`role="tablist"`,
  `.exp-props-tabs`).
- Inline Device Layout Preview removed. The page header now carries a combined
  Desktop/Mobile/Tablet/TV icon group opening a dimmed/blurred modal
  (`.exp-device-preview-modal-backdrop` / `.exp-device-preview-modal`) with its own viewport icon
  switcher (adds tablet frame `exp-device-frame--tablet`); all preview content, TV safe-area view
  and test ids preserved.

## Tests

### Added
- `applications/web/admin/tests/admin-ui-cleanup.test.tsx` — covers: shell logo/descriptions/
  Level-3 kicker/duplicate title removed; library-scoped CTA + Person CTA; navigation data without
  descriptions, Person collections and `/content/assets` links; icon-only toolbar with tooltips and
  `?library=tv` create/import links; Media & Assets Manager list + asset drawer; Widget Studio
  rename, sticky panes, collapsible square thumbnail grid, property tabs, header preview modal
  (desktop/tablet/TV) and drag handle hooks.

### Repointed (intentional behavior changes; no assertions deleted or loosened)
- `admin-bulk-actions.test.tsx`: icon-only accessible names (`Bulk approve (2)`, `Bulk publish (2)`,
  `Send to draft (2)`, `Territorial rights (N)`).
- `admin-cr032-navigation.test.ts`: CR-038 Person independence — collections/genres/tags now resolve
  to Person (previously Movies).
- `admin-m2-hardening.test.tsx`: TV preview now opened from the header "Open TV preview" icon.
- Playwright specs (`admin-live.spec.ts`, `admin-m2-hardening.spec.ts`,
  `admin-cr017-experience.spec.ts`): open the preview modal from the header icon and assert against
  `device-preview-desktop` / `device-preview-tv`.
- Added `next/navigation` mocks to `admin-cr006-workflows.test.tsx`, `admin-cr012-layout.test.tsx`,
  `admin-s002.test.tsx` — fixes the 3 pre-existing `useRouter` invariant failures noted in
  TASK-102 evidence (content page already used `useRouter` before CR-038).

## Follow-up round (same CR-038, 2026-12-21)

- **Sticky panes + stack scroll:** all three studio panes now carry `exp-pane-sticky`; the middle
  pane adds `exp-stack-pane` (sticky, bounded to the viewport) and its `.exp-section-canvas` gets
  `max-height` + `overflow-y: auto`, so the page stack shows its own scrollbar once it overflows the
  screen. Sticky/scroll is disabled below 1200px where the panes stack vertically.
- **Compact widget browser:** `.admin-workspace .exp-3pane-builder` columns narrowed
  (`minmax(176px, 0.56fr)` for the toolbox) and thumbnails scaled ~30% down (grid gap 7px,
  padding 8px/5px, icon 16px, name 0.68rem, add button 20px).
- **Drag & drop:** toolbox widgets set `effectAllowed="copy"` and can be dropped on the empty canvas
  (append) or on a card before/after based on pointer position, with drop indicators during the drag;
  stack cards reorder via dragover/drop with correct target-index normalization and `effectAllowed="move"`.
  Shared `resetDragState()` clears all drag state on drag end / drop.
- **Hero-first rule change:** `pageRequiresLeadingHero(slug)` in `experience-helpers.ts` exempts
  Live TV (`live`, `live-tv*`), Genres (`genre*`), Playlist (`playlist*`, `my-list*`) and Library
  (`library*`, `libraries*`). The studio banner now only appears on catalog pages lacking a leading
  hero and the copy states the exemption.

### Tests added (follow-up)
- `admin-experience-hero-rule.test.ts`: helper coverage for required catalog slugs and exempt Live TV /
  Genres / Playlist / Library slugs.
- `admin-ui-cleanup.test.tsx`: CSS contract test for sticky stack scroll + compact thumbnails; DnD
  test covering toolbox → canvas append, before/after insertion by pointer Y, and in-stack reorder;
  hero banner visibility per page slug.

### Follow-up 2 — Widget Browser sticky fix (2026-12-22)
Root cause: all three panes were capped to viewport height, so the 3-pane grid itself was only
~one viewport tall and `position: sticky` had almost no scroll range to engage.
Fix: on desktop (>1200px) the studio page root (`exp-studio-page`) is a viewport-locked flex
column (`height: calc(100dvh - 58px)`); the 3-pane builder fills the remaining height and each pane
fills its column height and scrolls internally:
- Widget Toolbox (`exp-toolbox-pane`): card fills height; the widget list (`exp-toolbox-panel`) is
  the scroll container, so the scrollbar lives inside the Widget Browser with its heading fixed.
- Widget Stack (`exp-stack-pane`): the stack form (`exp-stack-form`) fills height and the section
  canvas is the scroll container (save controls stay visible below it).
- Widget Properties (`exp-props-pane`): fills height and scrolls inside the pane.
At ≤1200px the panes fall back to normal stacked flow. Tests updated for the new layout hooks and
CSS contract.

### Follow-up verification
- `pnpm --filter @tongdontv/admin test`: 28 files, 124 tests passed.
- `typecheck`: clean; `lint`: 0 errors, 3 pre-existing warnings; `build`: succeeds.
- Visual browser pass for the sticky/scroll behaviour and drag feel still recommended.

## Verification results

| Check | Result |
| --- | --- |
| `pnpm --filter @tongdontv/admin test` | 27 files, 104 tests passed |
| `pnpm --filter @tongdontv/admin typecheck` | clean |
| `pnpm --filter @tongdontv/admin lint` | 0 errors, 3 pre-existing warnings (`content/[id]` unused helpers, `<img>` in content table) |
| `pnpm --filter @tongdontv/admin build` | succeeds; `/content/assets` present in route table |
| `bash .specs/tools/specs.sh check --strict` | 0 failures, 0 warnings |
| `bash .specs/tools/specs.sh scope TASK-104` | all CR-038 admin files in scope; the only files listed out of scope are the pre-existing TASK-101/TASK-102 WIP (backend taxonomy/genres, shared packages, flutter, `.env.example`, prior evidence files) |

## Notes / follow-ups
- All changes remain uncommitted on `main`, layered on the pre-existing TASK-101/TASK-102 WIP which
  was preserved.
- Visual behaviour (sticky panes, modal blur, square thumbnails, one-row toolbar at narrow widths)
  was verified by build/type/tests only; a live browser pass is recommended.
