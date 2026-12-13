---
tier: 1
role: non-functional-requirements
depends-on: foundation/brief.md · domain/capabilities.md · foundation/research.md
feeds-into: architecture/system_design.md · architecture/security_model.md · implementation/testing_strategy.md · implementation/infrastructure.md · operations/release_plan.md
owner: AI-generated in P3 · human-reviewed
sync-rule: If a target changes, re-check system_design.md quality decisions and testing_strategy.md non-functional tests.
updated: 2026-12-12
---

# Non-functional requirements

> AI instruction: Every requirement here has a **number** and a **measurement method**. "Fast", "secure" and "scalable" are not requirements; the ambiguity linter (`agents/plan_validation.md` §3) rejects them. Initial baseline targets marked `[TARGET — confirm at G1/G2]` must be finalized before Gate G2.

---

## Performance and capacity

| Metric | Target | Measured by |
|---|---|---|
| Expected concurrent users (MVP) | `1,000–10,000` concurrent viewers | Load test (`testing_strategy.md`) |
| API latency p95 (catalog/browse) | `<= 250 ms` at target MVP concurrency | k6 / API load suite in staging |
| Playback authorization latency p95 | `<= 300 ms` | Playback auth load test |
| Web Page load (LCP) | `<= 2.5 s` on 4G / desktop baseline | Lighthouse / Web Vitals CI check |
| Video startup time (TTFF) | `<= 3.0 s` on broadband baseline | Player telemetry & E2E playback checks |

## Availability and reliability (SLOs)

| Objective | Target | Measured by |
|---|---|---|
| Core API availability | `99.9%` monthly | Synthetic health probes & uptime alerts |
| Recovery time objective (RTO) | `<= 1 hour` | Non-production restore drill |
| Recovery point objective (RPO) | `<= 15 minutes` (PITR PostgreSQL backups) | Backup verification job |
| Media worker retry tolerance | `>= 3` idempotent retries + dead-letter queue visibility | Worker integration tests |

## Security and privacy

- **NFR-SEC-001:** `100%` of protected endpoints reject unauthenticated, expired, or insufficient-role requests with `401`/`403` (verified by automated RBAC & auth test suite).
- **NFR-SEC-002:** `0` plaintext secrets, payment tokens, PII, or raw signed playback URLs emitted to logs or client telemetry (`DR-005`, verified by log-redaction tests and secret scanning in CI).
- **NFR-SEC-003:** Admin Console accounts require MFA (`US-003`, verified by auth policy tests). *(Temporarily suspended during `S-004C` Admin UI iteration per `CR-013` behind `ADMIN_MFA_REQUIRED=false`; restore to `true` prior to `G4 Release`.)*

## Accessibility

- **NFR-A11Y-001:** Consumer Web and Admin Console meet **WCAG 2.2 AA** for authentication, browse, search, details, player controls, and checkout (`0` critical axe-core violations and 100% keyboard operability).
- **NFR-A11Y-002:** Mobile/Desktop/TV apps support OS text scaling, screen-reader semantics, captions/subtitles, and remote-only focus navigation (TV).

## Localization

- **NFR-I18N-001:** Layouts externalize copy and support multi-language metadata, multi-audio/subtitle tracks, and server-supplied currency/tax formatting (`country` scope confirmed at `M0-01`).

## Compliance

- Territory/rights windows enforced server-side before playback (`DR-001`).
- Privacy/data-deletion and consent controls aligned with target launch jurisdictions (`M0-01`).
- Clean-room MIT dependency compliance verified in CI (`DR-006`).
