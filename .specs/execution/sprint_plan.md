---
tier: 5
role: current-time-box-scope
depends-on: execution/milestones.md · execution/tasks.md · execution/dependency_graph.md
feeds-into: state/current_state.md
owner: human-curated · AI-drafted
updated: 2026-12-12
---

# Sprint plan (optional time-box view)

> AI instruction: Only claim tasks after Gate G3 (`baseline/v1`) approves `Phase: building`.

---

## Current time-box

**Name:** P7 Critic Validation & Gate G3 Baseline Readiness
**Status:** Gate G1 & G2 approved (`ADR-005`–`008`); `SPK-003`/`SPK-004` completed; awaiting Critic Cycle 2 & Gate G3 (`baseline/v1`)
**Goal:** Approve Gate G3 (`baseline/v1`), then execute `S-000` (`TASK-001`–`TASK-005`) and `M1` (`TASK-006`–`TASK-023`) across 5 parallel agent lanes (`~133–176 active hrs` total, `~127–168h` MVP excluding isolated `TASK-023`, `2–3 weeks` elapsed).

## First Build Time-Box (`S-000` once `baseline/v1` is tagged)

| Task ID | Title | Slice | Priority |
|---|---|---|---|
| `TASK-001` | Initialize monorepo skeleton, `.gitignore`, local Postgres/Redis/MediaMTX, and Project commands | S-000 | Must |
| `TASK-002` | Configure GitHub Actions CI workflow for build, lint, static analysis, secret/pattern scan, and specs check | S-000 | Must |
| `TASK-003` | Implement Node.js Fastify core (`/health/live`, `/health/ready`, redacted logger, DB/Redis clients) | S-000 | Must |
| `TASK-004` | Scaffold Admin Console Next.js walking skeleton (`applications/web/admin` -> `/health/ready`) | S-000 | Must |
| `TASK-005` | Scaffold Consumer Web Next.js walking skeleton (`applications/web/frontend` -> `/health/ready`) | S-000 | Must |

(Live status: `bash .specs/tools/specs.sh status`.)
