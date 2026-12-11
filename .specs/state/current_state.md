---
role: project-state-and-handoff-ledger
read: start of EVERY session (immediately after _index.md)
write: only at phase changes, milestone changes, and by the integrator at merge time
owner: AI writes · human reviews
format: short, pruned, no per-session blocks
updated: 2026-12-12 01:55 UTC
---

# Current State

> AI instruction: Read this at the start of every session. It answers four questions: what phase is the project in, what is the active milestone, what is blocked, and what should happen next.
>
> **Do not write per-session progress here.** Session progress belongs in your own message stream and session file (`coordination/messages/`, `coordination/sessions/`). Editing one shared ledger from many agents causes merge conflicts. This file changes rarely.

---

## Quick Context

**Phase:** `building`  <!-- planning | building | releasing | maintaining -->
**Planning stage:** P7 complete — Gate G3 approved (`baseline/v1`)  <!-- P0..P7; only meaningful while Phase = planning -->
**Project profile:** `Deep`  <!-- Light | Standard | Deep, set in P0, see foundation/brief.md -->
**Autonomy level:** `A2`  <!-- A1 guided | A2 gated (default) | A3 autonomous; see agents/human_gates.md -->
**Active milestone:** `M0 (Walking skeleton)`  <!-- see execution/milestones.md -->
**Baseline:** `baseline/v1`  <!-- latest git tag baseline/vN, set at Gate G3 -->
**Trunk status:** `main` holds the Gate G3 approved planning baseline (`baseline/v1`); Build-mode agents work in isolated worktrees via `claim/TASK-NNN` branches.
**Next recommended action:** Claim `TASK-001` (`platform` lane, Antigravity) to scaffold monorepo root configs and local Docker dependencies (`S-000`), unlocking `TASK-002` (opencode), `TASK-003` (Codex), and `TASK-007` (Antigravity).

---

## Open Gates & Pending Decisions

<!-- One line per item. Remove when decided. Format: G# | question | recommended default | asked at -->
*(None — Gates G1, G2, and G3 (`baseline/v1`) approved. Next gate: `G4 Release` at M4 completion.)*

---

## Persistent State

### What's working (confirmed)
- Master OTT architecture plan (`docs/TONGDONTV_MASTER_PLAN.md`) and 7 platform execution plans (`docs/platform-plans/*/EXECUTION_PLAN.md`) are aligned.
- `system2specs` specification layout, runbooks, and task-contract validation (`specs.sh`) are integrated in `.specs/`.

### What's broken or incomplete
- Application source code, monorepo workspace manifests, and `.gitignore` are not created yet (intentional: waiting on Gate G3 `baseline/v1`, created in `TASK-001`). See `state/known_issues.md`.
- `SPK-002` (Flutter Desktop clear HLS/DASH check) is scheduled as a pre-check on `Claude`'s Flutter Desktop environment before `TASK-012`; `SPK-001` (Smart TV OS matrix) is deferred to `M2` (`TASK-023`).

### Active constraints
- Do not write application code before Gate G3 (`baseline/v1`) and task claims (`claim/TASK-NNN`).
- Keep `design-evidence/` strictly as non-executable visual reference; never copy third-party HTML, scripts, or brand assets into implementation workspaces.
- Git worktree isolation is mandatory for parallel Build sessions.
- Contracts change only through `state/change_requests.md`.

---

## Session Start Checklist

- [ ] Read `AGENTS.md` and `.specs/_index.md`.
- [ ] Read this file; note the Phase and which mode you are in.
- [ ] **Plan mode:** follow `agents/planning_pipeline.md` from the current planning stage (`P2`/`P4`/`P5`).
- [ ] **Build mode:** run `agents/onboarding.md` (worktree, session file, message stream), then claim a task with `specs.sh next` / `specs.sh claim`.
- [ ] Implement only within the task's `INCLUDED` scope; verify; write the evidence file; open the PR.
