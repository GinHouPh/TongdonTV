# Completion Evidence — TASK-062 (DB-EXP-REMODEL: Migration & OpenAPI Contracts for CR-018)

- **AgentId**: `ag-20261215-073000`
- **Branch**: `agent/ag-20261215-073000`
- **Requirement(s)**: `CR-018` (`S-004E`, `ADR-010`, `DR-002`)
- **CompletedAt**: `2026-12-15T07:31:00Z`

## Summary of Changes
- `applications/backend/api/migrations/20261215120000_app_experience_remodel.sql` (+ `.down.sql` + `meta/_journal.json` `idx: 3`): Added `header_json jsonb DEFAULT '{}'` on `experience_navigation` and `footer_json jsonb DEFAULT '{}'` on `experience_appearance`.
- `packages/shared/api_contracts/openapi.json`: Added `GET /api/v1/experience/bootstrap`, `ExperienceHeaderConfig`, `ExperienceHeaderAction`, `ExperienceFooterConfig`, `ExperienceFooterColumn`, `ExperienceFooterLink`, `ExperienceBootstrap`, `parentId` hierarchy on `ExperienceNavItem`, and expanded `ExperienceSection` to 12 OTT widgets + inspector metadata fields.
- `packages/shared/api_contracts/openapi.test.mjs`, `applications/backend/api/src/db/{openapi.test.ts,migrations.integration.test.ts}`: Added failing-first contract & PG column/rollback tests (`29c0692`) and verified green.

## Verification Results
- `node --test packages/shared/api_contracts/openapi.test.mjs` → `1 passed`
- `pnpm --filter @tongdontv/api typecheck` → exit 0
- `pnpm --filter @tongdontv/api exec vitest run src/db/openapi.test.ts` → `1 passed`
- `pnpm --filter @tongdontv/api exec vitest run src/db/migrations.integration.test.ts` (`task006_test`) → `1 passed` (4 migrations applied & rolled back cleanly to 0 tables)
