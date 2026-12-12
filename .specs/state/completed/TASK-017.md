---
task: TASK-017
session: ag-20261212-180000
completed_at: 2026-12-12T18:41:00Z
pr: branch main
---

### Verification Evidence: TASK-017
- **Files created:**
  - `applications/web/admin/src/app/content/page.tsx`
  - `applications/web/admin/src/app/experience/page.tsx`
  - `applications/web/admin/src/app/finance/page.tsx`
  - `applications/web/admin/tests/{admin-s002.test.tsx,admin-s002-e2e.spec.ts}` (committed first in `20877e3`, strict locator refined in `admin-s002-e2e.spec.ts`)
- **Files modified (within scope):**
  - `applications/web/admin/src/components/admin-shell.tsx`, `applications/web/admin/src/app/login/page.tsx`
- **Files modified outside scope:** NONE (session/message/evidence files are implicit allowed paths)
- **Tests seen failing first:**
  - `applications/web/admin/tests/admin-s002.test.tsx` (commit `20877e3`)
- **Commands run:**
  - `pnpm --filter @tongdontv/admin typecheck` → exited `0`
  - `pnpm --filter @tongdontv/admin lint` → exited `0`
  - `pnpm --filter @tongdontv/admin build` → `next build` exited `0` (all 12 routes compiled)
  - `pnpm --filter @tongdontv/admin test` → `3 files / 13 tests passed` (including `axe-core` 0 violations across `/content`, `/experience`, `/finance`)
  - `pnpm --filter @tongdontv/admin test:e2e` → `7 passed` in Playwright Chromium
- **Rules & invariants:**
  - `WF-001` Content Studio surfaces publish blockers (`ERR_PUBLISH_BLOCKED`, e.g., `MISSING_TERRITORY_RIGHT`) and supports draft creation, asset upload initiation, transition to review/published, and `<= 5 min` audited preview playback.
  - `DR-002` Experience Builder explicitly flags placement vs publication filtering.
  - `DR-004` Finance & Support enforces RBAC (`support_operator` / `finance_operator` / `super_admin`, denying `content_editor` with `403 Forbidden`) and scopes audited refunds to `finance_operator` / `super_admin`.
  - `NFR-A11Y-001`: Zero `axe-core` accessibility violations verified across all new Admin pages.
- **Acceptance criteria (`CAP-003`, `CAP-004`, `CAP-005`, `US-003..005`, `US-007..008`, `DR-002`, `DR-004`):**
  - [x] Admin Content Studio, Experience Rail Builder, Finance/Support Desk, and `S-002` demo flow verified via Vitest, `axe-core`, and Chromium Playwright E2E.
- **Demo (integration tasks only):**
  - Chromium E2E `admin-s002-e2e.spec.ts` verified MFA operator sign-in -> Content Studio title list & preview player -> Experience Rail Builder -> Finance & Support customer lookup.
- **Assumptions & limitations:**
  - Unit & Playwright browser E2E verify Admin UI flows against stubbed API routes matching OpenAPI contracts; live full-stack S-003 E2E runs in `TASK-022`.
- **Spec impact:** none
