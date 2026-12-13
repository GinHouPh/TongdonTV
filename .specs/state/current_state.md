---
role: project-state-and-handoff-ledger
read: start of EVERY session (immediately after _index.md)
write: only at phase changes, milestone changes, and by the integrator at merge time
owner: AI writes · human reviews
format: short, pruned, no per-session blocks
updated: 2026-12-13 03:45 UTC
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
**Active milestone:** `M2 (Platform Completion)` — `M0` & `M1` (`TASK-001`–`TASK-023`) complete  <!-- see execution/milestones.md -->
**Baseline:** `baseline/v2`  <!-- latest git tag baseline/vN, set at Gate G3 -->
**Trunk status:** `main` holds completed `M0` (`S-000`) and `M1` (`S-001`–`S-003`) deliverables plus `TASK-023` Smart TV PoC (`baseline/v2` + `CR-003`/`CR-004` + `TASK-001`–`TASK-023`); Build-mode agents work in isolated worktrees via `claim/TASK-NNN` branches.
**Next recommended action:** Review and approve M2 decisions (Smart TV launch targets from `SPK-001`, cloud CDN/DRM & store signing credentials, and optional `baseline/v3` tag for `CR-005`), then claim unblocked `S-004` tasks (`TASK-024` `web-admin`, `TASK-025` `web-consumer`, `TASK-026` `flutter-mobile`, `TASK-027` `flutter-desktop`).

---

## Open Gates & Pending Decisions

<!-- One line per item. Remove when decided. Format: G# | question | recommended default | asked at -->
- `M2-TV-TARGETS` | Which Smart TV targets from `SPK-001` launch in M2 (`PLAT-TV`, `TASK-028`)? | Recommend Android TV/Google TV + LG webOS first (defer Tizen/Fire TV/tvOS/Roku pending vendor certs) | 2026-12-13
- `M2-PROVIDERS` | Which staging cloud CDN/DRM/store signing accounts are provisioned for M2 (`M0-03`)? | Recommend continuing MediaMTX/MinIO/Stripe sandbox for `TASK-024`–`TASK-027` while provisioning cloud DRM/signing secrets | 2026-12-13

---

## Persistent State

### What's working (confirmed)
- Master OTT architecture plan (`docs/TONGDONTV_MASTER_PLAN.md`), 7 platform execution plans, and `system2specs` specs (`specs.sh check --strict`: 0 failures, 0 warnings) are aligned.
- `M0` (`S-000`) & `M1` (`S-001`–`S-003`): all 23 tasks (`TASK-001`–`TASK-023`) completed and verified in `.specs/state/completed/TASK-001.md`..`TASK-023.md` (monorepo, Fastify API, Admin & Consumer Web Next.js, Flutter Mobile & Desktop, Drizzle PG migrations, FFmpeg workers, Stripe webhook reconciliation, backup/restore rehearsal, live `S-003` Playwright E2E, and isolated Smart TV PoC).

### What's broken or incomplete
- `M2` (`S-004` Platform Completion), `M3` (`S-005`/`S-006`), and `M4` (`S-007`) remain to be built.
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
