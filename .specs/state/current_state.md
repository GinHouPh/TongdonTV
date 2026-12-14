---
role: project-state-and-handoff-ledger
read: start of EVERY session (immediately after _index.md)
write: only at phase changes, milestone changes, and by the integrator at merge time
owner: AI writes · human reviews
format: short, pruned, no per-session blocks
updated: 2026-12-14 05:15 UTC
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
**Active milestone:** `M2 (Platform Completion)` — `S-004D` (`CR-017` App Experience SDUI Module: `TASK-057`–`TASK-061`) completed on `main`; remaining Admin modules (Streaming Infra `/roadmap`, Customers/Subscriptions/Live/VOD/AVOD/Rights/Partners/Reports) or paused Consumer `M2` tasks (`TASK-026`–`TASK-029`) await selection  <!-- see execution/milestones.md -->
**Baseline:** `baseline/v2`  <!-- latest git tag baseline/vN, set at Gate G3 -->
**Trunk status:** `main` holds completed `M0` (`S-000`), `M1` (`S-001`–`S-003`), `TASK-023`, `TASK-024`, `TASK-025`, `S-004A` (`TASK-030`–`TASK-034`), `S-004B` (`TASK-035`–`TASK-041`), `S-004C` (`TASK-042`–`TASK-056`), and `S-004D` (`CR-017`: `TASK-057`–`TASK-061` App Experience SDUI Studio, Multi-Page/Nav, Themes/Popups, Rollback & Live E2E). Remaining consumer `M2` tasks (`TASK-026`–`TASK-029`) stay paused while focusing on Admin Panel modules.
**Next recommended action:** Select the next Admin Panel module (`Admin Module 4: Customers & Devices` / `Module 5: Plans & Subscriptions` / `Module 3: Streaming Infra`) for CR planning, or resume `TASK-026`–`TASK-029`.

---

## Open Gates & Pending Decisions

<!-- One line per item. Remove when decided. Format: G# | question | recommended default | asked at -->
*(None — `M2-TV-TARGETS` and `M2-PROVIDERS` decided via `ADR-009` on 2026-12-13. Next gate: `G4 Release` at M4 completion.)*

---

## Persistent State

### What's working (confirmed)
- Master OTT architecture plan (`docs/TONGDONTV_MASTER_PLAN.md`), 7 platform execution plans, and `system2specs` specs (`specs.sh check --strict`: 0 failures, 0 warnings) are aligned.
- `M0` (`S-000`) & `M1` (`S-001`–`S-003`): all 23 tasks (`TASK-001`–`TASK-023`) completed and verified in `.specs/state/completed/TASK-001.md`..`TASK-023.md` (monorepo, Fastify API, Admin & Consumer Web Next.js, Flutter Mobile & Desktop, Drizzle PG migrations, FFmpeg workers, Stripe webhook reconciliation, backup/restore rehearsal, live `S-003` Playwright E2E, and isolated Smart TV PoC).
- `S-004A` (`TASK-024`, `TASK-030`–`TASK-034`), `S-004B` (`CR-007`: `TASK-035`–`TASK-041`), and `S-004C` (`CR-009`..`CR-016`: `TASK-042`–`TASK-056`): Admin Console (`applications/web/admin`) with Editorial Crimson Dark (`agapeinfosys` schema), rounded `20px` unified Dock (L1) + `64px` collapsed Sidebar (L2) + closable Sub-Sidebar (L3) + `60px` single-row Header with inline `<h1>` and icon Sign Out, direct `/dashboard` routing on sign-in, 6-box MFA OTP, zoom/hint hover interactions, compacted UI primitives, StreamIt-inspired Content Studio toolbar/`Advanced Filter` drawer/DataTable (`/content`) + dedicated 4-tab `/content/[id]` edit workspace, Modules 14 → 1 → 2, `/roadmap` view, and live Docker PG16/Redis7/Fastify/Admin E2E verified on `main`.

### What's broken or incomplete
- Remaining `M2` client hardening tasks (`TASK-026` Mobile, `TASK-027` Desktop, `TASK-028` Smart TV) -> `TASK-029` (`S-004` demo), `M3` (`S-005`/`S-006`), and `M4` (`S-007`) remain to be built (`TASK-026`/`TASK-027` require Flutter/Dart SDK for `dart analyze && flutter test`).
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
