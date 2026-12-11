# TongdonTV Master Execution Tasks

> **system2specs Integration:** Canonical Build-mode task contracts (`TASK-001`+) and Git-based task claims live in [`execution/tasks.md`](../../.specs/execution/tasks.md) and [`execution/milestones.md`](../../.specs/execution/milestones.md) (see [`_index.md`](../../.specs/_index.md) and [`AGENTS.md`](../../AGENTS.md)). Use this file as the high-level `M0`–`M7` / `OTT-01`–`20` roadmap index; do not duplicate live claim state here.

This file is the project-wide sequence and progress index. It orders shared prerequisites before platform delivery and links to the detailed execution checklists. Work from top to bottom unless a dependency explicitly allows parallel work. A task is complete only when its exit evidence is recorded in `.specs/state/completed/` and the linked plan.

## How to track work

- Keep each task ID stable; use it in issues, pull requests and decision records.
- Check a task only when its listed completion evidence exists and the dependency is satisfied.
- Record owner, date, evidence link and blocker in the **Execution log** at the bottom. Do not infer completion from code existing alone.
- Detailed work belongs in the linked plan. Add any newly discovered task to that plan and this index before treating the milestone as complete.
- If scope changes, update the relevant detailed plan and this sequence together.

## Source plans

- [Project and Environment Setup](project-setup/EXECUTION_PLAN.md)
- [Backend Platform, Media and Streaming](backend-platform/EXECUTION_PLAN.md)
- [Admin Panel](admin-panel/EXECUTION_PLAN.md)
- [Client Mobile App](client-mobile/EXECUTION_PLAN.md)
- [Client Desktop Apps](client-desktop/EXECUTION_PLAN.md)
- [Client Web App](client-web/EXECUTION_PLAN.md)
- [Smart TV and Streaming Device Apps](client-tv/EXECUTION_PLAN.md)
- [OTT Master Plan](../TONGDONTV_MASTER_PLAN.md)

## Milestone 0 — Confirm scope and decisions

Resolve decisions that otherwise make setup or compatibility commitments unstable. Record them as ADRs in the project setup plan.

- [ ] **M0-01 Product baseline:** agree MVP content types, user/profile model, countries, monetization models, payment approach, offline-download scope, Smart TV launch vs. post-MVP boundaries, and open-source (MIT) vs. commercial/multi-tenant licensing alignment. Evidence: approved scope note.
- [ ] **M0-02 Platform support:** define minimum Android/iOS/Windows/macOS/Linux versions, supported browsers, and supported TV/device matrix for Tizen, webOS, Android TV/Google TV, Fire TV/Stick, tvOS/Apple TV, Roku and Chromecast with Google TV; include device classes, accessibility/localization targets and distribution channels. Evidence: published support matrix.
- [ ] **M0-03 Provider choices:** select or explicitly defer cloud/hosting, streaming/CDN/DRM, payment, email/SMS, analytics/error monitoring, CI/CD providers and scoped Rust native service boundaries. Evidence: ADRs and sandbox access plan.
- [ ] **M0-04 Operating targets:** define initial service-level, performance, backup/retention, recovery and security requirements. Evidence: approved operational targets.
- [ ] **M0-05 Ownership:** assign owners for backend, admin, each client, infrastructure, security and release approval. Evidence: ownership map.

**Gate:** Do not promise a platform/provider combination until the relevant support matrix and provider decision are approved.

## Milestone 1 — Project and environment foundation (OTT-01)

Detailed checklist: [Project and Environment Setup — phases 0–2](project-setup/EXECUTION_PLAN.md#3-execution-tasks).

- [ ] **SET-01 Repository baseline:** confirm Git policies, monorepo layout, ownership and documentation structure. Evidence: clean repo skeleton, contribution guide and architecture records.
- [ ] **SET-02 Toolchains/workspaces:** pin runtimes and initialize backend API/services/workers, React web/admin, Flutter mobile/desktop, TV app proof-of-concepts/build targets, shared packages and scoped Rust workspace. Evidence: clean install/build instructions per workspace and recorded TV platform/toolchain decisions.
- [ ] **SET-03 Local environment:** provision local PostgreSQL/Redis, configuration validation, migrations/seeds, health checks and safe provider stubs. Evidence: new developer can run API and dependencies from documented steps.
- [ ] **SET-04 Environment topology:** separate development, test, staging and production config/data/secrets and define promotion/migration rules. Evidence: environment map and secret ownership/rotation procedure.

**Gate:** SET-01–04 complete before dependent feature implementation; workspace shells may be developed in parallel after SET-01.

## Milestone 2 — Shared engineering contracts and delivery pipeline (OTT-02/03/20)

Detailed checklist: [Project and Environment Setup — phases 3–6](project-setup/EXECUTION_PLAN.md#3-execution-tasks); shared design/API dependencies are also listed in each platform plan.

- [ ] **BASE-01 Quality conventions:** formatting, linting, static analysis, logging, error handling, dependency policy and pull request gates are defined for each language. Evidence: repo config and contributor guide.
- [ ] **BASE-02 API and data foundation:** establish PostgreSQL schema/migration policy, REST versioning, validation, error/pagination conventions and OpenAPI source/validation. Evidence: first reviewed schema migration and contract in CI.
- [ ] **BASE-03 Shared design foundations:** approve tokens, typography, spacing, responsive/accessibility conventions; define React and Flutter implementation/source-of-truth using clean-room original assets (treat `design-evidence/` as visual reference only). Evidence: shared token package and component foundations.
- [ ] **BASE-04 Local/CI reproducibility:** CI performs deterministic installs, affected workspace checks, quality checks and builds; secrets are protected. Evidence: successful pipeline from clean runner.
- [ ] **BASE-05 Non-production delivery:** publish immutable artifacts and deploy to a non-production environment with health checks, migration ordering and rollback path. Evidence: traceable staging deployment.
- [ ] **BASE-06 Operations baseline:** structured/redacted logs, error reporting, metrics, tracing, dashboards, alert ownership, backup and restore runbook. Evidence: request trace and successful non-production restore exercise.

**Gate:** BASE-01–04 before parallel feature development; BASE-05–06 before production readiness.

## Milestone 3 — Core backend capabilities and admin operations (OTT-04–12)

Backend detailed plan: [Backend Platform, Media and Streaming](backend-platform/EXECUTION_PLAN.md#3-delivery-stages); Admin detailed plan: [Admin Panel](admin-panel/EXECUTION_PLAN.md#3-delivery-stages). Backend functionality and contracts are shared prerequisites to client integration.

- [ ] **CORE-01 Identity and access:** consumer/admin authentication, session/token handling, MFA policy, profiles/devices and admin RBAC. Evidence: documented API contracts and role/action policy.
- [ ] **CORE-02 Admin foundation:** admin shell, permission-aware routes/actions, audit events and initial operational dashboard. Evidence: representative role matrix and audited admin flow.
- [ ] **CORE-03 Content and media lifecycle:** catalog schema/API, asset upload/validation, processing jobs, review/approval/publish and version history. Evidence: one content item reaches publishable state end-to-end.
- [ ] **CORE-04 Streaming/provider foundation:** provider abstraction, storage/CDN configuration, HLS/DASH and DRM capability matrix, health and secure playback URL/token approach. Evidence: tested provider integration in staging.
- [ ] **CORE-05 Playback authorization:** entitlement, rights/territory, device/concurrency and playback authorization decision path. Evidence: allowed and denied cases demonstrated through API.
- [ ] **CORE-06 Commercial engines:** plans/subscriptions, billing/payment, refunds and entitlement updates; sandbox callbacks/webhooks reconciled server-side. Evidence: subscription and purchase/refund flows in staging.
- [ ] **CORE-07 Admin operations:** customer support context, finance/subscription views and safe authorized actions with server-side audit. Evidence: role-tested support journey.

**Gate:** CORE-01, CORE-03, CORE-04 and CORE-05 contracts stable before consumer playback integration. CORE-06 required before commerce release.

## Milestone 4 — Consumer MVP vertical slice (OTT-13/14)

Implement the same backend-backed product slice on all client platforms. Parallel execution is allowed after the contract and design gates; each client retains its platform-specific work plan.

- [ ] **APP-01 Authentication/profile slice:** registration/login/recovery, session expiry, profile selection and device registration. Detailed: [mobile](client-mobile/EXECUTION_PLAN.md#3-delivery-stages), [desktop](client-desktop/EXECUTION_PLAN.md#3-delivery-stages), [web](client-web/EXECUTION_PLAN.md#3-delivery-stages), [TV/device](client-tv/EXECUTION_PLAN.md#3-delivery-stages).
- [ ] **APP-02 Browse and details slice:** home experience, catalog browse/search, details, availability and continue watching/watchlist baseline. Detailed: [mobile](client-mobile/EXECUTION_PLAN.md#3-delivery-stages), [desktop](client-desktop/EXECUTION_PLAN.md#3-delivery-stages), [web](client-web/EXECUTION_PLAN.md#3-delivery-stages), [TV/device](client-tv/EXECUTION_PLAN.md#3-delivery-stages).
- [ ] **APP-03 Authorized playback slice:** request authorization, play supported VOD, resume, captions/audio controls and recoverable errors. Detailed: [mobile](client-mobile/EXECUTION_PLAN.md#3-delivery-stages), [desktop](client-desktop/EXECUTION_PLAN.md#3-delivery-stages), [web](client-web/EXECUTION_PLAN.md#3-delivery-stages), [TV/device](client-tv/EXECUTION_PLAN.md#3-delivery-stages).
- [ ] **APP-04 Account and access slice:** plan/access status, subscription management entry points, purchase/restore where approved and backend-confirmed entitlement. Detailed: mobile, desktop, web and [TV/device](client-tv/EXECUTION_PLAN.md#3-delivery-stages) plans, commerce stages.
- [ ] **APP-05 CMS-controlled experience:** admin configures banners/rails/navigation and scheduled experience; clients (including approved TV layouts) render it with safe fallback. Detailed: [Admin Panel](admin-panel/EXECUTION_PLAN.md#3-delivery-stages) and [Backend Platform](backend-platform/EXECUTION_PLAN.md#3-delivery-stages).

**Gate:** Complete end-to-end vertical slice on each platform in its declared support matrix; server authorization is required for access.

## Milestone 5 — Platform-specific completion

These workstreams can proceed in parallel, but each must satisfy its own detailed acceptance criteria and share the common API/design/release gates.

- [ ] **PLAT-ADMIN Admin console:** complete content/media operations, live/infrastructure, customer/commercial, experience/engagement, governance/reporting/settings. Detailed: [Admin Panel](admin-panel/EXECUTION_PLAN.md#3-delivery-stages).
- [ ] **PLAT-MOBILE Android/iOS:** complete app lifecycle, native playback/DRM, store purchase handling, push/deep links, accessibility and release readiness. Detailed: [Client Mobile](client-mobile/EXECUTION_PLAN.md#3-delivery-stages).
- [ ] **PLAT-DESKTOP Windows/macOS/Linux:** complete input/windowing, per-OS media/DRM compatibility, packaging/signing/update and recovery. Detailed: [Client Desktop](client-desktop/EXECUTION_PLAN.md#3-delivery-stages).
- [ ] **PLAT-WEB Consumer web:** complete responsive/SEO experience, browser playback/DRM, privacy/cache strategy, commerce and deployment. Detailed: [Client Web](client-web/EXECUTION_PLAN.md#3-delivery-stages).
- [ ] **PLAT-TV Smart TV and streaming device apps:** complete Tizen, webOS, Android TV/Google TV, Fire TV/Stick, tvOS/Apple TV, Roku and Chromecast with Google TV targets selected for launch; validate remote UX, playback/DRM and vendor certification. Detailed: [Smart TV and Streaming Device Apps](client-tv/EXECUTION_PLAN.md#3-delivery-stages).

**Gate:** Each platform has an explicit supported capability matrix, tested end-to-end flows and a release/rollback process.

## Milestone 6 — Advanced OTT capabilities (OTT-15–19)

Prioritize against product scope. Add capabilities end-to-end: backend/admin configuration, client UX, analytics and operational support.

- [ ] **ADV-01 Live streaming:** event/channel/schedule, ingest/monitoring, authorized live playback and recordings/catch-up if in scope. Detailed: [Backend Platform](backend-platform/EXECUTION_PLAN.md#3-delivery-stages), admin live stage and each client playback stage, including TV/device where supported.
- [ ] **ADV-02 Monetization and advertising:** PPV/TVOD/AVOD/HVOD and ad delivery/tracking according to approved business and privacy rules. Detailed: backend/admin monetization; mobile/desktop/web/TV commerce stages where supported.
- [ ] **ADV-03 Discovery and engagement:** recommendations, trending, watchlists, ratings/reviews and moderation. Detailed: backend/admin experience/engagement and client discovery stages.
- [ ] **ADV-04 Notifications and marketing:** preferences, consent, campaigns, delivery status, deep links and opt-out behavior. Detailed: backend/admin marketing and mobile/web/TV engagement stages.
- [ ] **ADV-05 Analytics and reports:** define metric semantics, event schemas, freshness, access controls and operational dashboards. Detailed: backend/admin governance/analytics and client telemetry stages.

**Gate:** Every advanced capability has an owner, contract, failure mode, privacy review and measurable acceptance criteria before launch.

## Milestone 7 — Production readiness (OTT-20)

- [ ] **PROD-01 Security/compliance:** threat review, auth/RBAC audit, secret rotation, vulnerability remediation, privacy/data retention, rights/licensing and incident response.
- [ ] **PROD-02 Quality/performance:** API/database/load tests, cross-platform compatibility, accessibility, playback/DRM, payment and concurrent playback against approved targets.
- [ ] **PROD-03 Resilience:** backup restoration, disaster recovery, queue/provider failure handling, alerting, runbooks and rollback drill.
- [ ] **PROD-04 Release approval:** signed/versioned artifacts, app store/provider approvals as applicable, staged rollout, support ownership and go/no-go record.
- [ ] **PROD-05 Launch verification:** monitor errors, latency, playback starts/failures, payment reconciliation, entitlement correctness and support signals; record launch review.

**Gate:** Production go-live requires all PROD tasks complete or an explicit, owned and time-bounded exception approved by the project owner.

## Dependency map

```text
M0 Decisions
   ↓
SET Foundation ──→ BASE Contracts / CI / Environments
   ↓                         ↓
CORE Identity + CMS + Media + Playback + Commercial APIs
   ↓                         ↓
Admin operational workflows ──→ Consumer MVP vertical slice
                                  ↓
                    Platform completion (parallel)
                                  ↓
                    Advanced OTT (scoped)
                                  ↓
                    Production readiness
```

## Execution log

Add one row per task when work starts or completes. Link code, ADR, deployment, test evidence or decision record. Keep blockers visible; do not mark dependent tasks complete before their gate.

| Task ID | Owner | Status | Evidence / issue / ADR | Blocker or next action |
|---|---|---|---|---|

Suggested statuses: `Not started`, `In progress`, `Blocked`, `Done`, `Deferred` (with decision link).
