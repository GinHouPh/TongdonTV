---
task: TASK-004
session: xx-pi-20261212-032412
completed_at: 2026-12-12T03:40:00Z
pr: branch agent/xx-pi-20261212-032412-TASK-004
---

### Verification Evidence: TASK-004

- **Files created:** `applications/web/admin/package.json`, `applications/web/admin/next.config.ts`, `applications/web/admin/tsconfig.json`, `applications/web/admin/next-env.d.ts`, `applications/web/admin/eslint.config.mjs`, `applications/web/admin/vitest.config.mts`, `applications/web/admin/playwright.config.ts`, `applications/web/admin/src/app/layout.tsx`, `applications/web/admin/src/app/page.tsx`, `applications/web/admin/src/app/globals.css`, `applications/web/admin/src/app/api/readiness/route.ts`, `applications/web/admin/src/components/readiness-panel.tsx`, `applications/web/admin/src/lib/readiness.ts`, `applications/web/admin/src/lib/config.ts`, `applications/web/admin/tests/readiness.test.ts`, `applications/web/admin/tests/smoke.spec.ts`, `applications/web/admin/tests/stub-api.mjs`
- **Files modified (within scope):** `pnpm-lock.yaml` (allowed by `CR-001`)
- **Files modified outside scope:** NONE
- **Tests seen failing first:** `tests/readiness.test.ts` failed with "Cannot find module ../src/lib/readiness.js"; `tests/smoke.spec.ts` (3 tests) failed against the missing dashboard.
- **Commands run:**
  - `pnpm --filter @tongdontv/web-admin lint` → pass (exit 0)
  - `pnpm --filter @tongdontv/web-admin typecheck` → pass (exit 0)
  - `pnpm --filter @tongdontv/web-admin test` → 7 passed, 0 failed
  - `pnpm --filter @tongdontv/web-admin build` → pass (Next.js 16.5.1 production build)
  - `pnpm --filter @tongdontv/web-admin test:e2e` → 3 passed, 0 failed (Chromium)
- **Rules & invariants:** `DR-005` verified by `applications/web/admin/tests/readiness.test.ts` "never surfaces raw connection strings or unknown fields"; `DR-006` honoured by clean-room CSS and no `design-evidence/` imports (`pnpm run scan:cleanroom` clean).
- **Acceptance criteria:**
  - [x] AC-1 (`CAP-001`, `US-001`): the Admin shell displays live backend/DB/Redis state from `GET /health/ready` through `/api/readiness` — verified by `tests/smoke.spec.ts` "proxies live readiness from the backend API".
  - [x] AC-2: the degraded (`503`) state shows a warning banner without leaking connection details — verified by "renders the degraded state with a warning banner".
  - [x] AC-3: the workspace builds, lints, type-checks and passes its smoke test.
- **Demo (integration tasks only):** not applicable (`S-000` demo runs in `TASK-005`).
- **Assumptions & limitations:**
  - The local API base URL is fixed to `http://127.0.0.1:4000` in `src/lib/config.ts`; environment-driven deployment configuration is deferred, because `API_BASE_URL` is not in the `infrastructure.md` environment schema and a spec change needs a change request.
  - The Playwright suite runs against a local stub API on port 4000 (`tests/stub-api.mjs`) so it needs no Docker services. If a real API already listens on port 4000, the suite uses it.
  - Sign-in, MFA and RBAC screens belong to `TASK-010`.
- **Spec impact:** none
