---
role: change-control-log
format: append-only — one entry per change request; update only the Decision and Outcome fields
read: before changing any contract, ADR, scope, budget or the critical path
owner: AI appends · architect/human decide
updated: YYYY-MM-DD
---

# Change requests

> AI instruction: Any request that touches scope, a frozen contract, an ADR, the budget or the critical path becomes a change request. Never edit a contract, spec or ADR silently. Do an **impact analysis on the traceability matrix**, then a **targeted replan** of only the affected slices and tasks; never replan the whole project for one change. Approved changes that alter the plan create a new baseline version (`baseline/vN+1`).

---

## Classes and approvers

| Class | Examples | Approver |
|---|---|---|
| Bug / clarification | A spec typo; an unclear rule resolved | Architect or analyst (auto-approved if no behavior change) |
| Technical change | Contract change, new dependency, ADR update | Architect (human for Gate G2 items) |
| Scope change | Add/remove/modify a capability or story | Human |
| Plan change | Reorder milestones, change budget or critical path | Human |

Small local changes (no contract, scope, budget or critical-path effect) are auto-approved within the tolerance the human set in `foundation/brief.md`.

## Format

```
## CR-NNN: [Title]
Status: proposed | approved | rejected | applied
Class: bug | technical | scope | plan
Proposed by: [role/session]   Date: YYYY-MM-DD   Raised from: [TASK-NNN | phase | human]
Change: [Exact change to the exact file/section]
Why: [Reason]
Impact analysis:
  Requirements/stories: [IDs]
  Slices and tasks: [IDs — in flight / not started / done]
  Contracts and ADRs: [files, ADR IDs]
  Tests: [affected]
  Effort / schedule / risk: [estimate with confidence]
Options: [A, B, C with trade-offs]
Recommended: [option]
Decision: [approver, date, chosen option, conditions]
Outcome: [PR link; new baseline version if any; messages sent (CONTRACT_CHANGE_APPLIED)]
```

---

## Open change requests

*(none)*

---

## Closed change requests

<!-- Keep for the audit trail. -->

## CR-001: Allow `pnpm-lock.yaml` updates for workspace `package.json` tasks
Status: applied
Class: technical
Proposed by: builder/ag-20261211-213743   Date: 2026-12-12   Raised from: TASK-003
Change: Update `.specs/tools/specs.sh` (`cmd_scope`) and `.specs/coordination/protocol.md` §4 so `pnpm-lock.yaml` is an implicit allowed path when a task's `INCLUDED` scope includes a `package.json` (or a workspace package directory under `applications/`, `packages/`, or `e2e/`).
Why: `implementation/infrastructure.md` and CI require `pnpm install --frozen-lockfile`, which fails unless `pnpm-lock.yaml` is updated whenever workspace tasks add or update package manifests/dependencies.
Impact analysis:
  Requirements/stories: CAP-001, US-001
  Slices and tasks: TASK-003 (in review), plus upcoming workspace tasks (`TASK-004`, `TASK-005`, `TASK-006`, `TASK-009`, `TASK-014`, `TASK-018`, `TASK-022`, `TASK-023`)
  Contracts and ADRs: `.specs/coordination/protocol.md` §4, `.specs/tools/specs.sh`
  Tests: `specs.sh scope` and `pnpm install --frozen-lockfile` in CI
  Effort / schedule / risk: negligible (< 15 min), low risk (only unblocks frozen-lockfile determinism)
Options: A (allow `pnpm-lock.yaml` in `cmd_scope` when `INCLUDED` covers `package.json`/workspace dirs) | B (patch `INCLUDED` of every workspace task in `tasks.md`) | C (split lockfile commits into separate `TASK-001` follow-ups)
Recommended: A
Decision: Human project owner (`GinHouPh`), 2026-12-12, Option A approved
Outcome: Applied directly to `main`; unblocks `TASK-003` review/merge and downstream `TASK-004`.
