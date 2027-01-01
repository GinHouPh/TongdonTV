---
tier: 3
role: frontend-component-contracts
depends-on: contracts/api_contracts.md · domain/user_stories.md · architecture/data_model.md
feeds-into: implementation/frontend_guide.md · implementation/testing_strategy.md
owner: AI-generated from api_contracts.md
sync-rule: Regenerate when api_contracts.md changes.
updated: 2026-12-22
---

# UI contracts

> AI instruction: Client views across Consumer Web, Admin Console, Flutter Mobile/Desktop, and Smart TV consume only contracts in `api_contracts.md` and tokens in `design_system.md`. Every view implements the required **loading, empty, error, and restricted/unavailable** states below.

---

## Consumer Client Routes / Screens (Web, Mobile & Desktop)

| Route / Screen | Purpose | Auth required | Loading / Empty / Error / Restricted states | User story |
|---|---|---|---|---|
| `/` (Home), `/p/:slug` (CMS Pages) | Admin-designed SDUI pages: typed hero, rails, promos & nav (`ADR-010`) | Optional (personalized when signed in) | Skeleton hero/rails; empty-catalog fallback message; retry banner on API error; hide continue-watching for guests | `US-008` |
| `/auth/login`, `/auth/register`, `/auth/recover` | Sign-in, registration & recovery | No | Submitting spinner; inline field errors (`ERR_VALIDATION`); rate-limit countdown (`429`) | `US-002` |
| `/profiles` | Profile selection, creation & maturity gate | Yes | Profile card skeletons; create-profile CTA if empty; device-limit modal (`ERR_AUTH_DEVICE_LIMIT`) | `US-002` |
| `/browse`, `/search` | Filterable catalog browse & search | Optional | Grid skeletons; "No titles match" empty state with clear-filters CTA; debounced API error retry | `US-008` |
| `/title/:slug` | Metadata, seasons/episodes, availability/CTA, trailer | Optional | Detail skeleton; `404` unpublished/not-found screen (`DR-002`); "Subscribe/Rent" vs "Watch Now" CTA | `US-005`, `US-008` |
| `/watch/:titleId` | Authorized player (`POST /api/v1/playback/authorize`) | Yes | Buffering spinner; geo-blocked (`ERR_PLAYBACK_TERRITORY_BLOCKED`), entitlement (`403`), and concurrency (`ERR_PLAYBACK_CONCURRENCY_EXCEEDED`) recovery screens; unsupported-codec notice | `US-006` |
| `/plans`, `/checkout`, `/account` | Plan comparison, sandbox checkout/store restore, devices/subscriptions | Yes (checkout/account) | Plan skeletons; pending webhook polling banner ("Confirming payment...") per `DR-003`; device revoke confirmation | `US-002`, `US-007` |

**Platform-specific notes (`M0-02`):**
- **Web (`web-consumer`):** Keyboard navigation + WCAG 2.2 AA (`NFR-A11Y-001`), SSR metadata for `/title/:slug` and `/browse`.
- **Mobile (`flutter-mobile`):** Native/OS media player controls, safe-area insets, store restore-purchase entry point on `/plans` / `/account`.
- **Desktop (`flutter-desktop`):** Responsive multi-column grid, keyboard shortcuts (`Space` play/pause, `F` fullscreen, `M` mute, arrow seek), window min-size/resize persistence.

---

## Admin Console Routes (`web-admin`)

| Route | Purpose | Role required (`security_model.md`) | Required View States | User story |
|---|---|---|---|---|
| `/login`, `/mfa` | Admin sign-in & mandatory TOTP/WebAuthn MFA | No | Loading spinner; invalid credentials / MFA error; lockout/rate-limit notice | `US-003` |
| `/dashboard` | Operational health (`/health/ready`), subscriber/content summaries, Business & Streaming Analytics (`7d`/`30d`/`90d`) (`CR-007`) | Any admin role | Metric card skeletons; degraded-dependency warning banner; date-range selector + analytics tables; CSV export; `403` guard redirect if unprivileged | `US-003`, `US-007`, `US-008` |
| `/content`, `/content/tv`, `/content/live`, `/content/live/create`, `/content/live/schedule`, `/content/videos`, `/content/shorts`, `/content/import`, `/content/import-prep`, `/content/media-manager`, `/content/publishing`, `/content/publishing/review`, `/content/publishing/approve`, `/content/publishing/published`, `/content/:id`, `/jobs` | Per-media libraries under Content Studio (`CR-032`): Movies (`/content`), TV Shows (`/content/tv`), Live TV (`/content/live`), Videos (`/content/videos`), Shorts (`/content/shorts`), each rendered by one parameterized library (server-side `type` filter, per-media columns incl. TV Parent column, server pagination, row + bulk Delete with confirm dialogs; no Archive affordance), StreamIt-inspired toolbar + `Advanced Filter` drawer + media DataTable / cover grids, Create Draft & Collections (`CR-016`), dedicated 4-tab per-media edit page (`/content/:id?section=assets\|territories\|publishing`: Metadata & Cast incl. Live TV stream/channel fields, Media Assets & Quality, Territory Rights, WF-001 Publishing), **Separated Publishing Workflow pages** (`CR-049`: `/content/publishing` redirects to `/content/publishing/review` **Review Queue** for `draft`/`review`, `/content/publishing/approve` **Approve & Schedule** for `approved`/`scheduled` with `publishAt` scheduling, `/content/publishing/published` **Published Catalog** for `published`; each with search, Filter Mode by stage/type/maturity, and bulk transitions), **Import wizards** at `/content/import?source=tmdb\|omdb\|csv` (`CR-031`/`CR-032`: per-source search state, review-confirm dialog, draft links, CSV preview with per-row results and draft links), **Create Channel & Stream** at `/content/live/create` (`CR-042`: Live TV channel fields + assign-only Category/Collections/Genres/Tags pickers; first genre drives the public guide category; Collections, Genres and Tags retained for Live TV as shared taxonomy), Live TV Schedule & EPG editor at `/content/live/schedule` (`CR-041`: channel picker, programme rows with validation, save/replace), FFmpeg job queue/retry on `/jobs`, and **query-aware Content Studio shell resolution + shared taxonomy scoping** (`CR-043`: `?from=<libraryId>` on `/content/collections|genres|tags` drives the active library level-2/level-3, breadcrumbs and sub-sidebar; bare taxonomy defaults to Movies; Person owns only its directory, Categories and `/content/tags?from=persons` with no Collections entry; `/content/new?library=<id>` resolves to the library create level-3; taxonomy chips update `?from=` in the URL; shell chrome has no replaying entry animations) | `content_editor` / `reviewer_publisher` / `super_admin` | Table skeletons; empty-catalog CTA; slide-over `Advanced Filter` drawer; pager (Previous/Next page) when >1 page; delete/bulk-delete confirm dialogs (Escape closes) with published-guard `409` messaging; import search/import loading + success/error toasts with direct draft links; CSV field-limit and 500-row preview guards; upload progress + asset manager + FFmpeg failure log & safe retry; publish-blocker checklist (`WF-001`); Live TV create taxonomy loading skeleton/error-retry + validation + success links; `<< Back` link on `/content/:id` | `US-004`, `US-005` |
| `/experience`, `/experience/studio`, `/experience/pages`, `/experience/appearance` | **Pages** (`/experience`: searchable, filterable, sortable Grid/List page directory with Edit/Delete & `+ New Page` modal), **3-Pane Widget Studio** (`/experience/studio`: Elementor-style 3-pane studio with Left Widget Toolbox across 12 OTT widgets, Middle Section Stack with top Hero/Banner rule, Right Properties Inspector, Multi-Device & 10-Foot TV Preview, Version History & Rollback), **Header & Menus** (`/experience/pages`: WordPress-style hierarchical Menu Builder + Created Pages Browser + 3-part Header Logo/Style/Actions Studio), and **Footer & Appearance** (`/experience/appearance`: Variable Footer Columns/Company Builder + Theme Presets + Popups) (`ADR-010`, `CR-017`, `CR-018`, `CR-019`) | `content_editor` / `super_admin` | Page directory skeletons & empty CTA; New Page modal validation; widget toolbox & canvas skeletons; unpublished/geo-blocked badge (`DR-002`); device/header/footer preview frames; delete & rollback confirmation | `US-008` |
| `/customers`, `/finance` | Customer/device lookup, subscriptions, audited refunds | `support_operator` / `finance_operator` / `super_admin` | Search skeleton; "No customer found"; read-only vs refund-enabled controls per role | `US-007` |
| `/settings/admins`, `/settings/security`, `/settings/rbac`, `/settings/providers`, `/audit` | Admin user lifecycle & MFA provisioning, security/access policies & incident summary, role matrix, masked provider config, immutable audit log (`CR-007`) | `super_admin` | Table skeletons; one-time MFA provisioning secret warning + masked secrets (`••••`, never plaintext `DR-005`); `403` forbidden screen for non-super-admins | `US-003` |
