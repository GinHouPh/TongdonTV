---
tier: 5
role: milestones-and-vertical-slices
depends-on: domain/capabilities.md · foundation/risks.md · execution/spikes.md
feeds-into: execution/tasks.md · execution/dependency_graph.md · execution/sprint_plan.md · operations/release_plan.md
owner: AI-generated in P6 (planner) · human-approved at Gate G3
sync-rule: If a slice or exit criterion changes, regenerate the affected tasks and dependency graph.
updated: 2026-12-15
---

# Milestones & vertical slices

> AI instruction: The planning hierarchy is **Project → Milestone → Slice → Task**. Plan with **rolling-wave detail**: M0, M1, and M2 (`S-004`) are detailed in `execution/tasks.md`; later milestones stay at slice/capability level and map cleanly to the platform checklists in `docs/platform-plans/tasks.md` and `docs/platform-plans/*/EXECUTION_PLAN.md`.

---

## Milestone overview

| Milestone | Maps to `docs/platform-plans/tasks.md` | Goal | Detail level | Target range | Status |
|---|---|---|---|---|---|
| **M0 Walking skeleton** | `SET-01`–`04`, `BASE-01`–`04` | Monorepo skeleton, local Postgres/Redis/MediaMTX, CI green, health path UI → API → DB | Full tasks (`TASK-001`–`005`) | Completed `2026-12-12` | done |
| **M1 Core Engines & Consumer MVP Slice** | `CORE-01`–`07`, `APP-01`–`05` | Frozen contracts, Identity/RBAC, CMS/FFmpeg, Playback Auth, Billing Webhooks, Web/Mobile/Desktop vertical slice | Full tasks (`TASK-006`–`023`) | Completed `2026-12-12` | done |
| **M2 Platform Completion** | `PLAT-ADMIN`, `PLAT-MOBILE`, `PLAT-DESKTOP`, `PLAT-WEB`, `PLAT-TV` | Platform-specific polish, packaging/signing, store/TV targets selected at G1 | Full tasks (`TASK-024`–`029`) | `[TBD at M2 kickoff]` | active |
| **M3 Advanced OTT Capabilities** | `ADV-01`–`05` | Live TV, AVOD/PPV expansion, discovery/recommendations, notifications, BI, and Mobile App Experience rendering (S-008) | Capability level | `[TBD at G3]` | planned |
| **M4 Production Readiness** | `PROD-01`–`05`, `BASE-05`–`06` | Security/RBAC audit, load/DRM testing, DR restore drill, staged launch | Capability level | `[TBD at G3]` | planned |

---

## Slices

### S-000: Walking skeleton — UI → API → PostgreSQL & CI green
Milestone: M0 · Capability: CAP-001 · Stories: US-001
Acceptance tests: Health readiness + E2E smoke test (`US-001`)
Demo: Start local Docker Postgres/Redis + API + Web shell, verify `GET /health/ready` returns 200 and UI renders DB health status.
Depends on slices: —
Tasks: `TASK-001`, `TASK-002`, `TASK-003`, `TASK-004`, `TASK-005`
Risk level: low · Spikes: —

### S-001: Contracts, Consumer/Admin Identity, Profiles & RBAC
Milestone: M1 · Capability: CAP-002 · Stories: US-002, US-003
Acceptance tests: Auth/MFA/RBAC integration suite + Flutter/Web auth smoke
Demo: Admin logs in with MFA and audited role check; Viewer registers, logs in, selects Profile, registers Device.
Depends on slices: S-000
Tasks: `TASK-006`, `TASK-007`, `TASK-008`, `TASK-009`, `TASK-010`, `TASK-011`, `TASK-012`, `TASK-013`
Risk level: medium · Spikes: SPK-004

### S-002: CMS Ingest, FFmpeg Packaging, Playback Auth & Webhook Billing
Milestone: M1 · Capability: CAP-003, CAP-004, CAP-005 · Stories: US-004, US-005, US-006, US-007
Acceptance tests: `WF-001` publish gates, `DR-001` playback allow/deny suite, `DR-003` webhook idempotency
Demo: Editor uploads video -> FFmpeg packages HLS -> Reviewer publishes -> Webhook activates Entitlement -> `POST /api/v1/playback/authorize` issues signed URL.
Depends on slices: S-001
Tasks: `TASK-014`, `TASK-015`, `TASK-016`, `TASK-017`
Risk level: high · Spikes: SPK-003

### S-003: Consumer Web, Mobile & Desktop MVP Vertical Slice
Milestone: M1 · Capability: CAP-006 · Stories: US-006, US-007, US-008
Acceptance tests: Cross-client browse/details/checkout/playback E2E (`US-008`)
Demo: Viewer browses CMS homepage, views Title, completes sandbox checkout, and plays authorized VOD on Web, Mobile, and Desktop.
Depends on slices: S-002
Tasks: `TASK-018`, `TASK-019`, `TASK-020`, `TASK-021`, `TASK-022`, `TASK-023`
Risk level: high · Spikes: SPK-001, SPK-002

### S-004: Platform Hardening, Packaging & TV Target Execution (`M2`)
Milestone: M2 · Capability: CAP-006, CAP-007 · Stories: US-008
Acceptance tests: Cross-platform M2 hardening, accessibility, packaging & TV target verification (`TASK-029`)
Demo: Hardened Admin Console (`PLAT-ADMIN`), Consumer Web (`PLAT-WEB`), Mobile (`PLAT-MOBILE`), Desktop (`PLAT-DESKTOP`), and Gate-approved Smart TV targets (`PLAT-TV`) pass `S-004` verification suite.
Depends on slices: S-003
Tasks: `TASK-024`, `TASK-025`, `TASK-026`, `TASK-027`, `TASK-028`, `TASK-029`
Risk level: medium · Spikes: SPK-001, SPK-002

### S-004A: Admin Panel Operational Completion (`M2` Admin Focus, `CR-006`)
Milestone: M2 · Capability: CAP-002, CAP-003, CAP-005, CAP-006 · Stories: US-003, US-004, US-005, US-007, US-008
Acceptance tests: OpenAPI contract validation, backend PG/Redis integration tests, Admin unit/`axe-core`/Playwright tests, and live Docker/API/Admin E2E (`TASK-034`)
Demo: Live Admin Console (`http://localhost:3101`) operates end-to-end against real PostgreSQL + Redis + Fastify API (`:4000`) for Dashboard summaries, Title create/edit/territories/multi-kind upload/publish, Media Queue retry, Customer Profile/Device/Billing detail + Refund, RBAC role permission edit, Providers masked list/update, and Audit Logs.
Depends on slices: S-003
Tasks: `TASK-030`, `TASK-031`, `TASK-032`, `TASK-033`, `TASK-034`
Risk level: low · Spikes: —

### S-004B: Admin Panel Expansion — Administration, Analytics & Content Studio Depth (`CR-007`)
Milestone: M2 · Capability: CAP-002, CAP-003, CAP-004, CAP-005, CAP-006 · Stories: US-003, US-004, US-005, US-007, US-008
Acceptance tests: Drizzle migration apply/rollback test, OpenAPI contract checks, backend unit + PG/Redis integration tests, React client unit tests, Admin Vitest/`axe-core`/Playwright tests ordered 14 -> 1 -> 2, and live Docker/API/Admin E2E (`TASK-041`)
Demo: Admin Console implements Module 14 (Admin Users lifecycle & Security/Access Policies), Module 1 (Business & Streaming Analytics), and Module 2 (Series/Episode/Short/Audio hierarchy, Categories/Collections, Cast & Crew, Related Mappings, Asset Manager) verified end-to-end against live PG16/Redis7.
Depends on slices: S-004A
Tasks: `TASK-035`, `TASK-036`, `TASK-037`, `TASK-038`, `TASK-039`, `TASK-040`, `TASK-041`
Risk level: low · Spikes: —

### S-004C: Admin Panel 3-Level Workspace Layout & Design System Sync (`CR-009`–`CR-016`)
Milestone: M2 · Capability: CAP-001, CAP-002, CAP-003, CAP-005, CAP-006 · Stories: US-001, US-003, US-004, US-005, US-007, US-008
Acceptance tests: Admin Vitest/`axe-core`/Playwright specs (`TASK-042`, `TASK-045`, `TASK-046`, `TASK-048`, `TASK-051`, `TASK-053`, `TASK-055`), API auth flag unit tests (`TASK-047`), live Docker/API/Admin E2E (`TASK-043`, `TASK-049`, `TASK-054`, `TASK-056`), and shared token/UI kit sync + compact sizing (`TASK-044`, `TASK-050`, `TASK-052`)
Demo: Admin Console features rounded-outer unified zero-gap Level 2 Sidebar (`64px` collapsed) + Level 3 Sub-Sidebar, viewport-centered Level 1 pill Dock with zoom hover micro-interactions and button hints, direct `/dashboard` routing on sign-in, 6-box single-digit MFA OTP input, compact `60px` Header with inline title and icon `Sign out` button, `agapeinfosys`-inspired Editorial Crimson Dark schema (`CR-014`), compact non-navigation UI components (`CR-015`), and StreamIt-inspired `/dashboard` + `/content` DataTable/`Advanced Filter` drawer + dedicated `/content/[id]` tabbed edit workspace (`CR-016`).
Depends on slices: S-004B
Tasks: `TASK-042`, `TASK-043`, `TASK-044`, `TASK-045`, `TASK-046`, `TASK-047`, `TASK-048`, `TASK-049`, `TASK-050`, `TASK-051`, `TASK-052`, `TASK-053`, `TASK-054`, `TASK-055`, `TASK-056`
Risk level: low · Spikes: —

### S-004D: App Experience SDUI Module (`CR-017`, `ADR-010`)
Milestone: M2 · Capability: CAP-003, CAP-006 · Stories: US-004, US-005, US-008
Acceptance tests: Forward migration & OpenAPI checks (`TASK-057`), backend PG/Redis unit & integration (`TASK-058`), React SDK unit tests (`TASK-059`), Admin Vitest/`axe-core`/Playwright specs (`TASK-060`), and live Docker/API/Admin E2E (`TASK-061`)
Demo: Admin Console manages multi-page SDUI layouts (`/experience`), cross-client navigation & banners (`/experience/pages`), themes & scheduled popups (`/experience/appearance`), version history & rollback, and Web/Desktop/Mobile/TV previews verified live against PG16/Redis7.
Depends on slices: S-004C
Tasks: `TASK-057`, `TASK-058`, `TASK-059`, `TASK-060`, `TASK-061`
Risk level: low · Spikes: —

### S-004E: App Experience Builder Remodel (`CR-018`, `ADR-010`)
Milestone: M2 · Capability: CAP-003, CAP-006 · Stories: US-004, US-005, US-008
Acceptance tests: Forward migration & OpenAPI checks (`TASK-062`), backend PG/Redis unit & integration (`TASK-063`), React SDK unit tests (`TASK-064`), Admin Vitest/`axe-core`/Playwright specs (`TASK-065`), and live Docker/API/Admin E2E (`TASK-066`)
Demo: Remodeled App Experience studio with Elementor-style 3-pane Page Builder across 12 OTT widgets (`Mix`/`Movies`/`TV Shows`/`Videos`/`Live TV`), WordPress-style hierarchical Navigation & 3-Part Header Studio (`Logo`, `Navigation Tree`, `Actions`), Variable Footer Builder, and unified client bootstrap (`GET /api/v1/experience/bootstrap`).
Depends on slices: S-004D
Tasks: `TASK-062`, `TASK-063`, `TASK-064`, `TASK-065`, `TASK-066`
Risk level: low · Spikes: —

### S-004F: App Experience Pages Directory, Creation Modal & Studio Routing (`CR-019`, `ADR-010`)
Milestone: M2 · Capability: CAP-003, CAP-006 · Stories: US-004, US-008
Acceptance tests: OpenAPI checks (`TASK-067`), backend PG/Redis unit & integration (`TASK-068`), React SDK unit tests (`TASK-069`), Admin Vitest/`axe-core`/Playwright specs (`TASK-070`), and live Docker/API/Admin E2E (`TASK-071`)
Demo: `App Experience > Page Builder > Pages` (`/experience`) lists default & custom pages in toggleable Grid/List view with search, filters, sort, `+ New Page` creation modal (name, slug, thumbnail, description, platform, starter hero), Edit & Delete controls, opening the 3-Pane Widget Studio (`/experience/studio`) on create or edit.
Depends on slices: S-004E
Tasks: `TASK-067`, `TASK-068`, `TASK-069`, `TASK-070`, `TASK-071`, `TASK-072`
Risk level: low · Spikes: —

### S-005..S-008 (Rolling Wave)
- **S-005 (M3):** Live streaming channels, events, EPG, and catch-up (OTT-15).
- **S-006 (M3):** AVOD/HVOD monetization, recommendations, notifications, and BI reporting (OTT-16..19).
- **S-008 (M3 follow-on):** Native Flutter Mobile rendering of Admin-authored App Experience bootstrap data (CR-020, ADR-010); TASK-073..TASK-076.
- **S-007 (M4):** Security/compliance audit, concurrency load tests, DR restore drill, and production rollout (OTT-20).

### S-008: Mobile App Experience Native Rendering (CR-020, ADR-010)
Milestone: M3 · Capability: CAP-006 · Stories: US-008
Acceptance tests: Flutter DTO/API unit tests, all 12 native widget renderer tests, Mobile route/navigation/appearance/accessibility tests, and Admin-published Mobile bootstrap integration verification.
Demo: Publish a Mobile-targeted or all-platform App Experience page in Admin; open the Flutter Mobile app and confirm the same pageSlug, section order, widget types, and content are rendered using native Mobile layout and design tokens.
Depends on slices: S-004E and the completed TASK-071 Admin publication/bootstrap flow; does not depend on independent Admin compaction TASK-072.
Tasks: TASK-073, TASK-074, TASK-075, TASK-076
Risk level: medium · Spikes: —

> M3 execution ordering: S-008 is a Mobile Experience integration prerequisite/follow-on and may be scheduled independently from the S-005 live-streaming and S-006 monetization/discovery feature chains.

### S-009: Desktop App Experience Native Rendering & Shell Redesign (CR-022, ADR-010)
Milestone: M3 · Capability: CAP-006 · Stories: US-008
Acceptance tests: Desktop Flutter analyze + widget tests (TASK-077) and native Windows debug build check.
Demo: Open the Flutter Desktop app against the published bootstrap endpoint (platform=desktop); sign in, see the custom rounded shell with the Admin-driven three-area header, navigate Admin-authored or built-in Mix/Movies/TV Shows/Videos/Shorts/Live TV/Genres/Dramas pages, and render all 12 App Experience widget types natively while preserving playback/resume flows.
Depends on slices: S-008 and S-003/S-004 Desktop foundation; does not depend on proposed CR-021.
Tasks: TASK-077
