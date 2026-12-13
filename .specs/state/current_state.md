---
role: project-state-and-handoff-ledger
read: start of EVERY session (immediately after _index.md)
write: only at phase changes, milestone changes, and by the integrator at merge time
owner: AI writes · human reviews
format: short, pruned, no per-session blocks
updated: 2026-12-13 11:50 UTC
---

# Current State

> AI instruction: Read this at the start of every session. It answers four questions: what phase is the project in, what is the active milestone, what is blocked, and what should happen next.
>
> **Do not write per-session progress here.** Session progress belongs in your own message stream and session file (`coordination/messages/`, `coordination/sessions/`). Editing one shared ledger from many agents causes merge conflicts. This file changes rarely.

---

## Quick Context

**Phase:** `building`  <!-- planning | building | releasing | maintaining -->
**Planning stage:** P7 complete — Gate G3 approved (`baseline/v1`); targeted replan `CR-002` (`baseline/v2`)  <!-- P0..P7; only meaningful while Phase = planning -->
**Project profile:** `Deep`  <!-- Light | Standard | Deep, set in P0, see foundation/brief.md -->
**Autonomy level:** `A2`  <!-- A1 guided | A2 gated (default) | A3 autonomous; see agents/human_gates.md -->
**Active milestone:** `M2 (Platform Completion)` — `S-004C` (`CR-009` 3-Level Admin Workspace Design & Layout) complete (`TASK-025`–`TASK-029` Consumer Client UI deferred)  <!-- see execution/milestones.md -->
**Baseline:** `baseline/v2`  <!-- latest git tag baseline/vN, set at Gate G3 -->
**Trunk status:** `main` holds completed `M0` (`S-000`), `M1` (`S-001`–`S-003`), `TASK-023`, `TASK-024`, `S-004A` (`TASK-030`–`TASK-034`), `S-004B` (`TASK-035`–`TASK-041`), and `S-004C` (`CR-009`–`CR-013`: `TASK-042`–`TASK-049` Admin Shell, Midnight Cockpit design tokens, StreamIt-inspired Dashboard/Content Studio, unified Sidebar/Sub-Sidebar, viewport-centered Dock, smooth motion, and temporary MFA disablement). Consumer Web/Mobile/Desktop/TV (`TASK-025`–`TASK-029` & Client UI development) remain deferred until Admin UI refinement finishes.
**Next recommended action:** Review the updated Admin Panel (`http://127.0.0.1:3101`) and proceed with any remaining Admin polish / SDUI Experience Builder (`ADR-010`) or resume Consumer M2 (`TASK-025`) when ready; re-enable `ADMIN_MFA_REQUIRED=true` & `NEXT_PUBLIC_ADMIN_MFA_REQUIRED=true` prior to `G4 Release`.

---

## Open Gates & Pending Decisions

<!-- One line per item. Remove when decided. Format: G# | question | recommended default | asked at -->
*(None — `M2-TV-TARGETS` and `M2-PROVIDERS` decided via `ADR-009` on 2026-12-13. Next gate: `G4 Release` at M4 completion.)*

---

## Persistent State

### What's working (confirmed)
- Master OTT architecture plan (`docs/TONGDONTV_MASTER_PLAN.md`), 7 platform execution plans, and `system2specs` specs (`specs.sh check --strict`: 0 failures, 0 warnings) are aligned.
- `M0` (`S-000`) & `M1` (`S-001`–`S-003`): all 23 tasks (`TASK-001`–`TASK-023`) completed and verified in `.specs/state/completed/TASK-001.md`..`TASK-023.md` (monorepo, Fastify API, Admin & Consumer Web Next.js, Flutter Mobile & Desktop, Drizzle PG migrations, FFmpeg workers, Stripe webhook reconciliation, backup/restore rehearsal, live `S-003` Playwright E2E, and isolated Smart TV PoC).
- `S-004A` (`TASK-024`, `TASK-030`–`TASK-034`), `S-004B` (`CR-007`: `TASK-035`–`TASK-041`), and `S-004C` (`CR-009`: `TASK-042`–`TASK-043`): Admin Console (`applications/web/admin`) with 3-level Dock (L1) + Logo-toggle Collapsible Sidebar (L2) + Closable Sub-Sidebar (L3) + Right-of-Sidebar Header, Modules 14 → 1 → 2, `/roadmap` planned modules view, and live Docker PG16/Redis7/Fastify/Admin E2E verified on `main`.

### What's broken or incomplete
- Consumer `M2` tasks (`TASK-025`–`TASK-029`), `M3` (`S-005`/`S-006`), and `M4` (`S-007`) remain to be built (`TASK-025`–`TASK-029` paused while focusing on Admin Panel).
- Hardware Smart TV DRM (`Widevine L1`, `PlayReady`, `FairPlay`) and vendor store packaging await `M2` target selection (`M2-TV-TARGETS`) and vendor SDK/signing credentials (`M2-PROVIDERS`). See `state/known_issues.md`.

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
