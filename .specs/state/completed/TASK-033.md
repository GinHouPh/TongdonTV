---
task: TASK-033
session: ag-20261213-102500
completed_at: 2026-12-13T04:58:00Z
pr: branch agent/ag-20261213-102500
---

### Verification Evidence: TASK-033
- **Files created:**
  - `applications/web/admin/src/app/jobs/page.tsx`
  - `applications/web/admin/tests/admin-cr006-workflows.test.tsx` (committed failing-first in `e2c834c`)
  - `applications/web/admin/tests/admin-cr006-workflows.spec.ts` (committed failing-first in `e2c834c`)
- **Files modified (within scope):**
  - `applications/web/admin/src/components/admin-shell.tsx`
  - `applications/web/admin/src/app/login/page.tsx`
  - `applications/web/admin/src/app/dashboard/page.tsx`
  - `applications/web/admin/src/app/content/page.tsx`
  - `applications/web/admin/src/app/finance/page.tsx`
  - `applications/web/admin/src/app/settings/rbac/page.tsx`
  - `applications/web/admin/src/app/settings/providers/page.tsx`
  - `applications/web/admin/src/lib/mask-secrets.ts`
- **Files modified outside scope:** NONE
- **Tests seen failing first:**
  - `applications/web/admin/tests/admin-cr006-workflows.test.tsx` (`ERR_MODULE_NOT_FOUND` on `@/app/jobs/page`, commit `e2c834c`)
- **Commands run:**
  - `pnpm --filter @tongdontv/admin typecheck` → exited `0`
  - `pnpm --filter @tongdontv/admin lint` → exited `0`
  - `pnpm --filter @tongdontv/admin build` → exited `0` (`14` routes)
  - `pnpm --filter @tongdontv/admin test` → `5 passed (5)` files, `24 passed (24)` tests (`0` `axe-core` violations)
  - `pnpm --filter @tongdontv/admin test:e2e` → `9 passed (15.9s)` in Chromium
- **Rules & invariants:**
  - `CR-006`: Wired Dashboard operational summary cards, Content Studio edit (`409` optimistic lock), multi-kind asset upload (`video_source`/`audio`/`subtitle`/`poster`/`backdrop`/`tv_artwork`), territory rights, approve/schedule/archive transitions, `/jobs` processing queue & retry, Finance customer detail & refund prefill, RBAC `PATCH` permission editing, and live `GET /admin/providers` refresh (`DR-005` masked).
- **Acceptance criteria (`CAP-002`, `CAP-003`, `CAP-005`, `CAP-006`, `CR-006`):**
  - [x] All Admin Panel operational workflows pass Vitest, `axe-core`, and Chromium Playwright verification cleanly.
- **Demo (integration tasks only):** N/A (`TASK-034` executes live Docker/API/Admin E2E)
- **Assumptions & limitations:** Unit & Playwright specs in `applications/web/admin` stub `/api/v1/admin/*` routes; live backend integration runs in `TASK-034`.
- **Spec impact:** implements `CR-006`
