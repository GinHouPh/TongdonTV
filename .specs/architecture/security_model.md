---
tier: 2
role: auth-and-permissions
depends-on: architecture/system_design.md · domain/user_stories.md · domain/domain_rules.md
feeds-into: contracts/api_contracts.md · implementation/backend_guide.md · implementation/testing_strategy.md
owner: AI-generated · human-reviewed (mandatory)
updated: 2026-12-12
---

# Security model

> AI instruction: Every endpoint in `api_contracts.md` must reference an auth requirement defined here. Do not invent permissions or bypass `DR-001`..`DR-006`.

---

## Authentication strategy

**Method:** Short-lived JWT access tokens + rotating opaque refresh tokens (consumers and admins); HttpOnly `Secure` `SameSite=Lax` cookies for browser apps (with double-submit/header CSRF protection where cookies carry session auth) and OS secure storage (Keychain/Keystore/Credential Locker) for Flutter/TV apps.
**Provider:** Built-in centralized Identity Engine (optional approved OAuth2/social adapters in later stages).
**Token lifetime:** Access: `15 min` · Refresh: `7–30 days` (rotating with reuse-detection family revocation per `US-002`).
**Admin MFA:** Mandatory TOTP/WebAuthn MFA for all Admin Console operator roles (`US-003`). *(Temporary `CR-013` override, 2026-12-13: MFA enforcement at login and admin route guards is disabled by default during UI iteration when `ADMIN_MFA_REQUIRED=false` / `NEXT_PUBLIC_ADMIN_MFA_REQUIRED=false`, and must be re-enabled before `G4 Release`.)*

---

## User roles

| Role | Description | How assigned |
|---|---|---|
| `guest` | Unauthenticated visitor (public catalog/plans only) | Default |
| `viewer` | Registered consumer account | Self-registration |
| `content_editor` | Creates/edits Titles, uploads Assets, edits CMS layouts | Admin RBAC assignment |
| `reviewer_publisher` | Approves and publishes/unpublishes Titles (`WF-001`) | Admin RBAC assignment |
| `support_operator` | Views user/device/entitlement context; triggers safe support actions | Admin RBAC assignment |
| `finance_operator` | Views billing/invoices; executes audited refunds | Admin RBAC assignment |
| `super_admin` | Full RBAC, provider secrets, rights, and system settings | Bootstrapped / Super Admin |

---

## Permission matrix

> ✅ allowed  ❌ forbidden  🔒 allowed only on own resource  👑 admin-role scoped (MFA required)

| Resource / Endpoint Group | Action | `guest` | `viewer` | `content_editor` | `reviewer_publisher` | `support_operator` | `finance_operator` | `super_admin` |
|---|---|---|---|---|---|---|---|---|
| Public Catalog / Plans (`/api/v1/catalog/**`, `/plans`, `/experience/home`) | read | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Profiles, Watchlist, Continue Watching (`/api/v1/profiles/**`, `/me/continue-watching`) | manage | ❌ | 🔒 | 🔒 | 🔒 | ❌ | ❌ | 👑 |
| Devices (`/api/v1/devices/**`) | register / revoke own | ❌ | 🔒 | 🔒 | 🔒 | 👑 (read/revoke) | ❌ | 👑 |
| Consumer Playback (`/api/v1/playback/authorize`, `/heartbeat`, `/stop`) | authorize / stream | ❌ | 🔒 (`DR-001`) | ❌ | ❌ | ❌ | ❌ | ❌ |
| Admin Editorial Preview (`/api/v1/admin/titles/:id/preview-playback`) | preview QA (`DR-001` exception) | ❌ | ❌ | 👑 (audited) | 👑 (audited) | ❌ | ❌ | 👑 (audited) |
| Checkout & Own Subscriptions (`/api/v1/checkout/session`, `/me/subscriptions`, `/me/entitlements`) | create / read own | ❌ | 🔒 | ❌ | ❌ | ❌ | ❌ | ❌ |
| Admin Content & Media (`/api/v1/admin/titles/**`, `/assets/**`, `/experience/**`) | draft / upload | ❌ | ❌ | 👑 | 👑 | ❌ | ❌ | 👑 |
| Title Publication (`/api/v1/admin/titles/:id/transition`) | approve / publish / unpublish | ❌ | ❌ | ❌ | 👑 (audited) | ❌ | ❌ | 👑 (audited) |
| Customer Support Lookup (`/api/v1/admin/users/**`) | inspect / revoke session | ❌ | ❌ | ❌ | ❌ | 👑 (audited) | 👑 (read) | 👑 (audited) |
| Refunds & Billing Ledger (`/api/v1/admin/refunds`, `/admin/finance/**`) | refund / view ledger | ❌ | ❌ | ❌ | ❌ | ❌ | 👑 (audited) | 👑 (audited) |
| RBAC, Providers & Audit Logs (`/api/v1/admin/rbac/**`, `/providers/**`, `/audit-logs`) | configure / read audit | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 👑 (audited) |

---

## Ownership & protection rules

- A `viewer` may only read/modify `Profile`, `Device`, `WatchProgress`, `Subscription`, and `PlaybackSession` records where `user_id = current_user.id`.
- `Playback Authorization` (`POST /api/v1/playback/authorize`) enforces `DR-001` (active `Entitlement`, `published` `Title`, server-side territory IP check, `Profile.maturity_rating`, and concurrency quota).
- `Admin Preview Playback` (`POST /api/v1/admin/titles/:id/preview-playback`) enforces `DR-001` Admin Preview Exception (`content_editor`/`reviewer_publisher`/`super_admin`, MFA verified, `ready` Asset, `<= 5 min` TTL, `AuditEvent`).
- Provider secrets (CDN signing keys, DRM keys, payment secrets) are encrypted at rest, masked in all Admin API responses, and redacted from all logs (`DR-005`).

---

## Public endpoints

- `GET /health/live` · `GET /health/ready` (root probe paths, unprefixed)
- `POST /api/v1/auth/register` · `POST /api/v1/auth/login` · `POST /api/v1/auth/refresh` · `POST /api/v1/auth/password-reset`
- `GET /api/v1/catalog/**` · `GET /api/v1/experience/home` · `GET /api/v1/plans` (returns published, territory-filtered non-personalized data only)
- `POST /api/v1/webhooks/payments/:provider` (unauthenticated at user level; **strictly protected by cryptographic webhook signature verification + replay window** per `DR-003`)

---

## Threat model

| Threat (STRIDE) | Attack vector | Mitigation | Linked check / rule |
|---|---|---|---|
| Spoofing | Stolen refresh token replayed after rotation | Refresh token family tracking; reuse revokes entire token family & forces re-auth | `US-002`, `TASK-008` |
| Spoofing / Elevation | Compromised Admin password without 2nd factor | Mandatory TOTP/WebAuthn MFA for all Admin roles; step-up check on RBAC/refunds | `US-003`, `NFR-SEC-003` |
| Tampering | Client sends spoofed payment success redirect or modifies playback manifest URL | `DR-003` webhook signature + idempotent DB constraint; `DR-001` HMAC/JWT signed URLs | `TASK-015`, `DR-001`, `DR-003` |
| Information Disclosure | Secrets, signed playback URLs, or DB errors leaked in logs/503 responses | Redacting structured logger + sanitized error envelopes + masked Admin secret fields | `DR-005`, `NFR-SEC-002` |
| Elevation of Privilege | Viewer calls Admin routes or `content_editor` publishes own unreviewed draft | Deny-by-default RBAC middleware + `WF-001` role guards (`403`) | `NFR-SEC-001`, `WF-001` |
| Supply Chain / XSS | Third-party scripts or assets copied from `design-evidence/` | Clean-room `design_tokens`, CSP headers, CI pattern & secret scanning | `DR-006`, `TASK-002` |

---

## Secrets and keys

| Secret / Key | Storage | Rotation cadence | Access rule |
|---|---|---|---|
| JWT signing keys (`RS256`/`EdDSA`) | Secret manager / env vault (JWKS `kid` rotation) | Every `90 days` (dual-key grace window) | API auth module only |
| Database / Redis credentials | Environment secrets (never in repo) | Every `90 days` | Backend API & Workers only |
| TOTP MFA encryption key (`APP_ENCRYPTION_KEY`) | Envelope key in secret manager | Annual key-version wrap | Identity service only |
| Streaming CDN signing keys & Payment webhook secrets | Encrypted in DB (`ProviderConfig`) or secret manager | Per provider policy (`<= 180 days`) | Streaming/Billing services; masked in Admin (`DR-005`) |

---

## Encryption plan

- **In transit:** TLS 1.2+ (TLS 1.3 preferred) enforced on all client, API, webhook, and object-storage traffic.
- **At rest:** PostgreSQL volume encryption + application-level AES-256-GCM encryption for `MfaFactor.secret_encrypted` and `ProviderConfig` credentials; Argon2id password hashing.

---

## Privacy and compliance

- **Data minimization & `is_kids`:** Kids profiles disable behavioral marketing/ad profiling and restrict discovery to age-appropriate catalog items (`US-002`).
- **Data-subject rights:** Account deletion anonymizes `User` PII within `30 days` while preserving pseudonymized `Invoice`/`PaymentTransaction` financial ledgers (`7 years`) and redacted `AuditEvent` logs (`2 years`).
- **Clean-room & licensing:** MIT-compatible dependency policy checked in CI (`TASK-002`, `A-006`).
