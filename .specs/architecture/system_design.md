---
tier: 2
role: architecture-blueprint
depends-on: foundation/brief.md · domain/capabilities.md · domain/user_stories.md · domain/domain_rules.md · domain/nfr.md · foundation/risks.md · foundation/research.md
feeds-into: architecture/module_map.md · architecture/data_model.md · architecture/security_model.md · implementation/backend_guide.md · implementation/infrastructure.md
owner: AI-generated in P4 · human-approved at Gate G2
authoring-guide: guides/architecture.md
updated: 2026-12-12
---

# System design

> AI instruction: This file defines the system's shape and is the architectural contract. Do not introduce components, patterns or integrations that are not described here without first appending an ADR to `state/decisions_log.md`.
> **Plan mode:** write this file following `guides/architecture.md`. Every row of the Coverage table must end as `done` or `n/a` with a reason before Gate G2 (`specs.sh check --strict`).

---

## Coverage

Status values: `todo` · `done` · `n/a` (give the reason in the last column).

<!-- coverage:start -->
| ID | Component | L | S | D | Status | Where / reason |
|---|---|:-:|:-:|:-:|---|---|
| ARCH-01 | Architecture overview | ● | ● | ● | done | #architecture-overview |
| ARCH-02 | Architectural style | ● | ● | ● | done | #architectural-style |
| ARCH-03 | System context | ● | ● | ● | done | #system-context |
| ARCH-04 | Containers | ○ | ● | ● | done | #containers |
| ARCH-05 | Components | – | ○ | ● | done | #components |
| ARCH-06 | Module / package map | ○ | ● | ● | done | architecture/module_map.md#modules |
| ARCH-07 | Layers | ○ | ● | ● | done | #layers |
| ARCH-08 | Domain map (DDD) | – | ○ | ● | done | #domain-map |
| ARCH-09 | Dependency rules | ○ | ● | ● | done | architecture/module_map.md#dependency-rules |
| ARCH-10 | Technology stack | ● | ● | ● | done | #technology-stack |
| ARCH-11 | Architecture decision records | ● | ● | ● | done | state/decisions_log.md#architecture-decisions-log-adr |
| ARCH-12 | Architecture principles | ○ | ● | ● | done | #architecture-principles |
| ARCH-13 | Quality attribute scenarios | ○ | ● | ● | done | #quality-attribute-scenarios |
| ARCH-14 | Trade-off analysis | ○ | ● | ● | done | #trade-off-analysis |
| ARCH-15 | Build vs buy | ○ | ● | ● | done | #build-vs-buy |
| ARCH-16 | Integration architecture | ○ | ● | ● | done | #integration-architecture |
| ARCH-17 | Event architecture | – | ○ | ○ | done | #event-architecture |
| ARCH-18 | Multi-tenancy | – | ○ | ○ | done | #multi-tenancy |
| ARCH-19 | Scalability | ○ | ● | ● | done | #scalability |
| ARCH-20 | Resilience | ○ | ● | ● | done | #resilience |
| ARCH-21 | Caching | – | ○ | ● | done | #caching |
| ARCH-22 | Concurrency and threading | – | ○ | ● | done | #concurrency-and-threading |
| ARCH-23 | Offline and sync | – | ○ | ○ | n/a | Deferred from MVP per A-004 until offline DRM is scoped |
| ARCH-24 | Extensibility / plugins | – | ○ | ○ | done | #extensibility |
| ARCH-25 | Technical debt register | ○ | ● | ● | done | state/known_issues.md#tech-debt |
| ARCH-26 | Architecture fitness functions | ○ | ● | ● | done | architecture/module_map.md#architecture-fitness-functions |
<!-- coverage:end -->

---

## Architecture overview

TongdonTV is a centralized, API-driven OTT streaming platform serving independent consumer apps (React/Next.js web, Flutter mobile/desktop, and OS-validated Smart TV apps) and a React/Next.js Admin Console from one modular Node.js backend. PostgreSQL stores all authoritative domain state, Redis handles ephemeral caches/sessions/queues, FFmpeg workers package adaptive HLS/DASH media, and interchangeable adapters isolate external streaming, CDN, DRM, payment, and notification providers. Key foundational decisions are recorded in ADR-001 (modular monolith), ADR-002 (git-native spec coordination), and ADR-004 (multi-platform TongdonTV topology).

## Architectural style

**Pattern:** Modular monolith API (`applications/backend/api` + `services`) paired with isolated asynchronous media/job workers (`applications/backend/workers`) and optional scoped native Rust utilities (`native/rust`).
**Communication:** Synchronous REST JSON over HTTPS (versioned OpenAPI contracts) for client-backend calls; asynchronous Redis-backed job queues and verified provider webhooks for transcoding, billing reconciliation, and notifications.
**Rendering:** SSR/hybrid Next.js for public SEO catalog and Admin Console; native/Flutter rendering on mobile and desktop; OS-appropriate native/hybrid rendering on Smart TVs — all driven for layout/navigation by a unified typed Server-Driven UI (`SDUI`) contract authored in the Admin Console (`ADR-010`).
**Why this style:** Keeps transactional integrity across identity, rights, billing, and entitlements in one database while avoiding premature microservice overhead (`ADR-001`, `NFR-SEC-001`).
**Rejected:** Distributed microservices per OTT domain (excess operational complexity before domain boundaries stabilize).
**Change if:** Transcoding, live ingest telemetry, or multi-region playback auth requires independent horizontal scaling or release cadence. ADR: ADR-001 · Reversibility: costly-to-reverse.

## System context

```mermaid
flowchart LR
  viewer(["Viewer / Household"]) -->|Browse, Subscribe, Stream| platform("TongdonTV Platform")
  operator(["Editor / Admin / Finance"]) -->|CMS, Media, Support, Config| platform
  platform -->|Transcode & Package| media[("Object Storage & FFmpeg")]
  platform -->|Signed Streams & DRM| cdn[("Streaming Origin / CDN / DRM")]
  platform -->|Checkout & Webhooks| pay[("Payment & App Store Billing")]
  platform -->|Push / Email / SMS| notify[("Messaging Providers")]
```

| Actor / system | Direction | What crosses the boundary |
|---|---|---|
| Viewer apps (Web, Mobile, Desktop, TV) | Bidirectional | Auth tokens, catalog/home JSON, playback authorization tokens, telemetry |
| Admin Console | Bidirectional | MFA admin sessions, CMS metadata, upload presigned URLs, audit/finance views |
| Object Storage & FFmpeg Workers | Bidirectional | Source media assets, HLS/DASH segments, artwork, captions |
| Streaming Origin / CDN / DRM | Bidirectional | Origin ingest, signed playback URLs, DRM license challenges |
| Payment Gateways & App Stores | Bidirectional | Checkout sessions, store receipts, signed billing webhooks |

## Containers

```mermaid
flowchart TB
  web("Consumer Web - Next.js") -->|HTTPS REST| api("Centralized Node.js API")
  admin("Admin Console - Next.js") -->|HTTPS REST| api
  flutter("Mobile & Desktop - Flutter") -->|HTTPS REST| api
  tv("Smart TV Targets") -->|HTTPS REST| api
  api --> pg[("PostgreSQL")]
  api --> redis[("Redis")]
  api --> workers("Media & Job Workers - Node.js + FFmpeg")
  workers --> pg
  workers --> storage[("Object Storage")]
```

| Container | Technology | Responsibility | Scales by | State it holds |
|---|---|---|---|---|
| Centralized API | Node.js (TypeScript) | Auth, RBAC, catalog, playback auth, entitlements, webhooks | Horizontal stateless instances | Stateless (sessions/cache in Redis, state in PostgreSQL) |
| Background Workers | Node.js + FFmpeg | Media validation, HLS/DASH transcoding, notifications, scheduled publishing | Horizontal worker pool | Ephemeral job scratch files only |
| Consumer Web & Admin | React / Next.js | SSR/CSR consumer portal and staff console | Horizontal stateless instances / CDN | Client UI state (`Zustand`) & query cache (`TanStack Query`) |
| Mobile & Desktop Apps | Flutter (`Riverpod` + `Dio`) | Touch & desktop consumer apps + native playback | Distributed client binaries | Local secure token storage & transient UI state |
| Smart TV Apps | Per-OS validated runtime | 10-foot remote UI + OS media/DRM playback | Store-distributed app packages | Local device auth token only |
| Primary Datastore | PostgreSQL | Authoritative relational domains & audit/billing ledgers | Vertical + read replicas | Durable system state |
| Cache & Queue | Redis | Short-lived cache, rate limiting, job queues, stream concurrency leases | Clustered / managed HA | Ephemeral / rebuildable state only |

## Components

### Centralized API: Core Domain Modules
- **Owns:** Identity/RBAC, User/Profile/Device, Content/CMS, Media Asset tracking, Streaming Provider registry, Playback Authorization, Subscription/Billing/Entitlement ledgers, Live orchestration, Discovery/Engagement, Analytics intake.
- **Does not own:** Raw media bytes (owned by Object Storage), video edge delivery (owned by CDN/Origin), or client UI rendering.
- **Communicates with:** PostgreSQL via repository boundaries, Redis for cache/queues, and external providers exclusively via adapter interfaces.
- **Scales by:** Horizontal stateless replicas behind TLS load balancer.

### Workers: Media & Asynchronous Pipeline
- **Owns:** FFmpeg packaging jobs, artwork resizing, webhook retries, scheduled publish/expiry sweeps, and notification dispatch.
- **Does not own:** Direct client-facing HTTP endpoints or payment state overrides without ledger verification.
- **Communicates with:** Queue broker (Redis), Object Storage, and internal API/repositories.
- **Scales by:** Queue depth autoscaling with separate CPU-intensive FFmpeg worker pool.

## Layers

| Layer | Belongs here | Does not belong here | May depend on |
|---|---|---|---|
| Presentation | HTTP controllers, DTO validation, OpenAPI serialization, UI views | Business invariants, SQL queries, provider SDK calls | Application |
| Application | Use-case orchestration, transaction boundaries, domain events, RBAC guards | Raw SQL, HTTP status formatting, UI widgets | Domain |
| Domain | Entities, value objects, state machines, entitlement/rights rules (`DR-001`..`006`) | Framework imports, DB drivers, third-party vendor SDKs | — |
| Infrastructure | PostgreSQL repositories, Redis adapters, FFmpeg runner, Stripe/CDN/DRM adapters | Business authorization decisions | Domain (via interfaces) |

## Domain map

| Bounded context | Ubiquitous language (key terms) | Aggregates and invariants | Owns entities | Relationship to others |
|---|---|---|---|---|
| Identity & Access | User, Profile, Device, Role | MFA for admins; device limits; rotating refresh families | `User`, `Profile`, `Device`, `Role`, `AuditEvent` | Upstream to all contexts |
| Content & Media | Title, Asset, Collection | Valid state machine (`WF-001`); placement != publication (`DR-002`) | `Title`, `Season`, `Episode`, `MediaAsset`, `Collection` | Feeds Playback & Discovery |
| Playback & Streaming | Playback Authorization, Live Channel/Event | `DR-001` enforcement; concurrency & geo checks | `PlaybackSession`, `LiveChannel`, `LiveEvent`, `ProviderConfig` | Consumes Identity, Content, Entitlements |
| Commerce & Entitlements | Subscription, Plan, Entitlement | Webhook-verified ledger (`DR-003`); immutable invoices | `Plan`, `Subscription`, `PaymentTransaction`, `Entitlement` | Authoritative access source for Playback |

## Technology stack

| Layer | Choice | Fixed by human or proposed | Version policy | Why | Rejected alternative | ADR |
|---|---|---|---|---|---|---|
| Monorepo & Packages | `pnpm` workspaces | Approved at Gate G2 | Active LTS pinned in `TASK-001` | Strict workspace isolation, fast deterministic lockfiles | npm / Yarn / Turborepo | ADR-007 |
| Backend runtime & HTTP | Node.js (TypeScript) + Fastify | Approved at Gate G2 | Active LTS pinned in `TASK-001` | Low-overhead schema-typed REST + OpenAPI generation | NestJS / Express | ADR-001, ADR-007 |
| Data & Queue | PostgreSQL + Drizzle ORM + Redis + BullMQ | Approved at Gate G2 (`ADR-008`) | Supported LTS pinned in `TASK-001` | Relational ACID integrity, SQL-first migrations, reliable job retries | NoSQL primary / Prisma / TypeORM | ADR-004, ADR-007, ADR-008 |
| Web & Admin | React / Next.js + Zustand + TanStack Query | Fixed (`TONGDONTV_MASTER_PLAN.md`) | Current LTS pinned in `TASK-001` | SSR/SEO + shared React design system | Pure SPA | ADR-004 |
| Mobile & Desktop | Flutter (`Riverpod` + `Dio`) | Fixed (`TONGDONTV_MASTER_PLAN.md`) | Stable pinned channel in `TASK-001` | Cross-OS mobile & desktop parity | Separate native mobile+desktop | ADR-004 |
| Streaming & Billing (M1) | MediaMTX / Nginx + Stripe sandbox behind adapters | Approved at Gate G2 | Pinned container/SDK versions | Zero day-1 vendor lock-in; cloud DRM/CDN deferred until staging | Day-1 managed cloud lock-in | ADR-007 |
| CI/CD | GitHub Actions | Approved at Gate G2 | Standard hosted runners | Integrated PR checks, secret scanning, and `specs-check` | GitLab CI/CD | ADR-007 |

## Architecture principles

| # | Principle | Why | Rules out |
|---|---|---|---|
| P1 | Backend-authoritative security & entitlements | Clients run on untrusted user devices (`DR-001`, `DR-003`) | Client-side plan flags or unsigned stream URLs |
| P2 | Adapter isolation for external providers | Prevent lock-in to one CDN, DRM, or payment gateway (`R-002`) | Calling vendor SDKs directly from domain services |
| P3 | Clean-room design & licensed IP hygiene | Maintain MIT core and avoid third-party script leaks (`DR-006`) | Copying `design-evidence/` HTML/JS or GPL code |
| P4 | Contract-first multi-client parity | Keep Web, Admin, Mobile, Desktop, and TV aligned (`OTT-03`) | Undocumented endpoints or client-specific business logic |

## Quality attribute scenarios

| NFR ID | Scenario (source → stimulus → environment → response → measure) | Satisfied by | Proven by test |
|---|---|---|---|
| NFR-SEC-001 | Unentitled viewer → requests `POST /playback/authorize` → production API → backend denies request and emits no stream URL (`403`) | Playback Authorization engine (`DR-001`) | `playback_auth` allow/deny integration suite |
| NFR-PERF-001 | Target concurrent viewers → browse catalog & request playback → staging load test → `95%` of catalog/auth calls complete within budget | Redis caching + indexed PostgreSQL queries | k6 API & playback-auth load test |

## Trade-off analysis

| Decision area | Chosen option | What we gained | What we traded away | Revisit trigger |
|---|---|---|---|---|
| API Architecture | Modular monolith (`ADR-001`) | ACID transactions across billing, entitlements, and playback auth; simpler CI/local setup | Independent per-domain deploy cadence | Media/live traffic outscales single API deployment |
| HTTP & Persistence | Fastify + Drizzle ORM (`ADR-007`, `ADR-008`) | Schema-first OpenAPI compatibility, low overhead, explicit SQL/migration control, zero binary engine friction | Built-in NestJS DI conventions | Team standardizes on NestJS modules later |
| Streaming & Payment | Local MediaMTX/Nginx + Stripe sandbox behind adapters (`ADR-007`) | Zero day-1 paid CDN/DRM lock-in; fast local verification | Managed edge DRM/CDN latency tuning deferred to staging | Staging load/DRM certification milestone (`M2`) |
| Tenancy | Single-tenant MIT core with tenant-ready boundaries (`ADR-006`) | Simpler queries, backups, and open-source self-hosting for v1 | Native multi-tenant shared-schema SaaS isolation in v1 | Commercial SaaS rollout after `SPK-004` |

## Build vs buy

| Capability | Build / adopt / reference only | Candidate and license | Maintenance health | Cost and lock-in | Exit path |
|---|---|---|---|---|---|
| Core OTT business API & CMS | Build | Custom Node.js (MIT) | Owned | Zero vendor lock-in | N/A |
| Transcoding engine | Adopt | FFmpeg (LGPL/GPL CLI boundary) | Active | Free; CPU compute cost | Swap worker container image |
| Video origin / CDN / DRM | Adopt behind adapter | MediaMTX / Nginx / Cloud Video + DRM | Active | Moderate–High if un-abstracted | Adapter pattern (`R-002`) |
| Visual UI reference | Reference only | `design-evidence/` captures | Static | Clean-room tokens only (`DR-006`) | Original `design_tokens` package |

## Integration architecture

| System | Direction | Protocol | Auth | Data | Rate limits | Failure behavior (open or closed, retry, fallback) | Test double | Contract |
|---|---|---|---|---|---|---|---|---|
| Streaming / CDN / DRM provider | Outbound + Webhooks | HTTPS REST / Signed URLs | API key + HMAC/JWT | Media ingest, playback tokens, DRM licenses | Per provider quota | Fail **closed** on playback auth; retry transient ingest calls; circuit breaker | Local MediaMTX / stub provider | `contracts/api_contracts.md` |
| Payment gateway & App Stores | Outbound + Webhooks | HTTPS REST | Secret key + webhook signature | Checkout intents, receipts, refunds | Per provider quota | Fail **closed** on entitlement grant (`DR-003`); idempotent webhook retry | Sandbox / local webhook stub | `contracts/api_contracts.md` |
| Email / SMS / Push providers | Outbound | HTTPS REST / SMTP | API token | Transactional auth & campaign alerts | Provider burst limits | Async queued retries with dead-letter table | Local mailhog / stdout stub | `contracts/api_contracts.md` |

## Event architecture

| Event | Producer | Consumers | Payload schema | Guarantee and ordering | Idempotency key | Dead-letter handling |
|---|---|---|---|---|---|---|
| `media.asset.uploaded` | API Content module | FFmpeg Media Worker | `{ assetId, titleId, storageKey, mime }` | At-least-once via queue | `assetId:version` | Marked `failed` with worker log after 3 retries |
| `payment.webhook.verified` | Billing Webhook handler | Subscription & Entitlement engine | `{ provider, eventId, userId, planId, status }` | At-least-once; serialized per user/subscription | `provider:eventId` | Alert + dead-letter queue for manual reconciliation |
| `catalog.title.published` | CMS Publishing service | Cache invalidator, Search indexer | `{ titleId, publishedAt, territories }` | At-least-once | `titleId:version` | Re-sync job reconciles search/cache |

## Multi-tenancy

Per Gate G1/G2 (`ADR-006`), TongdonTV v1 ships as a **single-tenant MIT core** designed with explicit tenant-ready domain boundaries so commercial SaaS deployments can add tenant isolation without rewriting core business rules. `SPK-004` validates table keying, index design, and migration/backup ergonomics before `TASK-006` freezes the PostgreSQL baseline schema.

## Scalability

Confirmed Gate G1/G2 capacity targets (`domain/nfr.md`): **1,000–10,000 concurrent viewers** for v1 MVP (`<= 250 ms` catalog p95, `<= 300 ms` playback auth p95).

| Component | Scaling unit | Bottleneck & mitigation |
|---|---|---|
| Centralized Fastify API | Stateless horizontal replicas behind TLS load balancer | Auth/catalog reads cached in Redis; playback concurrency leases in Redis |
| FFmpeg Media Workers | Separate BullMQ worker pool autoscaled on queue depth | CPU-bound transcoding isolated from API event loop (`ADR-001`) |
| PostgreSQL | Vertical primary + read replicas for catalog/analytics reads | Connection pooling and indexed query paths on entitlement/catalog tables |
| Media Origin / CDN | MediaMTX / Nginx origin in M1; CDN edge offload in staging/prod | Signed URLs offload video byte delivery from Node.js API entirely |

## Resilience

| Dependency / failure | Timeout | Retry (backoff, limit) | Circuit breaker | Fallback or degraded mode | User sees | Recovery target |
|---|---|---|---|---|---|---|
| PostgreSQL primary unavailable | `5 s` query timeout | Connection pool backoff | Readiness fails (`503`) | Read-only error on mutations; health fails | Actionable temporary error | `<= 1 h` RTO |
| Redis unavailable | `1 s` command timeout | Short reconnect jitter | Bypass non-critical cache; fall back to PostgreSQL `playback_sessions` for concurrency checks | Direct DB fallback for catalog reads and active `playback_sessions` count | Slightly higher DB latency; paying viewers stay unblocked | `<= 5 min` |
| Payment / DRM provider timeout | `8 s` HTTP timeout | Exponential backoff on idempotent reads (max 3) | Open after 50% failures in 30 s | Queue webhook reconciliation; deny unverified playback | Retryable service-unavailable message | Provider recovery |

## Caching

| Data | Layer (client / CDN / app / DB) | Key | Expiry and invalidation | Consistency risk | On miss or outage |
|---|---|---|---|---|---|
| Public catalog / genres / published homepage | CDN + Redis + Client (`TanStack Query`) | `catalog:v{ver}:locale:territory` | Short TTL + explicit version bump on publish/unpublish | Stale visibility never bypasses `DR-001` playback auth | Fallback to PostgreSQL query |
| Personalized watchlists / entitlements | Client memory only (never shared CDN) | `user:{id}:profile:{pid}` | Invalidated on mutation/webhook | Cross-user leak prevented by `Vary` / `private, no-store` | Re-fetch from API |
| Playback concurrency leases | Redis | `playback:active:{userId}:{sessionId}` | Short TTL refreshed by player heartbeats | Orphaned slot clears on lease expiry | Reconcile against active session cap |

## Concurrency and threading

**Model:** Single-threaded Node.js event loop for API; separate worker processes for FFmpeg/transcoding; PostgreSQL ACID transactions for financial/entitlement state.
**Shared state rules:** No in-process mutable session or entitlement state across API replicas.
**Contested writes:** Optimistic concurrency (`version` column) on CMS editorial updates; row-level `SELECT ... FOR UPDATE` or unique ledger constraints on subscription/entitlement transitions.
**Transaction boundaries and ordering:** Billing ledger insert + Subscription/Entitlement update happen in one PostgreSQL transaction; external provider calls happen outside open DB transactions with idempotency keys.

## Extensibility

| Extension point | Interface and version | Sandbox and permissions | Discovery and loading | Compatibility promise |
|---|---|---|---|---|
| Streaming / CDN / DRM adapters | `StreamingProviderAdapter v1` | Config secrets masked in Admin (`DR-005`) | Registered in backend provider registry | Semver adapter contract |
| Payment gateway adapters | `PaymentProviderAdapter v1` | Signature verification mandatory (`DR-003`) | Registered per currency/region | Semver adapter contract |
| Server-Driven UI (SDUI) Experience Schema | `ExperiencePageSchema v1` (`ADR-010`) | Authored & previewed in Admin Console (`content_editor` / `super_admin`); filtered by `DR-001`/`DR-002` server-side | Served via `/api/v1/experience/*` per `platform` and `pageSlug` | Additive typed section primitives mapped natively by React & Flutter |
