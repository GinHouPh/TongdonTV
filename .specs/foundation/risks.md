---
tier: 0
role: risk-register
depends-on: foundation/brief.md · foundation/assumptions.md · foundation/research.md
feeds-into: execution/spikes.md · execution/milestones.md · operations/release_plan.md
owner: AI appends · human reviews
format: append-only — close items, never delete them
updated: 2026-12-12
---

# Risk register

> AI instruction: Seed this in P1, extend it in P4 and P5, review it at every gate and milestone. Every risk rated High must have a mitigation that is a task, a spike, or an accepted decision. Do not confuse risks (things that might happen) with `state/known_issues.md` (things that already are).

---

## Scoring

| | Impact: Low | Impact: Medium | Impact: High |
|---|:-:|:-:|:-:|
| **Likelihood: High** | Medium | High | High |
| **Likelihood: Medium** | Low | Medium | High |
| **Likelihood: Low** | Low | Low | Medium |

## Format

```
## R-NNN: [Title]
Status: open | mitigated | accepted | occurred | closed
Category: technical | product | schedule | security | compliance | operational | dependency | people
Likelihood: low | medium | high      Impact: low | medium | high      Rating: low | medium | high
Description: [What could go wrong and why.]
Trigger / early warning: [How we would notice.]
Mitigation: [Task ID, spike ID, ADR, or accepted decision.]
Owner: [role]      Raised: YYYY-MM-DD      Review: [gate or milestone]
Resolution: [If closed: what happened.]
```

---

## Open risks

## R-001: Smart TV and Desktop DRM fragmentation breaks cross-platform reuse assumptions
Status: open
Category: technical
Likelihood: high      Impact: high      Rating: high
Description: Flutter mobile/desktop, browser Web/EME, and 7 Smart TV OSs (Tizen, webOS, Android TV, Fire TV, tvOS, Roku, Chromecast) have incompatible DRM stacks (Widevine, FairPlay, PlayReady) and native player APIs.
Trigger / early warning: Proof-of-concept fails protected playback or store policy on target OS.
Mitigation: `SPK-001` (TV runtime/DRM proof) and `SPK-002` (Desktop DRM validation) before committing TV/Desktop DRM claims in the support matrix (`M0-02`).
Owner: Platform Architect      Raised: 2026-12-12      Review: Gate G2 / P5

## R-002: Streaming/CDN/DRM vendor lock-in or cost overrun
Status: open
Category: dependency
Likelihood: medium      Impact: high      Rating: high
Description: Coupling playback tokens, webhook formats, or media packaging directly to one provider prevents migrating between MediaMTX/self-hosted and commercial streaming infrastructure.
Trigger / early warning: Business services import provider SDK types directly instead of adapter interfaces.
Mitigation: `SPK-003` (provider adapter prototype) and strict interface isolation in `architecture/module_map.md` + `docs/platform-plans/backend-platform/EXECUTION_PLAN.md` Stage 3D.
Owner: Backend Lead      Raised: 2026-12-12      Review: Gate G2

## R-003: Payment webhook delays or client callback spoofing grant unauthorized entitlements
Status: open
Category: security
Likelihood: medium      Impact: high      Rating: high
Description: If clients trust redirect/IAP callbacks locally or webhooks arrive out of order, users could gain unpaid access or lose active subscriptions.
Trigger / early warning: Entitlement state diverges from payment gateway ledger during retry/duplicate webhook tests.
Mitigation: Enforced by `DR-002` and `DR-003` (backend-verified webhooks + idempotent ledger reconciliation).
Owner: Security / Backend Lead      Raised: 2026-12-12      Review: Gate G2 / M3

## R-004: Third-party contamination from `design-evidence/` captures
Status: open
Category: compliance
Likelihood: low      Impact: high      Rating: medium
Description: Copying HTML, hashed CSS bundles, brand images, or inline analytics/ad scripts from `design-evidence/` (`rivestream.live`) into app code would introduce security risks and licensing/copyright issues.
Trigger / early warning: Any reference to `rivestream`, `acscdn.com`, or `bancadeltempoidea.org` appears outside `design-evidence/`.
Mitigation: Clean-room token rule in `contracts/design_system.md` and CI secret/pattern scan in `docs/platform-plans/project-setup/EXECUTION_PLAN.md`.
Owner: Frontend Lead      Raised: 2026-12-12      Review: Gate G3 / CI

## R-005: Multi-tenant schema retrofit becomes prohibitively expensive post-launch
Status: open
Category: technical
Likelihood: medium      Impact: high      Rating: high
Description: Launching single-tenant without deciding tenant-key boundaries across PostgreSQL domains makes future SaaS commercialization (`TONGDONTV_MASTER_PLAN.md` § 13) require invasive migrations.
Trigger / early warning: Queries and unique indexes omit tenant scoping assumptions.
Mitigation: `SPK-004` + Gate G2 ADR deciding single-tenant vs. tenant-scoped schema strategy (`A-002`).
Owner: Data Architect      Raised: 2026-12-12      Review: Gate G2
