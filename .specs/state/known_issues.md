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

### ISSUE-001: Application workspace and `.gitignore` not yet scaffolded
Status: open
Severity: medium
Area: `docs/platform-plans/project-setup/EXECUTION_PLAN.md` · `execution/tasks.md` (`TASK-001`)
Reported: 2026-12-12
Description: Repository currently contains planning documentation (`docs/`, `.specs/`), `README.md`, `LICENSE`, and `design-evidence/` reference captures only; no `applications/`, `packages/`, or `.gitignore` exist yet.
Workaround: Intentional while in `Phase: planning` prior to Gate G1–G3 approvals.
Resolution: —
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
