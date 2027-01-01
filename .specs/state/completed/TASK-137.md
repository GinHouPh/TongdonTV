# Completion Evidence: TASK-137

**Task:** `TASK-137` — Media Manager Phase 4 — Search & Scrape Merge & Visual Image Chooser (`CR-062`)
**Date:** 2027-01-01
**Status:** complete

## Summary of Changes
- **Search & Scrape Merge Modal:** Added `applications/web/admin/src/components/media-manager/search-scrape-modal.tsx` — search TMDb/OMDb via `adminSearchMetadataImport`, preview results, choose fields (`Title`, `Plot / Synopsis`, `Year`, `Poster`), toggle `Do not overwrite existing data`, and apply via `adminUpdateTitle`.
- **Visual Image Chooser Modal:** Added `applications/web/admin/src/components/media-manager/image-chooser-modal.tsx` — visual candidate grid from TMDb + custom URL input for `Poster` and `Fanart`, saving via `adminUpdateTitle`.
- **Workbench & Inspector Integration:** Wired `Search & Scrape` into `media-manager-workbench.tsx` and `Choose Poster` / `Choose Fanart` into `media-manager-inspector.tsx`.
- **Tests:** `applications/web/admin/tests/admin-cr062-phase4-scraper.test.tsx`.

## Verification
- `pnpm --filter @tongdontv/admin test -- --testTimeout=15000 tests/admin-cr062-phase4-scraper.test.tsx tests/admin-cr061-phase3-ott.test.tsx tests/admin-cr060-phase2-trees.test.tsx tests/admin-cr059-movies-v5.test.tsx tests/admin-cr057-media-manager.test.tsx` → 5 test files passed (10 tests passed).
- `pnpm --filter @tongdontv/admin typecheck` → exit 0.
- `pnpm --filter @tongdontv/admin lint` → exit 0 (0 errors).
