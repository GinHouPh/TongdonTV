# Completion Evidence — TASK-059 (SDK-EXP-SDUI: Shared SDUI Models & API Client Methods)

- **AgentId**: `ag-20261214-102800`
- **Branch**: `agent/ag-20261214-102800`
- **Requirement(s)**: `CR-017` (`S-004D`, `ADR-010`)
- **CompletedAt**: `2026-12-14T10:29:00+05:30`

## Summary of Changes
- `packages/react/shared_models/src/index.ts`: Added `ExperiencePlatform`, `ExperienceSectionType`, `ExperienceCardStyle`, `ExperienceSectionDto`, `ExperiencePageSummaryDto`, `ExperienceVersionSummaryDto`, `ExperienceNavItemDto`, `ExperienceNavigationEnvelopeDto`, `ExperienceThemePresetDto`, `ExperiencePopupDto`, `ExperienceAppearanceEnvelopeDto`, and extended `HomeExperienceDto` (backward-compatible with `hero` and `rails`).
- `packages/react/api_client/src/index.ts`: Added `getExperiencePage`, extended `adminGetExperience`/`adminUpdateExperience`, and added `adminListExperiencePages`, `adminGetExperienceHistory`, `adminRollbackExperience`, `adminGetExperienceNavigation`, `adminUpdateExperienceNavigation`, `adminGetExperienceAppearance`, and `adminUpdateExperienceAppearance`.
- `packages/react/api_client/src/client.test.ts`: Added failing-first tests (`2faf3ae`) and verified full mock client coverage.

## Verification Results
- `pnpm --filter "./packages/react/shared_models" build && typecheck && lint` → exit 0
- `pnpm --filter "./packages/react/api_client" build && typecheck && lint` → exit 0
- `pnpm --filter "./packages/react/api_client" test` → `Test Files 1 passed (1)`, `Tests 4 passed (4)`
- `pnpm --filter @tongdontv/admin typecheck` & `pnpm --filter "./applications/web/frontend" typecheck` → exit 0
