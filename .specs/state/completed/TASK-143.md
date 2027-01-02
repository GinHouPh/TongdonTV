# Completion Evidence: TASK-143 (`CR-068` App Experience Layout Save, Export & Import)

- **Task:** `TASK-143`
- **Session:** `ag-20270102-133500`
- **Branch:** `agent/ag-20270102-133500`
- **Date:** 2027-01-02

## Summary of Changes

1. **Contracts & Specs:**
   - Added `CR-068` to `.specs/state/change_requests.md` and `TASK-143` to `.specs/execution/tasks.md`.
   - Documented `GET /api/v1/admin/experience/export` and `POST /api/v1/admin/experience/import` in `.specs/contracts/api_contracts.md`, `packages/shared/api_contracts/openapi.json`, and `applications/backend/api/src/db/openapi.test.ts`.
2. **Backend (`applications/backend/api/src/modules/content/`):**
   - Added `ExperienceLayoutExportQuerySchema`, `ExperienceLayoutBundleSchema`, and `ExperienceLayoutImportSchema` to `content.schema.ts`.
   - Added `listExperienceNavigations`, `deleteExperienceConfigsByPlatform`, and `deleteExperienceNavigationsByPlatform` (in-memory & PostgreSQL) to `content.repository.ts`.
   - Added `stripContentBindingsFromLayoutJson`, `adminExportExperienceLayouts`, and `adminImportExperienceLayouts` (supporting `merge` and `replace` modes, plus optional `publish` override) to `content.service.ts`, `content.controller.ts`, and `content.router.ts`.
   - Pure layout only: strips content bindings (`titleIds`, `collectionId`, `parentTitleId`, `items`) and excludes visual appearance/themes and Font Studio.
3. **React SDK (`packages/react/shared_models/`, `packages/react/api_client/`):**
   - Added `ExperienceLayoutBundleDto`, `ExperienceLayoutBundlePageDto`, `ExperienceLayoutBundleNavigationDto`, and `ExperienceLayoutImportResultDto`.
   - Added `adminExportExperienceLayouts` and `adminImportExperienceLayouts` to `TongdonApiClient`.
4. **Admin UI (`applications/web/admin/`):**
   - Created `src/components/experience-layout-transfer.tsx` (`ExperienceLayoutTransferControls`, `isValidExperienceLayoutBundle`, `buildBundleFilename`, `downloadExperienceLayoutBundle`).
   - Wired Export/Import controls into `/experience` (`Export All Layouts` / `Import Layouts`), `/experience/studio` (`Export Page Layout` / `Import Layouts`), and `/experience/pages` (`Export Header & Menu` / `Import Layouts`).

## Verification

- `pnpm --filter @tongdontv/api test` → 16 test files passed, 71 tests passed (including `content.test.ts` export/import & OpenAPI contract test).
- `pnpm --filter @tongdontv/api typecheck` → exit 0.
- `pnpm --filter @tongdontv/react-shared-models build` → exit 0.
- `pnpm --filter @tongdontv/react-api-client test` → 1 test file passed, 9 tests passed.
- `pnpm --filter @tongdontv/react-api-client typecheck` → exit 0.
- `pnpm --filter @tongdontv/admin exec vitest run tests/admin-cr068-experience-transfer.test.tsx tests/admin-cr017-experience.test.tsx tests/admin-cr018-experience-remodel.test.tsx tests/admin-cr019-experience-pages.test.tsx` → 4 test files passed, 15 tests passed.
- `pnpm --filter @tongdontv/admin typecheck` → exit 0.
- `pnpm --filter @tongdontv/admin lint` → exit 0 (0 errors).
