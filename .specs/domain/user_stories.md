---
tier: 1
role: user-requirements
depends-on: foundation/brief.md · foundation/glossary.md · domain/capabilities.md
feeds-into: domain/domain_rules.md · contracts/api_contracts.md · contracts/ui_contracts.md · execution/tasks.md · implementation/testing_strategy.md
owner: AI-generated · human-reviewed
updated: 2026-12-12
---

# User stories

> AI instruction: Every story must trace to a user role in `brief.md` **and** to a capability in `domain/capabilities.md` (`Capability:` field). Acceptance criteria are written as Given/When/Then and include at least one negative or edge case; they become the tests in `testing_strategy.md` and the E2E scenarios of the slice. Priority uses MoSCoW (Must/Should/Could/Won't).

---

## Epic: Platform Foundation & Skeleton

### US-001: Developer and operator verify the platform walking skeleton
As a Platform Super Admin,
I want the repository skeleton, health endpoints, CI checks, and a minimal UI → API → PostgreSQL path verified end-to-end,
So that all platform workstreams build on a deterministic, observable baseline.

**Capability:** CAP-001
**Acceptance criteria:**
- [ ] Given a clean checkout, when build, lint, type-check, and unit tests run via `implementation/infrastructure.md` commands, then all checks exit 0.
- [ ] Given running PostgreSQL and Redis dependencies, when `GET /health/ready` is requested, then the API returns 200 with DB/Redis readiness status.
- [ ] Negative: given an unreachable database, when `GET /health/ready` is requested, then the API returns 503 without leaking connection credentials.
- [ ] Edge: when an unconfigured required environment variable is missing at boot, startup fails immediately with an actionable error message.

**Priority:** Must
**Depends on:** —

---

## Epic: Identity, Profiles, Devices & Admin RBAC

### US-002: Viewer registers, authenticates, selects a Profile, and registers a Device
As a Viewer,
I want to sign up, sign in, select a Profile, and register my Device against the centralized backend,
So that my watchlist, playback progress, and age restrictions stay synchronized across apps.

**Capability:** CAP-002
**Acceptance criteria:**
- [ ] Given valid credentials, when the Viewer submits login, then short-lived access and rotating refresh tokens are issued and a Device record is registered.
- [ ] Given multiple Profiles under one User, when the Viewer selects a child/restricted Profile, then mature Titles are filtered by profile rating.
- [ ] Negative: given a User at maximum allowed Devices, when a new Device attempts registration, then the backend rejects with a clear device-limit error until an old Device is revoked.
- [ ] Edge: when a refresh token is reused after rotation, the token family is revoked and re-authentication is required.

**Priority:** Must
**Depends on:** US-001

### US-003: Admin Operator authenticates with MFA and performs RBAC-scoped audited actions
As a Platform Super Admin,
I want administrators to authenticate with MFA and be restricted by fine-grained RBAC with immutable audit logs,
So that sensitive content, customer, and financial operations remain secure and accountable.

**Capability:** CAP-002
**Acceptance criteria:**
- [ ] Given an admin account with MFA enabled, when logging into the Admin Console, then MFA verification is required before accessing protected routes.
- [ ] Given a Content Editor without finance permissions, when requesting a refund endpoint, then the API returns `403 Forbidden` and records the denied attempt.
- [ ] Negative: given a revoked admin session, when an API mutation is sent, then the backend rejects it with `401 Unauthorized`.
- [ ] Edge: every permitted state-changing admin action writes an immutable audit log containing actor ID, action, target ID, timestamp, and request correlation ID.

**Priority:** Must
**Depends on:** US-002

---

## Epic: Content Lifecycle & Media Processing

### US-004: Content Editor creates a Title, uploads Assets, and triggers FFmpeg packaging
As a Content Editor,
I want to create Title metadata and upload source video, audio, subtitles, and artwork for automated validation and FFmpeg packaging,
So that Titles have multi-bitrate HLS/DASH streams ready for review.

**Capability:** CAP-003
**Acceptance criteria:**
- [ ] Given valid Title metadata and an uploaded video Asset, when processing runs, then an FFmpeg worker produces playable HLS/DASH manifests and updates Asset status to `ready`.
- [ ] Negative: given an unsupported or corrupt media file, when ingest validation runs, then the job fails safely with actionable error logs without corrupting existing published Assets.
- [ ] Edge: retrying a failed transcode job is idempotent and does not duplicate orphaned Assets in storage.

**Priority:** Must
**Depends on:** US-003

### US-005: Content Editor reviews, schedules, and publishes a Title through the editorial workflow
As a Content Editor,
I want to move a Title from `draft` through `review` and `approved` to `published` (or `scheduled`) with validation blockers,
So that incomplete or unapproved Titles never appear to viewers.

**Capability:** CAP-003, CAP-011
**Acceptance criteria:**
- [ ] Given a Title with required metadata, artwork, and at least one `ready` playable Asset, when an authorized reviewer approves and publishes it, then it becomes visible in public catalog queries within its rights window.
- [ ] Negative: given a Title missing required artwork or having no `ready` Asset, when publish is attempted, then the backend blocks the transition with explicit validation errors.
- [ ] Edge: unpublishing or reaching a rights-window expiry immediately removes playback eligibility even if cached on a homepage rail.

**Priority:** Must
**Depends on:** US-004

---

## Epic: Playback Authorization & Streaming

### US-006: Entitled Viewer requests Playback Authorization and streams content safely
As a Viewer,
I want my client app to request Playback Authorization from the backend and stream adaptive video with resume, captions, and audio tracks,
So that authorized playback works reliably while unauthorized access is blocked.

**Capability:** CAP-004, CAP-008, CAP-011
**Acceptance criteria:**
- [ ] Given an authenticated User with an active Entitlement, valid territory, and available concurrency slot, when `POST /api/v1/playback/authorize` is called, then the backend issues a short-lived signed stream URL (and DRM license context if required).
- [ ] Negative: given a User without an active Entitlement, outside the Title's licensed territory, or exceeding concurrent stream limits, when `POST /api/v1/playback/authorize` is called, then the backend returns `403` with a structured denial reason and issues no stream URL.
- [ ] Edge: playback progress heartbeats persist resume position per Profile without exposing raw signed tokens in client logs or persistent storage.

**Priority:** Must
**Depends on:** US-002, US-005

---

## Epic: Subscriptions, Billing & Entitlements

### US-007: Viewer subscribes or purchases TVOD/PPV and receives backend-verified Entitlement
As a Viewer,
I want to compare Plans, complete checkout, and receive verified Entitlements only after server-side payment confirmation,
So that billing status, renewals, and refunds stay accurate across all devices.

**Capability:** CAP-005, CAP-009
**Acceptance criteria:**
- [ ] Given a completed payment webhook verified by signature/receipt check, when the backend reconciles the transaction, then an immutable invoice/ledger entry is recorded and the User's Entitlement becomes `active`.
- [ ] Negative: given a client redirect claiming success without a verified server-side webhook/receipt, when the User checks access or attempts playback, then Entitlement remains `pending` and playback is denied.
- [ ] Edge: duplicate payment webhooks with the same provider event ID are handled idempotently without creating duplicate Subscriptions or Entitlements.

**Priority:** Must
**Depends on:** US-002

---

## Epic: Consumer Applications & CMS Experience

### US-008: Viewer browses CMS-configured homepage, searches catalog, and launches playback across platforms
As a Viewer,
I want to browse CMS-managed rails, search Titles, view availability, and play content across Web, Mobile, Desktop, and approved TV targets,
So that the viewing experience feels cohesive and always reflects live backend entitlements.

**Capability:** CAP-006, CAP-007, CAP-010
**Acceptance criteria:**
- [ ] Given published Titles and an active CMS homepage layout, when the Viewer opens Home or searches, then curated banners/rails and Title availability states render accurately.
- [ ] Negative: given a Title unpublished or geo-blocked while still referenced by a homepage rail, when rendered or selected, then unavailable Titles are filtered/disabled and never bypass playback authorization.
- [ ] Edge: if remote homepage configuration is temporarily unavailable, clients render a safe fallback layout or graceful error state without crashing.

**Priority:** Must
**Depends on:** US-005, US-006, US-007

---

## Story index

| ID | Title | Role | Priority | Status |
|---|---|---|---|---|
| US-001 | Verify platform walking skeleton | Platform Super Admin | Must | todo |
| US-002 | Register, authenticate, select Profile, register Device | Viewer | Must | todo |
| US-003 | Admin MFA login and audited RBAC actions | Platform Super Admin | Must | todo |
| US-004 | Create Title, upload Assets, trigger FFmpeg packaging | Content Editor | Must | todo |
| US-005 | Review, schedule, and publish Title | Content Editor | Must | todo |
| US-006 | Request Playback Authorization and stream content | Viewer | Must | todo |
| US-007 | Subscribe/purchase with webhook-verified Entitlement | Viewer | Must | todo |
| US-008 | Browse CMS homepage, search, and play across platforms | Viewer | Must | todo |

---

## Personas and journeys (Standard / Deep)

| Persona | Goals | Pain points | Key journey (see `contracts/user_flows.md`) |
|---|---|---|---|
| Viewer | Fast sign-in, seamless discovery, reliable playback | Region errors, stale UI after payment, lost progress | `UF-001` Onboarding & Playback |
| Content Editor | Predictable upload-to-publish pipeline | Cryptic transcode failures, accidental unverified publishes | `UF-002` Content Ingest & Publish |
| Support / Finance Operator | Fast diagnosis of customer playback/billing issues | Disconnected payment logs and entitlement state | `UF-003` Support & Refund Audit |
