---
task: TASK-005
session: xx-pi-20261212-032412
completed_at: 2026-12-12T03:45:00Z
pr: branch agent/xx-pi-20261212-032412-TASK-005
---

### Verification Evidence: TASK-005

- **Files created:** `applications/web/frontend/package.json`, `applications/web/frontend/next.config.ts`, `applications/web/frontend/tsconfig.json`, `applications/web/frontend/next-env.d.ts`, `applications/web/frontend/eslint.config.mjs`, `applications/web/frontend/vitest.config.mts`, `applications/web/frontend/playwright.config.ts`, `applications/web/frontend/src/app/layout.tsx`, `applications/web/frontend/src/app/page.tsx`, `applications/web/frontend/src/app/globals.css`, `applications/web/frontend/src/app/api/readiness/route.ts`, `applications/web/frontend/src/components/service-status.tsx`, `applications/web/frontend/src/lib/readiness.ts`, `applications/web/frontend/src/lib/config.ts`, `applications/web/frontend/tests/readiness.test.ts`, `applications/web/frontend/tests/smoke.spec.ts`, `applications/web/frontend/tests/stub-api.mjs`, `applications/web/frontend/scripts/demo-s000.mjs`
- **Files modified (within scope):** `pnpm-lock.yaml` (allowed by `CR-001`)
- **Files modified outside scope:** NONE
- **Tests seen failing first:** `tests/readiness.test.ts` failed with "Cannot find module ../src/lib/readiness.js"; `tests/smoke.spec.ts` (3 tests) failed against the missing landing page.
- **Commands run:**
  - `pnpm --filter @tongdontv/web-consumer lint` → pass (exit 0)
  - `pnpm --filter @tongdontv/web-consumer typecheck` → pass (exit 0)
  - `pnpm --filter @tongdontv/web-consumer test` → 5 passed, 0 failed
  - `pnpm --filter @tongdontv/web-consumer build` → pass (Next.js 16.5.1 production build)
  - `pnpm --filter @tongdontv/web-consumer test:e2e` → 3 passed, 0 failed (Chromium)
  - `node scripts/demo-s000.mjs --admin=http://127.0.0.1:3011/` → `S-000 demo passed` (exit 0)
- **Rules & invariants:** `DR-005` verified by `tests/readiness.test.ts` "keeps only allow-listed dependency values"; `DR-006` honoured by clean-room CSS and no `design-evidence/` imports (`pnpm run scan:cleanroom`: 0 violations).
- **Acceptance criteria:**
  - [x] AC-1 (`CAP-001`, `US-001`): Consumer Web shows live backend readiness from `GET /health/ready` through `/api/readiness` — verified by `tests/smoke.spec.ts` "proxies live readiness from the backend API" and by the live run (`{"state":"online",...}`).
  - [x] AC-2: the degraded state shows a notice — verified by "renders a degraded notice when a dependency is down".
  - [x] AC-3: workspace builds, lints, type-checks and passes its smoke test.
- **Demo (integration tasks only):** `scripts/demo-s000.mjs` against the real stack: API `dist/server.js` on `:4000` connected to Docker PostgreSQL 16 (`:15432`) and Redis 7 (`:16379`), Consumer Web `:3000`, Admin Console `:3011`.
  ```
  PASS Fastify API http://127.0.0.1:4000/health/ready -> 200
  PASS Consumer Web http://127.0.0.1:3000/ -> 200
  PASS Admin Console http://127.0.0.1:3011/ -> 200
  S-000 demo passed
  ```
- **Assumptions & limitations:**
  - The Admin Console ran from branch `agent/xx-pi-20261212-032412-TASK-004` in a separate worktree, because `TASK-004` is not merged into `main` yet. It used port `3011` because port `3001` was already taken on this machine.
  - The local API base URL is fixed to `http://127.0.0.1:4000` in `src/lib/config.ts`; deployment configuration is deferred, because `API_BASE_URL` is not in the `infrastructure.md` environment schema and a spec change needs a change request.
  - The Playwright suite uses a local stub API on port 4000 (`tests/stub-api.mjs`) so it needs no Docker services.
  - Pre-existing defect found, outside this scope: `pnpm --filter @tongdontv/api dev` fails on Node 26 with `ERR_MODULE_NOT_FOUND` for `./app.js` (`node --experimental-strip-types` needs `./app.ts`). The demo used the compiled `dist/server.js` instead. Logged for `TASK-003` follow-up.
  - `pnpm-workspace.yaml` needed no change: `applications/web/*` already matches both apps.
- **Spec impact:** none
