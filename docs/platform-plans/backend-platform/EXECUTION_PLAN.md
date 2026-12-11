# Backend Platform, Media & Streaming — Execution Plan

**Components:** Centralized Node.js API, services and workers, PostgreSQL, Redis, FFmpeg media pipeline, streaming/CDN/DRM integration and scoped Rust native services  
**Source:** `docs/TONGDONTV_MASTER_PLAN.md`, OTT-03–12, OTT-14–20, Sections 4–5 and 9.  
**Purpose:** Deliver the centralized business engines, authoritative contracts, media processing and playback/entitlement infrastructure shared by all consumer clients and the Admin Panel.

## 1. Outcomes and scope

Provide a single modular Node.js backend that enforces identity, RBAC, catalog publication, rights/territory rules, subscriptions, billing/payment reconciliation, playback authorization, live orchestration and privacy-safe telemetry. Consumer clients and the Admin Panel depend on these contracts and never compute authoritative entitlements or bypass server-side authorization.

## 2. Dependencies and boundaries

- Monorepo, local PostgreSQL/Redis, environment topology, CI/CD and observability baselines ([Project and Environment Setup](../project-setup/EXECUTION_PLAN.md)).
- Confirmed Milestone 0 decisions: Node.js framework/ORM, job queue technology, PostgreSQL/Redis versions, streaming/CDN/DRM providers, payment gateways, email/SMS providers and supported countries/currencies.
- OpenAPI-first API versioning, validation, error envelope, pagination/filter/sort and rate-limiting conventions (OTT-03).
- Strict isolation between source-of-truth PostgreSQL domains, Redis cache/session/queue usage and external provider adapters (OTT-08, 12).
- Scoped FFI/service boundary for `native/rust/` (`media_services`, `download_manager`, `system_integration`) so core API startup never depends on unapproved native components.

## 3. Delivery stages

### A. Data, API contracts and shared foundation (OTT-03)

- [ ] Design normalized PostgreSQL domains across identity, users/profiles/devices, content/media, live, subscriptions/billing/payments/entitlements, monetization/ads, engagement/notifications, licensing, analytics, administration and audit.
- [ ] Establish migration policy, schema validation, connection pooling, seed data for non-production environments and automated backup/restore verification.
- [ ] Publish versioned OpenAPI specifications and shared contract artifacts (`packages/shared/api_contracts`) for React and Flutter clients.
- [ ] Implement request validation, standardized error responses, correlation/request IDs, pagination/filtering/sorting, idempotency keys for mutations and rate limiting.
- [ ] Configure Redis boundaries (ephemeral cache, rate-limit counters, session/revocation state and job queues) without treating Redis as durable source of truth.

### B. Identity, profiles, devices and RBAC (OTT-04, 05, 10)

- [ ] Implement consumer registration, verification, login/logout, password recovery/reset, approved social auth and short-lived access + rotating refresh tokens.
- [ ] Implement admin authentication, MFA policy enforcement, session revocation and security-event logging.
- [ ] Implement fine-grained admin RBAC (roles, permissions, least-privilege guards) and immutable server-side audit logging for administrative actions.
- [ ] Implement multi-profile support, maturity/parental PIN controls, device registration, device limits and session/device revocation across web, mobile, desktop and TV targets.

### C. Content lifecycle, media assets and FFmpeg processing (OTT-06, 07)

- [ ] Build catalog schemas and APIs for movies, series/seasons/episodes, shorts, trailers, live programs, cast/crew, taxonomy, collections and franchises.
- [ ] Enforce editorial workflow (`draft` -> `media upload` -> `processing` -> `review` -> `approved` -> `scheduled` -> `published` -> `archived`) with version history and validation blockers.
- [ ] Implement asset upload/ingest validation for video, audio, artwork variants (including 10-foot TV artwork) and captions/subtitles.
- [ ] Build asynchronous FFmpeg transcoding/packaging workers (HLS/MPEG-DASH, ABR ladders, thumbnail/sprite generation, checksums, retry and dead-letter handling).
- [ ] Keep large media artifacts in object storage outside the repository and database; track processing state, logs and replacement history cleanly.

### D. Streaming infrastructure and playback authorization (OTT-08, 09)

- [ ] Implement provider abstraction layer decoupling business logic from MediaMTX / Nginx / third-party video and CDN/DRM providers.
- [ ] Implement backend playback authorization engine evaluating: authentication/profile, active entitlement, content publication status, territory/geo rights, device registration, concurrency limits and license windows.
- [ ] Issue short-lived signed playback URLs/tokens and DRM license proxy/tokens; support playback progress heartbeats, resume position and concurrency enforcement.
- [ ] Expose provider health, webhook/status reconciliation and explicit device/codec/DRM capability validation.

### E. Subscriptions, billing, payments and entitlements (OTT-11, 12)

- [ ] Model subscription plans, trials, renewals, grace periods, upgrades/downgrades, cancellations, coupons and TVOD/PPV offers.
- [ ] Implement payment gateway adapters (web gateways and mobile/TV store receipt verification) with idempotent webhook processing and server-side state reconciliation.
- [ ] Build immutable billing/invoice/refund/tax records and deterministic entitlement ledger updates driven by verified payment/subscription state.
- [ ] Ensure client callbacks never grant entitlements directly; expose clear entitlement status and failure reasons to clients and Admin Panel support views.

### F. Experience, live, monetization, discovery, notifications and analytics (OTT-14–19)

- [ ] Implement CMS-controlled homepage/app experience APIs (banners, rails, navigation, scheduled visibility, device/app-version targeting and safe defaults).
- [ ] Implement live channel/event/schedule APIs, ingest health monitoring, DVR/catch-up recording workflows and EPG endpoints.
- [ ] Implement AVOD/HVOD ad-configuration/server-side metadata and revenue-sharing ledger rules where enabled.
- [ ] Implement search indexing/query APIs, recommendations/trending pipelines, watchlists and moderated ratings/reviews.
- [ ] Implement preference- and consent-aware push/email/SMS/in-app notification workers, campaign scheduling and opt-out enforcement.
- [ ] Implement event-driven analytics ingestion and aggregation pipelines feeding Admin Panel operational and business dashboards.

### G. Security, compliance, automation and resilience (OTT-20)

- [ ] Enforce geo/territory licensing windows, copyright takedown workflows and privacy/data-retention/account-deletion policies.
- [ ] Implement API client/key management, outbound signed webhooks with retries/dead-letter queues and background workflow automation.
- [ ] Complete threat modeling, RBAC/auth penetration review, secret rotation, load/concurrency testing and disaster-recovery restore drills.

## 4. Acceptance criteria

- OpenAPI contracts are published, versioned and validated in CI before client consumption.
- Identity, RBAC, audit logging and MFA protections reject unauthorized actions server-side.
- A content item moves from upload through FFmpeg processing, review, approval and publication end-to-end.
- Playback authorization enforces entitlement, territory, maturity and concurrent stream limits with verifiable allow/deny test coverage.
- Subscriptions, TVOD/PPV purchases, store receipts and refunds reconcile via server-side webhooks/verification and update entitlements deterministically.
- Backup/restore, queue failure recovery, provider failover/degradation and structured redacted logging are demonstrated in staging.

## 5. Open decisions

Confirm concrete Node.js framework/ORM, job queue engine, object storage, streaming/CDN/DRM vendor(s), payment gateways/store billing scope, search engine, analytics store, multi-tenancy isolation model (shared schema vs. tenant-scoped) and whether `native/rust/` media or offline download services are part of initial MVP.
