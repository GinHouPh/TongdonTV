---
task: TASK-004
session: cp-20261212-085224
completed_at: 2026-12-12T09:30:00Z
pr: branch agent/cp-20261212-085224
---

### Verification Evidence: TASK-004
- **Files created:** `applications/web/admin/**` (Next.js App Router shell, health proxy route, Playwright tests).
- **Files modified (within scope):** `applications/web/admin/**`, `pnpm-lock.yaml`.
- **Files modified outside scope:** `.specs/coordination/sessions/cp-20261212-085224.md` (implicit session log allowed); `.specs/state/completed/TASK-004.md` (implicit evidence allowed).
- **Tests seen failing first:** `applications/web/admin/tests/admin-health.spec.ts` — initial run failed because no `app/` directory existed and Next.js could not start.
- **Commands run:**
  - `pnpm --filter @tongdontv/admin lint` → passed (0 errors).
  - `pnpm --filter @tongdontv/admin typecheck` → passed.
  - `pnpm --filter @tongdontv/admin build` → passed, static `/` and dynamic `/api/admin/health` routes generated.
  - `pnpm --filter @tongdontv/admin test:e2e` → 2 passed, 0 failed.
- **Rules & invariants:** `DR-006` clean-room implementation; no design-evidence assets or scripts used.
- **Acceptance criteria:**
  - [x] Admin shell initialized as a Next.js workspace.
  - [x] `GET /api/admin/health` proxies `GET /health/ready` from the Fastify API.
  - [x] Healthy status renders PostgreSQL and Redis as up.
  - [x] Degraded status renders dependency unavailable without exposing credentials.
- **Demo (integration tasks only):** Playwright rendered both healthy and degraded states successfully on port 3101.
- **Assumptions & limitations:** Backend API defaults to `http://127.0.0.1:4000` and can be overridden by `ADMIN_API_BASE_URL`.
- **Spec impact:** none.
