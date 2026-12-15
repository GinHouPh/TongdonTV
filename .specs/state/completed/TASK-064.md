# Completion Evidence — TASK-064 (SDK-EXP-REMODEL: React Models & API Client for CR-018)

- **AgentId**: `ag-20261215-073500`
- **Branch**: `agent/ag-20261215-073500`
- **Requirement(s)**: `CR-018` (`S-004E`, `ADR-010`)
- **CompletedAt**: `2026-12-15T07:37:00Z`

## Summary of Changes
- `packages/react/shared_models/src/index.ts`: Extended `ExperienceSectionType` with all 12 OTT widgets (`main_banner`, `main_card_slider`, `vertical_thumbnail_banner`, `simple_banner`, `collection_rail`, `collection_grid`, `top_ten_slider`, `genre_tag_widget`, `persons_card_rail`, `tvshow_season`, `tvshow_tab`, `continue_watching`) + legacy aliases and added `ExperienceSectionPersonDto`, `parentId` hierarchy on `ExperienceNavItemDto`, `ExperienceHeaderActionDto`, `ExperienceHeaderConfigDto`, `ExperienceFooterLinkDto`, `ExperienceFooterColumnDto`, `ExperienceFooterConfigDto`, and `ExperienceBootstrapDto`.
- `packages/react/api_client/src/index.ts`: Added `getExperienceBootstrap` and extended `adminUpdateExperienceNavigation` / `adminUpdateExperienceAppearance` with optional `header` / `footer` payloads.
- `packages/react/api_client/src/client.test.ts`: Added failing-first tests (`c64fd61`) and verified passing assertions.

## Verification Results
- `pnpm --filter "./packages/react/shared_models" build && typecheck && lint` → exit 0
- `pnpm --filter "./packages/react/api_client" build && typecheck && lint` → exit 0
- `pnpm --filter "./packages/react/api_client" test` → `Test Files 1 passed (1)`, `Tests 5 passed (5)`
- `pnpm --filter "./applications/web/frontend" typecheck` → exit 0 (`@tongdontv/admin` exhaustive `SECTION_TYPE_META` map updates in `TASK-065`)
