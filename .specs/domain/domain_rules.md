---
tier: 1
role: business-invariants
depends-on: foundation/brief.md · foundation/glossary.md · domain/user_stories.md
feeds-into: architecture/system_design.md · contracts/api_contracts.md · implementation/backend_guide.md · implementation/testing_strategy.md
owner: AI-generated · human-reviewed (mandatory before coding)
updated: 2026-12-12
---

# Domain rules

> AI instruction: These rules must NEVER be violated by generated code. Before writing any business logic, check this file. Each rule has a severity — HARD rules cause a generation halt if violated; SOFT rules emit a warning comment in generated code.

---

## Entity rules

### DR-001: Server-authoritative Playback Authorization
**Severity:** HARD
**Rule:** A User or Profile cannot receive a playable stream URL or DRM license on consumer playback endpoints (`POST /api/v1/playback/authorize`) unless the backend verifies active Entitlement, published Title status, territory rights (resolved server-side via trusted edge GeoIP header or MaxMind/IP DB, defaulting fail-closed if unknown), Device validity, Profile maturity limit, and concurrent-stream quota.
**Admin Preview Exception:** Editorial QA preview (`POST /api/v1/admin/titles/:id/preview-playback`) is permitted exclusively for authenticated MFA-verified `content_editor`, `reviewer_publisher`, and `super_admin` operators on `review` / `approved` / `published` Titles with `ready` Assets, emits an `AuditEvent` (`DR-004`), uses short-lived (`<= 5 min`) non-cacheable preview tokens, and never grants access on consumer endpoints.
**Rationale:** Prevents unauthorized viewing, geo-licensing breaches, and client-side tampering while enabling editorial QA before public release (`UF-002`).
**Enforced at:** API layer + Playback Authorization service + DB constraints
**Test:** US-005, US-006

### DR-002: Placement is not publication or entitlement
**Severity:** HARD
**Rule:** Referencing a Title in a homepage rail, banner, collection, or search index never grants viewing access or overrides Title publication status, territory restrictions, or rights windows.
**Rationale:** Ensures editorial curation cannot accidentally leak unreleased or unlicensed content.
**Enforced at:** Catalog query service + Playback Authorization service
**Test:** US-005, US-008

### DR-003: Server-verified commerce and idempotent Entitlement updates
**Severity:** HARD
**Rule:** A Subscription or TVOD/PPV Entitlement cannot transition to `active` from a client callback alone; it requires a signature-verified payment webhook or store-receipt verification reconciled idempotently against an immutable billing ledger.
**Rationale:** Prevents spoofed purchase callbacks and double-charging/duplicate entitlements.
**Enforced at:** Billing/Payment service + DB unique provider-event constraints
**Test:** US-007

### DR-004: Immutable administrative audit trail
**Severity:** HARD
**Rule:** Every state-changing administrative, moderation, RBAC, provider-config, or financial/refund action must emit an append-only audit event recording actor, role, action, target, correlation ID, and outcome.
**Rationale:** Satisfies operational accountability, security investigations, and financial compliance.
**Enforced at:** Admin API middleware + Audit repository + DB append-only constraint
**Test:** US-003

### DR-005: Secrets and raw stream tokens redacted from logs and public responses
**Severity:** HARD
**Rule:** Credentials, payment tokens, PII, and signed playback URLs/DRM keys must never be written to plain application logs, client analytics, or cached public responses.
**Rationale:** Protects user privacy, payment compliance, and content security.
**Enforced at:** Logging redactor + HTTP response serializers + Cache headers
**Test:** US-001, US-006

### DR-006: Clean-room IP and `design-evidence/` isolation
**Severity:** HARD
**Rule:** Implementation packages must never import, copy, or execute HTML, third-party analytics/ad scripts, or brand assets from `design-evidence/`.
**Rationale:** Prevents copyright/license contamination and injection of third-party tracking/ad scripts.
**Enforced at:** Code review + CI pattern check
**Test:** US-001

---

## State transition rules

### Title editorial lifecycle
```
draft → processing_pending    allowed when: required metadata exists and media Asset uploaded
processing_pending → review   allowed when: primary video Asset reaches state = ready
review → approved             allowed when: authorized reviewer approves without open validation blockers
approved → scheduled          allowed when: publish_at timestamp is in the future and rights window valid
approved → published          allowed when: rights window valid and at least one playable Asset is ready
scheduled → published         allowed when: current time >= publish_at and rights window valid
published → unpublished       allowed when: authorized editor/admin or rights-expiry job triggers unpublish
unpublished → archived        allowed when: no active live/scheduled dependencies require it
```

### Subscription lifecycle
```
pending → trialing            allowed when: trial-eligible Plan and verified payment method/store receipt
pending → active              allowed when: verified initial payment/receipt succeeds
trialing → active             allowed when: trial converts with verified payment
active → past_due / grace     allowed when: renewal charge fails within configured grace window
past_due / grace → active     allowed when: verified retry payment succeeds
active → canceled             allowed when: user/admin cancels (access remains until current_period_end)
canceled / grace → expired    allowed when: current_period_end or grace window elapses
```
