---
tier: 1
role: product-definition-and-scope
depends-on: foundation/brief.md · foundation/research.md · foundation/assumptions.md
feeds-into: domain/user_stories.md · execution/milestones.md · state/traceability.md
owner: AI-generated in P2 · human-approved at Gate G1
sync-rule: If scope changes, regenerate domain/user_stories.md (affected stories) and execution/milestones.md.
updated: 2026-12-12
---

# Capabilities & Scope

> AI instruction: This file defines what the product is and where it stops. Every capability must trace to an objective; cut or justify any that do not. Write non-goals explicitly — they prevent more scope creep than any other line in the specs. Scope changes after Gate G1 go through `state/change_requests.md`.

---

## Vision

Provide media operators with an open-source, centralized OTT platform where content, rights, entitlements, billing, and multi-device streaming run from a single authoritative backend.

## Objectives

| ID | Objective | Metric | Target | How measured |
|---|---|---|---|---|
| OBJ-001 | Centralized authoritative backend for identity, rights, entitlements, and playback | Unauthorized playback grants | 0 across automated auth/entitlement tests | API authorization & contract test suite |
| OBJ-002 | End-to-end CMS ingest, FFmpeg packaging, review, and publication | Published asset audit coverage | 100% of state transitions audited | Staging pipeline tests & audit log checks |
| OBJ-003 | Consistent consumer MVP vertical slice across approved platforms | Platform slice E2E pass rate | 100% of declared support matrix passes demos | E2E & playback compatibility tests |
| OBJ-004 | Webhook-reconciled SVOD/TVOD/PPV billing & live streaming | Confirmed payment vs. entitlement drift | 0 un-reconciled confirmed transactions | Billing webhook & ledger reconciliation tests |
| OBJ-005 | Production security, observability, and disaster recovery | RPO / RTO & CI gates | Numeric targets confirmed at G1/G2 in `domain/nfr.md` | Backup restore drills & CI security checks |

## Capability map

| ID | Capability | Objective | Priority (MoSCoW) | Release | Stories |
|---|---|---|---|---|---|
| CAP-001 | Monorepo, Local Dev, CI/CD & Observability Foundation (`OTT-01`–`03`) | OBJ-001, OBJ-005 | Must | M0 / MVP | US-001 |
| CAP-002 | Identity, MFA, Profiles, Devices & Admin RBAC (`OTT-04`, `05`, `10`) | OBJ-001 | Must | MVP | US-002, US-003 |
| CAP-003 | CMS Catalog, Media Ingest & FFmpeg Processing (`OTT-06`, `07`) | OBJ-002 | Must | MVP | US-004, US-005 |
| CAP-004 | Provider Abstraction, Streaming Origin/CDN & Playback Auth (`OTT-08`, `09`) | OBJ-001, OBJ-003 | Must | MVP | US-006 |
| CAP-005 | Subscriptions, Billing, Webhooks & Entitlements (`OTT-11`, `12`) | OBJ-004 | Must | MVP | US-007 |
| CAP-006 | Consumer Web, Mobile & Desktop Vertical Slice + CMS Home (`OTT-13`, `14`) | OBJ-003 | Must | MVP | US-008 |
| CAP-007 | Smart TV & Streaming Device Apps (`OTT-13.4`) | OBJ-003 | Should (PoC in MVP; launch targets gated at G1) | R2 (or MVP if G1 approves) | US-008 |
| CAP-008 | Live Streaming, EPG & Catch-up Recordings (`OTT-15`) | OBJ-004 | Should | R2 | US-006 |
| CAP-009 | AVOD / HVOD Advertising & Revenue Share (`OTT-16`) | OBJ-004 | Could | R2 | US-007 |
| CAP-010 | Discovery, Recommendations, Watchlist, Ratings & Notifications (`OTT-17`, `18`) | OBJ-003 | Should | R2 | US-008 |
| CAP-011 | Analytics, BI Reporting, Geo-Rights Compliance & Production Hardening (`OTT-19`, `20`) | OBJ-005 | Must (baseline) / Should (BI) | MVP / R2 | US-005, US-006 |

## Scope

### MVP — the smallest set of Musts that proves the core value
- `CAP-001`: Reproducible monorepo, Docker Postgres/Redis, OpenAPI baseline, CI gates, and health check.
- `CAP-002`: Consumer/admin auth, MFA for admins, profiles/devices, and permission-checked Admin RBAC.
- `CAP-003`: Admin Console catalog CRUD, asset upload, FFmpeg HLS/DASH packaging, and editorial publish workflow.
- `CAP-004`: Streaming provider adapter + backend playback authorization enforcing entitlement, territory, and concurrency.
- `CAP-005`: Subscription plans, checkout/webhook reconciliation, and authoritative entitlement updates.
- `CAP-006`: Consumer Web + Mobile + Desktop MVP vertical slice (auth, profile, CMS home/browse/details, authorized VOD playback, account/subscription view).
- `CAP-011` (baseline): Geo/territory rules, redacted structured logs, audit logs, and backup/restore runbook.

### Should / Could (after the MVP)
- `CAP-007`: Full Smart TV certification & store releases (after `SPK-001` proofs & G1 target selection).
- `CAP-008`: Live channels, EPG schedules, and catch-up/DVR.
- `CAP-009`: AVOD ad stitching/measurement and revenue-share ledgers.
- `CAP-010`: Personalized recommendations, reviews/moderation, push/email/SMS marketing campaigns.
- Offline DRM downloads (`native/rust/download_manager`) — deferred pending explicit offline DRM/storage design (`A-004`).

### Non-goals (explicitly out of scope)
- Physical merchandise / WooCommerce-style e-commerce.
- Arbitrary user-uploaded social video hosting (UGC platform) without editorial/CMS workflow.
- Unsanctioned third-party scraper streams or client-side entitlement trust.
- Copying third-party HTML, ad/analytics scripts, or brand assets from `design-evidence/`.

## Roadmap (named, not detailed)

| Release | Theme | Capabilities |
|---|---|---|
| M0 (Skeleton) | Monorepo, contracts, CI, health check UI → API → DB | CAP-001 |
| MVP (R1) | Centralized Backend, Admin CMS/Media, Commerce, Web/Mobile/Desktop VOD slice | CAP-001..CAP-006, CAP-011 (baseline) |
| R2 | Smart TV launch targets, Live TV, AVOD/PPV expansion, Discovery, Notifications, BI | CAP-007..CAP-011 |

## Personas that change a design decision

| Persona | Top jobs-to-be-done | Capabilities they use |
|---|---|---|
| Viewer / Household Member | Sign in across devices, pick a profile, browse, watch authorized VOD smoothly | CAP-002, CAP-004, CAP-005, CAP-006 |
| Content Editor | Upload/transcode media, configure homepage rails, review and publish safely | CAP-003, CAP-006 |
| Support / Finance Operator | Inspect subscriber entitlements, devices, and invoices; issue audited refunds | CAP-002, CAP-005 |
| Platform Admin | Configure RBAC, streaming/payment providers, geo-rights, and health monitoring | CAP-002, CAP-004, CAP-011 |

## Traceability rules

- Objective → capability → story → task. A capability with no story, or a story with no capability, is a defect.
- Release membership of a story is inherited from its capability.
