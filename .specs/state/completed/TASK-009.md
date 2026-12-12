---
task: TASK-009
session: ag-20261212-180000
completed_at: 2026-12-12T18:10:30Z
pr: branch main
---

### Verification Evidence: TASK-009
- **Files created:**
  - `packages/react/shared_models/package.json`, `tsconfig.json`, `tsconfig.typecheck.json`, `eslint.config.mjs`, `src/index.ts`
  - `packages/react/api_client/package.json`, `tsconfig.json`, `tsconfig.typecheck.json`, `eslint.config.mjs`, `vitest.config.ts`, `src/index.ts`, `src/client.test.ts`
  - `packages/react/design_system/package.json`, `tsconfig.json`, `tsconfig.typecheck.json`, `eslint.config.mjs`, `vitest.config.ts`, `src/styles.css`, `src/primitives.tsx`, `src/media.tsx`, `src/index.ts`, `src/design-system.test.tsx`
  - `applications/web/frontend/tsconfig.typecheck.json`, `src/stores/session-store.ts`, `src/lib/api.ts`, `src/components/providers.tsx`, `src/app/api/v1/[...path]/route.ts`, `src/app/auth/login/page.tsx`, `src/app/auth/register/page.tsx`, `src/app/auth/recover/page.tsx`, `src/app/profiles/page.tsx`, `src/app/account/page.tsx`, `tests/auth-profile.test.tsx`
- **Files modified (within scope):**
  - `applications/web/frontend/package.json`, `tsconfig.json`, `vitest.config.mts`, `src/app/layout.tsx`, `src/app/page.tsx`, `pnpm-lock.yaml`
- **Files modified outside scope:** NONE (session/message/evidence files are implicit allowed paths)
- **Tests seen failing first:**
  - `packages/react/api_client/src/client.test.ts` (`API_CLIENT_EXIT=1`, commit `383ab1b`)
  - `packages/react/design_system/src/design-system.test.tsx` (`DS_EXIT=1`, commit `383ab1b`)
  - `applications/web/frontend/tests/auth-profile.test.tsx` (`WEB_EXIT=1`, commit `383ab1b`)
- **Commands run:**
  - `pnpm install --frozen-lockfile` → exited `0` (all 9 workspace projects)
  - `pnpm -r typecheck` → exited `0`
  - `pnpm -r lint` → exited `0`
  - `pnpm -r build` → exited `0`
  - `pnpm test` → exited `0` (`foundation`: `5 passed`, `design_tokens`: `4 passed`, `react-api-client`: `1 passed`, `react-design-system`: `1 passed`, `web-consumer`: `8 passed`, `services`: `7 passed`, `api`: `13 passed`)
  - `pnpm --filter @tongdontv/web-consumer test:e2e` → exited `0` (`3 passed` in Chromium)
- **Rules & invariants:**
  - `DR-006` clean-room token consumption (`@tongdontv/design-tokens/css` + ESLint `no-restricted-imports`).
  - `NFR-A11Y-001` verified via `axe-core` in `design-system.test.tsx` and `auth-profile.test.tsx` (`0` violations) + Escape handling on `Modal`.
- **Acceptance criteria (`CAP-002`, `CAP-006`, `US-002`):**
  - [x] Shared React UI primitives (`Button`, `Input`, `Card`, `Modal`, `DataTable`, `TitleCard`, `MediaRail`, `Skeleton`, `Toast`) and typed OpenAPI client published in `packages/react/*`.
  - [x] Consumer Web registration, login, password recovery, profile selection/creation/removal, and device registration with `409 ERR_AUTH_DEVICE_LIMIT` handling implemented using Zustand + TanStack Query.
- **Demo (integration tasks only):** N/A
- **Assumptions & limitations:** `axe-core` color-contrast rule does not evaluate Canvas inside jsdom; token contrast is verified separately by `design-tokens.test.mjs` (`49` pairs >= `4.5:1`).
- **Spec impact:** none
