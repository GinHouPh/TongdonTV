---
task: TASK-032
session: ag-20261213-102200
completed_at: 2026-12-13T04:53:00Z
pr: branch agent/ag-20261213-102200
---

### Verification Evidence: TASK-032
- **Files created:** none
- **Files modified (within scope):**
  - `packages/react/shared_models/src/index.ts`
  - `packages/react/api_client/src/index.ts`
  - `packages/react/api_client/src/client.test.ts` (failing-first test committed in `935370a`)
- **Files modified outside scope:** NONE
- **Tests seen failing first:**
  - `packages/react/api_client/src/client.test.ts` (`TypeError: client.adminGetTitleSummary is not a function`, commit `935370a`)
- **Commands run:**
  - `pnpm --filter @tongdontv/react-shared-models typecheck && lint && build` → exited `0`
  - `pnpm --filter @tongdontv/react-api-client typecheck && lint && build` → exited `0`
  - `pnpm --filter @tongdontv/react-api-client test` → `1 passed (1)` file, `2 passed (2)` tests
- **Rules & invariants:**
  - Backward compatible `adminListTitles(): Promise<PaginatedResponse<TitleDetailDto>>` + typed DTOs and `409`/`403` error propagation verified.
- **Acceptance criteria (`CAP-002`, `CAP-003`, `CAP-005`, `CAP-006`, `CR-006`):**
  - [x] `TongdonApiClient` covers `adminUpdateTitle`, `adminUpsertTerritoryRight`, `adminGetTitleSummary`, `adminListMediaJobs`, `adminRetryMediaJob`, `adminGetUserDetail`, `adminGetUserBilling`, `adminGetCommerceSummary`, and `adminListProviders`.
- **Demo (integration tasks only):** N/A
- **Assumptions & limitations:** none
- **Spec impact:** implements `CR-006`
