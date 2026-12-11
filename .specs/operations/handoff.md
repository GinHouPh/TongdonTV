---
tier: ops
role: handoff-pack
depends-on: operations/release_plan.md · operations/runbook.md · all specs
feeds-into: state/learning_log.md
owner: AI-drafted at release · human-reviewed
updated: 2026-12-12
---

# Handoff pack

> AI instruction: Produce this at release (Gate G4) so the project can be owned by someone else, or by you in six months, without this conversation history. Link everything; never include secret values — list only where each secret lives and how to obtain it.

---

## 1. What was delivered

- Goal and scorecard: `operations/release_plan.md` §6
- Version and release date:
- Baseline tag: `baseline/vN`

## 2. How to run it

| Need | Where documented |
|---|---|
| Local setup from a clean checkout | README.md (generated from `implementation/infrastructure.md` → Project commands) |
| Environments and URLs | `implementation/infrastructure.md` |
| Deployment and rollback | `operations/runbook.md` |
| Configuration and secrets checklist (names and locations only) | `implementation/infrastructure.md` |

## 3. Documentation

| Document | Audience | Location |
|---|---|---|
| API reference | Developers | generated from `contracts/api_contracts.md` |
| Architecture summary and ADRs | Engineers | `architecture/system_design.md`, `state/decisions_log.md` |
| User guide | End users | |
| Admin guide | Administrators | |
| Troubleshooting / FAQ | Support | `operations/runbook.md` |

## 4. Support model
Channels, response targets, tiers, escalation path, who owns bug triage. (Required for Deep profile.)

## 5. Maintenance
Patch and dependency update cadence · versioning policy · deprecation policy · end-of-life plan.

## 6. Open items
- Deferred backlog: `execution/` tasks not built, with reasons
- Known issues: `state/known_issues.md`
- Open risks: `foundation/risks.md`
- Unresolved assumptions: `foundation/assumptions.md`

## 7. Contacts and ownership

| Area | Owner | Contact |
|---|---|---|
| | | |

## 8. Project graph export
`state/traceability.md` (regenerated at release) shows every objective traced to code and tests.
