---
task: TASK-018
session: ag-20261212-180000
completed_at: 2026-12-12T18:46:00Z
pr: branch main
---

### Verification Evidence: TASK-018
- **Files created:**
  - `applications/web/frontend/src/components/{consumer-nav.tsx,title-detail-client.tsx,watch-player-client.tsx}`
  - `applications/web/frontend/src/app/{browse/page.tsx,search/page.tsx,plans/page.tsx,title/[slug]/page.tsx,watch/[titleId]/page.tsx}`
  - `applications/web/frontend/tests/{consumer-mvp.test.tsx,consumer-mvp-e2e.spec.ts}` (committed first in `2ea0704`, E2E SPA route waits added in `consumer-mvp-e2e.spec.ts`)
- **Files modified (within scope):**
  - `applications/web/frontend/src/app/page.tsx`, `applications/web/frontend/src/app/auth/login/page.tsx`
- **Files modified outside scope:** NONE (session/message/evidence files are implicit allowed paths)
- **Tests seen failing first:**
  - `applications/web/frontend/tests/consumer-mvp.test.tsx` (commit `2ea0704`)
- **Commands run:**
  - `pnpm --filter @tongdontv/web-consumer typecheck` → exited `0`
  - `pnpm --filter @tongdontv/web-consumer lint` → exited `0`
  - `pnpm --filter @tongdontv/web-consumer build` → `next build` exited `0` (all 11 routes compiled)
  - `pnpm --filter @tongdontv/web-consumer test` → `3 files / 11 tests passed` (including `axe-core` 0 violations across `/browse`, `/search`)
  - `pnpm --filter @tongdontv/web-consumer test:e2e` → `4 passed` in Playwright Chromium
- **Rules & invariants:**
  - `UF-001` full consumer flow (`/browse` CMS rails + Continue Watching -> `/title/[slug]` details -> `/watch/[titleId]` authorized player -> `/plans` checkout pending state).
  - `WF-003`: Subscription checkout shows pending webhook confirmation state until `listMyEntitlements()` returns backend confirmation.
  - `WF-002` & `DR-005`: Authorized `<video>` player reports `30 s` heartbeat intervals, supports stop lease release, and never logs signed URLs.
  - `NFR-A11Y-001`: Zero `axe-core` accessibility violations verified.
- **Acceptance criteria (`CAP-006`, `US-006`, `US-007`, `US-008`):**
  - [x] Consumer Web browse rails, continue watching, catalog browse/search, title details, checkout pending flow, and authorized playback verified in unit + `axe-core` + Chromium E2E suites.
- **Demo (integration tasks only):**
  - `consumer-mvp-e2e.spec.ts` verified consumer login -> `/browse` Premieres rail -> `/title/stellar-drift` -> `/watch/t-1` `<video>` playback -> `/plans` checkout pending banner in Chromium.
- **Assumptions & limitations:**
  - Browser unit & E2E suites use mocked API responses matching OpenAPI contracts; full live-backend Consumer E2E runs in `TASK-022`.
- **Spec impact:** none
