---
task: TASK-103
session: cp-20261221-task-103
completed_at: 2026-12-20T01:27:00Z
pr: pending
---

# TASK-103 Verification Evidence — CR-034

## Delivered
- `applications/backend/workers/media/publish_scheduler.ts`: periodic WF-001 scheduler, Postgres and in-memory repositories, due-publish blocker recheck, rights-expiry unpublish, conditional transitions, and redacted system audit events.
- `applications/backend/workers/media/publish_scheduler.test.ts`: failing-first sweep tests for due/not-due titles, reappearing blockers, rights windows, idempotency, status races, and audit metadata.
- `applications/backend/workers/media/index.ts`: exports the scheduler.

## Tests-first evidence
- The test suite was added before implementation and initially failed because `publish_scheduler.ts` did not exist (test commit `997a872`).
- A test case was corrected to race a manual status change between candidate listing and conditional update; the assertion remained unchanged in strength.

## Verification
The original author reported the following on the implementation branch:
- `pnpm --filter @tongdontv/workers test` — 11 passed, 0 failed.
- `pnpm --filter @tongdontv/workers typecheck` — passed.
- `pnpm --filter @tongdontv/workers lint` — passed.
- `pnpm --filter @tongdontv/workers build` — passed after building `@tongdontv/services` declarations first.
- Scope check was manually audited because the Windows worktree prevented the Bash helper from resolving its `.git` path.

## Invariants
- `DR-002`: scheduled titles are rechecked at fire time; rights remain the server-side publication gate.
- `DR-004`: automatic transitions and blocked promotions create append-only system audit rows.
- `DR-005`: audit metadata contains status/reason/blocker codes only, not secrets or PII.

## Limitations
- Expired-right titles move to existing `draft` status; a dedicated `unpublished` status requires a separate migration/CR.
- PostgreSQL implementation was not exercised against a live database in the original task run.
- Worker package exports the scheduler but does not add a process entrypoint; worker composition is separate deployment work.
- The task was renumbered from colliding TASK-099 to TASK-103 because TASK-099 is already defined on main for the Content Studio restructure. CR-034 now targets TASK-103.
