# Completion Evidence: TASK-122

- **Task:** `TASK-122` — Separate Publishing Workflow Pages with Filter Mode, Search & Bulk Actions (`CR-049`)
- **Branch:** `feat/publishing-workflow-pages`
- **Date:** 2026-12-28

## Changes Implemented

1. **Shared Parameterized Screen (`applications/web/admin/src/components/publishing/publishing-queue-screen.tsx`)**
   - `PublishingQueueScreen` parameterized by `stage` (`"review" | "approve" | "published"`).
   - **Search:** Live search input filtering by title and slug.
   - **Filter Mode:** Toggleable filter bar (`Filter Mode` button with active filter count badge) supporting stage sub-filter, media type filter, maturity rating filter, schedule date filter (on Approve & Schedule), and `Reset Filters`.
   - **Bulk Actions:** Row selection checkboxes, `Select all filtered` / `Clear selection` toggle, selected count badge, and stage-appropriate bulk transitions via `adminBulkTransitionTitles` (including optional `publishAt` date/time input on Approve & Schedule).
2. **Separated Routes**
   - `/content/publishing/review` (`applications/web/admin/src/app/content/publishing/review/page.tsx`) — **Review Queue** (`draft`, `review`).
   - `/content/publishing/approve` (`applications/web/admin/src/app/content/publishing/approve/page.tsx`) — **Approve & Schedule** (`approved`, `scheduled`).
   - `/content/publishing/published` (`applications/web/admin/src/app/content/publishing/published/page.tsx`) — **Published Catalog** (`published`).
   - `/content/publishing` (`applications/web/admin/src/app/content/publishing/page.tsx`) — redirects to `/content/publishing/review`.
3. **Navigation & Contracts**
   - Updated `cnt-pub-review`, `cnt-pub-approve`, and `cnt-pub-live` hrefs in `applications/web/admin/src/lib/admin-navigation.ts`.
   - Updated `.specs/contracts/ui_contracts.md`, `.specs/state/change_requests.md` (`CR-049`), and `.specs/execution/tasks.md` (`TASK-122`).

## Verification Results

- `pnpm --filter @tongdontv/admin test tests/admin-publishing-workflow.test.tsx tests/admin-cr032-navigation.test.ts`: **2 test files passed, 14 tests passed, 0 `axe-core` violations**.
- `pnpm --filter @tongdontv/admin typecheck`: **passed (exit 0)**.
- `pnpm --filter @tongdontv/admin lint`: **passed (0 errors; 3 pre-existing warnings in unrelated files)**.
- `pnpm --filter @tongdontv/admin build`: **passed (exit 0, 44/44 static pages generated)**.
