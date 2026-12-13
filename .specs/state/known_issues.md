---
role: known-issues-and-tech-debt
format: close items, never delete them — history matters
read: before touching any area flagged below
owner: AI appends · human reviews
---

# Known issues

> AI instruction: Track current workspace gaps, deferred capabilities, and non-blocking debt here. Never delete closed entries.

---

## Open issues

*(No open operational blockers; deferred M2 hardware DRM & vendor SDK items remain tracked in `execution/spikes.md` `SPK-001`/`SPK-002`.)*

---

## Closed issues

### ISSUE-001: Application workspace and `.gitignore` not yet scaffolded
Status: closed
Severity: medium
Area: `docs/platform-plans/project-setup/EXECUTION_PLAN.md` · `execution/tasks.md` (`TASK-001`)
Reported: 2026-12-12
Description: Repository currently contains planning documentation (`docs/`, `.specs/`), `README.md`, `LICENSE`, and `design-evidence/` reference captures only; no `applications/`, `packages/`, or `.gitignore` exist yet.
Workaround: Intentional while in `Phase: planning` prior to Gate G1–G3 approvals.
Resolution: Resolved in `TASK-001`–`TASK-023` (`2026-12-12`): root `.gitignore`, monorepo packages, backend API/services/workers, Web/Admin Next.js apps, Flutter Mobile/Desktop apps, isolated TV PoC, `e2e/`, and `infrastructure/` are scaffolded and verified on `main`.
Linked task: `TASK-001`

---

## Tech debt

### ISSUE-002: Legacy `docs/platform-plans/tasks.md` coexists with `system2specs` `.specs/execution/tasks.md`
Status: open
Severity: tech-debt
Area: `docs/platform-plans/tasks.md` · `.specs/execution/tasks.md`
Reported: 2026-12-12
Description: `docs/platform-plans/tasks.md` holds the high-level `M0`–`M7` / `OTT-01`–`20` roadmap index while `.specs/execution/tasks.md` holds the executable `TASK-NNN` Build-mode contracts parsed by `specs.sh`.
Workaround: Keep `docs/platform-plans/tasks.md` as a read-only high-level roadmap cross-reference and treat `.specs/execution/tasks.md` as the canonical Build-mode task contract source.
Resolution: —
Linked task: `TASK-001`
