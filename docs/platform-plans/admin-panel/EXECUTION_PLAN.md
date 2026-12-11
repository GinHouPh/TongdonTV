# Admin Panel — Execution Plan

**Product:** TongdonTV administration console (React/Next.js)  
**Source:** `TONGDONTV_MASTER_PLAN.md`, especially OTT-04–08, OTT-10–12, OTT-14–20 and Admin Panel Navigation Architecture.  
**Purpose:** Provide secure, auditable operations for content, media, customers, subscriptions, finance, experience and platform configuration.

## 1. Outcomes and scope

Administrators can sign in securely, see operational/business health, act only within assigned permissions, manage the end-to-end content lifecycle and support users and revenue workflows. Integrations and dangerous actions must be observable and auditable.

Core navigation follows the source plan: Dashboard; Content Studio; Live Streaming; Streaming Infrastructure; Customers; Subscriptions; Finance; Monetization; Marketing; App Experience; Discovery & Engagement; Rights & Compliance; Reports & Analytics; Administration; System Settings.

## 2. Dependencies and contracts

- Backend identity and admin session APIs, MFA, RBAC roles/permissions, audit events and security events (OTT-04/05).
- Versioned OpenAPI contracts and shared response, pagination, filtering, sorting and error conventions (OTT-03).
- Content, asset, transcoding, provider, playback, customer/device, subscription, billing, entitlement and analytics APIs (OTT-06–12, 15–20).
- React design system, shared tokens, responsive admin shell and permission-aware navigation (OTT-02).
- Staging integrations/sandbox credentials for payment, streaming, CDN, DRM, email/SMS and analytics providers.

## 3. Delivery stages

### A. Secure shell and access foundation (OTT-01–05)
- Establish Next.js app, environments, lint/build conventions, error monitoring and CI release workflow.
- Implement admin sign-in, recovery, MFA, session expiry, route protection and security-event feedback.
- Build responsive shell: sidebar, header, breadcrumbs, global search, notifications, profile menu and consistent page states.
- Implement roles, permissions, admin invitations, activation/deactivation and permission-aware routes/actions.
- Add audit history views and record actor, action, target, timestamp, outcome and relevant change summary.
- Dashboard v1: subscriber/revenue/content summaries, active users/concurrent viewers, recent activity and system health, each linked to detail pages.

### B. Content and media operations (OTT-06–09)
- Content library with type/status filters, search, sorting, pagination and bulk-safe actions.
- Create/edit metadata for movies, shows, seasons, episodes, shorts, audio, trailers and live programs; validate required fields and relationships.
- Manage taxonomy, cast/crew, collections, franchises, playlists and related/recommended mappings.
- Draft → media upload → processing → review → approval → scheduled/published workflow; show validation blockers, reviewer notes and version history.
- Asset manager for video/audio, artwork, captions/subtitles and trailers; upload progress, validation, versions and replacement history.
- Processing queue with job state, profile, logs/errors, retry controls and clear distinction between safe retry and destructive replacement.
- Provider, storage, CDN, HLS/DASH, DRM and stream configuration screens; mask secrets, validate config, show health and permissions, and log changes.
- Playback/rights preview tools to diagnose availability by territory, device, subscription and time without bypassing authorization.

### C. Customers and commercial operations (OTT-10–12)
- Customer search and profile detail: profiles, devices, sessions, status, activity, support notes/feedback and relevant audit history.
- Plan, subscription, trial, membership and coupon management, with status transitions and renewal/expiry visibility.
- Transactions, invoices, payment attempts, refunds, tax/GST and reconciliation views with clear provider references and immutable history.
- Apply least privilege and confirmation/reason capture to account, subscription and refund actions; display resulting entitlement state.

### D. Experience, live, marketing and engagement (OTT-14–18)
- Homepage/app experience builder for banners, rails, navigation, themes, popups and announcements; preview by device (including 10-foot TV artwork/layout variants), app version and territory, with schedule and rollback.
- Live dashboard, channels/events/schedules, ingest health, stream monitoring, recordings and catch-up state.
- Monetization configuration for SVOD/AVOD/TVOD/PPV, campaigns and revenue share where supported by backend contracts.
- Search/recommendation/trending controls, watchlist/review moderation and content safety actions.
- Promotions, referrals, notifications and email/SMS campaign configuration with audience preview, consent checks, delivery status and opt-out handling.

### E. Governance, analytics and production operations (OTT-19–20)
- Reports for business, users, content, streaming and custom dimensions; date range, export permission, freshness and metric definitions.
- Rights/licensing, territory/platform/device restrictions, expiry alerts, compliance and copyright/takedown workflow.
- Admin users, roles, access policies, audit logs, API clients/keys, webhooks, integrations and feature flags.
- Workflow automation configuration, run history, failures and retry controls.
- System settings, logs, queues, scheduled tasks, backups/restores and application version visibility, with guarded production actions.

## 4. Page-level standards

- Every list supports explicit loading, empty, error and permission-denied states; filters are bookmarkable where appropriate.
- Every detail page shows current status, last update and permitted next actions; mutations show validation and outcome.
- Destructive/financial/security actions require appropriate permission and explain the impact before submission; audit record is created server-side.
- Long workflows expose progress and recoverable failure state rather than leaving operators uncertain.
- Sensitive data and secrets are masked by default and never written to client logs or analytics.

## 5. Acceptance criteria

- Admins authenticate with configured MFA/session policies; unauthorized routes and API mutations are rejected server-side.
- Role/action matrix is exercised for representative roles, including no-access, view-only and edit/approve cases.
- A content item can be created, processed, reviewed, scheduled, published, changed, unpublished and audited end-to-end.
- Operators can locate a customer, inspect devices/subscription/payment context, and complete authorized support/refund paths with audit history.
- Dashboard and reports show defined metrics, date ranges, data freshness and permission-correct exports.
- Provider/integration configuration changes validate, display health, mask credentials and leave an auditable record.
- Responsive layouts remain usable at supported admin desktop/tablet widths; keyboard navigation and accessible labels cover critical flows.

## 6. Delivery gates and open decisions

Do not expose a module as operational until the corresponding backend contract, RBAC policy, audit event and failure behavior exist. Prioritize foundation → CMS/media → customer/commercial workflows → experience/live/engagement → governance and advanced analytics. Product owners must confirm roles, approval policy, refund limits, KPI definitions, localization, and which modules are MVP versus later release. Source-plan providers and reporting semantics are not yet selected.
