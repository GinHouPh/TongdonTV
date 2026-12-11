---
tier: 1
role: workflows-state-machines-and-error-catalog
depends-on: domain/user_stories.md · domain/domain_rules.md · foundation/glossary.md
feeds-into: architecture/data_model.md · contracts/api_contracts.md · implementation/backend_guide.md · implementation/testing_strategy.md
owner: AI-generated in P3 · human-reviewed
sync-rule: If a state or transition changes, regenerate data_model.md status fields, api_contracts.md error codes, and the affected tests.
updated: 2026-12-12
---

# Workflows, state machines & error catalog

> AI instruction: Define every entity or process whose behavior depends on state as an explicit state machine. A transition not listed here is **forbidden**. Use only terms and status values from `foundation/glossary.md`.

---

## Workflows

### WF-001: Title ingest, FFmpeg processing & publication lifecycle
**Governs:** US-004 · US-005 · DR-002 · DR-004
**States:** `draft` → `processing_pending` → `review` → `approved` → `scheduled` / `published` → `unpublished` → `archived`

| From | Event / action | Guard (rule) | To | Side effects | Allowed roles |
|---|---|---|---|---|---|
| `draft` | `submit_media` | Primary Asset uploaded & checksum verified | `processing_pending` | Enqueue FFmpeg packaging job; audit log | Content Editor, Super Admin |
| `processing_pending` | `transcode_succeeded` | HLS/DASH manifest + ABR variants validated | `review` | Mark Asset `ready`; notify reviewers | System Worker |
| `review` | `approve` | Required metadata, artwork & `ready` Asset present | `approved` | Record reviewer sign-off & audit log | Reviewer, Super Admin |
| `approved` | `publish` | Valid rights window (`DR-002`) | `published` | Invalidate catalog cache; emit event | Publisher, Super Admin |
| `published` | `unpublish` | Authorized actor or rights window expired | `unpublished` | Revoke catalog visibility & playback eligibility | Publisher, Super Admin, System |

**Forbidden transitions:** `draft → published` directly without passing `review`/`approved` and `ready` media validation (`ERR_CONTENT_NOT_PUBLISHABLE`).

### WF-002: Playback Authorization lifecycle
**Governs:** US-006 · DR-001 · DR-005
**States:** `requested` → `authorized` → `active` → `ended` / `revoked`
**Concurrency & Territory Rules:** Heartbeat interval `30 s`; Redis concurrency lease TTL `90 s` (reconciled via PostgreSQL `playback_sessions` fallback if Redis is degraded); orphaned sessions expire automatically after `90 s` without heartbeat, or oldest active session can be explicitly stopped on viewer confirmation. Territory resolved server-side from trusted edge GeoIP header or local GeoIP database (fail-closed if unresolvable for restricted rights).

| From | Event / action | Guard (rule) | To | Side effects | Allowed roles |
|---|---|---|---|---|---|
| `requested` | `authorize` | `DR-001` (Entitlement, territory, maturity, concurrency pass) | `authorized` | Mint short-lived (`15 min`) signed URL/DRM token; reserve concurrency slot | Authenticated Viewer |
| `authorized` | `heartbeat` | Session valid & slot not superseded (`30 s` interval) | `active` | Persist Profile resume position (`watch_progress`); extend `90 s` lease | Authenticated Viewer |
| `active` | `stop` / `expire` | Playback ended or `90 s` lease expired | `ended` | Release concurrency slot; emit playback telemetry | Viewer, System |
| `review`/`approved` | `admin_preview` | MFA-verified editorial role & `ready` Asset (`DR-001` exception) | `authorized` (preview, `5 min` TTL) | Mint preview token; emit `AuditEvent` (`DR-004`) | Content Editor, Reviewer, Super Admin |

**Forbidden transitions:** Issuing a stream URL when Entitlement is inactive, territory is restricted, or concurrency quota is exceeded (`ERR_PLAYBACK_DENIED`).

### WF-003: Payment checkout & Entitlement reconciliation
**Governs:** US-007 · DR-003 · DR-004
**States:** `initiated` → `awaiting_webhook` → `confirmed` / `failed` → `refunded`

| From | Event / action | Guard (rule) | To | Side effects | Allowed roles |
|---|---|---|---|---|---|
| `initiated` | `create_checkout` | Valid Plan/TVOD offer & currency | `awaiting_webhook` | Create pending payment attempt | Authenticated Viewer |
| `awaiting_webhook` | `provider_webhook_paid` | Verified gateway signature/store receipt; idempotent event ID (`DR-003`) | `confirmed` | Create immutable invoice; activate Subscription/Entitlement | Payment Webhook / Store Verifier |
| `confirmed` | `refund` | Authorized finance role & audit reason (`DR-004`) | `refunded` | Record refund ledger; revoke/adjust Entitlement | Finance Operator, Super Admin |

**Forbidden transitions:** Marking a payment `confirmed` from an unverified client redirect (`ERR_PAYMENT_UNVERIFIED`).

---

## Error and exception catalog

| Code | Situation | Rule | User-facing message | Retryable? |
|---|---|---|---|---|
| `ERR_AUTH_INVALID_CREDENTIALS` | Wrong email/password or expired MFA code | US-002, US-003 | Invalid sign-in credentials. | No |
| `ERR_AUTH_DEVICE_LIMIT` | Account reached maximum registered Devices | US-002 | Device limit reached. Remove an existing device to continue. | No |
| `ERR_CONTENT_NOT_PUBLISHABLE` | Title missing `ready` Asset, artwork, or review approval | DR-002 | Title cannot be published until required media and review checks pass. | No |
| `ERR_PLAYBACK_ENTITLEMENT_REQUIRED` | Viewer lacks active Subscription or TVOD/PPV Entitlement | DR-001 | A subscription or purchase is required to watch this title. | No |
| `ERR_PLAYBACK_TERRITORY_BLOCKED` | Title not licensed in viewer's country/territory | DR-001 | This title is not available in your region. | No |
| `ERR_PLAYBACK_CONCURRENCY_EXCEEDED` | Active concurrent streams exceed Plan limit | DR-001 | Maximum simultaneous streams reached on your account. | Yes (after stopping another stream) |
| `ERR_PAYMENT_UNVERIFIED` | Client callback received without verified webhook/receipt | DR-003 | Payment confirmation is pending. Please wait a moment and refresh. | Yes |
| `ERR_PROVIDER_UNAVAILABLE` | Downstream streaming, DRM, or payment provider timeout | NFR | Service temporarily unavailable. Please try again shortly. | Yes |
