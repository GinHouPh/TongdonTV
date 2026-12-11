---
tier: 0
role: assumptions-register
depends-on: foundation/brief.md
feeds-into: foundation/risks.md · execution/spikes.md · domain/capabilities.md
owner: AI appends · human reviews
format: append-only — close or supersede entries, never delete them
updated: 2026-12-12
---

# Assumptions register

> AI instruction: An unanswered question never blocks the pipeline. Record it here as an assumption, act on it, and schedule a re-check. Build-mode agents also add entries (via PR) when a spec is ambiguous but not blocking. Review low-confidence entries at each gate; any assumption that would break the plan if wrong needs a spike or a human answer before G3.

---

## Format

```
## A-NNN: [Short statement of what we are assuming]
Status: open | confirmed | broken | superseded
Raised: YYYY-MM-DD · by [role/session] · in [phase P0..P7 or task]
Confidence: high | medium | low
Impact if wrong: [what breaks, and how costly]
Re-check: [phase, spike, or human question that will resolve it]
Source: [question asked, research finding, or spec reference]
Resolution: [if confirmed/broken/superseded: what we learned, and the date]
```

---

## Open assumptions

*(None — all baseline assumptions `A-001`–`A-007` are confirmed through Gate G1/G2 and `SPK-004`.)*

---

## Closed assumptions

## A-001: Target market includes independent OTT operators and multi-tenant SaaS deployments
Status: confirmed
Raised: 2026-12-12 · planner · P0
Confidence: high
Impact if wrong: Multi-tenant isolation (`tenant_id` scoping vs. single-tenant DB) impacts every schema table and auth token claim.
Re-check: Gate G1 / Gate G2 tenancy ADR (`ADR-006`, `SPK-004`)
Source: `docs/TONGDONTV_MASTER_PLAN.md` § 13 & Gate G1/G2 decision (2026-12-12)
Resolution: Confirmed at Gate G1/G2 (`ADR-006`) and schema boundary convention locked in `SPK-004` on 2026-12-12.

## A-002: Initial v1 database uses single-tenant deployment with explicit tenant-aware domain boundaries
Status: confirmed
Raised: 2026-12-12 · planner · P2
Confidence: high
Impact if wrong: Retrofitting row-level tenant isolation across 19 PostgreSQL domains later is costly.
Re-check: Gate G2 architecture approval (`ADR-006`) & `SPK-004`
Source: `docs/TONGDONTV_MASTER_PLAN.md` § 1.2 & `ADR-006` (2026-12-12)
Resolution: Confirmed via `ADR-006` and `SPK-004` (app-level repository context + optional nullable/default `tenant_id` column convention ready for future RLS) on 2026-12-12.

## A-003: Consumer Web, Mobile (Android/iOS), Desktop, and Admin Panel ship before full 7-platform Smart TV launch
Status: confirmed
Raised: 2026-12-12 · planner · P2
Confidence: high
Impact if wrong: Committing all 7 TV OS certifications (Tizen, webOS, Android TV, Fire TV, tvOS, Roku, Chromecast) in v1 multiplies QA/device/store timelines.
Re-check: Confirmed at Gate G1 (`ADR-005`); `SPK-001` covers Smart TV PoC validation
Source: `docs/platform-plans/client-tv/EXECUTION_PLAN.md` § 1 & Gate G1 decision (2026-12-12)
Resolution: Confirmed at Gate G1 on 2026-12-12 (`ADR-005`).

## A-004: Offline downloads (`native/rust/download_manager`) are deferred from initial MVP
Status: confirmed
Raised: 2026-12-12 · planner · P2
Confidence: high
Impact if wrong: Requires encrypted local storage, offline DRM license renewal, and native Rust FFI integration in Mobile/Desktop v1.
Re-check: Deferred post-v1 per Gate G1 (`ADR-005`)
Source: `docs/platform-plans/client-mobile/EXECUTION_PLAN.md` § 5 & Gate G1 decision (2026-12-12)
Resolution: Confirmed at Gate G1 on 2026-12-12 (`ADR-005`).

## A-005: `SVOD` and `TVOD/PPV` launch ahead of `AVOD` ad-stitching/measurement
Status: confirmed
Raised: 2026-12-12 · planner · P2
Confidence: high
Impact if wrong: Adds SSAI/CSAI ad-server integration, consent management, and player ad-marker timelines to MVP playback.
Re-check: Confirmed at Gate G1 (`ADR-005`)
Source: `docs/platform-plans/client-web/EXECUTION_PLAN.md` § 3E & Gate G1 decision (2026-12-12)
Resolution: Confirmed at Gate G1 on 2026-12-12 (`ADR-005`).

## A-006: Core codebase remains MIT-licensed while commercial deployments add proprietary plugins/adapters externally
Status: confirmed
Raised: 2026-12-12 · planner · P0
Confidence: high
Impact if wrong: Dependency license incompatibilities (e.g., GPLv3 libraries or commercial SDKs) could block distribution.
Re-check: Enforced in `TASK-002` CI license/pattern checks
Source: `LICENSE` (MIT) & Gate G1 decision (`ADR-006`, 2026-12-12)
Resolution: Confirmed at Gate G1/G2 on 2026-12-12 (`ADR-006`).

## A-007: `design-evidence/` is used strictly for visual/layout inspiration, not reused code or assets
Status: confirmed
Raised: 2026-12-12 · planner · P1
Confidence: high
Impact if wrong: Third-party scripts (`acscdn.com`, `gtag`, `bancadeltempoidea.org`) or brand assets (`logo512.*`, `MetaImage.jpg`) would introduce security/licensing violations.
Re-check: Enforced in `docs/platform-plans/project-setup/EXECUTION_PLAN.md` Phase 0 & `contracts/design_system.md`
Source: Inspection of `design-evidence/home.html` and `design-evidence/app.pretty.css`
Resolution: Confirmed in P1 and enforced via `DR-006` and `TASK-002` CI pattern checks.
