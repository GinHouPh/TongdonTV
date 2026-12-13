---
tier: 5
role: current-time-box-scope
depends-on: execution/milestones.md · execution/tasks.md · execution/dependency_graph.md
feeds-into: state/current_state.md
owner: human-curated · AI-drafted
updated: 2026-12-13
---

# Sprint plan (optional time-box view)

> AI instruction: Only claim tasks after Gate G3 (`baseline/v1`) approves `Phase: building`.

---

## Current time-box

**Name:** M2 Platform Completion (`S-004`)
**Status:** `M0` (`S-000`) & `M1` (`S-001`–`S-003`) completed (`TASK-001`–`TASK-023`); rolling-wave `S-004` tasks (`TASK-024`–`TASK-029`) detailed for parallel platform hardening
**Goal:** Complete platform-specific hardening, accessibility, packaging/signing readiness, and Gate-approved Smart TV targets across `PLAT-ADMIN`, `PLAT-WEB`, `PLAT-MOBILE`, `PLAT-DESKTOP`, and `PLAT-TV`, verified by `TASK-029` (`S-004` exit).

## Active Build Time-Box (`S-004` — M2 Platform Completion)

| Task ID | Title | Slice | Priority |
|---|---|---|---|
| `TASK-024` | Harden Admin Console operational workflows, governance views, and accessibility (`PLAT-ADMIN`) | S-004 | Must |
| `TASK-025` | Harden Consumer Web SEO, CSP/security headers, cross-tab sign-out, and playback recovery (`PLAT-WEB`) | S-004 | Must |
| `TASK-026` | Harden Consumer Mobile lifecycle, accessibility scaling, store receipt hooks, and release builds (`PLAT-MOBILE`) | S-004 | Must |
| `TASK-027` | Harden Consumer Desktop windowing, keyboard matrix, codec fallback, and installer packaging (`PLAT-DESKTOP`) | S-004 | Must |
| `TASK-028` | Implement Smart TV launch targets, 10-foot playback/DRM, and store packaging (`PLAT-TV`, gated on target choice) | S-004 | Should |
| `TASK-029` | Run M2 Cross-Platform Hardening E2E & Release-Readiness Suite (`S-004` demo) | S-004 | Must |

(Live status: `bash .specs/tools/specs.sh status`.)
