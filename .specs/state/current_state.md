---
role: project-state-and-handoff-ledger
read: start of EVERY session (immediately after _index.md)
write: only at phase changes, milestone changes, and by the integrator at merge time
owner: AI writes · human reviews
format: short, pruned, no per-session blocks
updated: 2026-12-15 09:52 UTC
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
**Active milestone:** `M2 (Platform Completion)` — `S-004F` (`CR-019` App Experience Pages Directory, Creation Modal & Studio Routing: `TASK-067`–`TASK-071`) completed and merged on `main` (following `S-004` / `S-004A`–`S-004E` `TASK-024`–`TASK-066`)  <!-- see execution/milestones.md -->
**Baseline:** `baseline/v2`  <!-- latest git tag baseline/vN, set at Gate G3 -->
**Trunk status:** `main` holds completed `M0` (`S-000`), `M1` (`S-001`–`S-003`), `M2` `S-004` (`TASK-023`–`TASK-029`), and `S-004A`–`S-004F` (`TASK-030`–`TASK-071`: full Admin Console + `/experience` Pages Directory & Creation Modal + `/experience/studio` 3-pane Page Builder across 12 OTT widgets, WordPress Header/Menu Studio, Footer Builder & Bootstrap API).
**Next recommended action:** Inspect/use the updated Admin Pages & Studio flow (`http://127.0.0.1:3101/experience`) or proceed to the next Admin module / M3 planning when directed by human owner.

---

## Open Gates & Pending Decisions

<!-- One line per item. Remove when decided. Format: G# | question | recommended default | asked at -->
*(None — `M2-TV-TARGETS` and `M2-PROVIDERS` decided via `ADR-009` on 2026-12-13. Next gate: `G4 Release` at M4 completion.)*

---

## Persistent State

### What's working (confirmed)
- Master OTT architecture plan (`docs/TONGDONTV_MASTER_PLAN.md`), 7 platform execution plans, and `system2specs` specs (`specs.sh check --strict`: 0 failures, 0 warnings) are aligned.
- `M0` (`S-000`) & `M1` (`S-001`–`S-003`): all 23 tasks (`TASK-001`–`TASK-023`) completed and verified in `.specs/state/completed/TASK-001.md`..`TASK-023.md` (monorepo, Fastify API, Admin & Consumer Web Next.js, Flutter Mobile & Desktop, Drizzle PG migrations, FFmpeg workers, Stripe webhook reconciliation, backup/restore rehearsal, live `S-003` Playwright E2E, and isolated Smart TV PoC).
- `S-004` (`PLAT-ADMIN` `TASK-024`, `PLAT-WEB` `TASK-025`, `PLAT-MOBILE` `TASK-026`, `PLAT-DESKTOP` `TASK-027`, `PLAT-TV` `TASK-028` for `Android TV` + `LG webOS` per `ADR-009`, and live `S-004` E2E `TASK-029`): Consumer Web CSP/`no-store`/SEO/cross-tab sign-out, Mobile flavors/lifecycle/2.0x semantics/deep-link guard/server-verified store receipt + Android dev APK, Desktop window bounds/shortcuts/per-OS SPK-002 codec matrix/restart resume + Windows exe, LG webOS + Android TV Media3 Gradle build, and live Playwright M2 E2E verified on `main`.
- `S-004A` (`TASK-030`–`TASK-034`), `S-004B` (`CR-007`: `TASK-035`–`TASK-041`), `S-004C` (`CR-009`..`CR-016`: `TASK-042`–`TASK-056`), `S-004D` (`CR-017`: `TASK-057`–`TASK-061`), `S-004E` (`CR-018`: `TASK-062`–`TASK-066`), and `S-004F` (`CR-019`: `TASK-067`–`TASK-071`): Admin Console, `/experience` Pages Directory & Creation Modal, `/experience/studio` 3-pane Page Builder across 12 OTT widgets, WordPress Header/Menu Studio, Footer Builder & Bootstrap API verified against PG16/Redis7 on `main`.

### What's broken or incomplete
- `M3` (`S-005`/`S-006`) and `M4` (`S-007`) remain to be planned and built.
- Hardware Smart TV DRM (`Widevine L1`, `PlayReady`, `FairPlay`), vendor TV store submission credentials (`M2-PROVIDERS`), and native macOS/iOS Xcode notarization/signing builds await vendor SDKs/hardware on certified build runners. See `state/known_issues.md`.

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
