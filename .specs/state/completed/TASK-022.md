---
task: TASK-022
session: ag-20261212-180000
completed_at: 2026-12-12T18:56:00Z
pr: branch main
---

### Verification Evidence: TASK-022
- **Files created:**
  - `e2e/tests/helpers/live-stack.ts`
- **Files modified (within scope + `CR-001`):**
  - `e2e/package.json`, `e2e/tsconfig.json`, `e2e/tsconfig.typecheck.json`, `e2e/eslint.config.mjs`, `e2e/playwright.config.ts`, `pnpm-lock.yaml`, `e2e/tests/s003-mvp.spec.ts` (tests-first scaffold committed in `0f4d447`, Playwright flow tuned against live SSR Next.js markup)
- **Files modified outside scope:** NONE (session/message/evidence files are implicit allowed paths)
- **Tests seen failing first:**
  - `e2e/tests/s003-mvp.spec.ts` (exited `1` missing `live-stack.js`, commit `0f4d447`)
- **Commands run:**
  - `pnpm install --frozen-lockfile` → exited `0`
  - `pnpm --filter @tongdontv/e2e typecheck` → exited `0`
  - `pnpm --filter @tongdontv/e2e lint` → exited `0`
  - `pnpm --filter @tongdontv/e2e test` → `1 passed (6.2s)` against live Fastify API (`dist/app.js` auto-discovering all 5 modules on `:4000`), PostgreSQL 16 (`:15432`), Redis 7 (`:16379`), and Next.js Consumer Web (`next start` on `:3100`) in Chromium
- **Rules & invariants:**
  - `S-003` end-to-end flow: Admin CMS title create -> asset upload URLs -> worker packaging ready -> `US` territory -> publish -> homepage rail -> Consumer Web register -> device registration -> unentitled playback denied (`403`) -> pending checkout -> invalid Stripe sig rejected (`401`) -> valid Stripe webhook idempotent reconciliation (`DR-003`) -> authorized HLS playback -> stop lease release -> `JP` geo-block denial (`403`) -> finance operator audited refund (`201`, `DR-004`).
- **Acceptance criteria (`CAP-006`, `US-006`, `US-007`, `US-008`):**
  - [x] Cross-client S-003 MVP exit demo suite passes 100% against live backend & database dependencies with Smart TV PoC isolated in `TASK-023`.
- **Demo (integration tasks only):**
  - Live browser + API + DB execution verified end-to-end via `e2e/tests/s003-mvp.spec.ts`.
- **Assumptions & limitations:**
  - Flutter mobile/desktop vertical slice suites are verified via `flutter test` (`TASK-019`, `TASK-020`) using isolated HTTP adapters while live API+Next.js Chromium suite verifies full backend/web integration.
- **Spec impact:** none
