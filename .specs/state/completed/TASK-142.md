# Completion Evidence: TASK-142

**Task:** `TASK-142` — Media Manager Full Columns & Collapsible Preview Pane (`CR-067`)
**Date:** 2027-01-02
**Status:** complete

## Summary of Changes
- **Full Table & Card Columns (`media-manager-workbench.tsx`):** Added `Type`, `Maturity`, `Version`, `Status` (`editorialStatus`), and `Action` (`Edit Media` link to `/content/[id]` + `Delete` via `adminDeleteTitle`) to List & Grid views.
- **Collapsible On-Click Preview Pane (`media-manager-workbench.tsx`, `media-manager-inspector.tsx`, `globals.css`):** Right Preview Detail Pane starts collapsed (`.mm-split-pane--full` full width), opens automatically when an item/node is clicked, and can be toggled/collapsed via the header `Collapse` button or filter-bar Preview toggle.
- **Back-Link Routing (`applications/web/admin/src/app/content/[id]/page.tsx`):** Updated `« Back to …` link to route back to `/content/media-manager?tab=movies|tv|live|videos`.
- **Tests:** Updated `admin-cr057-media-manager.test.tsx`, `admin-cr059-movies-v5.test.tsx`, and `admin-cr062-phase4-scraper.test.tsx`.

## Verification
- `pnpm --filter @tongdontv/admin test -- --testTimeout=15000 tests/admin-cr057-media-manager.test.tsx tests/admin-cr059-movies-v5.test.tsx tests/admin-cr060-phase2-trees.test.tsx tests/admin-cr061-phase3-ott.test.tsx tests/admin-cr062-phase4-scraper.test.tsx` → 5 test files passed (10 tests passed).
- `pnpm --filter @tongdontv/admin typecheck` → exit 0.
- `pnpm --filter @tongdontv/admin lint` → exit 0 (0 errors).
