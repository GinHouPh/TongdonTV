---
task: TASK-048
session: ag-20261213-235600
completed_at: 2026-12-13T18:32:00Z
pr: branch agent/ag-20261213-235600
---

### Verification Evidence: TASK-048
- **Files created:**
  - `applications/web/admin/src/lib/auth-policy.ts`
- **Files modified (within scope):**
  - `applications/web/admin/src/app/globals.css`
  - `applications/web/admin/src/app/login/page.tsx`
  - `applications/web/admin/src/components/admin-shell.tsx`
  - `applications/web/admin/src/app/dashboard/page.tsx`
  - `applications/web/admin/tests/admin-auth-rbac.test.tsx`
  - `applications/web/admin/tests/admin-cr009-shell.test.tsx`
  - `applications/web/admin/tests/admin-cr009-shell.spec.ts`
  - `applications/web/admin/tests/admin-rbac-e2e.spec.ts`
  - `applications/web/admin/tests/admin-cr006-workflows.spec.ts`
  - `applications/web/admin/tests/admin-cr007-module1.spec.ts`
  - `applications/web/admin/tests/admin-cr007-module2.spec.ts`
  - `applications/web/admin/tests/admin-cr007-module14.spec.ts`
  - `applications/web/admin/tests/admin-m2-hardening.spec.ts`
  - `applications/web/admin/tests/admin-s002-e2e.spec.ts`
- **Files modified outside scope:** NONE (`specs.sh scope TASK-048` clean; session/message/evidence files are implicit allowed paths)
- **Tests seen failing first (commit `899fd39`):**
  - `pnpm --filter @tongdontv/admin test -- tests/admin-cr009-shell.test.tsx tests/admin-auth-rbac.test.tsx` → `3 failed | 3 passed (6)`: failed on `"Sign in"` password-only button, direct unlock without `mfaVerified`, `column-gap: 0`, viewport-fixed `.admin-dock`, and smooth `--ease-cockpit` keyframes.
- **Commands run (after final edit):**
  - `pnpm --filter "@tongdontv/admin..." build` → exited `0` (`next build`, `17` routes)
  - `pnpm --filter @tongdontv/admin typecheck` → `tsc -p tsconfig.typecheck.json --noEmit` exited `0`
  - `pnpm --filter @tongdontv/admin lint` → `eslint .` exited `0`
  - `pnpm --filter @tongdontv/admin test` → `Test Files 11 passed (11), Tests 36 passed (36)` (including `0` `axe-core` violations across all routes)
  - `pnpm --filter @tongdontv/admin test:e2e` → `13 passed (28.8s)` in Playwright Chromium (asserts `Math.abs(subSidebarBox.x - (sidebarBox.x + sidebarBox.width)) <= 1`, viewport-centered `.admin-dock` within `<= 4px` of screen center across expanded, collapsed, and closed-sub-sidebar states, non-zero CSS transitions, and `CR-013` password-only auth)
  - `pnpm run scan:secrets && pnpm run scan:cleanroom` → `0 findings`, `0 DR-006 violations`
- **Rules & invariants:**
  - `DR-006` clean-room IP and `NFR-A11Y-001` WCAG 2.2 AA (`0` `axe-core` violations, `@media (prefers-reduced-motion: reduce)` disabling all transitions and animations) verified.
- **Acceptance criteria (`CAP-001`, `CAP-002`, `CAP-006`, `US-001`, `US-003`):**
  - [x] Main Sidebar & Sub-Sidebar render flush (`0px` separation gap, unified Midnight Cockpit surface/seam when open).
  - [x] Dock remains centered at viewport horizontal center (`position: fixed; left: 50%; transform: translateX(-50%)`) regardless of sidebar collapse or sub-sidebar state.
  - [x] Smooth `cubic-bezier(0.22, 1, 0.36, 1)` transitions & entry animations added across state changes with reduced-motion fallback.
  - [x] Mandatory Admin MFA UI gated off by default via `NEXT_PUBLIC_ADMIN_MFA_REQUIRED=false` (`CR-013`).
- **Demo (integration tasks only):** N/A
- **Assumptions & limitations:** Live Docker fastify/PG/Redis E2E update runs next in `TASK-049`.
- **Spec impact:** `CR-013` (already approved on `main`)
