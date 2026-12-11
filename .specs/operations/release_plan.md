---
tier: ops
role: release-readiness-and-goal-scorecard
depends-on: domain/capabilities.md · domain/nfr.md · implementation/infrastructure.md · execution/milestones.md
feeds-into: operations/handoff.md · state/learning_log.md
owner: verifier collects evidence · AI-drafted · human approves at Gate G4
updated: 2026-12-12
---

# Release plan & goal scorecard

> AI instruction: Release proves the **whole product** meets the goal, not only that each task passed. The verifier gathers evidence for every row in the checklist; the critic reviews it; the human decides at Gate G4. Production deployment always requires human approval at every autonomy level.

---

## 1. Release checklist (evidence required for each row)

| Check | Evidence | Status |
|---|---|---|
| Requirement coverage: every Must story (`US-001`–`US-008`) traced to code and passing tests | `state/traceability.md` + CI test reports | ☐ |
| Acceptance: full cross-client E2E suite on staging | CI E2E run link (`TASK-022`) | ☐ |
| Non-functional: performance, accessibility (`WCAG 2.2 AA`), resilience against `domain/nfr.md` numbers | k6 + axe-core + playback reports | ☐ |
| Security: dependency/secret scans, clean-room `design-evidence/` check, threat-model & RBAC tests | Security CI reports + `TASK-002`/`008`/`016` | ☐ |
| Data: forward/backward Drizzle migrations tested; PITR backup & restore rehearsed | Restore rehearsal log (`runbook.md`) | ☐ |
| Operations: monitoring, `/metrics`, alerts, runbook, rollback procedure tested | `operations/runbook.md` + rollback drill | ☐ |
| Documentation: README, setup, OpenAPI reference, architecture summary, changelog | Repo links | ☐ |
| Compliance: MIT license audit; privacy & kids-profile rules verified | License report | ☐ |
| Known issues reviewed; no open `critical` or `high` issue without accepted risk | `state/known_issues.md` | ☐ |

## 2. UAT (user acceptance)

| Scenario | Persona | Source flow / story | Result | Signed off by |
|---|---|---|---|---|
| Walking skeleton health check & CI green | Developer / Operator | `US-001` | Pending Build | — |
| Register, MFA (Admin), select Profile, enforce Device limit | Viewer & Admin | `US-002`, `US-003` | Pending Build | — |
| Upload Title, FFmpeg package, preview, review & publish | Content Editor & Reviewer | `UF-002` / `US-004`, `US-005` | Pending Build | — |
| Subscribe/TVOD checkout, webhook verify, authorized VOD playback & deny checks | Viewer | `UF-001`, `UF-003` / `US-006`–`US-008` | Pending Build | — |

## 3. Rollout strategy

- **Staged promotion:** `staging` (100% E2E + restore drill) → production canary (`10%` traffic for `30 min`) → full production (`100%`).
- **Automatic rollback trigger:** `5xx` error rate `> 1%` for `5 min`, `/health/ready` failure `> 2 min`, or playback authorization failure spike `> 5%`.
- **Manual rollback procedure:** Re-pin previous immutable image SHA per `operations/runbook.md` (`<= 10 min` expected duration; backward-compatible expand/contract DB schema).

## 4. Readiness (go / no-go)

| Criterion | Threshold | Current | Go? |
|---|---|---|---|
| Open critical defects | `0` | Pre-Build | ☐ |
| Must requirements verified | `100%` (`US-001`–`US-008`) | Pre-Build | ☐ |
| NFR targets met | `<= 250 ms` catalog p95, `<= 300 ms` playback p95, `0` critical axe-core violations | Pre-Build | ☐ |
| Rollback & restore tested | `yes` (`RTO <= 1 h`, `RPO <= 15 min`) | Pre-Build | ☐ |
| On-call and support ready | `yes` (`runbook.md` verified) | Pre-Build | ☐ |

## 5. Release notes

Generated at Gate G4 from `state/completed/TASK-*.md` and `state/decisions_log.md`.

## 6. Goal scorecard (goal-to-delivery comparison)

| Objective | Metric | Target | Delivered / measured | Evidence | Met? |
|---|---|---|---|---|---|
| `OBJ-001` | Unauthorized playback grants | `0` across API/client suites | Pending Build | `TASK-008`, `TASK-016` | ☐ |
| `OBJ-002` | Published asset audit coverage | `100%` of state transitions audited | Pending Build | `TASK-014`, `TASK-017` | ☐ |
| `OBJ-003` | Platform slice E2E pass rate | `100%` of `M0-02` MVP matrix | Pending Build | `TASK-018`–`TASK-020`, `TASK-022` | ☐ |
| `OBJ-004` | Confirmed payment vs. entitlement drift | `0` un-reconciled transactions | Pending Build | `TASK-015` | ☐ |
| `OBJ-005` | RPO / RTO & CI gates | `<= 15 min` RPO / `<= 1 h` RTO / CI green | Pending Build | `TASK-002`, `TASK-021`, `runbook.md` | ☐ |

| Capability | Stories done / total | Notes |
|---|---|---|
| `CAP-001` Foundation & CI | `0 / 1` (`US-001`) | `TASK-001`–`TASK-005` |
| `CAP-002` Identity, Profiles & RBAC | `0 / 2` (`US-002`, `US-003`) | `TASK-006`–`TASK-013` |
| `CAP-003` CMS & FFmpeg Pipeline | `0 / 2` (`US-004`, `US-005`) | `TASK-014`, `TASK-017` |
| `CAP-004` Streaming & Playback Auth | `0 / 1` (`US-006`) | `TASK-016`, `TASK-017` |
| `CAP-005` Subscriptions & Webhooks | `0 / 1` (`US-007`) | `TASK-015`, `TASK-017` |
| `CAP-006` Consumer Web/Mobile/Desktop MVP | `0 / 1` (`US-008`) | `TASK-018`–`TASK-020`, `TASK-022` |
| `CAP-011` (baseline) Observability, Audit & PITR Backup | `0 / 2` (`US-001`, `US-005`) | MVP baseline in `TASK-021` (BI reporting in R2) |
| `CAP-007`–`CAP-010` Smart TV / Live / AVOD / Discovery | Post-MVP / R2 (`ADR-005`) | TV PoC in `SPK-001` / `TASK-023` |

The scorecard is what the human reviews at Gate G4, together with unresolved risks and known issues.
