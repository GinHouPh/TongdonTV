# Completion Evidence — TASK-063 (BE-EXP-REMODEL: Header, Footer, 12 OTT Widgets & Bootstrap APIs)

- **AgentId**: `ag-20261215-073200`
- **Branch**: `agent/ag-20261215-073200`
- **Requirement(s)**: `CR-018` (`S-004E`, `ADR-010`, `DR-001`, `DR-002`, `DR-004`)
- **CompletedAt**: `2026-12-15T07:34:00Z`

## Summary of Changes
- `applications/backend/api/src/modules/content/content.schema.ts`: Added Zod validation for `parentId` hierarchy on `ExperienceNavItemSchema`, `ExperienceHeaderActionSchema`, `ExperienceHeaderConfigSchema`, `ExperienceFooterLinkSchema`, `ExperienceFooterColumnSchema`, `ExperienceFooterConfigSchema`, and `BootstrapQuerySchema`.
- `applications/backend/api/src/modules/content/content.repository.ts`: Updated `InMemoryContentRepository` and PostgreSQL queries for `header_json` on `experience_navigation` and `footer_json` on `experience_appearance`.
- `applications/backend/api/src/modules/content/content.service.ts`: Expanded `SECTION_TYPES` to all 12 OTT widgets (`main_banner`, `main_card_slider`, `vertical_thumbnail_banner`, `simple_banner`, `collection_rail`, `collection_grid`, `top_ten_slider`, `genre_tag_widget`, `persons_card_rail`, `tvshow_season`, `tvshow_tab`, `continue_watching`) + legacy aliases, persisted inspector fields (`layoutVariant`, `parentTitleId`, `genres`, `tags`, `persons`, `showRankNumbers`, `autoForSignedIn`, `maxItems`, `displayMode`), returned default/persisted `header` & `footer`, and added `getExperienceBootstrap` enforcing `DR-001`/`DR-002`/maturity filtering.
- `applications/backend/api/src/modules/content/content.controller.ts` & `content.router.ts`: Wired `GET /api/v1/experience/bootstrap` and `header`/`footer` mutations.
- `applications/backend/api/src/modules/content/content.test.ts` & `content.integration.test.ts`: Added failing-first tests (`ab9bfd8`) and verified unit + PostgreSQL integration flows.

## Verification Results
- `pnpm --filter @tongdontv/api typecheck` → exit 0
- `pnpm --filter @tongdontv/api lint` → exit 0
- `pnpm --filter @tongdontv/api build` → exit 0
- `pnpm --filter @tongdontv/api test` → `Test Files 8 passed (8)`, `Tests 22 passed (22)`
- `pnpm --filter @tongdontv/api exec vitest run src/modules/content/content.integration.test.ts` → `Test Files 1 passed (1)`, `Tests 1 passed (1)` (real PG16 + Redis 7)
