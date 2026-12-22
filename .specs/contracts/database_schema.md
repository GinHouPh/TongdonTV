---
tier: 3
role: database-schema
depends-on: architecture/data_model.md · architecture/system_design.md
feeds-into: implementation/backend_guide.md · implementation/testing_strategy.md
owner: AI-generated from data_model.md once migration tooling is ratified at Gate G2
sync-rule: Regenerate from data_model.md; never patch applied migrations manually.
db-dialect: PostgreSQL
updated: 2026-12-12
---

# Database schema

> AI instruction: All PostgreSQL tables derive from `architecture/data_model.md`. Migration tooling is `drizzle-orm` + `drizzle-kit` (`ADR-008`). Baseline SQL migrations are authored in `TASK-006` (`applications/backend/api/migrations/**`).

---

## Migration strategy

**Dialect:** PostgreSQL 16+ (version pinned in `TASK-001`)
**Tool:** `drizzle-orm` + `drizzle-kit` (`ADR-008`)
**Migration naming:** `YYYYMMDDHHMMSS_[description].sql`
**Tenancy convention (`ADR-006`, `SPK-004`):** Top-level aggregate tables carry `tenant_id UUID NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001'` indexed for future RLS extraction without day-1 RLS overhead.
**Rule:** Never edit a migration that has been applied to staging or production; add a forward migration and verify backward compatibility during rollout.

---

## Domain Table Specifications (MVP Baseline)

### 1. Identity & Access
- **`users`**: `id UUID PK`, `tenant_id UUID NOT NULL`, `email VARCHAR(255) NOT NULL`, `password_hash TEXT`, `status user_status NOT NULL DEFAULT 'active'`, `mfa_enabled BOOLEAN NOT NULL DEFAULT false`, `deleted_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`. Unique index `(tenant_id, lower(email)) WHERE deleted_at IS NULL`.
- **`refresh_tokens`**: `id UUID PK`, `user_id UUID FK -> users(id) ON DELETE CASCADE`, `family_id UUID NOT NULL`, `token_hash CHAR(64) NOT NULL UNIQUE`, `device_id UUID FK -> devices(id)`, `expires_at TIMESTAMPTZ NOT NULL`, `revoked_at TIMESTAMPTZ`, `replaced_by_id UUID`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`. Index `(family_id)`, `(user_id, revoked_at)`.
- **`mfa_factors`**: `id UUID PK`, `user_id UUID FK -> users(id) ON DELETE CASCADE`, `type VARCHAR(16) NOT NULL`, `secret_encrypted TEXT NOT NULL`, `recovery_codes_hash JSONB NOT NULL`, `verified_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`.
- **`roles` / `permissions` / `role_permissions` / `user_roles`**: `roles(id, slug UNIQUE, description)`, `permissions(id, resource, action, scope)`, `role_permissions(role_id FK, permission_id FK PK)`, `user_roles(user_id FK, role_id FK, assigned_by UUID, created_at, PK(user_id, role_id))`.
- **`audit_events`** *(append-only)*: `id UUID PK`, `tenant_id UUID NOT NULL`, `actor_user_id UUID`, `actor_role VARCHAR(64) NOT NULL`, `action VARCHAR(128) NOT NULL`, `target_type VARCHAR(64) NOT NULL`, `target_id VARCHAR(128)`, `correlation_id UUID NOT NULL`, `outcome VARCHAR(16) NOT NULL`, `metadata_redacted JSONB NOT NULL DEFAULT '{}'`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`. Index `(tenant_id, created_at DESC)`, `(correlation_id)`. DB role revokes `UPDATE, DELETE` on `audit_events`.
- **`security_policies`** *(added via `CR-007`)*: `tenant_id UUID PK DEFAULT '00000000-0000-0000-0000-000000000001'`, `mfa_required_for_admins BOOLEAN NOT NULL DEFAULT true`, `session_idle_timeout_minutes INTEGER NOT NULL DEFAULT 60`, `max_failed_login_attempts INTEGER NOT NULL DEFAULT 5`, `lockout_duration_minutes INTEGER NOT NULL DEFAULT 15`, `ip_allowlist JSONB NOT NULL DEFAULT '[]'`, `updated_by UUID FK -> users(id)`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`.

### 2. User, Profile & Device
- **`profiles`**: `id UUID PK`, `user_id UUID FK -> users(id) ON DELETE CASCADE`, `display_name VARCHAR(64) NOT NULL`, `maturity_rating VARCHAR(16) NOT NULL DEFAULT 'adult'`, `is_kids BOOLEAN NOT NULL DEFAULT false`, `preferred_locale VARCHAR(16) NOT NULL DEFAULT 'en'`, `created_at`, `updated_at`. Index `(user_id)`.
- **`devices`**: `id UUID PK`, `user_id UUID FK -> users(id) ON DELETE CASCADE`, `device_fingerprint VARCHAR(255) NOT NULL`, `platform VARCHAR(32) NOT NULL`, `display_name VARCHAR(100)`, `last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `revoked_at TIMESTAMPTZ`. Unique `(user_id, device_fingerprint)`.

### 3. Content & Media
- **`titles`**: `id UUID PK`, `tenant_id UUID NOT NULL`, `slug VARCHAR(160) NOT NULL`, `type VARCHAR(24) NOT NULL`, `parent_title_id UUID FK -> titles(id)`, `title VARCHAR(255) NOT NULL`, `synopsis TEXT`, `maturity_rating VARCHAR(16) NOT NULL`, `editorial_status VARCHAR(32) NOT NULL DEFAULT 'draft'`, `publish_at TIMESTAMPTZ`, `version INTEGER NOT NULL DEFAULT 1`, `genres JSONB NOT NULL DEFAULT '[]'` *(CR-007)*, `cast_crew JSONB NOT NULL DEFAULT '[]'` *(CR-007)*, `related_title_ids JSONB NOT NULL DEFAULT '[]'` *(CR-007)*, `created_at`, `updated_at`. Unique `(tenant_id, slug)`; index `(tenant_id, editorial_status, publish_at)`.
- **`live_tv_programmes`** *(added via `CR-040`)*: `id UUID PK`, `tenant_id UUID NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001'`, `channel_title_id UUID NOT NULL FK -> titles(id) ON DELETE CASCADE` (a `titles` row of type `live_tv`), `title VARCHAR(255) NOT NULL`, `description TEXT NOT NULL DEFAULT ''`, `episode VARCHAR(80)`, `starts_at TIMESTAMPTZ NOT NULL`, `ends_at TIMESTAMPTZ NOT NULL`, `is_movie BOOLEAN NOT NULL DEFAULT false`, `created_at`, `updated_at`, `CHECK (ends_at > starts_at)`. Indexes `(channel_title_id, starts_at, ends_at)` and `(starts_at, ends_at)`.
- **`collections` & `collection_items`**: `collections(id UUID PK, tenant_id UUID NOT NULL, slug VARCHAR(160) NOT NULL, title, kind, sort_order INT, is_active BOOL)` with unique index `(tenant_id, slug)`, `collection_items(collection_id FK, title_id FK, position INT, PK(collection_id, title_id))`.
- **`experience_configs`**: `id UUID PK`, `tenant_id UUID NOT NULL`, `platform VARCHAR(24) NOT NULL`, `page_slug VARCHAR(80) NOT NULL DEFAULT 'home'` *(CR-017)*, `version INTEGER NOT NULL DEFAULT 1` *(CR-017)*, `layout_json JSONB NOT NULL`, `status VARCHAR(24) NOT NULL`, `published_at TIMESTAMPTZ`, `created_at`. Index `(tenant_id, platform, status)` and `(tenant_id, page_slug, platform, status, published_at DESC)` *(CR-017)*.
- **`experience_navigation`** *(added via `CR-017`, extended via `CR-018`)*: `id UUID PK`, `tenant_id UUID NOT NULL`, `platform VARCHAR(24) NOT NULL`, `items_json JSONB NOT NULL DEFAULT '[]'` (with `parentId` hierarchy), `header_json JSONB NOT NULL DEFAULT '{}'` (logo shape/url/mark, style variant, action menus), `status VARCHAR(24) NOT NULL`, `version INTEGER NOT NULL DEFAULT 1`, `published_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`. Index `(tenant_id, platform, status, published_at DESC)`.
- **`experience_appearance`** *(added via `CR-017`, extended via `CR-018`)*: `id UUID PK`, `tenant_id UUID NOT NULL`, `platform VARCHAR(24) NOT NULL`, `theme_json JSONB NOT NULL DEFAULT '{}'`, `popups_json JSONB NOT NULL DEFAULT '[]'`, `footer_json JSONB NOT NULL DEFAULT '{}'` (company copy, columns, quick links, social links), `status VARCHAR(24) NOT NULL`, `version INTEGER NOT NULL DEFAULT 1`, `published_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`. Index `(tenant_id, platform, status, published_at DESC)`.
- **`territory_rights`**: `id UUID PK`, `title_id UUID FK -> titles(id) ON DELETE CASCADE`, `country_code CHAR(2) NOT NULL`, `access_type VARCHAR(16) NOT NULL`, `valid_from TIMESTAMPTZ NOT NULL`, `valid_until TIMESTAMPTZ`, `is_allowed BOOLEAN NOT NULL DEFAULT true`. Index `(title_id, country_code, valid_from, valid_until)`.
- **`media_assets`**: `id UUID PK`, `title_id UUID FK -> titles(id) ON DELETE CASCADE`, `kind VARCHAR(32) NOT NULL`, `storage_key VARCHAR(512) NOT NULL`, `processing_status VARCHAR(24) NOT NULL DEFAULT 'uploaded'`, `checksum VARCHAR(128)`, `duration_seconds INTEGER`, `created_at`, `updated_at`. Index `(title_id, kind, processing_status)`.
- **`transcode_jobs`**: `id UUID PK`, `asset_id UUID FK -> media_assets(id) ON DELETE CASCADE`, `idempotency_key VARCHAR(128) NOT NULL UNIQUE`, `status VARCHAR(24) NOT NULL DEFAULT 'queued'`, `attempts INTEGER NOT NULL DEFAULT 0`, `error_summary TEXT`, `started_at TIMESTAMPTZ`, `finished_at TIMESTAMPTZ`.

### 4. Streaming & Playback
- **`streaming_providers`**: `id UUID PK`, `tenant_id UUID NOT NULL`, `adapter_key VARCHAR(64) NOT NULL`, `display_name VARCHAR(128) NOT NULL`, `config_encrypted TEXT NOT NULL`, `is_active BOOLEAN NOT NULL DEFAULT true`, `priority INTEGER NOT NULL DEFAULT 1`.
- **`playback_sessions`**: `id UUID PK`, `user_id UUID FK -> users(id)`, `profile_id UUID FK -> profiles(id)`, `device_id UUID FK -> devices(id)`, `title_id UUID FK -> titles(id)`, `provider_id UUID FK -> streaming_providers(id)`, `is_preview BOOLEAN NOT NULL DEFAULT false`, `status VARCHAR(24) NOT NULL`, `territory_code CHAR(2) NOT NULL`, `last_heartbeat_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `expires_at TIMESTAMPTZ NOT NULL`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`. Index `(user_id, status, expires_at)` for Redis-degraded fallback (`ARCH-20`).
- **`watch_progress`**: `id UUID PK`, `profile_id UUID FK -> profiles(id) ON DELETE CASCADE`, `title_id UUID FK -> titles(id) ON DELETE CASCADE`, `position_seconds INTEGER NOT NULL DEFAULT 0`, `duration_seconds INTEGER NOT NULL DEFAULT 0`, `completed BOOLEAN NOT NULL DEFAULT false`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`. Unique `(profile_id, title_id)`.
- *(Post-MVP R2 tables: `live_channels`, `live_events` added in `S-005`.)*

### 5. Commerce & Entitlements
- **`plans`**: `id UUID PK`, `tenant_id UUID NOT NULL`, `code VARCHAR(64) NOT NULL`, `name VARCHAR(128) NOT NULL`, `billing_interval VARCHAR(24) NOT NULL`, `price_minor INTEGER NOT NULL`, `currency CHAR(3) NOT NULL`, `max_concurrent_streams INTEGER NOT NULL DEFAULT 2`, `max_devices INTEGER NOT NULL DEFAULT 5`, `trial_days INTEGER NOT NULL DEFAULT 0`, `is_active BOOLEAN NOT NULL DEFAULT true`. Unique `(tenant_id, code)`.
- **`subscriptions`**: `id UUID PK`, `user_id UUID FK -> users(id)`, `plan_id UUID FK -> plans(id)`, `status VARCHAR(24) NOT NULL`, `current_period_start TIMESTAMPTZ NOT NULL`, `current_period_end TIMESTAMPTZ NOT NULL`, `provider VARCHAR(32) NOT NULL`, `provider_subscription_id VARCHAR(128)`, `created_at`, `updated_at`. Index `(user_id, status)`.
- **`payment_transactions`**: `id UUID PK`, `user_id UUID FK -> users(id)`, `subscription_id UUID FK -> subscriptions(id)`, `provider VARCHAR(32) NOT NULL`, `provider_event_id VARCHAR(160) NOT NULL`, `amount_minor INTEGER NOT NULL`, `currency CHAR(3) NOT NULL`, `status VARCHAR(24) NOT NULL`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`. **Unique `(provider, provider_event_id)`** (`DR-003`).
- **`invoices` & `refunds`**: `invoices(id UUID PK, user_id FK, payment_transaction_id FK, invoice_number VARCHAR(64) UNIQUE, total_minor INT, currency CHAR(3), issued_at)`, `refunds(id UUID PK, payment_transaction_id FK, actor_user_id FK, amount_minor INT, reason TEXT, provider_refund_id VARCHAR(160), status VARCHAR(24), created_at)`.
- **`entitlements`**: `id UUID PK`, `user_id UUID FK -> users(id)`, `scope_type VARCHAR(24) NOT NULL`, `scope_id UUID NOT NULL`, `source_type VARCHAR(24) NOT NULL`, `status VARCHAR(24) NOT NULL`, `valid_from TIMESTAMPTZ NOT NULL`, `valid_until TIMESTAMPTZ`, `created_at`. Index `(user_id, status, scope_type, scope_id)`.

### 6. Discovery & Notifications (Baseline / R2)
- **`watchlists`**: `profile_id UUID FK -> profiles(id) ON DELETE CASCADE`, `title_id UUID FK -> titles(id) ON DELETE CASCADE`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `PK(profile_id, title_id)`.
- *(Post-MVP R2 tables: `ratings_reviews`, `notifications`, `analytics_events`, `coupons` added in `S-006`.)*
