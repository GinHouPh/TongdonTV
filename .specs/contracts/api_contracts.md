---
tier: 3
role: api-contract
depends-on: architecture/data_model.md · architecture/security_model.md · domain/domain_rules.md
feeds-into: implementation/backend_guide.md · contracts/ui_contracts.md · implementation/testing_strategy.md
owner: AI-generated from data_model.md (frozen via OpenAPI in TASK-006)
sync-rule: If data_model.md changes, regenerate this file and OpenAPI specs in packages/shared/api_contracts.
updated: 2026-12-12
---

# API contracts

> AI instruction: OpenAPI (`packages/shared/api_contracts`) is the machine-readable contract derived from `data_model.md` and `security_model.md`. Every endpoint below must enforce its declared role/auth requirement, rate limit, and standard error envelope.

---

## Conventions

**Health probes:** Root unprefixed `GET /health/live` and `GET /health/ready`
**API Base URL:** `/api/v1` (all domain endpoints below are prefixed with `/api/v1`)
**Content-Type:** `application/json`
**Date format:** ISO 8601 UTC — `YYYY-MM-DDTHH:mm:ssZ`
**ID format:** UUID v4 string
**Pagination:** `?page=1&limit=20` (`limit <= 100`) — `{ data: T[], pagination: { total, page, limit, pages } }`
**Error envelope:** `{ error: { code: string, message: string, correlationId: string, details?: object } }`

---

## Standard error codes (see `domain/workflows.md`)

| HTTP | Code string | Meaning |
|---|---|---|
| `400` | `ERR_VALIDATION` | Schema or parameter validation failure |
| `401` | `ERR_AUTH_REQUIRED` / `ERR_AUTH_INVALID_CREDENTIALS` | Missing, expired, or invalid auth/MFA |
| `403` | `ERR_FORBIDDEN` / `ERR_PLAYBACK_*` | Insufficient role or denied Entitlement/territory/concurrency (`DR-001`) |
| `404` | `ERR_NOT_FOUND` | Resource missing or unpublished (`DR-002`) |
| `409` | `ERR_CONFLICT` / `ERR_AUTH_DEVICE_LIMIT` | Version conflict or device limit reached |
| `429` | `ERR_RATE_LIMITED` | Rate limit exceeded |
| `503` | `ERR_PROVIDER_UNAVAILABLE` | Dependency or external provider unavailable (redacted `DR-005`) |

---

## Endpoint Contracts (MVP Baseline)

### 1. Health Probes (`Rate limit: 120 req/min/IP`)
| Method & Path | Auth | Request | Response (`200` / `503`) |
|---|---|---|---|
| `GET /health/live` | Public | — | `200`: `{ status: "ok", timestamp }` |
| `GET /health/ready` | Public | — | `200`: `{ status: "ready", checks: { postgres: "up", redis: "up" } }`; `503`: `{ error: { code: "ERR_PROVIDER_UNAVAILABLE", message: "Dependencies unavailable", correlationId } }` (zero connection strings per `DR-005`) |

### 2. Auth & Session (`/api/v1/auth/*` — `Rate limit: 10 req/min/IP on login/register/reset; 60 req/min/user on refresh`)
| Method & Path | Auth | Request Body | Response |
|---|---|---|---|
| `POST /api/v1/auth/register` | Public | `{ email, password, displayName }` | `201`: `{ user: { id, email, status }, tokens }` |
| `POST /api/v1/auth/login` | Public | `{ email, password, device?: { fingerprint, platform, displayName } }` | `200`: `{ user, mfaRequired, mfaChallengeToken?, tokens? }` |
| `POST /api/v1/auth/mfa/verify` | Challenge / User | `{ challengeToken, code }` | `200`: `{ user, tokens: { accessToken, refreshToken, expiresIn } }` |
| `POST /api/v1/auth/refresh` | Public (Refresh token) | `{ refreshToken }` (or HttpOnly cookie) | `200`: `{ tokens }` (`401` + family revocation on reuse) |
| `POST /api/v1/auth/logout` | Authenticated | `{ refreshToken? }` | `204` |
| `POST /api/v1/auth/password-reset` | Public | `{ email }` | `202`: `{ message }` |

### 3. Profiles, Devices & Continue Watching (`Rate limit: 60 req/min/user`)
| Method & Path | Auth | Request / Query | Response |
|---|---|---|---|
| `GET /api/v1/profiles` | `viewer` (🔒) | — | `200`: `{ data: Profile[] }` |
| `POST /api/v1/profiles` | `viewer` (🔒) | `{ displayName, maturityRating, isKids, preferredLocale }` | `201`: `{ data: Profile }` |
| `PATCH /api/v1/profiles/:id` | `viewer` (🔒) | Partial profile fields | `200`: `{ data: Profile }` |
| `DELETE /api/v1/profiles/:id` | `viewer` (🔒) | — | `204` |
| `GET /api/v1/devices` | `viewer` (🔒) | — | `200`: `{ data: Device[] }` |
| `POST /api/v1/devices` | `viewer` (🔒) | `{ fingerprint, platform, displayName }` | `201`: `{ data: Device }` (`409 ERR_AUTH_DEVICE_LIMIT` if cap exceeded) |
| `DELETE /api/v1/devices/:id` | `viewer` (🔒) | — | `204` |
| `GET /api/v1/me/continue-watching` | `viewer` (🔒) | `?profileId=<uuid>&limit=20` | `200`: `{ data: ContinueWatchingItem[] }` (filtered by published status + maturity) |

### 4. Public Catalog & Experience (`/api/v1/catalog/*`, `/experience/home` — `Rate limit: 120 req/min/IP`)
| Method & Path | Auth | Query | Response |
|---|---|---|---|
| `GET /api/v1/experience/home` | Public (optional token) | `?platform=web\|mobile\|desktop\|tv&profileId=` | `200`: `{ pageSlug, platform, hero, sections, rails: CollectionRail[] }` (`DR-002` published + territory filtered only; `CR-017`, `CR-018`) |
| `GET /api/v1/experience/pages/:slug` | Public (optional token) | `?platform=web\|mobile\|desktop\|tv&profileId=` | `200`: `{ pageSlug, platform, hero, sections, rails: CollectionRail[] }` (`404` if unpublished/missing; `CR-017`, `CR-018`) |
| `GET /api/v1/experience/bootstrap` | Public (optional token) | `?platform=web\|mobile\|desktop\|tv&pageSlug=home&profileId=` | `200`: `{ platform, pageSlug, page, navigation: { items, header }, appearance: { theme, popups, footer } }` (unified client app bootstrap; `CR-018`) |
| `GET /api/v1/catalog/titles` | Public | `?type=&genre=&maturity=&page=1&limit=20` | `200`: paginated `{ data: TitleSummary[], pagination }` |
| `GET /api/v1/catalog/titles/:slug` | Public | `?profileId=` | `200`: `{ data: TitleDetail }` (`404` if unpublished) |
| `GET /api/v1/catalog/search` | Public | `?q=&page=1&limit=20` | `200`: paginated `{ data: TitleSummary[], pagination }` |
| `GET /api/v1/live-tv/schedule` | Public | `?from=&to=&channel=` (ISO date-time; defaults `from=now-2h`, `to=now+26h`; `channel` = channel slug; `x-country-code` header, default `US`) | `200`: `{ data: LiveTvChannel[], window: { from, to } }`, where `LiveTvChannel = { id, slug, name, channelNumber, streamUrl, category, genres, artworkUrl, programmes: [{ id, title, description, episode, start, end, isMovie }] }` (`DR-002` published/publish_at-due/territory-visible `live_tv` channels with >=1 programme overlapping `[from, to)`, ordered by channel number then name; `400 ERR_VALIDATION` when `from >= to`; `CR-040`) |

### 5. Playback Authorization (`/api/v1/playback/*` — `Rate limit: 30 req/min/user`)
| Method & Path | Auth | Request Body | Response |
|---|---|---|---|
| `POST /api/v1/playback/authorize` | `viewer` (🔒 + `DR-001`) | `{ titleId, profileId, deviceId, preferredProtocol?: "hls" \| "dash" }` | `200`: `{ sessionId, protocol, streamUrl, expiresAt, heartbeatIntervalSec: 30, captions: SubtitleTrack[], drm?: { widevineLicenseUrl?: string, playreadyLicenseUrl?: string, fairplayLicenseUrl?: string, fairplayCertificateUrl?: string, headers?: Record<string, string> } }` (`CR-044`); `403`: `ERR_PLAYBACK_ENTITLEMENT_REQUIRED \| ERR_PLAYBACK_TERRITORY_BLOCKED \| ERR_PLAYBACK_CONCURRENCY_EXCEEDED` |
| `POST /api/v1/playback/heartbeat` | `viewer` (🔒) | `{ sessionId, positionSeconds, durationSeconds }` | `200`: `{ sessionId, expiresAt }` (updates Redis `90 s` lease + `watch_progress`) |
| `POST /api/v1/playback/stop` | `viewer` (🔒) | `{ sessionId, positionSeconds }` | `204` (releases concurrency slot) |

### 6. Plans, Billing & Webhooks (`/api/v1/plans`, `/checkout/*`, `/me/*`, `/webhooks/*` — `Rate limit: 30 req/min/user`; Webhooks `120 req/min/provider`)
| Method & Path | Auth | Request Body | Response |
|---|---|---|---|
| `GET /api/v1/plans` | Public | `?currency=` | `200`: `{ data: Plan[] }` |
| `POST /api/v1/checkout/session` | `viewer` (🔒) | `{ planId \| titleId, purchaseType: "subscription" \| "tvod", successUrl, cancelUrl }` | `201`: `{ checkoutSessionId, redirectUrl, provider }` |
| `GET /api/v1/me/subscriptions` | `viewer` (🔒) | — | `200`: `{ data: Subscription[] }` |
| `GET /api/v1/me/entitlements` | `viewer` (🔒) | — | `200`: `{ data: Entitlement[] }` |
| `POST /api/v1/webhooks/payments/:provider` | Cryptographic Signature (`DR-003`) | Raw provider webhook payload + signature header (`Stripe-Signature`) | `200`: `{ received: true, idempotentDuplicate?: boolean }`; `400/401` on invalid signature |

### 7. Admin Content, Media & Experience (`/api/v1/admin/*` — MFA required; `Rate limit: 60 req/min/operator`)
| Method & Path | Auth | Request Body | Response |
|---|---|---|---|
| `GET/POST /api/v1/admin/titles`, `GET/PATCH/DELETE /api/v1/admin/titles/:id` | `content_editor` / `reviewer_publisher` / `super_admin` | Title DTO (`type` incl. `live_tv`, `parentTitleId?`, `genres?`, `castCrew?`, `relatedTitleIds?`, `streamUrl?`/`channelNumber?` for `live_tv`, + `version` lock on PATCH); `GET /admin/titles` accepts repeatable/comma-separated `type` filter (OR semantics, `CR-032`) | `200` / `201` (`409 ERR_CONFLICT` on stale version; `409` on delete of a published title — unpublish first); `GET /:id` → `404` if missing |
| `POST /api/v1/admin/titles/bulk-delete` | `content_editor` / `reviewer_publisher` / `super_admin` | `{ ids: uuid[] }` (≤500) | `200`: per-id `{ id, status, error? }` results, single audit event (`CR-032`) |
| `POST /api/v1/admin/titles/import/csv` | `content_editor` / `reviewer_publisher` / `super_admin` | `{ rows: unknown[] }` (≤500); each row validated against `TitleWrite` server-side and failures returned per row without aborting the batch | `200`: per-row `{ index, slug, status: "created" \| "error", titleId?, error? }` (`CR-032`) |
| `GET /api/v1/admin/titles/summary` | `content_editor` / `reviewer_publisher` / `super_admin` | — | `200`: `{ total, byStatus: Record<EditorialStatus, number> }` |
| `POST /api/v1/admin/titles/import/search` | `content_editor` / `reviewer_publisher` / `super_admin` | `{ source: "tmdb" \| "omdb", query, year? }` | `200`: `{ data: MetadataImportSearchResult[] }`; provider key resolved server-side only (env `TMDB_API_KEY`/`OMDB_API_KEY`, else encrypted provider-config store) and never returned (`DR-005`, `CR-031`); TMDb v4 access tokens (JWT-shaped) are sent as `Authorization: Bearer`, v3 keys as `?api_key=`; no key configured → `503 ERR_PROVIDER_NOT_CONFIGURED` (message names the env var to set); upstream failure/rejected key → `503 ERR_PROVIDER_UNAVAILABLE` (redacted) |
| `POST /api/v1/admin/titles/import` | `content_editor` / `reviewer_publisher` / `super_admin` | `{ source, externalId, mediaType? }` | `201`: `{ data: TitleDetail + importedFrom }` — creates a **draft** via the create path, slug-collision retried once with `{slug}-{source}-{externalId}` then `409 ERR_CONFLICT`; OMDb no-match → `404` (`CR-031`, audited `DR-004`) |
| `GET /api/v1/admin/titles/:id/assets` | `content_editor` / `reviewer_publisher` / `super_admin` | — | `200`: `{ data: MediaAsset[] }` (`CR-007`) |
| `GET/POST/PATCH/DELETE /api/v1/admin/collections*` | `content_editor` / `super_admin` (`DR-004`) | `{ slug, title, kind, sortOrder?, isActive?, titleIds? }` | `200` / `201` / `204` (`CR-007`) |
| `GET/PUT /api/v1/admin/live-tv/schedule` | `content_editor` / `reviewer_publisher` / `super_admin` (`DR-004`) | GET `?channelId=`; PUT `{ channelId, programmes: [{ title, description?, episode?, start, end, isMovie? }] }` (max 500, each `start < end`; replaces the channel's programmes) | `200`: `{ data: { channelId, slug, name, channelNumber, streamUrl, category, genres, artworkUrl, programmes } }` (`404` missing channel, `400` non-`live_tv`; success audit `cms.live_tv.schedule.replace` targetType `live_tv_channel`, redacted `{ programmeCount }`; `CR-040`) |
| `POST /api/v1/admin/titles/:id/territories` | `content_editor` / `reviewer_publisher` / `super_admin` | `{ countryCode, accessType, validFrom?, validUntil?, isAllowed }` | `200`: `{ data: TerritoryRight }` (`DR-001`, audited `DR-004`) |
| `POST /api/v1/admin/assets/upload-url` | `content_editor` / `super_admin` | `{ titleId, kind, filename, contentType, byteSize, checksum }` | `201`: `{ assetId, uploadUrl, storageKey }` |
| `GET /api/v1/admin/jobs`, `POST /api/v1/admin/jobs/:id/retry` | `content_editor` / `reviewer_publisher` / `super_admin` | `?status=&page=1&limit=20` | `200`: paginated `{ data: MediaJob[], pagination }` / `{ data: MediaJob }` (`DR-004`) |
| `POST /api/v1/admin/titles/:id/preview-playback` | `content_editor` / `reviewer_publisher` / `super_admin` (`DR-001` preview) | `{ preferredProtocol?: "hls" \| "dash" }` | `200`: `{ streamUrl, expiresAt }` (`<= 5 min` TTL, audited via `DR-004`) |
| `POST /api/v1/admin/titles/:id/transition` | `content_editor` (submit) / `reviewer_publisher` (approve/publish) | `{ targetStatus, publishAt? }` | `200`: `{ data: Title }` (`400 ERR_CONTENT_NOT_PUBLISHABLE` if blockers open) |
| `GET/PUT /api/v1/admin/experience` | `content_editor` / `super_admin` | `?platform=&pageSlug=` / `{ platform, pageSlug?, layoutJson, publish? }` | `200`: `{ id, pageSlug, platform, version, status, pageMeta?, hero, sections, rails }` (`CR-017`, `CR-019`) |
| `GET/POST /api/v1/admin/experience/pages`, `DELETE /api/v1/admin/experience/pages/:slug` | `content_editor` / `super_admin` (`DR-004`) | `?platform=` / `{ pageName, pageSlug, description?, thumbnailUrl?, platform, starterWidgetType?, publish? }` | `200`: `{ data: ExperiencePageSummary[] }` / `201`: `HomeExperience` (`409` duplicate) / `204` (`CR-017`, `CR-019`) |
| `GET /api/v1/admin/experience/history` | `content_editor` / `super_admin` | `?platform=&pageSlug=` | `200`: `{ data: ExperienceVersionSummary[] }` (`CR-017`) |
| `POST /api/v1/admin/experience/rollback` | `content_editor` / `super_admin` (`DR-004`) | `{ versionId }` | `200`: `{ id, pageSlug, platform, version, status, hero, sections, rails }` (`CR-017`) |
| `GET/PUT /api/v1/admin/experience/navigation` | `content_editor` / `super_admin` (`DR-004`) | `?platform=` / `{ platform, items, header?, publish? }` | `200`: `{ id, platform, status, version, items, header }` (`CR-017`, `CR-018`) |
| `GET /api/v1/admin/experience/export` | `content_editor` / `super_admin` | `?platform=&pageSlug=` | `200`: `{ format: "tongdontv.experience.layout", version: 1, exportedAt, scope, pages, navigation }` (pure layout, content bindings stripped) (`CR-068`) |
| `POST /api/v1/admin/experience/import` | `content_editor` / `super_admin` (`DR-004`) | `{ bundle, mode?: "merge" \| "replace", publish?: boolean }` | `200`: `{ mode, importedPages, importedNavigation, skippedPages, importedAt }` (`CR-068`) |
| `GET/PUT /api/v1/admin/experience/appearance` | `content_editor` / `super_admin` (`DR-004`) | `?platform=` / `{ platform, theme, popups, footer?, publish? }` | `200`: `{ id, platform, status, version, theme, popups, footer }` (`CR-017`, `CR-018`) |
| `GET /api/v1/admin/analytics/streaming` | `content_editor` / `reviewer_publisher` / `super_admin` | `?range=7d\|30d\|90d` | `200`: `{ range, activeSessions, totalSessions, completedWatches, averagePositionSeconds, sessionsByPlatform, topTitles }` (`CR-007`) |

### 8. Admin Support, Finance, Governance & Security (`/api/v1/admin/*` — MFA required; `Rate limit: 60 req/min/operator`)
| Method & Path | Auth | Request / Query | Response |
|---|---|---|---|
| `GET /api/v1/admin/users` | `support_operator` / `finance_operator` / `super_admin` | `?email=&page=1&limit=20` | `200`: paginated `{ data: AdminUserSummary[], pagination }` |
| `GET /api/v1/admin/users/:id` | `support_operator` / `finance_operator` / `super_admin` | — | `200`: `{ user, profiles, devices }` (`404` if missing; redacted `DR-005`) |
| `GET /api/v1/admin/users/:id/billing` | `support_operator` / `finance_operator` / `super_admin` | — | `200`: `{ subscriptions, entitlements, transactions, refunds }` (`404` if user missing) |
| `GET /api/v1/admin/commerce/summary` | `support_operator` / `finance_operator` / `super_admin` | — | `200`: `{ activeSubscriptions, totalTransactions, totalRefunds }` |
| `GET /api/v1/admin/analytics/business` | `support_operator` / `finance_operator` / `super_admin` | `?range=7d\|30d\|90d` | `200`: `{ range, revenueMinor, refundedMinor, refundCount, transactionCount, activeSubscriptions, trialingSubscriptions, canceledSubscriptions, subscriptionsByPlan, revenueTrend }` (`CR-007`) |
| `POST /api/v1/admin/refunds` | `finance_operator` / `super_admin` (`DR-004`) | `{ paymentTransactionId, amountMinor, reason }` | `201`: `{ data: Refund }` |
| `GET/POST/PATCH /api/v1/admin/admins*`, `POST /api/v1/admin/admins/:id/reset-mfa` | `super_admin` (`DR-004`, `DR-005`) | Operator provisioning, role/status update, MFA reset | `200` / `201` (`409` self-demotion guard, `CR-007`) |
| `GET/PUT /api/v1/admin/security/policy` | `super_admin` (`DR-004`) | Policy settings `{ mfaRequiredForAdmins, sessionIdleTimeoutMinutes, maxFailedLoginAttempts, lockoutDurationMinutes, ipAllowlist }` | `200`: `{ policy, summary: { deniedEvents24h, failedLogins24h, activeAdminSessions }, recentEvents }` (`CR-007`) |
| `GET/POST/PATCH /api/v1/admin/rbac/roles` | `super_admin` (`DR-004`) | Role & permission assignment DTO | `200` / `201` |
| `GET /api/v1/admin/audit-logs` | `super_admin` | `?actorId=&action=&from=&to=&page=1&limit=50` | `200`: paginated redacted `AuditEvent[]` |
| `GET /api/v1/admin/providers` | `super_admin` (`DR-005`) | — | `200`: `{ data: ProviderConfig[] }` (secrets masked `••••`) |
| `PUT /api/v1/admin/providers/:id` | `super_admin` (`DR-004`, `DR-005`) | `{ adapterKey, config, isActive }` | `200`: masked provider config (secrets never echoed) |
