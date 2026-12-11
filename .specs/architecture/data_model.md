---
tier: 2
role: canonical-data-model
depends-on: architecture/system_design.md · domain/domain_rules.md · foundation/glossary.md
feeds-into: contracts/database_schema.md · contracts/api_contracts.md · contracts/ui_contracts.md
owner: AI-generated · human-approved
sync-rule: If this file changes, regenerate database_schema.md AND api_contracts.md AND ui_contracts.md
updated: 2026-12-12
---

# Data model

> AI instruction: This is the single source of truth for canonical domain entities before PostgreSQL DDL is generated. Every entity maps to a term in `foundation/glossary.md`. Tenant-ready boundary (`ADR-006`, `SPK-004`): all top-level aggregates carry an indexed `tenant_id` (`uuid`, defaulting to the v1 single-tenant sentinel) so future SaaS isolation requires zero schema rewrites.

---

## Core Entities (MVP Baseline)

### User
**Description:** Authenticated account holder (consumer or admin operator).
**Glossary ref:** `glossary.md` → `User`

| Field | Type | Required | Unique | Default | Notes |
|---|---|---|---|---|---|
| `id` | uuid | yes | yes | auto | Primary key |
| `tenant_id` | uuid | yes | no | default-tenant | Tenant boundary (`ADR-006`) |
| `email` | string(255) | yes | yes (per tenant) | — | Normalized lowercase |
| `password_hash` | string | no | no | — | Argon2id hash; nullable only for federated auth |
| `status` | enum | yes | no | `active` | `pending`, `active`, `suspended`, `deleted` |
| `mfa_enabled` | boolean | yes | no | `false` | Mandatory `true` for admin roles (`US-003`) |
| `created_at` | timestamp | yes | no | `now()` | Immutable |
| `updated_at` | timestamp | yes | no | `now()` | Auto-updated |

**Relationships:** has-many `Profile`, `Device`, `RefreshToken`, `MfaFactor`, `Subscription`, `Entitlement`, `AuditEvent`.

---

### RefreshToken, MfaFactor, Role & Permission
- `RefreshToken` (`id`, `user_id`, `family_id`, `token_hash` unique, `device_id`, `expires_at`, `revoked_at`, `replaced_by_id` — supports reuse-detection family revocation per `US-002`).
- `MfaFactor` (`id`, `user_id`, `type` [`totp`, `webauthn`], `secret_encrypted`, `verified_at`, `recovery_codes_hash`).
- `Role` (`id`, `slug` unique [`viewer`, `content_editor`, `reviewer_publisher`, `support_operator`, `finance_operator`, `super_admin`], `description`).
- `Permission` (`id`, `resource`, `action`, `scope` [`own`, `all`]) joined via `RolePermission` and `UserRole` (`user_id`, `role_id`, `assigned_by`, `created_at`).

---

### Profile
**Description:** Viewer sub-identity under a User account.
**Glossary ref:** `glossary.md` → `Profile`

| Field | Type | Required | Unique | Default | Notes |
|---|---|---|---|---|---|
| `id` | uuid | yes | yes | auto | Primary key |
| `user_id` | uuid | yes | no | — | FK → `User.id` |
| `display_name` | string(64) | yes | no | — | Shown in profile switcher |
| `maturity_rating` | string(16) | yes | no | `adult` | Controls catalog & playback filtering (`US-002`) |
| `is_kids` | boolean | yes | no | `false` | Restricted discovery mode |
| `preferred_locale` | string(16) | yes | no | `en` | UI/audio/subtitle preference |

---

### Device
**Description:** Registered client device bound to a User account.

| Field | Type | Required | Unique | Default | Notes |
|---|---|---|---|---|---|
| `id` | uuid | yes | yes | auto | Primary key |
| `user_id` | uuid | yes | no | — | FK → `User.id` |
| `device_fingerprint` | string(255) | yes | no | — | Unique per `(user_id, device_fingerprint)` |
| `platform` | enum | yes | no | — | `web`, `android`, `ios`, `windows`, `macos`, `linux`, `tizen`, `webos`, `android_tv`, `fire_tv`, `tvos`, `roku` |
| `display_name` | string(100) | no | no | — | User-friendly device label |
| `last_seen_at` | timestamp | yes | no | `now()` | Updated on session/playback heartbeat |
| `revoked_at` | timestamp | no | no | — | Null if active |

---

### Title, Collection & TerritoryRight
**Description:** Catalog content item (movie, series, season, episode, short, trailer), editorial collections, and geo/time rights.

| Field | Type | Required | Unique | Default | Notes |
|---|---|---|---|---|---|
| `id` | uuid | yes | yes | auto | Primary key |
| `tenant_id` | uuid | yes | no | default-tenant | Tenant boundary (`ADR-006`) |
| `slug` | string(160) | yes | yes (per tenant) | — | URL-safe canonical identifier |
| `type` | enum | yes | no | — | `movie`, `series`, `season`, `episode`, `short`, `trailer` |
| `parent_title_id` | uuid | no | no | — | FK → `Title.id` (for season/episode hierarchy) |
| `title` | string(255) | yes | no | — | Display title |
| `synopsis` | text | no | no | — | Editorial description |
| `maturity_rating` | string(16) | yes | no | — | Compared against `Profile.maturity_rating` |
| `editorial_status` | enum | yes | no | `draft` | `WF-001` states (`draft`..`archived`) |
| `publish_at` | timestamp | no | no | — | Used for `scheduled` transitions |
| `version` | integer | yes | no | `1` | Optimistic concurrency token |

- `Collection` (`id`, `tenant_id`, `slug`, `title`, `kind` [`hero`, `rail`, `genre_row`], `sort_order`, `is_active`) & `CollectionItem` (`collection_id`, `title_id`, `position`).
- `ExperienceConfig` (`id`, `tenant_id`, `platform` [`all`, `web`, `mobile`, `desktop`, `tv`], `layout_json`, `status`, `published_at`).
- `TerritoryRight` (`id`, `title_id`, `country_code` ISO-3166-1, `access_type` [`svod`, `tvod`, `free`], `valid_from`, `valid_until`, `is_allowed`).

---

### Asset & TranscodeJob
**Description:** Physical media or artwork file belonging to a Title, plus asynchronous FFmpeg job records.

| Field | Type | Required | Unique | Default | Notes |
|---|---|---|---|---|---|
| `id` | uuid | yes | yes | auto | Primary key |
| `title_id` | uuid | yes | no | — | FK → `Title.id` |
| `kind` | enum | yes | no | — | `video_source`, `hls_package`, `dash_package`, `audio`, `subtitle`, `poster`, `backdrop`, `tv_artwork` |
| `storage_key` | string(512) | yes | no | — | Object storage key (never raw public stream secret) |
| `processing_status` | enum | yes | no | `uploaded` | `uploaded`, `processing`, `ready`, `failed`, `archived` |
| `checksum` | string(128) | no | no | — | Integrity verification |

- `TranscodeJob` (`id`, `asset_id`, `idempotency_key` unique, `status` [`queued`, `running`, `succeeded`, `failed`], `attempts`, `error_summary`, `started_at`, `finished_at`).

---

### PlaybackSession & WatchProgress
- `PlaybackSession` (`id`, `user_id`, `profile_id`, `device_id`, `title_id`, `provider_id`, `is_preview` boolean, `status` [`authorized`, `active`, `ended`, `revoked`], `territory_code`, `last_heartbeat_at`, `expires_at`, `created_at`).
- `WatchProgress` (`id`, `profile_id`, `title_id`, `position_seconds`, `duration_seconds`, `completed`, `updated_at` — unique `(profile_id, title_id)`).

---

### Plan, Subscription, PaymentTransaction, Invoice, Refund & Entitlement
- `Plan` (`id`, `tenant_id`, `code` unique per tenant, `name`, `billing_interval` [`monthly`, `annual`, `one_time`], `price_minor`, `currency`, `max_concurrent_streams`, `max_devices`, `trial_days`, `is_active`).
- `Subscription` (`id`, `user_id`, `plan_id`, `status` per `domain_rules.md`, `current_period_start`, `current_period_end`, `provider`, `provider_subscription_id`).
- `PaymentTransaction` (`id`, `user_id`, `subscription_id`, `provider`, `provider_event_id` unique per `DR-003`, `amount_minor`, `currency`, `status`, `created_at` immutable).
- `Invoice` (`id`, `user_id`, `payment_transaction_id`, `invoice_number` unique, `total_minor`, `currency`, `issued_at` immutable).
- `Refund` (`id`, `payment_transaction_id`, `actor_user_id`, `amount_minor`, `reason`, `provider_refund_id`, `status`, `created_at` immutable).
- `Entitlement` (`id`, `user_id`, `scope_type` [`plan`, `title_tvod`, `live_ppv`], `scope_id`, `source_type` [`subscription`, `purchase`, `admin_grant`], `status` [`active`, `expired`, `revoked`], `valid_from`, `valid_until`).

---

### AuditEvent
- `AuditEvent` (`id`, `tenant_id`, `actor_user_id`, `actor_role`, `action`, `target_type`, `target_id`, `correlation_id`, `outcome`, `metadata_redacted`, `created_at` append-only per `DR-004`).

---

## Entity relationship summary

```text
User 1 ──< Profile 1 ──< WatchProgress >── Title
User 1 ──< Device
User 1 ──< RefreshToken / MfaFactor / UserRole >── Role
User 1 ──< Subscription 1 ──< PaymentTransaction 1 ──< Invoice / Refund
User 1 ──< Entitlement
Title 1 ──< Asset 1 ──< TranscodeJob
Title 1 ──< TerritoryRight
Title 1 ──< PlaybackSession >── Device
```

---

## Lifecycle and classification

| Entity / Group | Classification | Encryption / Protection | Retention & Erasure Policy |
|---|---|---|---|
| `User`, `MfaFactor`, `Device` | PII / Secret | Passwords hashed (Argon2id); MFA secrets AES-256-GCM encrypted | Soft-delete + PII anonymization within `30 days` of account deletion request |
| `Profile`, `WatchProgress` | Personal Behavioral | Access scoped by `user_id`; `is_kids` telemetry minimized | Deleted immediately on Profile deletion or user erasure |
| `PaymentTransaction`, `Invoice`, `Refund` | Financial Ledger | Card/bank PANs never stored (provider token IDs only) | Immutable for `7 years` (tax/financial compliance); user ref pseudonymized after erasure |
| `AuditEvent` | Security & Compliance | Append-only DB permissions; PII/tokens redacted (`DR-005`) | Retained minimum `2 years`; immutable (`no UPDATE/DELETE`) |
| `PlaybackSession` | Operational Telemetry | Short-lived; signed URLs never persisted (`DR-005`) | Active rows pruned/archived after `90 days` |
