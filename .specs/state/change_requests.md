## CR-NNN: [Title]
Status: proposed | approved | rejected | applied
Class: bug | technical | scope | plan
Proposed by: [role/session]   Date: YYYY-MM-DD   Raised from: [TASK-NNN | phase | human]
Change: [Exact change to the exact file/section]
Why: [Reason]
Impact analysis:
  Requirements/stories: [IDs]
  Slices and tasks: [IDs â€” in flight / not started / done]
  Contracts and ADRs: [files, ADR IDs]
  Tests: [affected]
  Effort / schedule / risk: [estimate with confidence]
Options: [A, B, C with trade-offs]
Recommended: [option]
Decision: [approver, date, chosen option, conditions]
Outcome: [PR link; new baseline version if any; messages sent (CONTRACT_CHANGE_APPLIED)]
```

---

## Open change requests

*(none)*

## CR-005: Detail M2 (`S-004` Platform Completion) rolling-wave tasks at M1 exit
Status: approved
Class: plan
Proposed by: orchestrator/ag-20261213   Date: 2026-12-13   Raised from: M1 exit
Change: Update `state/current_state.md`, `execution/milestones.md`, `execution/sprint_plan.md`, `execution/tasks.md` (`TASK-024`â€“`TASK-029`), `execution/dependency_graph.md`, `state/known_issues.md` (close `ISSUE-001`), and `state/traceability.md` to mark `M0`/`M1` complete and detail rolling-wave `M2` (`S-004`) tasks per `execution/milestones.md`.
Why: All `M0`â€“`M1` tasks (`TASK-001`â€“`TASK-023`) are complete with verified evidence in `.specs/state/completed/`; `execution/milestones.md` schedules `S-004` rolling-wave detailing at M1 exit.
Impact analysis:
  Requirements/stories: CAP-006, CAP-007, CAP-011, US-002, US-003, US-005, US-006, US-007, US-008 (zero contract or requirement additions)
  Slices and tasks: S-000..S-003 (`TASK-001`â€“`TASK-023` done); adds `S-004` (`TASK-024`â€“`TASK-029`)
  Contracts and ADRs: none (`module_map.md` boundaries and `ADR-005`â€“`008` preserved)
  Tests: Adds M2 platform hardening and `TASK-029` cross-platform E2E suite
  Effort / schedule / risk: ~37â€“49 active hrs across 5 parallel client lanes; `TASK-028` (`PLAT-TV`) carries high external SDK/target risk pending `M2-TV-TARGETS`
Options: A (detail `S-004` tasks now and surface `M2-TV-TARGETS` / `M2-PROVIDERS` as explicit open decisions) | B (leave M2 at slice level until TV targets & cloud vendors are finalized)
Recommended: A
Decision: Human project owner (`proceed`, 2026-12-13), Option A approved; sync M1 completion ledgers and detail `S-004` rolling-wave tasks (`TASK-024`â€“`TASK-027` ready to claim; `TASK-028` gated on `M2-TV-TARGETS`).
Outcome: Applied on `main`; `specs.sh check --strict` and `specs.sh status --write` refreshed (`baseline/v3` tag optional at human discretion).

## CR-006: Complete Admin Panel operational contracts, backend endpoints, and live verification (`TASK-030`â€“`TASK-034`)
Status: applied
Class: technical
Proposed by: orchestrator/ag-20261213   Date: 2026-12-13   Raised from: human `/goal` Admin Panel focus
Change: Document existing `POST /api/v1/admin/titles/:id/territories` and add module-isolated Admin operational endpoints (`GET /api/v1/admin/providers`, `GET /api/v1/admin/users/:id`, `GET /api/v1/admin/users/:id/billing`, `GET /api/v1/admin/commerce/summary`, `GET /api/v1/admin/jobs`, `POST /api/v1/admin/jobs/:id/retry`, `GET /api/v1/admin/titles/summary`) to `contracts/api_contracts.md`, `contracts/ui_contracts.md` (`/jobs`), `packages/shared/api_contracts/openapi.json`, and add `TASK-030`â€“`TASK-034` to `execution/tasks.md` and `execution/dependency_graph.md`.
Why: User directed via `/goal` to focus exclusively on completing Admin Panel workflows (`PLAT-ADMIN` depth: metadata edit, territory rights, multi-kind asset uploads, media processing queue/retry, customer billing/profile/device detail, RBAC role permission edit, live provider listing, dashboard summaries, and live Docker/Fastify/Next.js browser verification).
Impact analysis:
  Requirements/stories: CAP-002, CAP-003, CAP-005, CAP-006, US-003, US-004, US-005, US-007, US-008
  Slices and tasks: Adds `S-004A` Admin Panel Completion (`TASK-030`â€“`TASK-034`) alongside paused `TASK-025`â€“`TASK-028`
  Contracts and ADRs: `contracts/api_contracts.md`, `contracts/ui_contracts.md`, `packages/shared/api_contracts/openapi.json` (zero database DDL changes; respects `module_map.md` & `ADR-001`â€“`009`)
  Tests: Contract validation, backend unit + PG/Redis integration tests, React API client unit tests, Admin unit/Playwright/`axe-core` tests, and live-stack Playwright E2E
  Effort / schedule / risk: ~16â€“22 active hrs across 5 sequential tasks (`TASK-030`â†’`TASK-034`), low risk
Options: A (add module-scoped admin operational endpoints + React client + full Admin Panel UI + live-stack verification) | B (keep Admin Panel on M1/M2 stub endpoints only)
Recommended: A
Decision: Human project owner (`/goal` Admin Panel focus, 2026-12-13), Option A approved.
Outcome: Applied & merged (`6f380fc`); `TASK-030`â€“`TASK-034` verified and complete.

## CR-007: Expand Admin Panel Modules 14 (Administration), 1 (Dashboard Analytics), and 2 (Content Studio Depth) (`TASK-035`â€“`TASK-041`)
Status: approved
Class: scope
Proposed by: orchestrator/ag-20261213   Date: 2026-12-13   Raised from: human `/goal From Admin Panel Features. Complete the features in order - 14, 1, 2`
Change: Add forward Drizzle migration `20261213110000_admin_modules_14_1_2.sql` (`security_policies` table + `titles.genres`, `titles.cast_crew`, `titles.related_title_ids` columns), add module-isolated endpoints & OpenAPI contracts for Admin Users (`/api/v1/admin/admins*`), Security Policies (`/api/v1/admin/security/policy`), Business & Streaming Analytics (`/api/v1/admin/analytics/{business,streaming}`), Extended Titles (`audio` type, hierarchy, taxonomy/cast/related), Collections (`/api/v1/admin/collections*`), and Title Assets listing (`/api/v1/admin/titles/:id/assets`), extend React models/client, implement Admin UI strictly in order **14 â†’ 1 â†’ 2** (`/settings/admins`, `/settings/security`, `/dashboard` analytics, `/content` hierarchy/collections/assets), and run live-stack E2E (`TASK-041`).
Why: User explicitly directed `/goal` completion of Admin Panel proposed features in exact sequence **14 (Administration) â†’ 1 (Dashboard) â†’ 2 (Content Studio)** while keeping Consumer M2 (`TASK-025`â€“`TASK-029`) paused.
Impact analysis:
  Requirements/stories: CAP-002, CAP-003, CAP-004, CAP-005, CAP-006, US-003, US-004, US-005, US-007, US-008
  Slices and tasks: Adds `S-004B` (`TASK-035`â€“`TASK-041`) with ordered UI dependency chain (`TASK-038` Module 14 â†’ `TASK-039` Module 1 â†’ `TASK-040` Module 2 â†’ `TASK-041` Live E2E)
  Contracts and ADRs: `contracts/database_schema.md`, `contracts/api_contracts.md`, `contracts/ui_contracts.md`, `packages/shared/api_contracts/openapi.json` (forward Drizzle migration only; preserves baseline `20261212040000_baseline.sql` and `module_map.md` isolation)
  Tests: Migration apply/rollback integration test, module unit & PG/Redis integration suites, React API client tests, Admin Vitest/`axe-core`/Playwright specs per module, and zero-mock live Docker/Fastify/Admin E2E
  Effort / schedule / risk: ~22â€“30 active hrs across 7 sequential tasks (`TASK-035`â€“`TASK-041`), low risk
Options: A (forward Drizzle migration + module-isolated API + React SDK + sequential UI 14â†’1â†’2 + live E2E) | B (keep M3/M4 Admin features deferred until Consumer M2 finishes)
Recommended: A
Decision: Human project owner (`/goal From Admin Panel Features. Complete the features in order - 14, 1, 2`, 2026-12-13), Option A approved.
Outcome: Approved on `main`; executing `TASK-035`â€“`TASK-041` sequentially with `"Merge always"`.

## CR-008: Adopt Unified SDUI Architecture (`ADR-010`) and Focus on Admin UI Design & Layout
Status: approved
Class: technical
Proposed by: orchestrator/ag-20261213   Date: 2026-12-13   Raised from: human architecture direction (`SDUI Option 1 + Option 2`, Admin UI focus)
Change: Record `ADR-010` (`state/decisions_log.md`) and update `architecture/system_design.md`, `contracts/ui_contracts.md`, `contracts/design_system.md`, and `state/current_state.md` so all Admin-built content pages and layouts use a unified typed Server-Driven UI schema (`ExperiencePageSchema` â€” typed Hero, Section Rails, Promo Blocks, Page Slugs, and Navigation Menu items rendered natively by React Web and Flutter Mobile/Desktop/TV). Explicitly prioritize **Admin UI design and layout** now while deferring Consumer Client UI development (`TASK-025`â€“`TASK-029` and client SDUI renderers) until Admin UI design is finalized.
Why: Prevents client-vs-Admin layout drift and avoids unrenderable freeform HTML inside Flutter Desktop/Mobile while keeping Admin `/experience` the authoritative visual page & navigation designer across all client surfaces.
Impact analysis:
  Requirements/stories: CAP-003, CAP-006, US-004, US-005, US-008
  Slices and tasks: `S-004` (`TASK-025`â€“`TASK-029` remain paused); sets architectural contract for upcoming Admin UI Design & Layout tasks
  Contracts and ADRs: `state/decisions_log.md` (`ADR-010`), `architecture/system_design.md`, `contracts/ui_contracts.md`, `contracts/design_system.md`, `state/current_state.md`
  Tests: `specs.sh check --strict`
  Effort / schedule / risk: Spec update immediate; separates Admin Console UX/SDUI authoring from downstream Client UI rollout (`low risk`)
Options: A (Unified typed SDUI Sections + Multi-Page/Nav Builder `ADR-010`, Admin UI design first) | B (Freeform HTML/CSS WYSIWYG builder with WebViews in Flutter)
Recommended: A
Decision: Human project owner (`"Looks great, update the Recommended Path in our specs. we will deal with Client UI development later. lets focus on Admin UI design and layout for now."`, 2026-12-13), Option A approved.
Outcome: Applied on `main`.

## CR-009: Admin Panel 3-Level Workspace Navigation & Layout Redesign (`S-004C`: `TASK-042`â€“`TASK-043`)
Status: approved
Class: technical
Proposed by: orchestrator/ag-20261213   Date: 2026-12-13   Raised from: human Design Preference (Admin Panel Layout & Design)
Change: Add `S-004C` (`TASK-042` Admin Console 3-level shell & visual redesign in `applications/web/admin/**`; `TASK-043` live Admin E2E update in `e2e/tests/admin-live.spec.ts`) and update `contracts/design_system.md` with the user-specified 3-level workspace shell: (1) middle-bottom rounded **Dock** for Level 1 modules (icon-only inactive, icon + label active, circular hover highlight), (2) full-height full-rounded collapsible left **Sidebar** for Level 2 items whose **Logo acts as collapse toggle** (icon-only collapsed, logo + name expanded), (3) rounded **Sub-Sidebar** for Level 3 items with a **close (`Ã—`) button** (+ header reopen control), and (4) rounded top **Header** starting strictly **after the Sidebar** with breadcrumb path (`L1 â€º L2 â€º L3`), contextual action buttons, notifications, and operator profile menu.
Why: User specified a dedicated 3-level Dock + Sidebar + Sub-Sidebar + floating Header layout and modern visual system for the Admin Console prior to downstream Consumer Client UI work.
Impact analysis:
  Requirements/stories: CAP-002, CAP-003, CAP-005, CAP-006, US-003, US-004, US-005, US-007, US-008
  Slices and tasks: Adds `S-004C` (`TASK-042` â†’ `TASK-043`); updates Admin navigation specs & Playwright selectors without changing backend contracts
  Contracts and ADRs: `contracts/design_system.md`, `execution/milestones.md`, `execution/tasks.md`, `execution/dependency_graph.md`, `state/traceability.md`
  Tests: Admin Vitest + `axe-core` + Playwright suites + live-stack `e2e/tests/admin-live.spec.ts`
  Effort / schedule / risk: ~6â€“10 active hrs across 2 sequential tasks (`TASK-042` â†’ `TASK-043`), low risk
Options: A (implement full 3-level Dock/Sidebar/Sub-Sidebar/Header shell + visual polish across all Admin routes + `/roadmap` view for planned modules) | B (keep flat top header bar)
Recommended: A
Decision: Human project owner (`"Lets work on the Admin Panel Layout and Design now"`, 2026-12-13), Option A approved.
Outcome: Approved on `main`; ready to claim `TASK-042`.

## CR-010: Adopt `design-evidence/design-schema` Visual Token System in `contracts/design_system.md` & Queue Shared Package Sync (`TASK-044`)
Status: approved
Class: technical
Proposed by: orchestrator/ag-20261213-1712   Date: 2026-12-13   Raised from: human request (`read the design schema on D:\PROJECTS\TongdonTV\design-evidence\design-schema and update the specs design schema so we can use the desing system`)
Change: Update `contracts/design_system.md` and `foundation/research.md` to adopt the clean-room `Midnight Command Center, Coral Pulse` visual token schema from `design-evidence/design-schema/` (`#040506` void-black canvas, `#07080a` ink card, `#111214` obsidian recessed, `#1b1c1e` graphite badge [correcting `#1b1c1` typo], `#452324` ember-hush accent tint, `#363739` edge border, `#e6e6e6`/`#454647` Mist/Iron neutral CTA, `#ff6363` coral-pulse rationed accent, `#56c2ff`/`#59d499` info/success, Inter + GeistMono type scale, 8px base spacing, keyboard-key inset shadow stack `--shadow-subtle-3`, edge-highlight `--shadow-subtle-2`, `blur(48px)` glass bar/dock, and `WCAG 2.2 AA` contrast guardrails restricting `#6a6b6c` to large/decorative metadata and using `#9c9c9d`/`#8c8d8e` for readable text) while preserving `CR-008`/`CR-009`/`ADR-010` Admin 3-level layout & SDUI contracts and `DR-006` clean-room IP isolation. Add `TASK-044` to `S-004C` (`execution/tasks.md`, `execution/milestones.md`, `execution/dependency_graph.md`, `state/traceability.md`) to synchronize `packages/shared/design_tokens`, `packages/react/design_system`, and `packages/flutter/design_system` without blocking the active `TASK-042` Admin Console redesign.
Why: Aligns the TongdonTV design system specification with the user's updated `design-evidence/design-schema/` artifacts so `TASK-042` and downstream React/Flutter packages can implement the unified visual system cleanly without violating `DR-006` or `NFR-A11Y-001`.
Impact analysis:
  Requirements/stories: CAP-001, CAP-006, US-001, US-008, DR-006, NFR-A11Y-001, NFR-A11Y-002
  Slices and tasks: `TASK-042` (claimed; consumes updated `contracts/design_system.md` tokens inside `applications/web/admin/**`); adds `TASK-044` (independent in `S-004C`, depends on `TASK-007, TASK-009, TASK-011, TASK-041`) to sync shared packages prior to resuming paused consumer `M2` tasks `TASK-025`â€“`TASK-029`
  Contracts and ADRs: `contracts/design_system.md`, `foundation/research.md`, `execution/milestones.md`, `execution/tasks.md`, `execution/dependency_graph.md`, `state/traceability.md` (zero backend/API/DB contract changes)
  Tests: `specs.sh check --strict`; `TASK-044` will update `packages/shared/design_tokens/test/design-tokens.test.mjs`, `packages/react/design_system` (`axe-core`), and `packages/flutter/design_system` tests
  Effort / schedule / risk: Spec update immediate; `TASK-044` ~3â€“5h (low risk; backward-compatible legacy `--td-*` aliases or coordinated package test updates prevent consumer breakage)
Options: A (update `contracts/design_system.md` clean-room + queue `TASK-044` for shared packages without blocking `TASK-042`) | B (block `TASK-042` and force package edits directly into `TASK-042` scope)
Recommended: A
Decision: Human project owner (`2026-12-13`), Option A approved per explicit instruction to update the specs design schema so the design system can be used.
Outcome: Applied to `.specs/` on `main`; `TASK-044` completed and merged (`4c6d701`).

## CR-011: Apply `CR-010` Midnight Cockpit Design Schema to Admin Console (`TASK-045`)
Status: approved
Class: technical
Proposed by: orchestrator/ag-20261213-1840   Date: 2026-12-13   Raised from: human request (`i don't see any changes on the admin panel with the udpated design schema`)
Change: Add `TASK-045` to `S-004C` (`execution/tasks.md`, `execution/milestones.md`, `execution/dependency_graph.md`, `state/traceability.md`) scoped to `applications/web/admin/**` to migrate `applications/web/admin/src/app/globals.css` and `applications/web/admin/src/components/admin-icons.tsx` off the pre-`CR-010` navy/teal/gold variables (`#0a0e16`, `#131a26`, `#63d3c1`, `#f5c518`) onto the canonical `CR-010` Midnight Cockpit / Coral Pulse tokens from `@tongdontv/design-tokens/css` (`#040506` void-black canvas, `#07080a` ink surfaces, `#111214` obsidian recessed wells, `#1b1c1e` graphite badges, `#363739` hairline borders, `#e6e6e6`/`#454647` Mist/Iron neutral primary actions, `#ff6363` coral-pulse rationed brand mark/indicators, `--shadow-subtle-3` key-shadow cards, `blur(48px)` glass dock, and `Inter` + `GeistMono` typography).
Why: `TASK-042` landed before `CR-010`/`TASK-044` and `TASK-044` excluded `applications/**`, leaving the Admin Console rendering its local navy/teal/gold `:root` overrides instead of the updated `CR-010` design system.
Impact analysis:
  Requirements/stories: CAP-001, CAP-002, CAP-003, CAP-005, CAP-006, US-003, US-004, US-005, US-007, US-008, DR-006, NFR-A11Y-001
  Slices and tasks: Adds `TASK-045` to `S-004C` (depends on `TASK-042`, `TASK-044`; preserves `CR-009` 3-level layout geometry and `TASK-043` live E2E selectors)
  Contracts and ADRs: `execution/milestones.md`, `execution/tasks.md`, `execution/dependency_graph.md`, `state/traceability.md` (zero backend/API/DB/contract changes)
  Tests: Failing-first Vitest theme token checks (`admin-cr010-theme.test.tsx`), full `@tongdontv/admin` Vitest/`axe-core`, `typecheck`, `lint`, `build`, and Playwright `test:e2e`
  Effort / schedule / risk: ~1.5â€“2.5h, low risk
Options: A (add `TASK-045` scoped to `applications/web/admin/**` to adopt `CR-010` tokens while preserving `CR-009` geometry) | B (defer Admin styling update until M2 Consumer tasks resume)
Recommended: A
Decision: Human project owner (`2026-12-13`), Option A approved per direct feedback that the Admin Panel does not yet reflect the updated design schema.
Outcome: Approved on `main`; `TASK-045` merged (`c4dbe8e`).

## CR-012: Adopt StreamIt-Inspired Dashboard & Content Studio Layouts with `CR-010` Design Schema Primitives (`TASK-046`)
Status: approved
Class: technical
Proposed by: orchestrator/ag-20261213-2145   Date: 2026-12-13   Raised from: human review (`- Leave the Navigation shell but adopt the best parts of the layout; - approved the take aways and streamit UI; - the design schema that is in the specs i don't still find it implement.`)
Change: Add `TASK-046` to `S-004C` (`execution/tasks.md`, `execution/milestones.md`, `execution/dependency_graph.md`, `state/traceability.md`) scoped to `applications/web/admin/**` to redesign `/dashboard` and `/content` (plus shared Admin visual primitives & chart components) using the StreamIt-inspired OTT layout takeaways (equal-height 8-col KPI sparkline grid + 4-col breakdown donut card, multi-chart Business/Streaming analytics, zero-overflow summary tables, and Content Studio action/filter toolbar + structured media catalog rows) built strictly with `CR-010` design-schema primitives (`td-card` key-shadow `#07080a` cards, `CircularIconContainer`, `BadgeTag`, `FooterMetaStrip`, `Mist`/`Iron` neutral primary CTAs, rationed `Coral Pulse` `#ff6363` accents, `#56c2ff` / `#59d499` / `#fbbf24` / `#9c9c9d` AA-safe chart ramp, and `Inter` + `GeistMono` hierarchy), while leaving the `CR-009` 3-level Navigation Shell (`Dock`, `Sidebar`, `Sub-Sidebar`, `Header`) intact.
Why: Although `globals.css` bound `CR-010` color tokens (`TASK-045`), `/dashboard` and `/content` still rendered plain unstyled `<dl>`/`<ul>` HTML blocks and flat button stacks without KPI sparklines, visual charts, `CircularIconContainer`, `BadgeTag`, `FooterMetaStrip`, or StreamIt's OTT layout density.
Impact analysis:
  Requirements/stories: CAP-001, CAP-002, CAP-003, CAP-005, CAP-006, US-003, US-004, US-005, US-007, US-008, DR-006, NFR-A11Y-001
  Slices and tasks: Adds `TASK-046` to `S-004C` (depends on `TASK-045`; preserves `CR-009` shell and all `CR-006`/`CR-007` E2E selectors)
  Contracts and ADRs: `execution/milestones.md`, `execution/tasks.md`, `execution/dependency_graph.md`, `state/traceability.md` (zero backend/API/DB/contract changes)
  Tests: Failing-first Vitest specs (`admin-cr012-layout.test.tsx`), full `@tongdontv/admin` Vitest (`axe-core` `0` violations), `typecheck`, `lint`, `build`, and Playwright `test:e2e`
  Effort / schedule / risk: ~3â€“4h, low risk
Options: A (add `TASK-046` in `applications/web/admin/**` adopting StreamIt OTT layout takeaways + `CR-010` primitives while preserving `CR-009` shell and existing selectors) | B (keep plain `<dl>`/`<ul>` dashboard & content layouts)
Recommended: A
Decision: Human project owner (`2026-12-13`), Option A approved (`Leave the Navigation shell but adopt the best parts of the layout` + `approved the take aways and streamit UI`).
Outcome: Approved on `main`; `TASK-046` completed and merged (`c61d474`).

## CR-013: Admin Shell Unified Sidebar/Sub-Sidebar, Smooth Animations, Centered Dock & Temporary MFA Disable (`TASK-047`â€“`TASK-049`)
Status: approved
Class: technical
Proposed by: orchestrator/ag-20261213-2340   Date: 2026-12-13   Raised from: human review (`- remove space between the main sidebar and the sub sidebar. they are being separated by they should be like one; - apply smooth animations to state changes; - disable MFA for now; - the Dock should always remain at the center of the screen even if the sidebar changes`)
Change:
1. Temporarily disable mandatory Admin TOTP MFA enforcement by default (`ADMIN_MFA_REQUIRED=false` in Fastify Identity service + `NEXT_PUBLIC_ADMIN_MFA_REQUIRED=false` in Admin Console, re-enableable via environment flags before `G4 Release`) so Admin operators sign in directly with email + password (`TASK-047` backend `applications/backend/api/**`, `TASK-048` Admin login/shell/dashboard, `TASK-049` live E2E). Existing TOTP challenge/verify endpoints and `ADMIN_MFA_REQUIRED=true` unit coverage remain intact.
2. Merge the visual gap between the Level 2 Main Sidebar (`.admin-sidebar`) and Level 3 Sub-Sidebar (`.admin-subsidebar`) in `applications/web/admin` (`column-gap: 0`, flush adjoining seam & shared surface radius when open) so both rails appear as one unified Midnight Cockpit split container while preserving DOM hierarchy.
3. Anchor `.admin-dock` permanently to viewport horizontal center (`position: fixed; left: 50%; transform: translateX(-50%); bottom: 16px;`) regardless of Main Sidebar collapse or Sub-Sidebar open/close state, with bottom scroll clearance on workspace views.
4. Apply smooth `cubic-bezier(0.22, 1, 0.36, 1)` CSS transitions and entrance animations across Sidebar collapse/expand, Sub-Sidebar open/close, Dock pill/label expansion, popovers, quick-jump, cards, and active selection states, while respecting `@media (prefers-reduced-motion: reduce)` (`0ms`).
Why: Directly addresses user UX feedback from reviewing the live Admin Console (`http://127.0.0.1:3101`) regarding sidebar cohesion, floating dock centering, smooth motion, and frictionless local operator sign-in during Admin UI iteration.
Impact analysis:
  Requirements/stories: CAP-001, CAP-002, CAP-006, US-001, US-003 (temporarily suspended per CR-013 until re-enabled), NFR-SEC-003 (temporarily relaxed behind `ADMIN_MFA_REQUIRED=false` until G4), NFR-A11Y-001
  Slices and tasks: Adds `TASK-047` (`applications/backend/api/**`), `TASK-048` (`applications/web/admin/**`), and `TASK-049` (`e2e/tests/admin-live.spec.ts`) to `S-004C`
  Contracts and ADRs: `architecture/security_model.md`, `domain/nfr.md`, `contracts/design_system.md`, `execution/milestones.md`, `execution/tasks.md`, `execution/dependency_graph.md`, `state/traceability.md`, `state/current_state.md` (no OpenAPI wire schema changes; `LoginResponse` already supports `mfaRequired: false` + `tokens`)
  Tests: Failing-first API unit/RBAC tests (`identity.test.ts` testing default MFA-off + explicit `mfaRequired: true` mode), failing-first Admin shell/theme/motion/centering Vitest (`0` `axe-core` violations) & Playwright geometry tests (`admin-cr009-shell.spec.ts`), updated Admin & live E2E specs
  Effort / schedule / risk: ~3â€“4h across 3 sequential tasks, low risk (MFA toggleable back on cleanly via env flags)
Options: A (add `TASK-047`â€“`TASK-049` with env-flagged MFA disablement + unified twin sidebar + viewport-centered dock + reduced-motion-safe animations) | B (delete MFA backend code permanently)
Recommended: A
Decision: Human project owner (`2026-12-13`, `"remove space between the main sidebar and the sub sidebar... apply smooth animations to state changes; disable MFA for now; the Dock should always remain at the center of the screen even if the sidebar changes"`), Option A approved.
Outcome: Approved on `main`; queued as `TASK-047` -> `TASK-048` -> `TASK-049`.

## CR-014: Adopt `agapeinfosys` Editorial Crimson Dark Design Schema Across Shared Tokens, UI Kits & Admin Console (`TASK-050`â€“`TASK-051`)
Status: approved
Class: technical
Proposed by: orchestrator/ag-20261214-0115   Date: 2026-12-14   Raised from: human direction (`i change my mind, lets adopt the design schema from D:\PROJECTS\agapeinfosys`)
Change:
1. Update `contracts/design_system.md` to replace the `CR-010` Midnight Cockpit (`#040506` / `#ff6363` / `Inter` / `GeistMono` / `16px`â€“`20px` rounded cards) schema with the clean-room `D:\PROJECTS\agapeinfosys` Editorial Crimson Dark design schema (`#0c0c0c` Ink, `#141414` Surface, `#2c2c2c` Box, `#383838` Line `1px` borders, `#828282` Muted, `#d8d8d8` Body, `#ffffff` Headline, `#d90429` Crimson Accent, `rgba(217, 4, 41, 0.14)` Accent Soft, `#ffffff` On-Accent, `#ff4d63` AA-safe crimson text, plus `html.light` token overrides; `Akshar` display + `Roboto` body typography; `0px` sharp architectural geometry across cards/inputs/buttons/tags/sidebars/header; `9999px` pill reserved for the screen-centered bottom Dock and circular icon containers).
2. Add `TASK-050` (`packages/shared/design_tokens/**`, `packages/react/design_system/**`, `packages/flutter/design_system/**`) and `TASK-051` (`applications/web/admin/**`) to `S-004C` while keeping all `CR-009`/`CR-012`/`CR-013` Admin interactions intact (zero-gap Sidebar+Sub-Sidebar seam, screen-centered bottom Dock, smooth `cubic-bezier(0.22, 1, 0.36, 1)` animations + reduced-motion fallback, password-only Admin login).
Why: User explicitly pivoted the visual design schema to match `D:\PROJECTS\agapeinfosys`.
Impact analysis:
  Requirements/stories: CAP-001, CAP-006, US-001, US-008, DR-006, NFR-A11Y-001, NFR-A11Y-002
  Slices and tasks: Adds `TASK-050` (depends on `TASK-044`) -> `TASK-051` (depends on `TASK-048`, `TASK-050`) in `S-004C`
  Contracts and ADRs: `contracts/design_system.md`, `execution/milestones.md`, `execution/tasks.md`, `execution/dependency_graph.md`, `state/traceability.md`, `state/current_state.md`
  Tests: Failing-first design-tokens, React `axe-core`, Flutter `design_system_test`, Admin theme/layout/a11y tests (`admin-cr010-theme.test.tsx`, `admin-cr009-shell.*`), and full Playwright + `scan:cleanroom` checks
  Effort / schedule / risk: ~2â€“3h across 2 sequential tasks, low risk (clean-room tokens only; zero third-party brand assets or strings)
Options: A (update `contracts/design_system.md` cleanly and implement across shared packages `TASK-050` then Admin Console `TASK-051`) | B (override Admin CSS locally without updating shared packages)
Recommended: A
Decision: Human project owner (`2026-12-14`, `"i change my mind, lets adopt the design schema from D:\PROJECTS\agapeinfosys"`), Option A approved.
Outcome: Approved on `main`; queued as `TASK-050` -> `TASK-051`.

## CR-015: Admin UX Polish â€” Direct Dashboard Redirect, 6-Box MFA OTP, Hover Zoom, Button Hints, Compact Components, Rounded Sidebars & Compact Header (`TASK-052`â€“`TASK-054`)
Status: approved
Class: technical
Proposed by: orchestrator/ag-20261214-0205   Date: 2026-12-14   Raised from: human review (`- When signing in it must route directly to the Dashboard; - MFA authentication input needs to be design in a way that 1 digit for 1 box each of 6 digits; - When hovering items/button, it elevates to the top, instead make it zoom abit or enlarge.; - implement Hints while hovering on a button items.; - compact the collapsed sidebar by decreasing the width 20%; - compact the header by decreating the height 20%; - remove "Sub menu" buttton from headder; - minimize size of UI components throught out the project a little bit, they are too large. ignore the navigation items; - use icon buttons for "sign out"; - remove first row for all screens that has the Titile of the Page; - keep the previous sidebar layout desing about the rounded corner`)
Change:
1. Shared React UI Kit (`TASK-052`, `packages/react/design_system/**`): slightly minimize non-navigation UI component sizing (`.td-btn` `min-height: 36px; padding: 6px 12px; font-size: 13px;`, `.td-input` `min-height: 36px; padding: 6px 10px; font-size: 14px;`, `.td-card` `padding: 16px;`, `.td-icon-circle` `padding: 10px;`, `.td-badge` `padding: 2px 6px; font-size: 11px;`) while preserving WCAG AA contrast and `0` `axe-core` violations.
2. Admin Console (`TASK-053`, `applications/web/admin/**`):
   - Direct `router.push("/dashboard")` navigation immediately after sign-in (password or MFA).
   - 6-box single-digit MFA OTP input (`MfaOtpInput`, 1 digit per box, paste/backspace/arrows) when MFA is shown.
   - Zoom/enlarge hover micro-interactions (`scale(1.015)`â€“`scale(1.1)`) instead of upward translation (`translateY(-2px)`), respecting `prefers-reduced-motion`.
   - Crisp CSS hover/focus hints (`[data-hint]` / `[data-tooltip]`) on shell buttons, Dock items (`overflow: visible`), and action controls.
   - Restore rounded outer corner geometry (`20px`) on `.admin-sidebar` & `.admin-subsidebar` (`top: 16px; height: calc(100vh - 32px);` with flush `0px` seam between them) and rounded `.admin-header` while retaining `CR-014` `#0c0c0c`/`#141414`/`#383838`/`#d90429` palette & `Akshar`/`Roboto` typography.
   - Decrease collapsed Sidebar width by 20% (`80px` -> `64px`) and Header height by 20% (`76px` -> `60px`).
   - Remove the `"Sub-Menu"` reopen button from Header (Level 2 sidebar / Dock clicks still reopen Sub-Sidebar).
   - Replace `"Sign out"` text button with an icon button (`SignOutIcon`, `aria-label="Sign out"`, hover hint `"Sign out"`).
   - Remove `.admin-page-heading` top row inside `<main>` on all screens and place `<h1 className="admin-header-title">{title}</h1>` inline in the compact Header alongside breadcrumbs.
   - Compact non-navigation Admin UI components (sections, KPI cards, hero banner, media rows, tables, inputs) while keeping navigation item sizing unchanged.
3. Live Stack E2E (`TASK-054`, `e2e/tests/admin-live.spec.ts`): verify direct `/dashboard` arrival on sign-in against live Fastify/PG/Redis.
Why: Aligns Admin shell ergonomics, density, rounded sidebar silhouette, sign-in routing, and OTP input UX with direct human review.
Impact analysis:
  Requirements/stories: CAP-001, CAP-002, CAP-006, US-001, US-003, NFR-A11Y-001
  Slices and tasks: `TASK-052` (Shared React UI Kit), `TASK-053` (Admin Console), `TASK-054` (Live E2E) in `S-004C`
  Contracts and ADRs: `contracts/design_system.md`, `execution/milestones.md`, `execution/tasks.md`, `execution/dependency_graph.md`, `state/traceability.md`, `coordination/task_board.md`, `state/current_state.md`
  Tests: Failing-first design system, auth/OTP, shell/zoom/hint/sidebar/header unit + `axe-core` tests and updated Playwright + live E2E specs
  Effort / schedule / risk: ~2â€“3h across 3 sequential tasks, low risk
Options: A (update shared React UI kit sizing `TASK-052`, Admin Console `TASK-053`, and live E2E `TASK-054`) | B (patch only Admin locally)
Recommended: A
Decision: Human project owner (`2026-12-14`), Option A approved.
Outcome: Applied on `main`; completed as `TASK-052` -> `TASK-053` -> `TASK-054`.

## CR-016: StreamIt-Inspired Content Library Filter Toolbar, Media DataTable & Dedicated `/content/[id]` Edit Page (`TASK-055`â€“`TASK-056`)
Status: approved
Class: technical
Proposed by: orchestrator/ag-20261214-0625   Date: 2026-12-14   Raised from: human review (`The Content Studio > Content Library Filter is so messed up, adopt the streamit layout of how medias are listed and a new page for each media editing is proposed.`)
Change:
1. Content Studio Toolbar & `Advanced Filter` Drawer (`applications/web/admin/src/app/content/page.tsx`): restructure `.admin-studio-toolbar` into two opposed, non-colliding clusters inspired by StreamIt (`/app/movies`) â€” left cluster (bulk selection counter + `Submit Selected for Review`) and right cluster (`Editorial Status` quick filter, compact `Search titles`, `Advanced Filter` toggle button, `+ New Draft` CTA). Move secondary filters (`Filter by type`, `Filter by maturity`, `Upload asset kind`, `Schedule publishAt`, and `Clear filters`) into a slide-over `Advanced Filter` drawer so the top filter bar never wraps unevenly.
2. Media Listing DataTable (`/content`): replace the tall 10-button-per-row card list with a clean horizontally scrollable DataTable (`<table className="admin-media-table">`) featuring Checkbox, composite **Media** cell (thumbnail/initials + clickable link `<Link href="/content/${item.id}">` + genres + slug/version metadata), **Type**, **Maturity**, **Version**, **Status** badge, and compact icon **Action** buttons (`Edit` link to `/content/${item.id}`, `Preview`, `Publish`, `Archive`) with `[data-hint]` tooltips & accessible `aria-label`s. Preserve `Create Editorial Draft` and `Categories & Collections` panels below `/content`.
3. Dedicated Media Edit Page (`applications/web/admin/src/app/content/[id]/page.tsx`): implement `/content/:id` (already reserved in `contracts/ui_contracts.md`) inside `AdminShell` with breadcrumb + `<< Back to Content Studio` navigation and 4 clean tabs (`Metadata & Cast`, `Media Assets & Quality`, `Territory Rights`, `Publishing & WF-001`) strictly styled in `CR-014`/`CR-015` Editorial Crimson Dark tokens (`DR-006` clean-room compliance, `0` `axe-core` violations).
4. Live E2E Update (`TASK-056`, `e2e/tests/admin-live.spec.ts`): update Content Studio assertions to use the DataTable, `Advanced Filter` drawer, and `/content/[id]` tabs against live PostgreSQL + Redis.
Why: Eliminates overlapping filter inputs and verbose per-card buttons on `/content` by adopting StreamIt's clean filter-drawer + DataTable listing and dedicated per-media tabbed edit page.
Impact analysis:
  Requirements/stories: CAP-001, CAP-003, CAP-006, US-004, US-005, DR-006, NFR-A11Y-001
  Slices and tasks: `TASK-055` (Admin `/content` + `/content/[id]` UI & tests), `TASK-056` (Live Stack E2E) in `S-004C`
  Contracts and ADRs: `contracts/ui_contracts.md`, `execution/milestones.md`, `execution/tasks.md`, `execution/dependency_graph.md`, `state/traceability.md`, `coordination/task_board.md`, `state/current_state.md` (zero backend/OpenAPI DDL changes)
  Tests: Admin unit + `axe-core` tests, Playwright `/content` + `/content/[id]` specs, and live PG/Redis E2E
  Effort / schedule / risk: ~2â€“3h across 2 sequential tasks, low risk (backend APIs unchanged; existing Content Studio tests updated in lockstep)
Options: A (StreamIt-inspired opposed toolbar + `Advanced Filter` drawer + DataTable on `/content` paired with dedicated 4-tab `/content/[id]` edit page) | B (keep all editing/assets/territories inline below `/content`)
Recommended: A
Decision: Human project owner (`2026-12-14`, `"continue"`), Option A approved.
Outcome: Approved on `main`; queued as `TASK-055` -> `TASK-056`.

## CR-017: App Experience SDUI Module â€” Pages, Section Builder, Navigation, Appearance & Rollback (`TASK-057`â€“`TASK-061`)
Status: applied
Class: scope
Proposed by: orchestrator/ag-20261214-1015   Date: 2026-12-14   Raised from: human direction (`"Lets start with the App Experience Module... proceed"`)
Change:
1. Database (`contracts/database_schema.md`, forward Drizzle migration `20261214100000_app_experience_sdui.sql`): extend `experience_configs` with `page_slug VARCHAR(80) NOT NULL DEFAULT 'home'` and `version INTEGER NOT NULL DEFAULT 1` + `(tenant_id, page_slug, platform, status, published_at DESC)` index; add `experience_navigation` (platform-targeted cross-client nav items) and `experience_appearance` (theme token overrides, announcement banners, and scheduled popups).
2. Contracts & Backend (`contracts/api_contracts.md`, `packages/shared/api_contracts/openapi.json`, `applications/backend/api/src/modules/content/**`): expand `GET /api/v1/experience/home` & add `GET /api/v1/experience/pages/:slug` (enforcing `DR-001`, `DR-002`, and profile maturity filtering); update `GET/PUT /api/v1/admin/experience` (`?platform=&pageSlug=`) and add `/admin/experience/pages`, `/admin/experience/history`, `/admin/experience/rollback`, `/admin/experience/navigation`, and `/admin/experience/appearance` with full `DR-004` audit logging and collection-bound section resolution.
3. React SDK (`packages/react/shared_models`, `packages/react/api_client`): add typed SDUI DTOs (`ExperienceSectionDto`, `ExperiencePageDto`, `ExperienceVersionDto`, `ExperienceNavItemDto`, `ExperienceAppearanceDto`) and client methods while keeping `HomeExperienceDto` backward-compatible.
4. Admin Console (`applications/web/admin/**`, `contracts/ui_contracts.md`): upgrade `/experience` with a visual Title/Collection picker, Page Slug manager, Ordered Typed Section Stack editor (`hero_banner`, `hero_carousel`, `collection_rail`, `continue_watching`, `promo_banner`, `category_filter_bar`, `collection_grid`), `DR-002` unpublished badges, Version History & Rollback, and multi-device frames (`web`, `desktop`, `mobile`, `tv`); add `/experience/pages` and `/experience/appearance` and flip `App Experience` to `live` in `admin-navigation.ts`.
5. Live Stack E2E (`e2e/tests/admin-live.spec.ts`): verify `/experience`, `/experience/pages`, `/experience/appearance`, draft isolation (`DR-002`), publish, and rollback against live PG16/Redis7.
Why: Completes the App Experience module (`ADR-010`, `CR-008`) as the first remaining Admin Panel module batch (`EXECUTION_PLAN.md` Â§3D).
Impact analysis:
  Requirements/stories: CAP-003, CAP-006, US-004, US-005, US-008, DR-001, DR-002, DR-004, ADR-010
  Slices and tasks: Adds `S-004D` (`TASK-057` -> `TASK-058` & `TASK-059` -> `TASK-060` -> `TASK-061`)
  Contracts and ADRs: `contracts/database_schema.md`, `contracts/api_contracts.md`, `contracts/ui_contracts.md`, `packages/shared/api_contracts/openapi.json`
  Tests: Drizzle migration apply/rollback test, OpenAPI contract checks, backend unit + PG/Redis integration tests, React client unit tests, Admin Vitest/`axe-core`/Playwright specs, and live PG/Redis E2E
  Effort / schedule / risk: ~8â€“12h across 5 tasks, low risk (additive forward migration + backward-compatible `HomeExperienceDto`)
Options: A (full 5-task `S-004D` App Experience SDUI implementation across schema, API, SDK, Admin UI, and live E2E) | B (UI-only static JSON editor without version history, navigation, or appearance tables)
Recommended: A
Decision: Human project owner (`2026-12-14`, `"proceed"`), Option A approved.
Outcome: Applied on `main`; completed as `TASK-057` -> `TASK-061`.

## CR-018: App Experience Remodel â€” 3-Pane Elementor-Style Page Builder, WordPress-Style Header & Menu Builder, Footer Builder & 12 OTT Widgets (`TASK-062`â€“`TASK-066`)
Status: applied
Class: scope
Proposed by: orchestrator/ag-20261215-1255   Date: 2026-12-15   Raised from: human review (`"The App Experience Admin Module still requires a lot of works and remodeling... Header 3 parts (Logo, Navigation menus, Action menus)... Hero/Banner, Movie Card list, Continue to Watch... Footer... WordPress menu builder... Section Browser on left, Section list middle, Section properties right... approved"`)
Change:
1. Database (`contracts/database_schema.md`, forward Drizzle migration `20261215120000_app_experience_remodel.sql`): extend `experience_navigation` with `header_json JSONB NOT NULL DEFAULT '{}'` (Logo shape `square`/`rectangle`, asset URL/mark, Header style parameters, ordered Action Menu toggles/CTAs; `items_json` entries support `parentId` hierarchy) and extend `experience_appearance` with `footer_json JSONB NOT NULL DEFAULT '{}'` (Company tagline/copyright + column-based Quick Links + social/app links).
2. Contracts & Backend (`contracts/api_contracts.md`, `packages/shared/api_contracts/openapi.json`, `applications/backend/api/src/modules/content/**`):
   - Expand `ExperienceSection.type` to 12 clean-room OTT widget types (`main_banner`, `main_card_slider`, `vertical_thumbnail_banner`, `simple_banner`, `collection_rail`, `collection_grid`, `top_ten_slider`, `genre_tag_widget`, `persons_card_rail`, `tvshow_season`, `tvshow_tab`, `continue_watching`, retaining `hero_banner`/`hero_carousel` compatibility) plus rich widget properties (`layoutVariant`, `genres`, `tags`, `persons`, `parentTitleId`, `showRankNumbers`, `autoForSignedIn`, `maxItems`, `displayMode`).
   - Extend `ExperienceNavigationEnvelope` / `ExperienceNavigationUpdate` with `parentId` nav hierarchy and `header` config (`logo`, `style`, `actions`).
   - Extend `ExperienceAppearanceEnvelope` / `ExperienceAppearanceUpdate` with `footer` config (`companyName`, `companyDescription`, `copyrightText`, `columns`, `socialLinks`).
   - Add `GET /api/v1/experience/bootstrap` (`?platform=&pageSlug=&profileId=`) returning published header/menu tree, footer/appearance, and published page layout in one server-filtered payload (`DR-001`, `DR-002`, maturity).
3. React SDK (`packages/react/shared_models`, `packages/react/api_client`): add `ExperienceHeaderConfigDto`, `ExperienceFooterConfigDto`, `ExperienceBootstrapDto`, hierarchical `parentId` nav fields, and `getExperienceBootstrap`.
4. Admin Console (`applications/web/admin/**`, `contracts/ui_contracts.md`):
   - Remodel `/experience` into a 3-pane Page Builder: Top bar (`Mix`, `Movies`, `TV Shows`, `Videos`, `Live TV`, custom slugs, platform/viewport toggles, save/publish/rollback) + **Left Pane** Section/Widget Toolbox (drag-and-drop & click `+` across all 12 OTT widget types) + **Middle Pane** Section Stack (Hero/Banner first, drag/Up-Down reorder, duplicate, delete, `DR-002` badges) + **Right Pane** Contextual Properties Inspector (layout styles, Title/Series/Genre/Person picker with link to `/content/[id]`).
   - Remodel `/experience/pages` into a WordPress-style Hierarchical Menu & 3-Part Header Studio (Created Pages Browser + Indent/Outdent Menu Tree + Logo `square`/`rectangle` & Action Area Quick Buttons + live Header Preview).
   - Extend `/experience/appearance` with Footer Builder (Company blurb, variable copyright/legal copy, Quick Link columns + live Footer Preview).
5. Live Stack E2E (`e2e/tests/admin-live.spec.ts`): verify remodeled 3-pane Page Builder, hierarchical Menu & Header Studio, Footer Builder, and `GET /api/v1/experience/bootstrap` against live PG16/Redis7.
Why: Aligns Admin Experience tooling with the exact client layout contract (3-part Header, Page Hero + OTT Widget Rows + Auto Continue Watching, Footer) using visual Elementor-style & WordPress-style builders.
Impact analysis:
  Requirements/stories: CAP-003, CAP-006, US-004, US-005, US-008, DR-001, DR-002, DR-004, DR-006, ADR-010
  Slices and tasks: Adds `S-004E` (`TASK-062` -> `TASK-063` & `TASK-064` -> `TASK-065` -> `TASK-066`)
  Contracts and ADRs: `contracts/database_schema.md`, `contracts/api_contracts.md`, `contracts/ui_contracts.md`, `packages/shared/api_contracts/openapi.json`
  Tests: Drizzle migration apply/rollback test, OpenAPI contract checks, backend unit + PG integration tests, React client unit tests, Admin Vitest/`axe-core`/Playwright specs, and live PG/Redis E2E
  Effort / schedule / risk: ~8â€“12h across 5 sequential tasks, low risk (additive JSONB columns + backward-compatible APIs)
Options: A (full 5-task `S-004E` remodel across schema, API, SDK, Admin 3-pane/WP/Footer UI, and live E2E) | B (UI-only layout changes without Header/Footer/bootstrap contracts)
Recommended: A
Decision: Human project owner (`2026-12-15`, `"approved"`), Option A approved.
Outcome: Applied & merged on `main` (`823aa00`, `a2d3996`, `47bdbc2`, `8ac3762`, `47e35ad`); `TASK-062`â€“`TASK-066` verified and complete.

## CR-019: App Experience Pages Directory, New Page Creation Modal & Studio Routing (`TASK-067`â€“`TASK-071`)
Status: applied
Class: scope
Proposed by: orchestrator/ag-20261215-0830   Date: 2026-12-15   Raised from: human review (`"no option to add new pages... App Experience > Pages Builder > Pages > search, filter, sort, view mode, list with edit/delete, new page window (name, slug, thumbnails, parameters) -> opens 3-Pane Widget Studio"`)
Change:
1. Contracts (`contracts/api_contracts.md`, `packages/shared/api_contracts/openapi.json`): add optional `pageMeta` (`pageName`, `description`, `thumbnailUrl`, `seoTitle`) to `ExperienceLayoutInput` / `HomeExperience`; extend `ExperiencePageSummary` (`GET /api/v1/admin/experience/pages`) with `pageName`, `description`, `thumbnailUrl`, `updatedAt`; add `POST /api/v1/admin/experience/pages` (`pageName`, `pageSlug`, `description`, `thumbnailUrl`, `platform`, `starterWidgetType`, `publish`, `409 ERR_CONFLICT` on duplicate `(pageSlug, platform)`) and `DELETE /api/v1/admin/experience/pages/:pageSlug` (`204` audited `DR-004`).
2. Backend (`applications/backend/api/src/modules/content/**`): persist/project `pageMeta`, implement `create` & `delete` page endpoints with `DR-004` audit logging and unit + PG16 integration tests.
3. React SDK (`packages/react/shared_models`, `packages/react/api_client`): add `ExperiencePageMetaDto`, extended `ExperiencePageSummaryDto`, `adminCreateExperiencePage`, `adminDeleteExperiencePage`.
4. Admin Console (`applications/web/admin/**`, `contracts/ui_contracts.md`):
   - Make `/experience` the **Pages** directory (`App Experience > Page Builder > Pages`) featuring search, status/platform filters, sort (`updated`, `name`, `slug`, `version`), `Grid` / `List` view mode, **`+ New Page`** modal (`Page Name`, auto-slug, Thumbnail URL + preview, Description, Target Platform, Starter Hero Layout, Initial Status), **`Edit`** button, and **`Delete`** confirmation.
   - Move the **3-Pane Widget Studio** to `/experience/studio` (opened with `?pageSlug=<slug>&platform=<platform>` upon Page Create or Edit), displaying `â† Back to Pages` breadcrumb navigation, editable page metadata, Section Toolbox, Section Stack, Properties Inspector, Multi-Device & 10-Foot TV Preview, and Version History & Rollback.
   - Update Level 3 Sub-Sidebar in `admin-navigation.ts` (`Pages` -> `/experience`, `3-Pane Widget Studio` -> `/experience/studio`, `Multi-Device & 10-Foot TV Preview` -> `/experience/studio?section=preview`, `Version History & Rollback` -> `/experience/studio?section=history`).
5. Live E2E (`e2e/tests/admin-live.spec.ts`): verify Pages search/filter/sort/view toggle, New Page modal creation opening `/experience/studio`, section edits & rollback, and page deletion on live PG16/Redis7.
Why: Gives content operators full multi-page lifecycle CRUD and dedicated discovery before entering the 3-Pane Widget Studio cleanly.
Impact analysis:
  Requirements/stories: CAP-003, CAP-006, US-004, US-008, DR-002, DR-004, DR-006, ADR-010
  Slices and tasks: Adds `S-004F` (`TASK-067` -> `TASK-068` -> `TASK-069` -> `TASK-070` -> `TASK-071`)
  Contracts and ADRs: `contracts/api_contracts.md`, `contracts/ui_contracts.md`, `packages/shared/api_contracts/openapi.json`
  Tests: OpenAPI checks, backend unit + PG integration tests, React client unit tests, Admin Vitest/`axe-core`/Playwright specs, and live PG/Redis E2E
  Effort / schedule / risk: ~6h across 5 sequential tasks, low risk (`layout_json` metadata requires zero SQL schema migration)
Options: A (full `S-004F` with `/experience` Pages Screen, New Page modal, `/experience/studio` route & `POST`/`DELETE` endpoints) | B (client-only modal without backend create/delete APIs)
Recommended: A
Decision: Human project owner (`2026-12-15`, `"Approved"`), Option A approved.
Outcome: Applied & merged on `main` (`e7fceb1`, `13265fb`, `661322f`, `3cc93ac`, `ed91dd4`); `TASK-067`â€“`TASK-071` verified and complete.

---

## CR-020: Render Admin-authored App Experience natively in Flutter Mobile (TASK-073..TASK-076)
Status: approved
Class: scope
Proposed by: orchestrator/cx-20261215-171005   Date: 2026-12-15   Raised from: human-approved Mobile SDUI plan
Change:
1. Add a standalone M3 follow-on slice S-008 for Flutter Mobile consumption of the existing App Experience schema, without changing S-005 Live Streaming, S-006 Monetization/Discovery, or S-007 Production Readiness.
2. Add TASK-073..TASK-076 for Flutter bootstrap DTO/client support, native rendering of the 12 existing widget types, Mobile shell/routing integration, and Admin-to-Mobile verification.
3. Update execution/milestones.md and execution/dependency_graph.md; regenerate state/traceability.md and coordination/task_board.md from canonical task contracts.
4. Preserve ADR-010 and the frozen GET /api/v1/experience/bootstrap contract. Raise a follow-up technical change request only if implementation demonstrates a concrete contract gap.
Why: Admin can author and publish typed multi-page experience structures, but the recorded integration evidence does not establish that Flutter Mobile consumes and renders the mobile-targeted bootstrap. The Mobile client must render the same authored structure with native Flutter components and its own client-side layout/design tokens.
Impact analysis:
  Requirements/stories: CAP-006, US-008, DR-002, DR-006
  Slices and tasks: Adds S-008 (M3 follow-on), TASK-073 -> TASK-074 -> TASK-075 -> TASK-076; depends on completed Flutter foundation/mobile slices and App Experience backend/admin work. TASK-072 Admin compaction is independent and is not a dependency.
  Contracts and ADRs: No contract change; preserves ADR-010, contracts/api_contracts.md, contracts/ui_contracts.md, and current module boundaries.
  Tests: Flutter networking DTO/API tests; renderer widget tests for all 12 typed widgets; Mobile navigation/appearance/accessibility tests; live Admin-published mobile bootstrap and Flutter integration verification.
  Effort / schedule / risk: Estimated 20-29 active hours across four sequential tasks (medium confidence); medium risk due to 12 widget configurations and the native integration path.
Options: A (consume the frozen bootstrap contract and render native Flutter Mobile UI) | B (defer Mobile consumption and leave Admin-authored Mobile layouts unverified)
Recommended: A
Decision: Human project owner approved the proposed plan in chat on 2026-12-15, Option A.
Outcome: Plan contracts and dependency updates prepared on branch agent/cx-20261215-171005; integrate the plan update and record baseline/v3 per change-control protocol. No application code or contract changes are included in CR-020.

## CR-022: Native Desktop App Experience Shell, Pages and Widget Renderers (TASK-077)
Status: approved
Class: scope
Proposed by: orchestrator/xx-20261217-001916   Date: 2026-12-17   Raised from: human direction (`"implement the Desktop (Flutter) UI/UX redesign per the design brief"`)
Change:
1. Add follow-on slice S-009 for Flutter Desktop consumption of the existing App Experience bootstrap contract, scoped only to `applications/flutter/desktop/**`.
2. Add TASK-077 for the custom borderless rounded Desktop window shell, three-area Admin-driven header (logo / navigation / actions + window controls), bootstrap-driven navigation and pages, native Desktop renderers for all 12 existing App Experience widget types, and Desktop-native Mix/Movies/TV Shows/Videos/Shorts/Live TV/Genres/Dramas page layouts with graceful fallback when Admin data is not published for desktop.
3. Preserve the frozen `GET /api/v1/experience/bootstrap` contract, all shared Flutter packages (`design_system`, `networking`, `playback`), backend, Admin, Mobile and E2E scopes, and existing Desktop auth/profile/device/plans/playback/resume/shortcut behavior.
4. Update `execution/milestones.md`, `execution/dependency_graph.md`, `state/traceability.md` and regenerate `coordination/task_board.md`.
Why: Admin authors multi-page App Experience structures and exposes them through the bootstrap endpoint, but the Flutter Desktop client still uses the legacy `NavigationRail` shell with `getHomeExperience` rails and renders none of the Admin-authored pages, navigation, appearance, or 12 widget types natively.
Impact analysis:
  Requirements/stories: CAP-006, US-008, DR-002, DR-005, DR-006
  Slices and tasks: Adds S-009 (M3 follow-on) with TASK-077; depends on completed TASK-013, TASK-020, TASK-073, TASK-075. Does not depend on proposed contract CR-021 (Desktop uses existing section `artworkUrl`/placeholders).
  Contracts and ADRs: No contract change; preserves ADR-010, `contracts/api_contracts.md`, `contracts/ui_contracts.md` and current module boundaries.
  Tests: Desktop Flutter widget tests for bootstrap loading (`platform=desktop`), header/navigation/window controls, all 12 section renderers, page templates and fallbacks, hover-zoom card behavior, and preserved auth/playback/resume/shortcut flows.
  Effort / schedule / risk: ~6-9 active hours in one task; medium risk because the frameless rounded shell touches the native Windows/macOS/Linux runners while preserving existing behavior.
Options: A (consume the frozen bootstrap contract and render native Desktop UI in `applications/flutter/desktop/**`) | B (limit work to visual restyling of the existing rail shell without Admin-driven pages)
Recommended: A
Decision: Human project owner requested the Desktop UI/UX redesign in chat on 2026-12-17, Option A approved.
Outcome: Scope and task registered on `agent/xx-20261217-001916`; no contract or shared-package changes included.

## CR-023: Adopt Crimson-Obsidian Studio Design Schema Across Web Tokens, React UI Kit, Admin Console & Consumer Web (`TASK-078`â€“`TASK-082`)
Status: approved
Class: technical
Proposed by: orchestrator/ag-20261219-0045   Date: 2026-12-19   Raised from: human direction (`"I am still not satisfied with the design system, lets change once more time; review D:\PROJECTS\TongdonTV\design-evidence\design-schema and apply"` + confirmed Web Only scope & preserved 3-level Admin shell)
Change:
1. Update `contracts/design_system.md` to replace `CR-014` Editorial Crimson Dark sharp `0px` architectural tokens with the clean-room `DR-006` **Crimson-Obsidian Studio** design system from `design-evidence/design-schema`:
   - Deep obsidian canvas (`#060608` base, `#050507` pitch auth canvas) lit by ambient radial glow stages (`--theme-ambient` -> `--theme-ambient-mid`), frosted obsidian glass (`rgba(13, 13, 17, 0.82)` + `backdrop-filter: blur(24px)`), `#121216` / `#17171d` surfaces, and `1px solid rgba(255, 255, 255, 0.075)` hairlines.
   - Default `Crimson Velvet` accent (`#e11d48` / `#ff2d55` / glow `rgba(225, 29, 72, 0.44)`) + all 15 runtime selectable theme swatches persisted via `localStorage`, 8 full-bleed cover gradients (`COVER_PALETTES`), and 5 jewel badge gradients.
   - `Plus Jakarta Sans` UI sans (`400`â€“`800`) + `JetBrains Mono` technical metadata mono (`400`, `500`).
   - Rounded studio geometry (`28px` studio cards, `20px` borderless full-bleed cover cards with `inset 0 -1px 0 rgba(255, 255, 255, 0.18)` rim highlight & foreground centered titles, `12px` inputs/controls, `9999px` pills) and auto-fill portrait (`3:4`, `minmax(170px, 1fr)`) / landscape (`16:10`, `minmax(250px, 1fr)`) grids.
2. Add Slice `S-010` (`TASK-078`â€“`TASK-082`) scoped strictly to Web packages & apps (leaving Flutter packages/apps untouched per owner decision; preserving Dart `TongdonDesignTokens` backward compatibility):
   - `TASK-078`: Shared Design Tokens (`packages/shared/design_tokens/**`)
   - `TASK-079`: React Design System (`packages/react/design_system/**`) â€” add clean-room `theme-engine`, `CoverCard`, `ViewModeToggle`, `ThemeSwatchPicker`, studio CSS utilities
   - `TASK-080`: Admin Console (`applications/web/admin/**`) â€” keep the 3-level Dock/Sidebar/Sub-Sidebar shell while applying Crimson-Obsidian glass/glow surfaces, `28px`/`20px`/`12px` radii, live `ThemeSwatchPicker`, and `ViewModeToggle` + `CoverCard` Content Library modes
   - `TASK-081`: Consumer Web (`applications/web/frontend/**`) â€” migrate `--night`/`#7b6bff` legacy tokens to Crimson-Obsidian Studio backdrop, cards, accent buttons, `CoverCard` browse grids, `ViewModeToggle`, and `ThemeSwatchPicker`
   - `TASK-082`: Live Stack E2E Verification (`e2e/**`)
Why: Owner replaced `design-evidence/design-schema` with Crimson-Obsidian Studio and approved rolling it out across Web tokens, React UI kit, Admin Console (preserving 3-level nav shell), and Consumer Web.
Impact analysis:
  Requirements/stories: CAP-001, CAP-006, US-001, US-008, DR-006, NFR-A11Y-001, NFR-A11Y-002
  Slices and tasks: Adds `TASK-078` -> `TASK-079` -> (`TASK-080`, `TASK-081`) -> `TASK-082`
  Contracts and ADRs: `contracts/design_system.md`, `execution/tasks.md`, `state/traceability.md`, `state/current_state.md`
  Tests: Design-token unit suite, React `axe-core` UI kit tests, Admin & Consumer Web unit tests, live Docker PG/Redis Playwright E2E suite, `scan:secrets`, `scan:cleanroom`
  Effort / schedule / risk: ~3â€“4h across 5 tasks; low/medium risk (Dart tokens preserved compatible; zero backend/API changes)
Options: A (update `design_system.md` + `TASK-078`â€“`TASK-082` Web Only with preserved 3-level Admin shell) | B (replace Admin 3-level shell with single rail or include Flutter)
Recommended: A
Decision: Human project owner approved Web Only + preserved 3-level Admin shell on 2026-12-19 (`CR-023`).
Outcome: Approved on `main`; queued for sequential worktree execution.

## CR-024: Route Admin Console Root (`/`) Directly to `/dashboard` (`TASK-083`)
Status: approved
Class: technical
Proposed by: orchestrator/ag-20261219-0300   Date: 2026-12-19   Raised from: human direction (`"after login i see weired UI at the first step, can we route directly to the Dashboard"`)
Change:
1. Update `applications/web/admin/src/app/page.tsx` (`/`) to redirect directly to `/dashboard` instead of rendering the unstyled M0 walking-skeleton `"Operational health"` page.
2. Update `"System Health"` links in `applications/web/admin/src/components/admin-shell.tsx` to target `/dashboard#system-health`, add `id="system-health"` to the readiness/health section on `applications/web/admin/src/app/dashboard/page.tsx`, and align `applications/web/admin/tests/smoke.spec.ts`.
Why: Opening `http://localhost:3101/` (or clicking `"System Health"`) rendered an unstyled M0 walking-skeleton page outside `AdminShell` instead of routing straight to the Admin Dashboard.
Impact analysis:
  Requirements/stories: CAP-001, CAP-006, US-001, US-008
  Slices and tasks: Adds `TASK-083` to `S-010` (`applications/web/admin/**`)
  Contracts and ADRs: `execution/tasks.md`, `state/change_requests.md`, `state/traceability.md`, `state/current_state.md`
  Tests: Admin Vitest redirect & shell link unit test + updated Playwright smoke check
  Effort / schedule / risk: < 30m in 1 task, low risk
Options: A (redirect `/` -> `/dashboard` and point `System Health` to `/dashboard#system-health`) | B (keep M0 walking-skeleton page on `/`)
Recommended: A
Decision: Human project owner requested direct Dashboard routing on 2026-12-19.
Outcome: Approved on `main`; queued as `TASK-083`.

## CR-025: Light Appearance Mode Across All 15 Themes & White "Pure Contrast" Fix (`TASK-084`â€“`TASK-087`)
Status: approved
Class: technical
Proposed by: orchestrator/ag-20261219-0330   Date: 2026-12-19   Raised from: human direction (`"also the themes white item is seems to not work. can we add Light mode with different themes or the existing themes too?"`)
Change:
1. Update `contracts/design_system.md` & `@tongdontv/design-tokens` (`TASK-084`) to define **Light Appearance Mode** (`data-studio-mode="light"` / `.light`) alongside Dark Mode with `#f6f7fb` paper canvas, `#ffffff` cards, `rgba(255, 255, 255, 0.86)` frosted glass, `#0f172a`/`#475569` slate typography, dynamic `--on-theme-accent` (`#09090b` for light swatches such as silver/white, `#ffffff` otherwise), and `defaultMode: "light"` on the white `Pure Contrast` (`ivory-contrast`) swatch so selecting it activates crisp Light Mode instead of looking unchanged.
2. Update `@tongdontv/react-design-system` (`TASK-085`): add `applyStudioMode`, `getStudioMode`, Dark/Light segmented mode toggle inside `ThemeSwatchPicker` supporting **all 15 existing accent themes** in both Dark and Light modes, visible dark borders & contrast-safe checkmarks on light swatches, and `html[data-studio-mode="light"]` styles in `styles.css`.
3. Update `@tongdontv/admin` (`TASK-086`) and `@tongdontv/web-consumer` (`TASK-087`) stylesheets and Vitest suites to support Dark/Light mode + all 15 themes with `0` `axe-core` contrast violations.
Why: Clicking the white `Pure Contrast` swatch only shifted accent rose tones while leaving the `#060608` dark canvas unchanged, and no surface Light mode existed to pair with the 15 theme accents.
Impact analysis:
  Requirements/stories: CAP-001, CAP-006, US-001, US-008, DR-005, DR-006, NFR-A11Y-001
  Slices and tasks: Adds `TASK-084` -> `TASK-085` -> (`TASK-086`, `TASK-087`) in `S-010`
  Contracts and ADRs: `contracts/design_system.md`, `execution/tasks.md`, `state/change_requests.md`, `state/traceability.md`, `state/current_state.md`
  Tests: Token contrast/build tests, React `ThemeSwatchPicker` Dark/Light & swatch tests (`axe-core`), Admin & Consumer Web Dark/Light + `Pure Contrast` UI tests
  Effort / schedule / risk: ~2h across 4 tasks, low risk (additive `data-studio-mode="light"` overrides; Dark default preserved)
Options: A (add Dark/Light mode toggle + `Pure Contrast` light activation + all 15 accents in both modes) | B (replace white swatch without Light mode)
Recommended: A
Decision: Human project owner requested fixing white theme swatch & adding Light mode with existing themes on 2026-12-19 (`CR-025`).
Outcome: Approved on `main`; queued for sequential execution.

## CR-026: Clickable Admin Header Profile Routing to `/profile` (`TASK-088`)
Status: approved
Class: technical
Proposed by: orchestrator/ag-20261219-0430   Date: 2026-12-19   Raised from: human direction (`"enable routing to Profile page when the profile is clicked"`)
Change:
1. Update `.admin-profile-pill` in `applications/web/admin/src/components/admin-shell.tsx` so clicking the operator avatar/email/role link navigates cleanly to `/profile` (`<Link href="/profile">` sibling to the `"Sign out"` icon button), with hover zoom and hint tooltip in `globals.css`.
2. Add `applications/web/admin/src/app/profile/page.tsx` rendering the signed-in operator's profile, assigned RBAC role badges, authentication/MFA status, and `ThemeSwatchPicker` inside `AdminShell` (`0` `axe-core` violations).
Why: The Header profile pill previously displayed operator email and role as static unclickable text.
Impact analysis:
  Requirements/stories: CAP-001, CAP-002, US-001, US-003, NFR-A11Y-001
  Slices and tasks: Adds `TASK-088` to `S-010` (`applications/web/admin/**`)
  Contracts and ADRs: `execution/tasks.md`, `state/change_requests.md`, `state/traceability.md`, `state/current_state.md`
  Tests: Admin unit + `axe-core` test (`tests/admin-cr026-profile.test.tsx`) verifying header `<Link href="/profile">` and `/profile` page rendering
  Effort / schedule / risk: < 30m in 1 task, low risk
Options: A (make header profile pill link to `/profile` + add `/profile` page inside `AdminShell`) | B (route header profile click to `/settings/admins`)
Recommended: A
Decision: Human project owner requested routing to Profile page on profile click on 2026-12-19.
Outcome: Approved on `main`; queued as `TASK-088`.

## CR-027: Reusable App Experience Widget Components for Web â€” Main Hero Banner First (`TASK-089`)

Status: approved
Class: technical
Proposed by: orchestrator/xx-20261219-120000   Date: 2026-12-19   Raised from: human direction (`"Lets start building reusable components so when a page loads its contents from the Admin panel it loads targeted components render on the pages ... First lets create the Main Hero Banner Component if not available, or update if already created. We need to Design based on the App Experience Widgets"`)
Change:
1. Add a reusable `MainHeroBanner` React component in `packages/react/design_system/**` that renders a typed `main_banner`/`hero_banner` `ExperienceSectionDto` (artwork or deterministic gradient placeholder, eyebrow, headline, type/maturity pills, synopsis, CTA + More Info) following the Crimson-Obsidian Studio design system and the existing Flutter Desktop hero pattern.
2. Wire a Consumer Web SDUI section renderer in `applications/web/frontend/**` that maps Admin-authored `main_banner`/`hero_banner` sections (from `getHomeExperience`, with legacy `hero.titleId` fallback synthesis) to `MainHeroBanner`, and render it at the top of `/browse`.
3. Update the Admin App Experience Studio preview in `applications/web/admin/**` to render the same `MainHeroBanner` component for `main_banner`/`hero_banner` sections so operators preview exactly what consumers see.
4. Preserve the frozen Admin widget type contract (`main_banner` in toolbox/README/backend), existing Flutter Desktop/Mobile renderers, and Consumer Web auth/playback flows. No backend, contract, or OpenAPI change.
Why: Admin authors `main_banner` sections and Flutter Desktop renders them natively, but Consumer Web consumes only legacy `rails` and has no reusable hero component, so Admin-published heroes never appear on Web.
Impact analysis:
  Requirements/stories: CAP-001, CAP-006, US-008, DR-002, DR-006, NFR-A11Y-001
  Slices and tasks: Adds `TASK-089` in `S-010` (Web component rollout; later widgets follow as separate tasks)
  Contracts and ADRs: none; `contracts/ui_contracts.md` App Experience widget list already covers `main_banner`
  Tests: Design-system Vitest + axe-core for `MainHeroBanner`; Consumer Web Vitest for the SDUI renderer mapping `main_banner`/`hero_banner` (incl. legacy hero fallback) with `0` axe-core violations
  Effort / schedule / risk: < 1h in 1 task, low risk (additive component + renderer; Flutter untouched)
Options: A (shared design-system component consumed by Consumer Web + Admin preview) | B (Consumer-Web-only component copied into Admin preview)
Recommended: A
Decision: Human project owner requested building the Main Hero Banner component next (`"First lets create the Main Hero Banner Component..."` on 2026-12-19).
Outcome: Approved on `main`; queued as `TASK-089`.

## CR-028: Reusable Main Card Slider Component for Web (`TASK-090`)

Status: approved
Class: technical
Proposed by: orchestrator/xx-20261219-120000   Date: 2026-12-19   Raised from: human direction (`"proceed"` after TASK-089 Main Hero Banner delivery â€” next App Experience widget in toolbox order)
Change:
1. Add a reusable `MainCardSlider` React component in `packages/react/design_system/**` rendering a typed `main_card_slider`/`hero_carousel` `ExperienceSectionDto` as an interactive landscape card carousel (active slide headline/subheadline/CTA + thumbnail strip with roving selection, keyboard arrows, `maxItems` cap) following the Crimson-Obsidian Studio design system and the Flutter Desktop landscape rail pattern.
2. Extend the Consumer Web SDUI renderer in `applications/web/frontend/**` to map `main_card_slider`/`hero_carousel` sections to `MainCardSlider`, rendered in authored section order on `/browse`.
3. Extend the Admin App Experience Studio preview in `applications/web/admin/**` to render the same `MainCardSlider` component for slider sections.
4. Preserve the frozen Admin widget type contract, backend/OpenAPI, Flutter Desktop/Mobile renderers, and Consumer Web auth/playback behavior. No backend or contract change.
Why: Admin authors `main_card_slider` sections and Flutter Desktop renders them as landscape rails, but Consumer Web has no slider component, so Admin-published sliders never appear on Web.
Impact analysis:
  Requirements/stories: CAP-001, CAP-006, US-008, DR-002, DR-006, NFR-A11Y-001
  Slices and tasks: Adds `TASK-090` in `S-010` (Web component rollout; remaining 9 widgets follow as separate tasks)
  Contracts and ADRs: none; `contracts/ui_contracts.md` already covers `main_card_slider`
  Tests: Design-system Vitest + axe-core for `MainCardSlider` (slide rendering, selection, keyboard, maxItems, empty state); Consumer Web Vitest for slider mapping with `0` axe-core violations
  Effort / schedule / risk: < 1h in 1 task, low risk (additive component + renderer branch; stacked on TASK-089 branch pending merge)
Options: A (shared design-system component consumed by Consumer Web + Admin preview) | B (Consumer-Web-only slider copied into Admin preview)
Recommended: A
Decision: Human project owner said `"proceed"` to the next widget after TASK-089 (`Main Card Slider` named as the natural follow-up on 2026-12-19).
Outcome: Approved; queued as `TASK-090`, stacked on `agent/xx-20261219-120000` (TASK-089) until its PR merges.

## CR-029: Desktop-Only App Experience Widget Components â€” Vertical Thumbnail Banner First (`TASK-091`)

Status: approved
Class: technical
Proposed by: orchestrator/xx-20261219-120000   Date: 2026-12-19   Raised from: human direction (`"I forgot to mention, we should be working on the Desktop App only for the component creation"`)
Change:
1. Scope all further App Experience widget component work to the Flutter Desktop app (`applications/flutter/desktop/**`) only. Park the Web slider/hero rollout (TASK-089/TASK-090 on `agent/xx-20261219-120000`) unmerged for later review; do not extend Web components further in this series.
2. Add TASK-091 building a dedicated Desktop `VerticalThumbnailBanner` renderer for `vertical_thumbnail_banner` sections in `desktop_renderer.dart`: landscape backdrop (Admin `artworkUrl` or mock/gradient placeholder) with active-title copy (Admin headline/subheadline/CTA overrides, then bound title), accent CTA + More Info when bound, and a vertical switcher rail of portrait thumbnails (selection moves focus/activates the backdrop; keyboard/D-pad friendly), honoring `maxItems`.
3. Extend `desktop_experience_test.dart` (or a focused widget test) to cover vertical-thumbnail selection, CTA/More Info routing, `maxItems` cap, and empty state. Preserve all other Desktop renderers (hero, promo, rails, grid, top-10, genre, persons, tvshow, continue watching), auth/profile/playback flows, bootstrap DTO, and native runners.
4. No backend, contract, OpenAPI, shared-package, Admin, or Consumer Web changes.
Why: Owner redirected component creation to the Desktop App only. Desktop currently renders `vertical_thumbnail_banner` as a generic portrait rail (`posterWidth: 176`) with no backdrop/switcher interaction, despite the Admin toolbox describing it as "Backdrop banner paired with a vertical switcher rail" (`experience-helpers.ts`).
Impact analysis:
  Requirements/stories: CAP-001, CAP-006, US-008, DR-002, DR-006, NFR-A11Y-001
  Slices and tasks: Adds `TASK-091` in `S-010` (Desktop widget series; remaining types follow per-widget tasks). TASK-089/TASK-090 Web work remains parked on its branch.
  Contracts and ADRs: none; `contracts/ui_contracts.md` already covers `vertical_thumbnail_banner`
  Tests: Flutter widget tests for the vertical thumbnail banner (selection, CTA routing, maxItems, empty) + existing desktop suite regression
  Effort / schedule / risk: < 1h in 1 task, low risk (renderer-internal; DTO and other sections untouched)
Options: A (dedicated Desktop `VerticalThumbnailBanner` widget in `desktop_renderer.dart`) | B (keep generic portrait rail)
Recommended: A
Decision: Human project owner redirected to Desktop-only component creation and said proceed (`"we should be working on the Desktop App only for the component creation"` + `"proceed"` on 2026-12-19).
Outcome: Approved; queued as `TASK-091` on `agent/xx-20261219-120000` (stacked after parked TASK-090).

## CR-030: Desktop Main Hero Banner Completion (`TASK-092`)

Status: approved
Class: technical
Proposed by: orchestrator/xx-20261219-120000   Date: 2026-12-19   Raised from: human direction (`"Now Main Hero Banner for Desktop"`)
Change:
1. Complete the Desktop `_DesktopHeroBanner` (`main_banner`/`hero_banner`) in `applications/flutter/desktop/**` to the canonical Admin-widget fallback rules already implemented by the parked Web `MainHeroBanner` (TASK-089): Admin `headline`/`subheadline`/`ctaLabel`/`ctaHref`/`artworkUrl` overrides win; otherwise the first bound title drives copy (headline = title, subheadline = synopsis, type/maturity pills) with a contextual `Watch {title}` CTA (href `/watch/{titleId}` when no Admin href) and a `More Info` action bound to that title.
2. Decouple the actions row from the Admin CTA label: render the CTA whenever a label resolves (Admin label or contextual fallback), and render `More Info` whenever a bound title exists and a title callback is wired â€” including when no Admin CTA is authored (currently both actions disappear without `ctaLabel`).
3. Keep leading-banner full-viewport behavior (`fillViewport`: full window height/width behind the floating header) and non-leading framing (clamped half-viewport height, bottom-rounded clip), the `artworkUrl` â†’ mock section banner â†’ gradient/initials placeholder backdrop chain, eyebrow/pill/scrim presentation, and all other Desktop renderers/flows untouched. No DTO, shared-package, backend, Admin, or Web changes.
4. Add a focused Desktop widget test file covering: first-title copy/pills with contextual Watch CTA + More Info routing; Admin overrides (headline/subheadline/label/href) winning; leading fill-viewport sizing vs non-leading framed sizing; artwork fallback chain (Admin artwork keyed image vs mock asset vs placeholder); no-items banner (title-only copy, no pills/actions).
Why: Owner requested the Main Hero Banner for Desktop. Desktop already has a hero renderer, but unlike the canonical widget it renders no CTA at all when Admin leaves `ctaLabel` unset (leaving bound-title heroes unactionable) and hides `More Info` in that case too. The Admin toolbox describes `main_banner` as the "Primary spotlight hero for Mix, Movies, TV Shows, Videos or Live TV."
Impact analysis:
  Requirements/stories: CAP-001, CAP-006, US-008, DR-002, DR-006, NFR-A11Y-001
  Slices and tasks: Adds `TASK-092` in `S-010` (Desktop widget series, stacked after TASK-091). TASK-089/TASK-090 Web work remains parked on its branch.
  Contracts and ADRs: none; `contracts/ui_contracts.md` already covers `main_banner`/`hero_banner`
  Tests: New focused Flutter widget tests for the Desktop hero + existing desktop suite regression (fallback pages assert leading-hero full-viewport rects and existing CTA keys; fallback heroes carry Admin `ctaLabel`s so they are unaffected)
  Effort / schedule / risk: < 1h in 1 task, low risk (renderer-internal; DTO and other sections untouched)
Options: A (complete `_DesktopHeroBanner` fallback/action rules in `desktop_renderer.dart`) | B (leave hero as-is)
Recommended: A
Decision: Human project owner said `"Now Main Hero Banner for Desktop"` on 2026-12-19.
Outcome: Approved; queued as `TASK-092` on `agent/xx-20261219-120000` (stacked after TASK-091).

## CR-031: Desktop Main Hero Banner Astral-Style Redesign (`TASK-093`)

Status: approved
Class: technical
Proposed by: orchestrator/xx-20261219-120000   Date: 2026-12-24   Raised from: human design reference (attached cinema-hero screenshot: big outlined index number + bold two-line title, star/genre meta line, Watch + More actions, numbered portrait poster slider with prev/next pagination)
Change:
1. Restyle `_DesktopHeroBanner` (`main_banner`/`hero_banner`) details area to the reference: large outlined two-digit index number beside a bold headline (two-digit = active item index + 1, e.g. `01`; falls back to `01` for the single-title hero), then a meta line with maturity pill(s) and â€” when the bound title carries real genres â€” `Genre: A, B, C` text. Star icons render only when a real score exists (the frozen DTO has no score field today, so the line shows pills + genres only; no invented ratings). Keep exactly two actions: the contextual/Admin Watch CTA (`desktop-cta-*`) and More Info (`desktop-hero-info-*`). Explicitly NO session schedule chips and NO book/session button.
2. Turn the hero into a slider over the section's bound items (capped by `maxItems`): selecting a numbered portrait poster card (number above card + title label below, reference card layout) or the prev/next pagination buttons re-targets the backdrop, number, copy and actions to that item. Prev/next wrap around; arrow keys on a focused card also move. No `Today`/`Tomorrow` headers and no section-title top header inside the hero.
3. Promote the section's `genres` list, when present, as the hero genre line when the active title carries none. Backend experience hydration currently drops per-title `genres` (`toTitleSummaryDto` in `content.service.ts`); adding them there is a separate backend change surfaced as a follow-up, out of scope here.
4. Preserve: leading full-viewport sizing vs non-leading framed sizing, `artworkUrl` â†’ mock banner â†’ placeholder backdrop chain (now per active item), Admin override rules from CR-030 (Admin headline/subheadline/label/href/artwork win when authored; note the number/slider still follow the active bound item), all other Desktop renderers/flows, DTO and contracts. Slider is hidden when fewer than 2 items are bound.
Why: Owner supplied the reference and asked for its design preferences on the Desktop Main Hero Banner: font/title layout with the number marker, ratings/genres line, Watch kept, More kept, no session schedule, no book-session; slider exactly as the numbered card layout with the pagination buttons, without the `Tomorrow` text or top headers.
Impact analysis:
  Requirements/stories: CAP-001, CAP-006, US-008, DR-002, DR-006, NFR-A11Y-001
  Slices and tasks: Adds `TASK-093` in `S-010` (Desktop widget series, stacked after TASK-092)
  Contracts and ADRs: none; renderer-internal over the frozen DTO. Known data gap (follow-up, not this task): experience hydration + `TitleSummaryDto` carry no per-title `genres`/score.
  Tests: Extend `desktop_main_hero_test.dart` (number marker, genre line from section genres, slider card selection + prev/next wrap, no schedule/book strings, single-item hides slider) + full Desktop suite regression (leading-hero rect assertions, fallback heroes)
  Effort / schedule / risk: 1â€“2h in 1 task, low-medium risk (hero becomes stateful; fallback-page builders bind single/few items so layout must degrade gracefully)
Options: A (stateful Astral-style hero + numbered card slider + pagination in `desktop_renderer.dart`) | B (static details-area restyle only, slider stays a separate rail)
Recommended: A
Decision: Human project owner supplied the reference with explicit preferences on 2026-12-24.
Outcome: Approved; queued as `TASK-093` on `agent/xx-20261219-120000` (stacked after TASK-092).

## Closed change requests

<!-- Keep for the audit trail. -->

## CR-002: Include API package manifest in TASK-006 scope
Status: applied
Class: scope
Proposed by: builder/cx-20261212-031500   Date: 2026-12-12   Raised from: TASK-006
Change: Extend .specs/execution/tasks.md TASK-006 INCLUDED scope with applications/backend/api/package.json.
Why: TASK-006 requires Drizzle PostgreSQL migrations and the infrastructure contract requires API db:migrate and db:rollback commands; the package manifest must declare the required tooling and scripts.
Impact analysis:
  Requirements/stories: CAP-001, CAP-002, CAP-003, CAP-004, CAP-005, US-002â€“US-007 (packaging only)
  Slices and tasks: TASK-006 (in flight); no downstream dependencies change
  Contracts and ADRs: none; respects ADR-006/ADR-008 and current API/database contracts
  Tests: TASK-006 migration and API contract validation; frozen-lockfile install
  Effort / schedule / risk: small (under 30 min), low risk; adds one package manifest to the task boundary
Options: A (include API package manifest in TASK-006) | B (split manifest/scripts into a follow-up task, delaying migration verification)
Recommended: A
Decision: Human project owner, 2026-12-12, Option A approved; include API package.json
Outcome: Applied to TASK-006 scope in this change commit; baseline/v2 records the approved targeted replan.

## CR-001: Allow `pnpm-lock.yaml` updates for workspace `package.json` tasks
Status: applied
Class: technical
Proposed by: builder/ag-20261211-213743   Date: 2026-12-12   Raised from: TASK-003
Change: Update `.specs/tools/specs.sh` (`cmd_scope`) and `.specs/coordination/protocol.md` Â§4 so `pnpm-lock.yaml` is an implicit allowed path when a task's `INCLUDED` scope includes a `package.json` (or a workspace package directory under `applications/`, `packages/`, or `e2e/`).
Why: `implementation/infrastructure.md` and CI require `pnpm install --frozen-lockfile`, which fails unless `pnpm-lock.yaml` is updated whenever workspace tasks add or update package manifests/dependencies.
Impact analysis:
  Requirements/stories: CAP-001, US-001
  Slices and tasks: TASK-003 (in review), plus upcoming workspace tasks (`TASK-004`, `TASK-005`, `TASK-006`, `TASK-009`, `TASK-014`, `TASK-018`, `TASK-022`, `TASK-023`)
  Contracts and ADRs: `.specs/coordination/protocol.md` Â§4, `.specs/tools/specs.sh`
  Tests: `specs.sh scope` and `pnpm install --frozen-lockfile` in CI
  Effort / schedule / risk: negligible (< 15 min), low risk (only unblocks frozen-lockfile determinism)
Options: A (allow `pnpm-lock.yaml` in `cmd_scope` when `INCLUDED` covers `package.json`/workspace dirs) | B (patch `INCLUDED` of every workspace task in `tasks.md`) | C (split lockfile commits into separate `TASK-001` follow-ups)
Recommended: A
Decision: Human project owner (`GinHouPh`), 2026-12-12, Option A approved
Outcome: Applied directly to `main`; unblocks `TASK-003` review/merge and downstream `TASK-004`.

## CR-003: Allow esbuild install scripts for deterministic workspace installs
Status: applied
Class: scope
Proposed by: builder/cx-20261212-031500   Date: 2026-12-12   Raised from: TASK-006
Change: Add llowBuilds: esbuild: true to pnpm-workspace.yaml and include pnpm-workspace.yaml in TASK-006 INCLUDED scope.
Why: With strict dependency build checks enabled, pnpm install --frozen-lockfile fails on the approved Drizzle Kit dependency graph because esbuild's install script is unapproved. Allowing only esbuild lets the locked install complete without permitting other dependency scripts.
Impact analysis:
  Requirements/stories: CAP-001, US-002â€“US-007 (tooling reproducibility only)
  Slices and tasks: TASK-006 (in flight); no downstream dependencies change
  Contracts and ADRs: none; respects the approved Drizzle ORM/toolchain decision in ADR-008
  Tests: frozen-lockfile install, API build/lint/typecheck/test, migration integration
  Effort / schedule / risk: small (under 30 min), low risk; permits only the esbuild build script
Options: A (allow only esbuild in workspace policy) | B (keep install blocked and document manual approval)
Recommended: A
Decision: Human project owner, 2026-12-12, CR-003 approved; allow esbuild and include pnpm-workspace.yaml in TASK-006 scope
Outcome: Applied on gent/codex-cr-003; awaiting human aseline/v3 tag and integrator merge.

## CR-004: Export domain service subpaths from `@tongdontv/services`
Status: applied
Class: bug
Proposed by: builder/ag-20261212-180000   Date: 2026-12-12   Raised from: TASK-008
Change: Add `./identity`, `./content`, `./commerce`, and `./streaming` exports to `applications/backend/services/package.json`, include domain folders in `services/tsconfig.json`, `services/core/tsconfig.typecheck.json`, `services/package.json` lint, `services/core/vitest.config.ts`, and map `@tongdontv/services/*` in `api/src/core/tsconfig.typecheck.json` and `api/src/core/vitest.config.ts`.
Why: `TASK-008`, `TASK-014`, `TASK-015`, and `TASK-016` place shared domain services in `applications/backend/services/{identity,content,commerce,streaming}/**` without modifying `services/package.json` or `tsconfig.json`. Wiring these subpaths once lets `pnpm -r build/lint/typecheck/test` and `api` compile and run them without violating task scope boundaries.
Impact analysis:
  Requirements/stories: CAP-001, CAP-002, CAP-003, CAP-004, CAP-005 (package wiring only)
  Slices and tasks: TASK-008, TASK-014, TASK-015, TASK-016
  Contracts and ADRs: none (`module_map.md` already assigns `applications/backend/services/*`)
  Tests: `pnpm -r build`, `pnpm -r typecheck`, `pnpm -r lint`, `pnpm -r test`
  Effort / schedule / risk: negligible (< 10 min), low risk
Options: A (wire domain subpaths in `@tongdontv/services` and `@tongdontv/api` configs) | B (duplicate service code inside `api/src/modules/*`)
Recommended: A
Decision: Auto-approved local technical wiring (zero contract/scope/budget change per `change_requests.md` Â§1)
Outcome: Applied on `main` prior to `TASK-008` implementation commits.

## CR-033: Restore green trunk â€” spec scope ordering, dead code, dependency advisories, and claim-artifact cleanup
Status: approved
Class: technical
Proposed by: builder (`xx-20261219-184639`)   Date: 2026-12-19   Raised from: trunk verification of `main` at `a523b8b`
Approved by: human owner (directive "proceed" on the 2026-12-19 analysis, A2 autonomy)

**Change:**
1. `.specs/execution/tasks.md`: add the missing ordering edges so no two tasks share an identical `INCLUDED`
   scope without a dependency path â€” `TASK-077` depends on `TASK-027`; `TASK-080` depends on `TASK-060`,
   `TASK-065`, `TASK-070`, `TASK-072` (its dependants `TASK-083` â†’ `TASK-086` â†’ `TASK-088` inherit the order).
2. `applications/backend/api/src/modules/content/content.repository.ts`: delete the unused `TITLE_COLUMNS`
   constant (`@typescript-eslint/no-unused-vars`).
3. `package.json` + `pnpm-lock.yaml`: add `pnpm.overrides.postcss: ">=8.5.23"` so all four open `postcss`
   advisories (GHSA via `next`) resolve.
4. Delete the 13 `.specs/coordination/claims/*.claim.md` files that were merged into `main`
   (`TASK-004`, `-005`, `-006`, `-044`, `-076`, `-088`, `-089`..`-092`, `-094`..`-096`). Protocol Â§3.3 states a
   claim file lives only on its claim branch and is never merged into `main`.
5. Add `TASK-100` (this repair). IDs `TASK-098` and `TASK-099` are already taken by concurrent sessions
   (a direct-to-main admin fix and a live `claim/TASK-099`), so this change uses the next free range.

**Why:** `main` has not had a green CI run since 2026-12-12T18:52Z â€” 283 failures / 14 successes in the last
300 runs â€” while 80+ task PRs merged. CI now fails at its first step, so lint, tests, build and audit have been
unverified on trunk for a week, and the protocol Â§7 "green CI" merge precondition is de facto unenforced.

**Impact analysis:**
  Requirements/stories: none â€” no user-visible behaviour changes.
  Slices and tasks: `TASK-100` (new, in flight) Â· `TASK-088` gains `TASK-100` as a dependency; ordering edits touch
    done tasks `TASK-027`, `-060`, `-065`, `-070`, `-072`, `-077`, `-080` (description only, no rework).
  Contracts and ADRs: none. `ADR-007`/`ADR-008` (Next/Drizzle) unaffected by a transitive `postcss` pin.
  Tests: none weakened or removed. The `@tongdontv/admin` suites are being repaired by a concurrent
    session (`claim/TASK-099`), so this change does not touch them.
  Effort / schedule / risk: ~1â€“2h (confidence: high). Risk: low â€” `postcss` override must keep `next build`
    green, verified in this task; a postcss major beyond 8.x would be a separate CR.

## CR-036: Per-item Category/Collections/Genres/Tags on every Content Studio item; remove standalone Categories & Collections surface (`TASK-101`)
Status: approved
Class: scope
Proposed by: builder (xx session, 2026-12-21)  Raised from: human owner directive ("remove Categories and Collections; add Categories, Collections, Genres, Tags on all Content studio item - Movies, Tv Shows, Live Tv, Videos, Shorts; copy the implementation from Person > Category/Tag")

**Change:**
1. Remove the standalone "Categories & Collections" Admin surface: delete `applications/web/admin/src/app/content/collections/page.tsx` and the `cnt-collections` level-2 nav group (Collections CRUD / Title Assignment & Order) from `admin-navigation.ts`; legacy `/content?section=collections` deep-links redirect to the Movies library (`/content`, stripped of the section param) instead of the removed route. The backend collections CRUD API (`/admin/collections`) and its repository stay â€” collection curation moves onto the item edit page.
2. Titles gain `metadata.categoryId` (single Category, copied from Person > Category in `content/persons/[id]/page.tsx`: `adminListCategories()` dropdown with "None" + link to the Category page) and `metadata.collectionIds` (multi-select Collections checkboxes with search, copied from the Person Tags pattern). Genres (`editGenres`) and Tags (`metadata.tagIds`) already exist on the shared `/content/[id]` editor and keep working unchanged.
3. Backend: new migration adds `titles.category_id` (FK to `categories`, ON DELETE SET NULL) â€” collection membership stays canonical in `collection_items`, serialized read-side as `metadata.collectionIds` via a repository lookup so the two representations never diverge. `TitleWriteSchema` (strict) gains `categoryId: uuid|null` and `collectionIds: uuid[]`; the service validates referenced category/collections exist (`404`-style validation error via `ApiError` BAD_REQUEST/422 contract) and syncs `collection_items` on title create/update; `serializeTitleSummary` exposes both fields. Shared models (`TitleMetadataDto`) gain `categoryId`/`collectionIds`.
4. The shared `/content/[id]` editor serves all five libraries (Movies/TV Shows/Live TV/Videos/Shorts) plus create-draft entry, so the four fields appear on every Content Studio item with no per-library duplication.

**Why:** Operators assign taxonomy at the item, not on a separate page; the standalone page lists raw title UUIDs and forces context-switching. Person edit already proves the dropdown + searchable-checkbox pattern.
**Impact analysis:**
  Requirements/stories: CAP-003, US-004, US-005
  Slices and tasks: adds `TASK-101`; no existing task scope changes (done tasks keep history)
  Contracts and ADRs: additive OpenAPI/DTO fields on title write/read (`categoryId`, `collectionIds` in metadata); `contracts/ui_contracts.md` checked for the removed nav group
  Tests: failing-first API tests (category/collections round-trip on create+update, unknown ids rejected, collection_items sync both directions), admin tests (fields present + save payload on edit page for a non-movie type, nav group gone, legacy redirect), updated CR-007 module-2/cr009 shell/cr032 navigation + E2E specs that referenced the removed surface
  Effort / schedule / risk: ~2h, low-medium risk (repository SQL touches every title read path; mitigated by memory-repo parity tests + typecheck)
Options: A (canonical `collection_items` + service sync, category FK column) | B (denormalized `collection_ids` jsonb on titles, collections API becomes derived) | C (UI-only quick toggles writing via collections API, no title fields)
Recommended: A â€” single source of truth stays `collection_items` (experience widgets already resolve it); B duplicates membership and drifts.
Decision: Human owner directive 2026-12-21 (this request adopts it verbatim).
Outcome: Approved; queued as `TASK-101`.

## CR-037: Manage Collections, Genres & Tags from every library menu; media edit only assigns existing items (`TASK-102`)
Status: approved
Class: scope
Proposed by: builder (xx session, 2026-12-21)  Raised from: human owner directive ("Implementation of genres, tags, collections is different from Media edit mode to Main Menu items... Collections, Genres, Tags should be available on each Menu items - Movies, TV Shows, Live TV, shorts, Videos... they are mean to create a custom collections, genres, and tags while editing media only choose the create items to assigned that particular media a collection and genre and tag items"; scope confirmed: shared sets reachable from every menu, not per-library silos)

**Change:**
1. Each of the five library menus (Movies, TV Shows, Live TV, Videos, Shorts) gains level-3 management entries: Collections, Genres, Tags â€” linking to the shared management pages scoped by the originating library (`?from=<libraryId>`), so operators create/rename/delete taxonomy items from any menu. Management is shared (not per-library silos): items created once can be assigned to any media type.
2. Restored Collections management page (`/content/collections`) with per-library usage counts (titles in this library vs total), CRUD (rename, slug, kind, sort order, active flag, title assignment), replacing the removed CR-036 standalone surface as a *management* page (assignment to a specific media still happens on `/content/[id]`).
3. New Genres management: first-class `genres` table (migration) + CRUD API (`/admin/genres`) mirroring the tags/categories taxonomy module; `titles.genres` jsonb stays the canonical assignment storage but is now assignment-only (validated against the genres table on title write, unknown names rejected with `ERR_VALIDATION`).
4. Media edit (`/content/[id]`) becomes assignment-only for Genres and Tags: the free-text "type a new genre/tag and press Enter" affordances are removed â€” editors pick from existing managed items (search + checkbox/chip pickers), with links to the management pages. Categories/Collections sections (CR-036) already follow this pattern and stay.
5. Tags management page gains a "Library" chip row (All libraries + the five menus) showing per-library usage counts, mirroring Collections; Categories management stays under Person (unchanged â€” out of this CR's directive which names Collections, Genres, Tags).

**Why:** CR-036 made edit-mode the only taxonomy surface, which conflates creating taxonomy items with assigning them. Operators expect to curate Collections/Genres/Tags from the library menus and only pick existing items while editing a media.
**Impact analysis:**
  Requirements/stories: CAP-003, US-004, US-005
  Slices and tasks: adds `TASK-102`; `TASK-101` history kept (its nav-absence assertions are repointed to the new per-library level-3 entries, coverage not deleted)
  Contracts and ADRs: additive â€” new `/admin/genres` CRUD endpoints + `GenreDto`; title write now validates `genres[]` against the genres table (behaviour change: previously free-form strings). OpenAPI updated.
  Tests: failing-first API tests (genre CRUD, unknown-genre rejection on title write); admin tests (level-3 entries under all five libraries, assign-only editor with no free-text genre entry, management pages reachable via `?from=` chip); updated CR-007/CR-009/CR-016/CR-032 suites + live E2E where they asserted assign-only or absent surfaces
  Effort / schedule / risk: ~3h, low-medium risk (genres table + validation touches every title write path; mitigated by memory-repo parity tests)
Options: A (shared taxonomy, per-menu entry points, assign-only editor) | B (per-library siloed taxonomy tables) | C (keep CR-036 edit-mode creation)
Recommended: A â€” matches the directive and the confirmed "shared per menu" scope decision; B fragments assignments across types.
Decision: Human owner directive 2026-12-21; shared-vs-silo question answered "Shared per menu" by the owner.
Outcome: Approved; queued as `TASK-102`.

## CR-035: Correct Admin Console CORS origin port in environment schema
Status: proposed
Class: bug
Proposed by: builder/cc-20261220-001637   Date: 2026-12-20   Raised from: human (README review)
Change: Update the `CORS_ORIGINS` example row in `.specs/implementation/infrastructure.md` (section "Environment variable schema") from `http://localhost:3000,http://localhost:3001` to `http://localhost:3000,http://localhost:3101` to match the Admin Console dev server port (`next dev -p 3101`).
Why: The Admin Console dev script runs on port 3101, but the spec example, the API config default (`applications/backend/api/src/core/config.ts`), `.env.example`, the root `.env` template, and `applications/web/frontend/scripts/demo-s000.mjs` all list port 3001, so a stock local setup blocks Admin Console browser requests with CORS errors.
Impact analysis:
  Requirements/stories: CAP-001 (local development tooling only)
  Slices and tasks: no task scope change; TASK-004/TASK-005 artifacts corrected in place
  Contracts and ADRs: none â€” example row correction only, no behavior contract change
  Tests: `pnpm --filter @tongdontv/api typecheck` (config default change); no test pins the old default
  Effort / schedule / risk: negligible (< 10 min), low risk
Options: A (align all references to port 3101) | B (move Admin dev server to port 3001)
Recommended: A â€” `current_state.md` and completed TASK-034+ E2E evidence already reference 3101
Decision:
Outcome:

## CR-038: Admin Panel UI Cleanup and Improvement (Global shell, Content Studio, App Experience Widget Studio)
Status: approved
Class: scope
Proposed by: integrator session, 2026-12-21  Raised from: human owner directive (Admin Panel UI Cleanup and Improvement; work on main)

**Change:**
1. Global shell: remove "Admin Studio" logo sub-label; remove Level-3 menu descriptions (and the `description` field) from all menu items; remove "Level 3 Sections" kicker from the 2nd sidebar; header shows breadcrumbs only (drop the duplicated H1 title row); more left/right padding on sidebar + sub-sidebar; improved spacing/padding throughout.
2. Content Studio: all library action buttons (Submit for review, Bulk Approve/Publish, Send to Draft, Territorial Rights, Delete Selected, Advanced Filter, Import, New Draft) become icon-only with hover tooltips (`aria-label`+`title`+`data-hint`), enabling one-row toolbar; remove duplicated in-page breadcrumbs (header breadcrumbs are canonical); Person > Collections/Category/Tags and New Title/New Draft creation become library-independent (Person route resolves to Person, not Movies; shell "+ New Title" is scoped to the active library); implement a real Global "Media & Assets Manager" page at `/content/assets` (presigned multi-kind upload + asset processing drawer) replacing the dead `/content?section=assets` link.
3. App Experience: Pages list view fullwidth; rename Section -> Widget in the 3-Pane Widget Studio (toolbox, stack, properties); toolbox + properties panes sticky/static while the stack scrolls; widget categories expand/collapse; widgets as square thumbnails in two columns (icon + add button + name); draggable widget stack (existing HTML5 DnD formalised with drop indicators + up/down fallback retained); Widget Properties controls grouped into tabs; Device Layout Preview removed from inline position â€” combined desktop/mobile/tablet/TV icon group in the page header opens a dimmed/blurred modal preview.

**Why:** duplication and verbose labels waste vertical space; icon toolbar fits one row; Person/library routing collisions send operators to Movies; Assets Manager menu points at a non-existent section; Widget Studio needs focusable sticky panes and a modal device preview.
**Impact analysis:**
  Requirements/stories: CAP-003, US-004, CAP-006
  Slices and tasks: adds `TASK-104`; no contract/API change except the new `/content/assets` Admin page reusing existing presigned-upload endpoints
  Contracts: `contracts/ui_contracts.md` reviewed; Level3 `description` field removed (roadmap page renders it â€” updated)
  Tests: new `admin-ui-cleanup` suite; repoint CR-009 shell / CR-016 / CR-019 / bulk-actions / navigation suites that asserted removed labels/descriptions (coverage repointed, not deleted)
  Effort / schedule / risk: ~4h, low-medium risk (toolbar Button API is text-based; icon-only uses native buttons with the existing `data-hint` tooltip system)
Options: A (this CR) | B (keep labels, CSS-only compaction)
Recommended: A â€” matches directive verbatim.
Decision: Human owner directive 2026-12-21.
Outcome: Approved; queued as `TASK-104`.

## CR-034: Automated WF-001 Scheduled Publish & Rights-Expiry Worker (`TASK-103`)
Status: approved
Class: technical
Proposed by: builder/xx-20261220-065041   Date: 2026-12-20   Raised from: human review of WF-001 pending implementation (scheduled-publish automation, rights-window expiry unpublish)
Change: Add the periodic worker `applications/backend/workers/media/publish_scheduler.ts` to promote due scheduled titles only after fire-time publish-blocker evaluation, unpublish published titles with no active allowed territory right to the existing `draft` status, write append-only system audit rows, and perform conditional/versioned updates for race safety and idempotency. No API, schema, enum, or DTO changes.
Why: WF-001 requires scheduled publish and expiry processing; no scheduler existed.
Impact analysis:
  Requirements/stories: CAP-003, US-005, DR-002, DR-004
  Slices and tasks: TASK-103 (renumbered from the draft TASK-099 because TASK-099 was already assigned on main to the CR-032 Content Studio follow-up); depends on TASK-014.
  Contracts and ADRs: none.
  Tests: failing-first worker sweep tests for due/not-due, blocker recheck, rights validity, idempotency, races, and redacted audit metadata.
  Effort / schedule / risk: ~1.5â€“2h, low risk.
Options: A (dedicated scheduler worker; expired rights return to draft) | B (read-side hiding only) | C (new unpublished status and migration)
Recommended: A; a new unpublished status is a separate schema change.
Decision: Human project owner said "proceed" on 2026-12-20; task ID renumbering to TASK-103 is a collision-avoidance correction, with behavior unchanged.
Outcome: Implemented in this PR; evidence recorded in `.specs/state/completed/TASK-103.md`.

## CR-039: Admin-controllable Live TV guide widget (`TASK-105`)
Status: approved
Class: technical
Proposed by: builder (2026-12-22)  Raised from: human owner directive ("Make the Flutter desktop Live TV screen controllable from Admin App Experience" via a dedicated `live_tv_guide` widget; schedule/EPG storage and endpoint to follow).

**Change:**
1. Contracts (additive): add `live_tv_guide` to `ExperienceSectionType` and `ExperienceStarterWidgetType` in `packages/react/shared_models`, `packages/shared/api_contracts/openapi.json`, the backend content service section/starter unions, and `ExperiencePageCreateSchema.starterWidgetType`. No new DTO fields: bindings reuse existing section fields.
2. `live_tv_guide` bindings: `collectionId` / `titleIds` select the channel source (hydrated `items`); an explicit source with zero resolved channels renders an empty state. `genres` filters channels by category/genre (case-insensitive). `maxItems` caps visible channels. `layoutVariant` selects hero mode: `follow_live` (default) follows the selected programme, `pinned` keeps the hero on the first channel. `displayMode` `tabs` (default) shows the Movies tab, `grid` hides it.
3. Starter pages: the Admin `live-tv` default starter page uses `live_tv_guide`; the backend create-page starter for `live_tv_guide` seeds `layoutVariant: "follow_live"` and `displayMode: "tabs"`.
4. Desktop renderer: the existing fixed Live TV screen (`DesktopLiveTvPage`) honours the bindings over the bundled mock schedule. Bound channels resolve against the mock schedule by id, slug or normalized name; unmatched bound channels receive a deterministic synthesized mock schedule. A `live_tv_guide` section on any page, or the placeholder-only `live-tv` starter page, renders the dedicated Live TV screen (other authored sections on such a page are superseded in this slice). `genres` and `maxItems` are applied after channel resolution.
5. Admin Studio: add the Live TV Guide widget to the toolbox with layout controls (Hero mode, Show Movies tab, Max channels, Category filter), a data-tab channel picker backed by `live_tv` catalog titles, collection-binding label, canvas summary chips, page directory description, and create-page starter option.
6. Out of scope (next slice): real schedule/EPG persistence and an XMLTV/M3U schedule endpoint. This slice keeps the bundled mock schedule; web frontend safely ignores `live_tv_guide`.

**Why:** The Admin Experience builder previously had no way to configure the Flutter desktop Live TV screen; operators need per-channel, category, hero-mode and tab visibility control from the existing widget studio without changing desktop visual structure.
**Impact analysis:**
  Requirements/stories: CAP-003, US-004, CAP-006
  Slices and tasks: adds `TASK-105`
  Contracts and ADRs: additive enum values only (`live_tv_guide`); OpenAPI and shared models updated; no schema migration
  Tests: desktop tests for guide channel resolution, empty state, pinned hero, hidden Movies tab and live_tv_guide bootstrap binding; API test for live_tv_guide round-trip, DR-002 filtering and starter section defaults; admin helper tests for toolbox/meta/draft/starter/payload
  Effort / schedule / risk: ~2h, low-medium risk (mock schedule only; bound channel metadata has no genres so filtering uses category/genres available on resolved mock channels)
Options: A (dedicated `live_tv_guide` widget with existing-field bindings) | B (reuse generic rails for Live TV)
Recommended: A - keeps the desktop Live TV visual structure fixed while exposing operator bindings, without new DTO fields.
Decision: Human owner approved ("sure proceed") the proposed plan on 2026-12-22.
Outcome: Implemented in this slice under `TASK-105`.

## CR-040: Live TV schedule storage, public/admin endpoints and desktop consumption (`TASK-106`)
Status: approved
Class: technical
Proposed by: builder (2026-12-22)  Raised from: human owner directive ("start the implementation" for the follow-up slice to CR-039: move the Live TV schedule/EPG from the bundled mock into backend storage + endpoint and have desktop consume it).

**Change:**
1. Schema (additive): new table `live_tv_programmes` (`id uuid PK`, `tenant_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001'`, `channel_title_id uuid NOT NULL REFERENCES titles(id) ON DELETE CASCADE`, `title varchar(255) NOT NULL`, `description text NOT NULL DEFAULT ''`, `episode varchar(80)`, `starts_at timestamptz NOT NULL`, `ends_at timestamptz NOT NULL`, `is_movie boolean NOT NULL DEFAULT false`, `created_at`, `updated_at`, `CHECK (ends_at > starts_at)`), indexes on `(channel_title_id, starts_at, ends_at)` and `(starts_at, ends_at)`. Migration `20261222000000_live_tv_schedule.sql` + `.down.sql`. Channels remain `titles` rows of type `live_tv` using existing `slug`, `title`, `genres`, `channel_number`, `stream_url` and artwork columns.
2. Public endpoint: `GET /api/v1/live-tv/schedule?from=&to=&channel=`. Defaults `from = now - 2h`, `to = now + 26h`; rejects `from >= to` with `400 ERR_VALIDATION`. Returns published, publish_at-due, territory-right-visible (country from `x-country-code`, default `US`; DR-002) `live_tv` channels that have at least one programme overlapping `[from, to)`, ordered by channel number then name, each with `id`, `slug`, `name`, `channelNumber`, `streamUrl`, `category` (first genre or `Live`), `genres`, `artworkUrl` (`backdropUrl ?? thumbnailUrl ?? posterUrl`), and `programmes` (`id`, `title`, `description`, `episode`, `start`, `end`, `isMovie`; ordered by start). Optional `channel` filters by channel slug. Envelope `{ data: LiveTvChannel[], window: { from, to } }`.
3. Admin endpoints (EDITOR_ROLES): `GET /api/v1/admin/live-tv/schedule?channelId=` returns channel metadata + all programmes ordered by start (`404` when channel missing; `400` when the title is not `live_tv`); `PUT /api/v1/admin/live-tv/schedule` replaces a channel's programmes (`{ channelId, programmes: [{ title, description?, episode?, start, end, isMovie? }] }`, max 500, each `start < end`), records `cms.live_tv.schedule.replace` success audit with redacted `{ programmeCount }` (DR-004), and returns the saved channel schedule.
4. Repository: `ContentRepository` gains `listPublishedLiveTvSchedule`, `listLiveTvProgrammes` and `replaceLiveTvProgrammes` with in-memory and PostgreSQL implementations; deleting a title also removes its programmes (FK cascade in Postgres).
5. Desktop: `TongdonDioClient.getLiveTvSchedule` + DTOs (`LiveTvScheduleDto`, `LiveTvChannelDto`, `LiveTvProgrammeDto`). `desktop_live_tv.dart` maps fetched channels to `DesktopLiveChannel` (category and hero artwork come from bundled clean-room assets mapped by category; programmes use deterministic bundled stills when live), and `buildDesktopLiveTvGuideChannels` accepts an optional fetched channel list so all matching `live_tv_guide` bindings apply over it (unmatched explicit bindings are skipped for fetched data). `desktop_app.dart` fetches the schedule when the page is the Live TV template or contains `live_tv_guide`, uses fetched channels when non-empty, and falls back to the bundled mock when the request fails or returns no scheduled channels.
6. Out of scope: Admin schedule editor UI (admin read/replace API only), XMLTV/M3U feeds, live channel playback changes, and seeding demo rows in a migration (local demo rows may be seeded directly into the developer database, consistent with TASK-090/091).

**Why:** CR-039 made the desktop Live TV screen configurable from Admin, but its EPG still came from bundled mock data, so operators could not publish real schedules. Backend storage plus a DR-002 schedule endpoint lets desktop show real published channel schedules while keeping the visual structure fixed and the mock as a resilient fallback.
**Impact analysis:**
  Requirements/stories: CAP-003, US-004, CAP-006, DR-002, DR-004
  Slices and tasks: adds `TASK-106`
  Contracts: additive endpoints/schemas in OpenAPI and `contracts/api_contracts.md`; new table documented in `contracts/database_schema.md`; no changes to existing DTO fields
  Tests: backend schedule round-trip/window/DR-002/role/validation/audit tests; networking schedule parsing test; desktop fetched-schedule mapping, guide binding over fetched data and mock fallback tests
  Effort / schedule / risk: ~3h, low-medium risk (desktop still depends on bundled assets for channel artwork; admin editor UI is a later slice)
Options: A (new `live_tv_programmes` table keyed to `live_tv` titles + public/admin endpoints + desktop fetch with mock fallback) | B (store schedule JSON on titles) | C (XMLTV file endpoint only)
Recommended: A - channels already live in `titles` with channel metadata, and a normalized programme table supports window queries and per-channel replacement.
Decision: Human owner approved the plan and said "start the implementation" on 2026-12-22.
Outcome: Implemented in this slice under `TASK-106`.

## CR-041: Admin Live TV Schedule & EPG editor (`TASK-107`)
Status: approved
Class: technical
Proposed by: builder (2026-12-22)  Raised from: human owner directive ("proceed implementing the Live TV module").

**Change:**
1. Shared models (additive): add `LiveTvProgrammeDto`, `LiveTvProgrammeInputDto`, `LiveTvChannelScheduleDto` and `LiveTvScheduleReplaceRequestDto` to `packages/react/shared_models/src/index.ts`, mirroring the existing CR-040 admin schedule response and replace payload. No backend contract or schema change.
2. React API client: add `adminGetLiveTvSchedule(channelId)` (`GET /api/v1/admin/live-tv/schedule?channelId=`) and `adminReplaceLiveTvSchedule(input)` (`PUT /api/v1/admin/live-tv/schedule`) wrapping the existing CR-040 admin endpoints.
3. Admin Console route `/content/live/schedule` ("Live TV Schedule & EPG"): channel picker backed by `adminListTitles({ type: "live_tv" })` with `?channel=<id>` selection (defaults to the first channel), channel metadata summary and edit-channel link, editable programme rows (title, start/end datetime-local, episode, description, movie flag), add/remove rows, client-side validation (required title, valid dates, end after start, field lengths, max 500 programmes), save via replace + reload/reset, success/error toasts, loading/empty/error states, and an empty-channels state linking to `/content/new?library=live`.
4. Admin navigation & entry points: add the "Schedule & EPG" level-3 entry under Content Studio > Live TV, a Live TV library toolbar link, and an "Open schedule" link on `live_tv` edit pages.
5. Out of scope: backend/API/schema changes, desktop/networking changes, XMLTV/M3U feeds, consumer-web changes, and bulk schedule editing across channels.

**Why:** CR-040 added the schedule storage and audited admin read/replace endpoints but left the operator UI out of scope. This slice completes the Live TV module in Admin so operators can curate channel EPGs that desktop consumes via `/api/v1/live-tv/schedule`.
**Impact analysis:**
  Requirements/stories: CAP-003, US-004, CAP-006
  Slices and tasks: adds `TASK-107`
  Contracts/ADRs: `contracts/ui_contracts.md` Admin Console route row updated for `/content/live/schedule`; no API contract or schema change
  Tests: api-client test for schedule read/replace; admin page tests for channel loading/selection, schedule load, add/edit/remove rows, validation, PUT payload, success/error toasts and axe; navigation test for the new Live TV sub-entry
  Effort / schedule / risk: ~2-3h, low risk (admin UI only over existing endpoints)
Options: A (dedicated `/content/live/schedule` editor page + shared client methods) | B (embed schedule editor as a tab on `/content/[id]`) | C (JSON textarea over the API)
Recommended: A - keeps channel metadata editing and EPG authoring separate, reuses the fixed channel list endpoint, and gives the Live TV library menu a direct surface.
Decision: Human owner approved by saying "proceed implementing the Live TV module" on 2026-12-22.
Outcome: Implemented in this slice under `TASK-107`.

## CR-042: Live TV taxonomy decision + Create Channel & Stream module (\TASK-108\)
Status: approved
Class: technical
Proposed by: builder (2026-12-22)  Raised from: human owner directive ("The Create Channel and Stream page module is not implemented yet / determine requirements of Collections, Genres and tags for LiveTV whether to keep or remove, if to keep, implement").

**Change:**
1. Live TV taxonomy decision â€” **keep** Collections, Genres and Tags for Live TV, consistent with the shared CR-036/CR-037 taxonomy across all five libraries including \live_tv\:
   - Genres are operationally meaningful: genres are managed, assign-only names, and the public \GET /api/v1/live-tv/schedule\ response derives each channel's \category\ from its first genre (falling back to \Live\) and returns the full ordered \genres\ list for clients.
   - Collections and Tags remain editorial/Admin catalog metadata attached through the existing per-title metadata fields (\categoryId\, \collectionIds\, \	agIds\); they are not part of the public Live TV schedule contract.
   - The per-library \/content/collections?from=live\, \/content/genres?from=live\ and \/content/tags?from=live\ management pages and Live TV level-3 navigation entries stay as-is.
2. Admin Console route \/content/live/create\ ("Create Channel & Stream"): dedicated module for creating a \live_tv\ channel draft over the existing \POST /api/v1/admin/titles\ contract (\dminCreateTitle\), with:
   - Channel fields: Channel name, URL slug (auto-slug from name until manually edited), Channel number, Stream URL (optional; \http(s)\ URL validation when provided), Synopsis, Maturity rating.
   - Assign-only taxonomy pickers loaded from \dminListCategories\, \dminListCollections\, \dminListGenres\ and \dminListTags\: single Category dropdown, Collections multi-select, ordered Genres picker (with a note that the first selected genre becomes the public guide category and falls back to \Live\), Tags multi-select; links to the Live TV-scoped management pages (\?from=live\) to create missing entries.
   - Loading skeletons, taxonomy load error with retry, client validation, API error toast, success toast plus result links to edit the channel (\/content/:id\), open its schedule (\/content/live/schedule?channel=:id\) and return to Live TV (\/content/live\).
3. Entry points: the Content Studio > Live TV "Create Channel & Stream" level-3 entry, the Live TV library toolbar "New draft" action, legacy \?section=create\ redirect for the Live TV library and the Schedule empty-channels CTA all target \/content/live/create\. \/content/new?library=live\ renders the same dedicated screen for back-compat; other libraries keep the generic create form.
4. Out of scope: backend/API/schema changes, desktop/networking changes, consumer-web changes, and removing/renaming the existing taxonomy management pages.

**Why:** The generic \/content/new?library=...\ form has no channel/stream fields and accepts free-text genres that the CR-037 backend rejects for unmanaged names, so operators could not create a valid Live TV channel from the dedicated Live TV menu entry. This slice completes the Live TV module in Admin while keeping taxonomy shared across libraries.
**Impact analysis:**
  Requirements/stories: CAP-003, US-004, CAP-006, DR-002
  Slices and tasks: adds \TASK-108\
  Contracts/ADRs: \contracts/ui_contracts.md\ Admin Console route row updated for \/content/live/create\; no API contract or schema change
  Tests: new admin page test for Live TV channel creation (taxonomy loading/errors, auto-slug, validation, ordered genre selection, request body, success links, axe); updated navigation, library/toolbar and schedule empty-state link expectations; \/content/new?library=live\ back-compat check
  Effort / schedule / risk: ~2-3h, low risk (admin UI only over existing endpoints)
Options: A (dedicated \/content/live/create\ module with assign-only taxonomy pickers over existing create endpoint) | B (extend the generic \CreateTitleForm\ with conditional Live TV fields) | C (remove taxonomies from Live TV)
Recommended: A - keeps channel/stream creation and taxonomy assignment purpose-built for Live TV without disturbing the other libraries' create flows.
Decision: Human owner directed the determination and implementation on 2026-12-22; resolution recorded as keep + dedicated module.
Outcome: Implemented in this slice under \TASK-108\.

## CR-043: Content Studio routing, taxonomy scope & navigation stability (TASK-109)
Status: approved
Class: technical
Proposed by: builder (2026-12-22)  Raised from: human owner defect report ("I found alot of routing issues for all the Content Studio ... when clicking an item from Sidebar or the Sub Sidebar, the screen seems to blink or refreshes").

**Change:**
1. Query-aware Content Studio navigation resolution (`applications/web/admin/src/lib/admin-navigation.ts`):
   - `parseNavQuery(search)` extracts `module`, `section`, `library`, `from`; `resolveActiveLevel2` accepts that context (or the legacy `?section=` string) as its third argument.
   - Shared taxonomy routes (`/content/collections`, `/content/genres`, `/content/tags`) resolve to the library in `?from=` (`movies`, `tv`, `live`, `videos`, `shorts`); bare routes default to Movies. Person resolves only for `/content/persons*`, `/content/categories`, and `/content/tags?from=persons`. `/content/collections` and `/content/genres` never resolve to Person.
   - `/content/new?library=<id>` resolves to that library's level-2; `/content/import-wizard?library=<id>` stays under the root Import level-2 with library-scoped level-3.
   - Removes the `cnt-person-collections` nav entry (Person keeps Category and Tag only).
   - `hrefMatchesLocation` + `resolveActiveLevel3` match level-3 items by pathname and all of their query params (preferring the most specific), honor a selected level-3 id only while it still matches the current URL, and otherwise fall back to the first level-3 item.
2. Reactive shell location (`applications/web/admin/src/lib/use-location-search.ts`, `applications/web/admin/src/components/admin-shell.tsx`):
   - Adds `useLocationSearch()` (History API pushState/replaceState patch + `popstate`/`hashchange`, `useSyncExternalStore` with SSR snapshot `""`) so AdminShell reacts to query-only navigation without requiring `useSearchParams` mocks in every page.
   - Resets transient dock/L3 overrides on `pathname + search` changes instead of pathname-only snapshots, so `?from=`/`?library=` switches update the active level-2, level-3, breadcrumbs, sub-sidebar and context CTA immediately.
3. Taxonomy management pages (`/content/collections`, `/content/genres`, `/content/tags`):
   - Wrap the client page in `Suspense` and read `?from=` reactively via `useSearchParams()` (`parseFromParam` shared helper); chips call `router.replace(pathname + qs, { scroll: false })` to update/remove `from`.
   - Collections and Genres treat legacy `?from=persons` as unscoped/all-libraries; Tags keeps Person scope (`?from=persons`) as the full shared tag list (no library-usage filter).
   - Context-aware headers and cross-links: media scope links back to the library route/label and preserves `?from=` on sibling taxonomy links; Person scope (Tags) links back to `<< Persons` and Categories with no Collections link; unscoped scope links back to `<< Content Studio`.
   - Content edit page taxonomy links append `?from=<libraryId>` computed from the title type; Person directory, Person edit and Categories link Tags to `/content/tags?from=persons`.
4. Removes replay-causing entry animations from shell chrome and content wrappers in `applications/web/admin/src/app/globals.css` (`.admin-logo-text`, `.admin-sidebar-module-meta`, `.admin-sidebar-link-label`, `.admin-subsidebar`, `.admin-main > *`) while keeping the keyframes and reduced-motion rules. Every page mounts its own `AdminShell`, so these animations replayed on each client navigation and produced the blink/refresh effect.
5. Out of scope: backend/API/schema changes, desktop/Flutter/consumer-web changes, removing shared taxonomy from any of the five libraries.

**Why:** Content Studio taxonomy and create routes were resolving to Person or Movies regardless of `?from=`/`?library=` (because `resolveActiveLevel2` hardcoded taxonomy routes to Person and the shell snapshotted query params only on pathname changes), taxonomy chips did not update the URL or react to query-only navigation, and shell/content entry animations replayed on every page render.
**Impact analysis:**
  Requirements/stories: CAP-003, US-004, CAP-006
  Slices and tasks: adds `TASK-109`
  Contracts/ADRs: `contracts/ui_contracts.md` Admin Console route row updated for query-aware Content Studio shell resolution and taxonomy scoping; no API contract or schema change
  Tests: updated navigation resolver expectations + new routing tests for `?from=`/`?library=` level-2/level-3 resolution, taxonomy chip URL updates, scope reactivity, Person Tag scope, content-edit library-scoped taxonomy links, Person Collections removal and shell animation removal; targeted admin regression suite, typecheck, lint and build
  Effort / schedule / risk: ~2h, low risk (admin UI/navigation only)
Options: A (query-aware nav resolver + reactive shell + URL-driven taxonomy scoping + static shell chrome) | B (per-library hardcoded taxonomy routes) | C (reload full page per navigation)
Recommended: A - keeps one shared taxonomy surface across all five libraries while making the active navigation and page scope derive from the URL.
Decision: Human owner directed the routing/navigation fix on 2026-12-22.
Outcome: Implemented under `TASK-109`.

## CR-044: Multi-DRM Playback Stack (Widevine, FairPlay, PlayReady) & PlaybackAuthorizationDto DRM Contract
Status: approved
Class: technical
Proposed by: agent/ag-20261222   Date: 2026-12-22   Raised from: human requirement ("Reqruiements is to use Widevine/Fairplay/PlayReady")

**Change:**
1. Adopt **Shaka Player** (`shaka-player`, Apache 2.0) as the headless MSE/EME playback engine for Consumer Web (`applications/web/frontend`), Admin preview (`applications/web/admin`), LG webOS (`applications/tv/webos`, with native HLS fallback), and Flutter Desktop (`applications/flutter/desktop` via WebView2/WKWebView bridge behind `PlaybackEngineAdapter`, subject to `SPK-002B`).
2. Adopt **`better_player_plus`** (Apache 2.0) or `video_player` + native DRM channel behind `PlaybackEngineAdapter` (`packages/flutter/playback`) for Flutter Mobile (`applications/flutter/mobile`: Widevine L1/L3 on Android, FairPlay on iOS).
3. Retain **`androidx.media3:media3-exoplayer`** (`1.5.1`, Apache 2.0) for Android TV / Google TV (`applications/tv/android-tv`) with `MediaItem.DrmConfiguration` for Widevine L1/L3 (and PlayReady where supported).
4. Extend `StreamingProviderAdapter`, `PlaybackAuthorizationDto` (`contracts/api_contracts.md`, `packages/shared/api_contracts/openapi.json`), and shared client models (`packages/react/shared_models`, `packages/flutter/networking`) with optional `drm` configuration (`widevineLicenseUrl`, `playreadyLicenseUrl`, `fairplayLicenseUrl`, `fairplayCertificateUrl`, `headers`) while preserving `DR-005` redaction.
5. Package protected streams as CMAF (`cenc` AES-CTR for Widevine/PlayReady and `cbcs` AES-CBC for FairPlay/modern devices) behind `StreamingProviderAdapter`.
6. Record `ADR-011` in `state/decisions_log.md` upon approval.

**Why:** Current Web (`<video>`) and Flutter (`InMemoryPlaybackEngine` stub; `SPK-002` clear-stream `media_kit` evaluation) lack commercial multi-DRM (`Widevine`, `FairPlay`, `PlayReady`) support. `media_kit` (`libmpv`) does not ship proprietary CDMs for desktop DRM, whereas browser/WebView EME (`Shaka Player`) and native mobile/TV engines (`Media3`, `AVPlayer`) provide standard-compliant Widevine, PlayReady, and FairPlay decryption under MIT/Apache-2.0-compatible licenses.
**Impact analysis:**
  Requirements/stories: CAP-005, CAP-007, US-005, NFR-SEC-001, NFR-A11Y-001, NFR-A11Y-002, NFR-I18N-001
  Slices and tasks: Follow-up to `S-004` / `SPK-002`; new client/backend DRM implementation tasks to be scheduled upon approval and `SPK-002B` completion.
  Contracts and ADRs: `contracts/api_contracts.md`, `packages/shared/api_contracts/openapi.json`, `state/decisions_log.md` (`ADR-011`)
  Tests: Adapter contract tests, Shaka EME mock/integration tests, Flutter `PlaybackEngineAdapter` tests, `DR-005` license-URL/header redaction tests, and `SPK-002B` desktop spike verification.
  Effort / schedule / risk: ~16â€“24h across backend contract + Web/Flutter/TV clients; medium risk on Desktop/TV hardware CDM & `cenc`/`cbcs` matrix (mitigated by `SPK-002B`).
Options: A (Shaka Player across Web/webOS/Desktop-WebView + `better_player_plus` Mobile + Media3 Android TV) | B (Custom C++/WinRT PlayReady + Swift FairPlay native desktop plugins) | C (`media_kit` clear-only without DRM)
Recommended: A â€” satisfies Widevine/FairPlay/PlayReady across all targets with Apache 2.0 / MIT-compatible licensing and maximum code reuse.
Decision: Human project owner ("Approved", 2026-12-23), Option A approved.
Outcome: Applied `ADR-011` (`state/decisions_log.md`), updated `contracts/api_contracts.md` and `packages/shared/api_contracts/openapi.json`, and scheduled `TASK-110`â€“`TASK-113` in `execution/tasks.md`.

## CR-045: Admin Console spacing scale and layout polish (`TASK-114`)
Status: approved
Class: technical
Proposed by: builder/xx-20261223-spce   Date: 2026-12-23   Raised from: human request ("UI Improvement: Find bad UI layouts, spacings, paddings and improve", scope confirmed: Admin only)
Change: Introduce a compact 4px-based spacing-token block in `applications/web/admin/src/app/globals.css` (`--space-1..6`, `--page-pad`, `--dock-clearance`, `--touch-min`) and apply it to the Admin shell only: main canvas padding, right-pane gap/clearance, header wrapping, toolbar/table scroll wrappers, KPI/form/grid gaps, and responsive breakpoints. No API, schema, route, or token-contract changes; Crimson-Obsidian colors/radii/typography unchanged.
Why: Audit found `main` padding `10px 12px`, workspace padding `10px`, right-pane gap `10px`, off-scale gaps (5/6/7/14px), `white-space: nowrap` header crumbs, toolbar `flex-wrap: nowrap; overflow-x: auto` that clips actions, dock clearance `58px` that can hide content behind the fixed dock, and no tablet/phone block for grids/tables/header.
Impact analysis:
  Requirements/stories: CAP-006, US-004, NFR-A11Y-001
  Slices and tasks: adds `TASK-114` (depends on `TASK-104`)
  Contracts and ADRs: `contracts/design_system.md` spacing note recorded as implementation tokens only; no frozen contract value changes
  Tests: new `admin-cr045-spacing.test.ts` CSS assertions (tokens, page padding, dock clearance, wrapping, scroll wrappers, breakpoints); existing admin suite regression run
  Effort / schedule / risk: ~2h, low risk (CSS-only plus audit/jobs page wrappers; selectors and aria labels preserved)
Options: A (token-driven CSS polish in Admin only) | B (redesign shell layout) | C (patch single values without tokens)
Recommended: A - fixes the cramped/overflow issues while preserving the approved 3-level shell and CR-038 density.
Decision: Human project owner (2026-12-23, "Admin only"), Option A approved.
Outcome: Implemented under `TASK-114`.

## CR-046: Desktop Page Layout Sync â€” Widget Studio pages linked to Desktop pages, blank included (`TASK-115`)
Status: approved
Class: technical
Proposed by: builder/xx-20261223-210837   Date: 2026-12-23   Raised from: human ("Synchronization of Desktop Page Layouts from Admin Panel Page Builder â€” implement the Layout sync design from App Experience > Widget Studio to Respective Desktop Pages, even if blank start linking")
Change:
1. Desktop (`applications/flutter/desktop/**`): a page is **linked** when bootstrap returns a published config for `platform=desktop` (exact or `all`) â€” identified by `page.id`/`status == "published"` already present in the DTO, no contract change. Linked pages render **exactly** the Admin sections, including zero sections (blank linked page shows a calm empty state keyed `desktop-linked-blank-page`, never the native template). Draft/unpublished or missing pages keep the native template fallback. Publishing a blank Admin page therefore starts linking immediately; adding widgets in Widget Studio + Publish flows to Desktop on next load (no app restart; cache keyed by slug already revalidates on navigate).
2. Admin (`applications/web/admin/src/lib/experience-helpers.ts`): the `DEFAULT_STARTER_PAGES` for Movies/TV Shows/Videos change platform `web` â†’ `all` so the starter layouts published from App Experience are visible to Desktop (`all` matches `platform=desktop` in the backend resolver); the Studio page-platform picker already offers Desktop. No new endpoints, DTOs, or schema.
Why: Today `_resolveSections` treats "published but blank" identically to "not published" (both have no sections), silently substituting the native template â€” so a blank Widget Studio page never links, and starter pages seeded as `web` are invisible to Desktop bootstrap. The owner direction is to start linking even when blank.
Impact analysis:
  Requirements/stories: CAP-006, US-008, DR-002, DR-006
  Slices and tasks: adds `TASK-115` (S-010, depends on TASK-077, TASK-091, TASK-092, TASK-104, TASK-105); no existing callbacks/routes change
  Contracts and ADRs: none â€” `page.id`/`status` already in `HomeExperienceDto`/`ExperiencePageDto`; no OpenAPI/schema change
  Tests: Desktop widget tests (published-blank linked â†’ empty state, no template heroes; published-with-widgets â†’ exactly authored; draft/missing â†’ template fallback retained; Live TV guide opt-in unchanged); Admin helper assertion that every starter page targets a platform matching desktop (`all`/`desktop`)
  Effort / schedule / risk: ~2h, low risk (resolution predicate + empty state; template fallback preserved for unlinked pages)
Options: A (link on published identity, blank included; template only when unlinked) | B (link only when sections non-empty â€” status quo) | C (new `isLinked` bootstrap field)
Recommended: A â€” uses existing DTO identity, no contract churn; B is the reported bug; C is unnecessary.
Decision: Human project owner (2026-12-23, request above), Option A approved.
<Outcome: Implemented under `TASK-115` â€” Desktop links on published identity (blank included, linked-blank empty state, template fallback only when unlinked); Admin Movies/TV Shows/Videos starters now publish at platform `all`. Live `platform=desktop&pageSlug=shorts` bootstrap returns published `sections: []`; see `.specs/state/completed/TASK-115.md`.

## CR-032: Content Studio Restructure â€” Per-Media Libraries, Delete Actions, Import Wizards (`TASK-094`â€“`TASK-097`)

Status: approved
Class: technical
Proposed by: builder/xx-20261219-151605   Date: 2026-12-19   Raised from: human direction (Content Studio Improvement: delete action + bulk delete, remove Archive, separate Movies/TV Shows/Live TV/Videos/Shorts libraries with per-media navigation, `Content Studio > Import` menu with TMDB/OMDb/CSV import wizards reworking the CR-031 import card)
Decisions confirmed by human owner 2026-12-19:
- Library mapping reuses existing `TitleType` values plus one new `live_tv` type: Movies=`movie`, TV Shows=`series|season|episode`, Live TV=`live_tv`, Videos=`trailer|audio` (+ any unmapped types), Shorts=`short`.
- Delete = hard delete of the title row (assets/territory-right links removed), guarded: published titles must be unpublished first (`409 ERR_CONFLICT`); UI confirm dialog. Archive action/transition is removed from the Admin UI (backend `archived` enum value retained for one release to avoid breaking stored rows; no UI affordance).
- One parameterized library/edit page implementation driven by a per-media config (columns/fields per media), not ten duplicated pages.
- CSV import is server-side: wizard uploads CSV â†’ server validates rows â†’ creates drafts â†’ per-row results.
Change:
1. Backend (`TASK-094`, Content module + services + shared models/client + OpenAPI): add `live_tv` to `TitleType` (shared models, OpenAPI enum, DB check constraint via migration if one exists); `GET /admin/titles` gains a `type` query filter (repeatable/comma-separated, OR semantics) so libraries can be server-filtered; add `DELETE /admin/titles/:id` (hard delete, published-guard `409`, audited) and `POST /admin/titles/bulk-delete` (`{ ids: uuid[] }`, per-id results, audited as one action); add `POST /admin/titles/import/csv` accepting `{ rows: TitleWrite[] }` (max 500 rows) that reuses the create path and returns per-row `{ index, slug, status: "created" | "error", error? }` without aborting the batch. DTOs + client methods + OpenAPI operations (`adminDeleteTitle`, `adminBulkDeleteTitles`, `adminImportTitlesCsv`) covered in `openapi.test.ts`.
2. Admin navigation (`TASK-095`, `admin-navigation.ts`): under root `Content Studio`, replace `Content Library & Filters` with level-2 entries Movies, TV Shows, Live TV, Videos, Shorts (each â†’ its library route) and Import (â†’ `/content/import`); keep Categories & Collections and Media Assets Manager level-2 groups.
3. Admin libraries (`TASK-096`): five library routes (`/content`, `/content/tv`, `/content/live`, `/content/videos`, `/content/shorts` â€” `/content` = Movies) rendering one parameterized library component (per-media columns, create-draft defaults, server-side type filter, existing search/status/maturity filters + Advanced Filter drawer); row Delete action replaces Archive; toolbar gains selection-aware Bulk Delete with confirm dialog (blocked published ids reported); `/content/[id]` edit page shows type-specific sections (e.g. parent-series picker for season/episode, channel/stream fields for `live_tv`) from the same per-media config. `0` axe-core violations.
4. Admin import (`TASK-097`): new `/content/import` page with an Import menu (TMDb / OMDb / CSV). TMDb and OMDb wizards rework the CR-031 card into stepped flows (source â†’ search â†’ results â†’ confirm import as draft; IMDb-id direct lookup kept for OMDb). CSV wizard: file picker â†’ parse/preview (client-side parse of the file only; no keys involved) â†’ column sanity check â†’ submit rows to `adminImportTitlesCsv` â†’ per-row results panel. The CR-031 card is removed from `/content`.
Why: the single mixed Content Library forces tedious manual type filtering for every media workflow; operators think in Movies/TV/Live/Videos/Shorts. Archive is unused (unpublish + delete covers the lifecycle), and bulk CSV/metadata import is the standard catalog-seeding workflow.
Impact analysis:
  Requirements/stories: CAP-003, US-004, US-005, DR-001, DR-004, DR-005, NFR-A11Y-001
  Slices and tasks: Adds `TASK-094` (backend) â†’ `TASK-095` (nav) â†’ `TASK-096` (libraries) â†’ `TASK-097` (wizards), stacked on `TASK-093` branch until its PR merges
  Contracts and ADRs: additive OpenAPI ops; `live_tv` added to `TitleType` enum (additive); `contracts/api_contracts.md` + `contracts/ui_contracts.md` updated in the same PRs
  Tests: failing-first backend tests (type filter, delete guard/audit, bulk-delete partial results, CSV row results + cap), Admin nav tests, library tests (per-media filter/delete/bulk/axe), wizard tests (TMDb/OMDb/CSV flows, axe)
  Effort / schedule / risk: ~6-8h across 4 tasks, medium risk (route restructure touches many existing Admin links/tests; mitigated by keeping `/content` and `/content/[id]` URLs stable)
Options: A (parameterized pages + server-side CSV + hard delete with guard) | B (fully separate pages per media, client-side CSV, soft delete)
Recommended: A - B duplicates ten pages, weakens CSV validation/audit, and keeps dead archived rows.
Decision: Human project owner confirmed library mapping, hard-delete-with-guard, parameterized pages, and server-side CSV wizard on 2026-12-19.
Outcome: Approved; queued as `TASK-094`â€“`TASK-097`, claimed by `xx-20261219-151605`.

## CR-047: Full TV Shows, Seasons & Episodes Import, Hierarchy CRUD, Admin Management & Consumer Views (`TASK-116`â€“`TASK-120`)

Status: approved
Class: feature
Proposed by: Antigravity   Date: 2026-12-24   Raised from: human direction (Pre-Check & approved implementation plan for TV shows, seasons, and episodes)
Decisions confirmed by human owner 2026-12-24:
- Extend `titles` with `season_number` and `episode_number` (plus unique/lookup indexes per parent) rather than duplicating separate `seasons`/`episodes` tables, preserving existing `parent_title_id`, media assets, territory rights, and editorial workflows.
- TMDb and OMDb TV Show (`series`) imports fetch and create child `season` and `episode` draft titles automatically when `includeSeasonsAndEpisodes !== false`.
- Admin Content Studio provides a dedicated **Seasons & Episodes** management workspace inside `/content/[id]` for `series`, defaults `/content/tv` to `series` with season/episode counts, and replaces raw `parentTitleId` UUID entry with a parent selector.
- Consumer Web `/title/[slug]` renders a Season selector and Episode list with `/watch/[episodeId]` links for `series`.
Change:
1. `TASK-116`: Migration `20261224000000_tv_season_episode_numbers.sql` (`season_number`, `episode_number`, indexes) + OpenAPI contracts (`GET /admin/titles/:id/hierarchy`, `seasonNumber`/`episodeNumber`, `includeSeasonsAndEpisodes`, `seasons` tree on `CatalogTitleDetail`).
2. `TASK-117`: Backend parent-type hierarchy validation (`season` -> `series`, `episode` -> `season`), `adminGetTitleHierarchy`, recursive TMDb `/tv/{id}/season/{n}` and OMDb `&Season={n}` import, CSV `parentSlug`/`seasonNumber`/`episodeNumber` support, and `getCatalogTitle` nested seasons/episodes.
3. `TASK-118`: Shared React models & API client updates (`TitleDetailDto`, `TitleHierarchyDto`, `adminGetTitleHierarchy`, `includeSeasonsAndEpisodes`).
4. `TASK-119`: Admin UI â€” Import Wizard toggle & counts, `/content/tv` series-first default with flat toggle, `/content/[id]` Seasons & Episodes management panel + inline Add/Edit/Delete Season & Episode + parent selector.
5. `TASK-120`: Consumer Web `/title/[slug]` Season selector & Episode list.
Why: Pre-check showed TV import only created a single `series` row without seasons/episodes, and neither Admin nor Consumer Web had a Season/Episode hierarchy UI.
Impact analysis:
  Requirements/stories: CAP-003, US-004, US-005, DR-005
  Slices and tasks: Adds `TASK-116`..`TASK-120` in isolated worktree `feat/tv-seasons-episodes`
  Contracts and ADRs: additive OpenAPI & DB columns; backward compatible
  Tests: backend unit/integration tests for recursive import, parent validation, hierarchy endpoint; admin unit tests for wizard & Season/Episode manager; consumer web unit test for Season/Episode rendering
  Effort / schedule / risk: ~4-6h, low-medium risk (additive schema and endpoints)
Options: A (extend `titles` with `season_number`/`episode_number` + hierarchy endpoints) | B (separate `seasons`/`episodes` tables)
Recommended: A â€” reuses existing `titles` FK, assets, territory rights, and publishing workflow without breaking existing endpoints.
Decision: Human project owner approved Option A plan on 2026-12-24.
Outcome: In progress on `feat/tv-seasons-episodes`.

## CR-048: Enterprise Admin Console Login Redesign & Unauthenticated Redirect (`TASK-121`)

Status: approved
Class: feature
Proposed by: Antigravity   Date: 2026-12-28   Raised from: human direction (enterprise login page redesign & eliminating unauthenticated dashboard landing)
Decisions confirmed by human owner 2026-12-28:
- Unauthenticated or MFA-pending visits to any `AdminShell`-protected route (`/dashboard`, `/content`, `/experience`, `/finance`, `/settings/*`, `/jobs`, `/audit`, etc.) automatically redirect to `/login?next=<encodedPath>` once session hydration finishes, instead of rendering the 3-level dashboard shell with an `"Administrator sign-in required."` banner.
- Authenticated operators visiting `/login` without an active MFA challenge redirect automatically to the validated internal `?next=` path (defaulting to `/dashboard`).
- `403 Forbidden` remains rendered inside `AdminShell` when an *authenticated* operator lacks `requiredRoles`.
- `/login` is redesigned as a responsive split-screen enterprise console authentication experience using Crimson-Obsidian Studio tokens (dark & light mode, `ThemeSwatchPicker`, brand & security posture panel, frosted-glass credentials/MFA card, show/hide password toggle, `Caps Lock` indicator, and step indicator).
Change:
1. `TASK-121`: Update `AdminShell` (`applications/web/admin/src/components/admin-shell.tsx`) to redirect unauthenticated/MFA-pending sessions to `/login?next=...` with a minimal centered hydration/redirect state; redesign `applications/web/admin/src/app/login/page.tsx` and `applications/web/admin/src/app/globals.css` with enterprise split-screen layout, password visibility toggle, `Caps Lock` detection, safe `?next=` return routing, and theme/appearance toggle; add/update Vitest + `axe-core` tests.
Why: Visiting `/` or dashboard routes while signed out previously landed on the dashboard shell in an unauthorized state with a plain warning banner, and `/login` used a minimal single-column card.
Impact analysis:
  Requirements/stories: CAP-001, US-002, NFR-A11Y-001, NFR-SEC-001
  Slices and tasks: Adds `TASK-121`
  Contracts and ADRs: UI-only inside `applications/web/admin`; no API or DB contract changes
  Tests: Admin Vitest + `axe-core` tests for `AdminShell` redirect, `?next=` return routing, password toggle, MFA 6-box OTP, and login accessibility
  Effort / schedule / risk: ~1.5h, low risk
Options: A (Admin Console `/login` + `AdminShell` redirect) | B (Admin Console + Consumer Web `/auth/login`)
Recommended: A â€” directly addresses the Admin dashboard unauthorized landing; Consumer Web `/auth/login` can follow separately if needed.
Decision: Human project owner approved Option A on 2026-12-28.
Outcome: In progress (`TASK-121`).

## CR-049: Separate Publishing Workflow Pages with Filter Mode, Search, and Bulk Actions (`TASK-122`)

Status: approved
Class: feature
Proposed by: Antigravity   Date: 2026-12-28   Raised from: human direction (Publishing Workflow: separate Review, Approve & Schedule, Published Catalog pages + filter mode, search, and bulk actions)
Decisions confirmed by human owner 2026-12-28:
- Split the monolithic `/content/publishing` page into three dedicated routes matching the Level-3 navigation items under Content Studio > Publishing Workflow:
  - `/content/publishing/review` â€” **Review Queue** (`draft` & `review` stages)
  - `/content/publishing/approve` â€” **Approve & Schedule** (`approved` & `scheduled` stages, with `publishAt` scheduling)
  - `/content/publishing/published` â€” **Published Catalog** (`published` stage)
- Keep `/content/publishing` as a client redirect to `/content/publishing/review` for backward compatibility.
- Build a shared parameterized `PublishingQueueScreen` component providing live search (title/slug), Filter Mode (stage sub-filter, media type, maturity rating, reset filters), and bulk selection + stage-appropriate bulk transitions via `adminBulkTransitionTitles` (including bulk `publishAt` scheduling on `/content/publishing/approve`).
Change:
1. `TASK-122`: Update `applications/web/admin/src/lib/admin-navigation.ts` (`cnt-pub-review`, `cnt-pub-approve`, `cnt-pub-live` hrefs), add shared `PublishingQueueScreen` component, implement `/content/publishing/review/page.tsx`, `/content/publishing/approve/page.tsx`, `/content/publishing/published/page.tsx`, update `/content/publishing/page.tsx` to redirect to `/content/publishing/review`, and update `contracts/ui_contracts.md` + Admin Vitest & `axe-core` tests.
Why: All three Publishing Workflow Level-3 items previously pointed to a single page listing all 5 editorial stages without search, filtering, or bulk operations.
Impact analysis:
  Requirements/stories: CAP-003, US-004, US-005, NFR-A11Y-001
  Slices and tasks: Adds `TASK-122` in worktree `feat/publishing-workflow-pages`
  Contracts and ADRs: `contracts/ui_contracts.md` updated; no backend or OpenAPI changes required (`adminBulkTransitionTitles` already supports `targetStatus` + `publishAt`)
  Tests: Admin Vitest + `axe-core` tests for all three separated routes, search, filter mode, bulk transitions, and navigation resolution
  Effort / schedule / risk: ~1.5h, low risk
Options: A (3 separated routes + shared parameterized screen + search/filters/bulk) | B (tabbed single page)
Recommended: A â€” matches the existing 3-item Level-3 navigation structure and user request for separate pages.
Decision: Human project owner approved (`proceed, also commit, push, pr and merge to main`) on 2026-12-28.
Outcome: Applied (`TASK-122` completed in `feat/publishing-workflow-pages`).

## CR-050: Desktop App Auto-Hide Header on Scroll (`TASK-123`)

Status: approved
Class: feature
Proposed by: builder/ag-20261228-033800   Date: 2026-12-28   Raised from: human direction (Desktop App Header Menu Improvements â€” smooth hide/show on scroll)
Decisions confirmed by human owner 2026-12-28:
- Standard reading behavior: hide the top chrome when scrolling down the page (content moves up, `scrollDelta > 0`), and show it when scrolling back up toward the top (`scrollDelta < 0`).
- Slide the entire top chrome (`DesktopHeader` + `DesktopAnnouncementBar` when visible) smoothly by easing out to the top of the screen (`Curves.easeOutCubic` / `AnimatedSlide`), and always reveal when at the top (`pixels <= 0`) or when navigating/switching pages or panels.
Change:
1. `TASK-123`: Update `DesktopApp` (`applications/flutter/desktop/lib/src/desktop_app.dart`) to listen to vertical `ScrollUpdateNotification`s, track `_headerVisible` with a small delta threshold so even subtle scroll movements trigger immediately without jitter, animate the top chrome (`DesktopHeader` + `DesktopAnnouncementBar`) smoothly off/on the top of the screen (`AnimatedSlide` + `AnimatedOpacity` + `IgnorePointer` when hidden), reset to visible on page/panel/title navigation or when `pixels <= 0`, and shift `DesktopSectionMap`'s top offset smoothly with header visibility. Add widget tests in `applications/flutter/desktop/test/desktop_shell_test.dart`.
Why: Keeps the floating Desktop header unobtrusive during content browsing while remaining immediately accessible with a slight upward scroll.
Impact analysis:
  Requirements/stories: CAP-001, CAP-006, US-001, NFR-A11Y-001
  Slices and tasks: Adds `TASK-123` in worktree `agent/ag-20261228-033800`
  Contracts and ADRs: UI-only inside `applications/flutter/desktop`; no API, OpenAPI, or DB contract changes
  Tests: Flutter Desktop widget tests verifying hide on scroll down, show on scroll up, top-edge reveal, and navigation reset
  Effort / schedule / risk: ~0.5h, low risk
Options: A (AnimatedSlide + AnimatedOpacity on top chrome driven by vertical ScrollUpdateNotification) | B (SliverAppBar refactor across all pages)
Recommended: A â€” works uniformly across all SDUI pages, title details, playlists, and panels without refactoring every scrollable view.
Decision: Human project owner confirmed standard reading behavior and whole-top-chrome slide on 2026-12-28.
Outcome: In progress (`TASK-123`).

## CR-051: Admin Console Design Schema Alignment, Unified Control Sizing & Overflow Fixes (`TASK-124`)

Status: approved
Class: technical
Proposed by: builder/ag-20261228-091116   Date: 2026-12-28   Raised from: human request ("Full Analzye the Design schema and fix all uneven UI sizings, overflows, buttons or components in the Admin panel", Option A approved)
Change:
1. Align Admin CSS tokens in `applications/web/admin/src/app/globals.css` with `contracts/design_system.md` (`CR-023`/`CR-045`): set `--studio-radius-card: 28px`, `--studio-radius-cover: 20px`, `--radius-cards: 20px`, `--radius-buttons: 12px`, `--radius-inputs: 12px`, define `--bg-elevated`, `--shadow-modal`, and `--shadow-dock`, and eliminate raw `0px`/`4px`/`6px`/`8px`/`10px` fallback radii where studio tokens apply.
2. Unify button, input, icon-button, and tab heights across Admin (`32px` compact control minimum inside `.admin-workspace` / `--touch-min: 36px` standard, consistent `.td-btn`, `.admin-header-cta`, `.admin-header-chip-btn`, `.admin-icon-btn`, `.admin-icon-action`, `.admin-tab`, and `.fs-btn` geometry).
3. Fix layout overflows and clipping: restore `.admin-studio-toolbar .admin-toolbar-cluster` wrapping (removing the `CR-038` `flex-wrap: nowrap` regression), allow `.admin-header-actions` to wrap cleanly before overflow, fix `.exp-studio-page` and `.fs-editor-page` desktop viewport-locked heights so they account for the sticky header and bottom dock clearance without colliding with `.admin-dock`, and prevent right-edge `[data-hint]` tooltip clipping on header action buttons.
4. Normalize off-scale inline styles in Admin components/pages to use `--space-*` and studio token classes where applicable, and add/update Vitest CSS & layout regression tests in `applications/web/admin/tests/admin-cr051-design-audit.test.ts` (and keep `admin-cr045-spacing.test.ts` green).
Why: Audit of `design_system.md`, `@tongdontv/design-tokens`, `@tongdontv/react-design-system`, and `applications/web/admin` found `--studio-radius-card` overridden to `20px`, 7+ competing button/control heights (`20px`â€“`38px`), toolbar `flex-wrap: nowrap` clipping, viewport-locked studio panes colliding with `.admin-dock`, and right-edge tooltip clipping.
Impact analysis:
  Requirements/stories: CAP-006, US-004, NFR-A11Y-001
  Slices and tasks: Adds `TASK-124` (depends on `TASK-114`)
  Contracts and ADRs: Aligns Admin implementation with `contracts/design_system.md`; no API, OpenAPI, or DB contract changes
  Tests: `admin-cr051-design-audit.test.ts` + `admin-cr045-spacing.test.ts` + Admin typecheck/lint/build
  Effort / schedule / risk: ~1.5h, low risk
Options: A (full token alignment, unified button/control sizing, and overflow/clipping fixes in Admin) | B (overflow fixes only) | C (audit only)
Recommended: A â€” resolves all uneven sizing and overflow issues consistently with Crimson-Obsidian Studio.
Decision: Human project owner approved Option A on 2026-12-28.
Outcome: Applied (`TASK-124` completed in `agent/ag-20261228-091116`).

## CR-052: Freshest platform page wins in App Experience resolver (`TASK-125`)

Status: approved
Class: technical
Proposed by: builder/xx-20261229-034802   Date: 2026-12-30   Raised from: human ("The movie page seem to not sync with the admin page builder created pages")
Change:
1. Backend (`applications/backend/api/src/modules/content/content.repository.ts`): `getExperienceConfig` (both in-memory and Postgres implementations) ranks candidates (exact platform + `all`) by the most recent effective timestamp (`COALESCE(published_at, created_at)`) before the exact-platform tie-break, instead of always preferring an exact-platform row. Applies to public bootstrap/page reads (published only) and Admin Studio reads (drafts included), so a newer Admin Page Builder publish under `all` is no longer shadowed by older stale `web`/`desktop` starter rows, while an explicit platform-specific publish saved afterwards still overrides `all`. No API, DTO, schema, or OpenAPI change.
Why: Local DB shows Movies published from Admin Widget Studio under `all` at v11 (2026-12-29) but Desktop bootstrap kept returning a stale `desktop` v1 placeholder (`Movies` rail, 0 items) from 2026-12-28 because exact platform was unconditionally preferred over `all`. CR-046's `all` platform targeting therefore did not sync with Desktop after earlier per-platform rows existed.
Impact analysis:
  Requirements/stories: CAP-006, US-008, DR-002
  Slices and tasks: Adds `TASK-125`
  Contracts and ADRs: no contract/OpenAPI/schema change; refines resolver ordering semantics referenced in TASK-115 context
  Tests: backend API test: older exact-platform published page + newer `all` published page -> bootstrap and admin GET return the newer `all` page; newer exact publish afterwards still overrides `all`; in-memory and Postgres ordering aligned
  Effort / schedule / risk: ~1h, low risk
Options: A (rank exact + `all` candidates by latest publish/edit timestamp, exact tie-break) | B (always prefer exact platform - status quo bug) | C (delete platform-specific rows on `all` publish)
Recommended: A - preserves intentional platform-specific overrides while fixing stale shadowing; B reproduces the bug; C destructively drops overrides/history.
Decision: Human project owner reported the sync bug on 2026-12-30; Option A applied as the minimal fix.
Outcome: Implemented under `TASK-125`.

## CR-053: Offline Media Asset Caching Across All Clients (`TASK-126`â€“`TASK-129`)

Status: approved
Class: feature
Proposed by: builder/ag-20261230-105052   Date: 2026-12-30   Raised from: human ("Offline caching of Media files for all Clients: Lets implement offline caching of downloaded media files such as backdrops, posters images etc")
Decisions confirmed by human owner 2026-12-30:
- Scope: All clients â€” Flutter Mobile & Desktop, Consumer Web & Admin Web, Android TV & LG webOS.
- Flutter architecture: Custom Dio + disk LRU cache in shared Flutter packages (`tongdon_networking` / `tongdon_design_system`), working uniformly across Android, iOS, Windows, macOS, and Linux without SQLite FFI.
- Eviction & revalidation policy: Bounded LRU disk cache (250 MB Flutter, 500 entries Web SW, 100 MB Android TV, 250 entries webOS) with ETag / stale-while-revalidate when online and offline fallback from cached media.
Change:
1. `TASK-126`: Implement shared `MediaCacheManager` (Dio + SHA-256 disk store + bounded 250 MB LRU eviction + ETag/`If-None-Match` revalidation + offline fallback) in `packages/flutter/networking` and `CachedMediaImage` / `CachedMediaImageProvider` in `packages/flutter/design_system`.
2. `TASK-127`: Replace `Image.network` / `NetworkImage` artwork calls (posters, backdrops, thumbnails, logos, avatars) in `applications/flutter/mobile` and `applications/flutter/desktop` with `CachedMediaImage` / `CachedMediaImageProvider`.
3. `TASK-128`: Add Service Worker media cache (`/media-cache-sw.js`) with bounded 500-entry LRU/FIFO `CacheStorage` eviction and stale-while-revalidate / offline fallback for `applications/web/frontend` and `applications/web/admin`, plus registration and cache helper utilities in `packages/react/design_system`.
4. `TASK-129`: Add bounded 100 MB Coil disk cache configuration (`MediaImageCache.kt`) in `applications/tv/android-tv` and bounded 250-entry `MediaCache` helper in `applications/tv/webos/webos-client.mjs` with unit tests.
Why: Previously, Flutter clients used in-memory-only `Image.network`/`NetworkImage`, Web clients had no Service Worker cache for artwork, and TV clients had no offline media cache layer, causing posters and backdrops to fail or re-download when offline or restarting.
Impact analysis:
  Requirements/stories: CAP-001, CAP-006, US-001, NFR-PERF-001
  Slices and tasks: Adds `TASK-126`â€“`TASK-129`
  Contracts and ADRs: Client-side media caching only; zero backend, API, OpenAPI, or DB schema changes; preserves `A-004` (offline DRM video downloads remain out of scope)
  Tests: Flutter unit/widget tests (`tongdon_networking`, `tongdon_design_system`, `mobile`, `desktop`), Web Vitest tests (`packages/react/design_system`, `frontend`, `admin`), Android TV JUnit (`TvAppHardeningTest.kt`), and webOS Node tests (`webos-client.test.mjs`)
  Effort / schedule / risk: ~4â€“6h across 4 tasks, low risk
Options: A (All clients with shared Flutter Dio disk LRU + Web SW CacheStorage + Android TV Coil + webOS CacheStorage) | B (Flutter + Consumer Web only) | C (Flutter only)
Recommended: A
Decision: Human project owner approved Option A (All clients, Custom Dio + disk LRU, bounded LRU + ETag/stale-while-revalidate + offline fallback) on 2026-12-30.
Outcome: Approved; implementing `TASK-126`â€“`TASK-129`.

## CR-055: Unique Identity Icons Across Admin Navigation & Widget Studio (`TASK-130`)

Status: approved
Class: technical
Proposed by: builder/ag-20261228-091116   Date: 2026-12-30   Raised from: human request ("Fix all icons that are having the same icons but different identity labels")
Change:
1. Expand `AdminIconName` and `AdminIcon` in `applications/web/admin/src/components/admin-icons.tsx` so every distinct Level-2 and Level-3 module identity renders a unique SVG glyph.
2. Export `getLevel2Icon` and `getLevel3Icon` in `applications/web/admin/src/components/admin-shell.tsx` so every Level-2 and Level-3 item in `ADMIN_NAVIGATION_TREE` maps to its own distinct icon.
3. Update `WidgetThumbIcon` in `applications/web/admin/src/app/experience/studio/page.tsx` so distinct widget types (`collection_rail` vs `main_card_slider`, `vertical_thumbnail_banner` vs `persons_card_rail`, `category_filter_bar` vs `genre_tag_widget`, `tvshow_tab` vs `tvshow_season`, `continue_watching`, etc.) have unique glyphs.
4. Add `applications/web/admin/tests/admin-cr052-unique-icons.test.tsx` verifying unique `AdminIcon` SVG markup per `AdminIconName` and unique Level-2/Level-3 icon assignments.
Why: Previously `getLevel2Icon` and `getLevel3Icon` fell back to shared icons for items with different identity labels, and several `WidgetThumbIcon` branches shared identical SVGs.
Impact analysis:
  Requirements/stories: CAP-006, US-004, NFR-A11Y-001
  Slices and tasks: Adds `TASK-130` (depends on `TASK-124`)
  Contracts and ADRs: UI-only inside `applications/web/admin`; no API, OpenAPI, or DB contract changes
  Tests: `admin-cr052-unique-icons.test.tsx` + Admin typecheck/lint/build
  Effort / schedule / risk: ~0.5h, low risk
Options: A (unique SVG per identity across AdminIcon and WidgetThumbIcon) | B (sidebar-only)
Recommended: A â€” eliminates all duplicate icons across navigation and Widget Studio.
Decision: Human project owner directed on 2026-12-30.
Outcome: Applied (`TASK-130` completed in `agent/ag-20261228-091116`).

## CR-056: Media Data Preparation Panel under Content â†’ Import (`TASK-131`)

Status: applied
Class: technical
Proposed by: builder/ag-20261231   Date: 2026-12-31   Raised from: human request ("Media Data Preparation Panel: fetch movies or tv shows from tmdb, categorize, tag, make collections, export or directly import")
Change:
1. Add `/content/import-prep` (**Data Preparation**) as the first Level-3 item under `Content â†’ Import` (`cnt-import`) in `applications/web/admin/src/lib/admin-navigation.ts`, with a unique `import_prep` icon in `applications/web/admin/src/components/admin-icons.tsx` and `applications/web/admin/src/components/admin-shell.tsx`.
2. Update `contracts/ui_contracts.md` to document `/content/import-prep` under Admin Console Routes.
3. Build `applications/web/admin/src/app/content/import-prep/page.tsx` and modular staging components in `applications/web/admin/src/components/import/prep/`:
   - Search TMDb/OMDb via `adminSearchMetadataImport` (Movies & TV Shows) or quick-add rows and stage them in a persistent local Prep Queue (`localStorage`).
   - Bulk-edit and inline-edit `title`, `slug` (with auto-generation & duplicate-slug detection), `type`, `maturityRating`, `genres`, `categoryId`, `tagIds`, and `collectionIds`/`collectionName` (including inline New Category / New Tag / New Collection creation via existing admin taxonomy endpoints).
   - Pre-flight validation badges (`Ready`, `Missing fields`, `Duplicate slug`).
   - Dual output: **Direct Import** into drafts via `adminImportTitlesCsv` (forwarding `categoryId`, `tagIds`, `collectionIds`, `genres`, `collectionName`) with progress & draft links, or **Export** as TongdonTV-compatible CSV or JSON.
4. Add unit/component tests in `applications/web/admin/tests/admin-cr056-import-prep.test.tsx`.
Why: Eliminates manual Excel/CSV editing before import by giving editors an in-app staging workbench to fetch from TMDb/OMDb, categorize, tag, group into collections, and either export or directly import.
Impact analysis:
  Requirements/stories: CAP-006, US-004, US-005
  Slices and tasks: Adds `TASK-131` (depends on `TASK-130`)
  Contracts and ADRs: `contracts/ui_contracts.md` (`/content/import-prep`); zero backend API, OpenAPI, or DB schema changes (reuses `POST /api/v1/admin/titles/import/search`, `POST /api/v1/admin/titles/import/csv`, and existing taxonomy/collection endpoints)
  Tests: `admin-cr056-import-prep.test.tsx`, `admin-cr052-unique-icons.test.tsx`, and Admin typecheck/lint/build
  Effort / schedule / risk: ~2h, low risk
Options: A (Option A sidebar placement under Content -> Import + client-side staging workbench using existing APIs) | B (Top-level Content -> Data Preparation)
Recommended: A
Decision: Human project owner selected Option A on 2026-12-31.
Outcome: Applied (`TASK-131` verified and complete).

## CR-057: tinyMediaManager-Style Master-Detail Media Manager (`TASK-132`, Phase A)

Status: applied
Class: technical
Proposed by: builder/ag-20261231   Date: 2026-12-31   Raised from: human request ("could we replan the media manager same as tinymanager https://www.tinymediamanager.org/")
Change:
1. Add `/content/media-manager` (**Media Manager**) as a Level-2 item under `Content` (`cnt-media-manager`) in `applications/web/admin/src/lib/admin-navigation.ts`, with a unique `media_manager` icon in `applications/web/admin/src/components/admin-icons.tsx` and `applications/web/admin/src/components/admin-shell.tsx`.
2. Update `contracts/ui_contracts.md` to document `/content/media-manager`.
3. Build Phase A of the tinyMediaManager-style workspace in `applications/web/admin/src/app/content/media-manager/page.tsx` and `applications/web/admin/src/components/media-manager/`:
   - Top mode tabs: **Movies** Â· **TV Shows** Â· **Movie Sets (Collections)**.
   - Master-detail split pane: left catalog table with **M / A / T / S / V** completeness indicators (Metadata, Artwork, Trailer, Subtitles, Video/Stream), search, missing-asset quick filters, and multi-select bulk taxonomy/maturity actions; right tabbed inspector (`Details`, `Artwork`, `Media & Streams`, `Cast & Sets`) with inline editing via `adminUpdateTitle`.
4. Add unit/component tests in `applications/web/admin/tests/admin-cr057-media-manager.test.tsx`.
Why: Unifies movie, TV show, and collection management into a tinyMediaManager-style master-detail workbench with at-a-glance completeness auditing without disturbing the existing library pages.
Impact analysis:
  Requirements/stories: CAP-006, US-004, US-005
  Slices and tasks: Adds `TASK-132` (depends on `TASK-131`)
  Contracts and ADRs: `contracts/ui_contracts.md` (`/content/media-manager`); zero backend API, OpenAPI, or DB schema changes
  Tests: `admin-cr057-media-manager.test.tsx`, `admin-cr052-unique-icons.test.tsx`, Admin typecheck/lint/build
  Effort / schedule / risk: ~2h, low risk
Options: A (Unified `/content/media-manager` alongside existing libraries) | B (Replace `/content` and `/content/tv` directly)
Recommended: A
Decision: Human project owner approved Option A ("Proceed", 2026-12-31).
Outcome: Applied (`TASK-132` verified and complete).

## CR-058: Remove Standalone Media Assets Manager (`/content/assets`) (`TASK-133`)

Status: applied
Class: scope
Proposed by: builder/ag-20261231   Date: 2026-12-31   Raised from: human request ("i think we can completely remove the \"Media Assets manager\" and its associated pages")
Change:
1. Remove `applications/web/admin/src/app/content/assets/page.tsx`.
2. Remove `cnt-assets` (`Media Assets Manager`) and its Level-3 entries (`cnt-ast-upload`, `cnt-ast-status`) from `applications/web/admin/src/lib/admin-navigation.ts`, plus its icon mappings in `applications/web/admin/src/components/admin-shell.tsx`.
3. Update `applications/web/admin/tests/admin-cr032-navigation.test.ts` and `applications/web/admin/tests/admin-ui-cleanup.test.tsx` to reflect the removal (per-title asset upload remains on `/content/[id]?section=assets`).
Why: Superseded by `/content/media-manager` (`CR-057`) and per-title `/content/[id]?section=assets`.
Impact analysis:
  Requirements/stories: CAP-006, US-004
  Slices and tasks: Adds `TASK-133`
  Contracts and ADRs: UI-only inside `applications/web/admin`; zero backend/OpenAPI/DB changes
  Tests: `admin-cr032-navigation.test.ts`, `admin-ui-cleanup.test.tsx`, `admin-cr052-unique-icons.test.tsx`, Admin typecheck/lint/build
  Effort / schedule / risk: ~0.25h, low risk
Options: A (Remove standalone `/content/assets` page and sidebar entry while keeping `/content/[id]?section=assets`) | B (Keep `/content/assets`)
Recommended: A
Decision: Human project owner directed removal on 2026-12-31.
Outcome: Applied (`TASK-133`).

## CR-059: Media Manager Phase 1 â€” Movies v5 Core Suite (`TASK-134`)

Status: applied
Class: technical
Proposed by: builder/ag-20270101   Date: 2027-01-01   Raised from: human request ("dig deeper into the tinymediamanager screenshots of only the Movies -v5 only and draft an implementation plan ... proceed")
Change:
Upgrade `/content/media-manager` (`applications/web/admin/src/components/media-manager/`) to match the tinyMediaManager v5 Movies workflow:
1. Top Action Toolbar (`+ New Draft`, `Fetch & Prepare`, `Edit`, `Bulk Edit`, `Delete`, `Extended Filter`, `Export CSV/JSON`) and footer status bar (`Showing X of Y Â· N selected`).
2. 5-tab Live Inspector (`Details` with Rating + MediaInfo codec badges + Poster/Fanart click-to-zoom lightbox, `Cast`, `Media files`, `Artwork`, `Trailer`).
3. 6-tab **Edit Movie** modal (`Details`, `Details 2` with Movie Set/Genres/Tags/IDs, `Cast & Crew`, `Extra Artwork`, `Artwork/Trailer URLs`, `Media Files`).
4. Multi-tab **Extended Filter** modal with `localStorage` saved Filter Presets, plus **Bulk Edit** modal and **Create Draft / Bulk Delete**.
Why: Implements Phase 1 of the Unified Media Manager Suite based on tinyMediaManager v5 Movies UX.
Impact analysis:
  Requirements/stories: CAP-006, US-004, US-005
  Slices and tasks: Adds `TASK-134` (depends on `TASK-133`)
  Contracts and ADRs: UI-only inside `applications/web/admin`; zero backend/OpenAPI/DB changes
  Tests: `admin-cr059-movies-v5.test.tsx`, `admin-cr057-media-manager.test.tsx`, Admin typecheck & lint
  Effort / schedule / risk: ~2h, low risk
Options: A (Incremental Phase 1 on `/content/media-manager`) | B (All 5 phases at once)
Recommended: A
Decision: Human project owner approved ("proceed", 2027-01-01).
Outcome: Applied (`TASK-134` verified and complete).

## CR-060: Media Manager Phase 2 â€” TV Hierarchy Tree & Movie Sets Tree (`TASK-135`)

Status: applied
Class: technical
Proposed by: builder/ag-20270101   Date: 2027-01-01   Raised from: human request ("proceed phase 2")
Change:
1. Add expandable **`Series â†’ Season â†’ Episode`** tree (`applications/web/admin/src/components/media-manager/tv-hierarchy-tree.tsx`) to the `TV Shows` tab in `/content/media-manager` using `adminGetTitleHierarchy`, with inline `+ Season` / `+ Episode` creation via `adminCreateTitle` and node selection into `MediaManagerInspector`.
2. Add master-detail **`Collection â†’ Member Movies`** tree & inspector (`applications/web/admin/src/components/media-manager/movie-sets-panel.tsx`) to the `Movie Sets` tab using `adminListCollections`, `adminCreateCollection`, `adminUpdateCollection`, and `adminDeleteCollection`, supporting member add/remove and up/down ordering.
3. Wire both into `applications/web/admin/src/components/media-manager/media-manager-workbench.tsx` and add `applications/web/admin/tests/admin-cr060-phase2-trees.test.tsx`.
Why: Implements Phase 2 of the Unified Media Manager Suite.
Impact analysis:
  Requirements/stories: CAP-006, US-004, US-005
  Slices and tasks: Adds `TASK-135` (depends on `TASK-134`)
  Contracts and ADRs: UI-only inside `applications/web/admin`; zero backend/OpenAPI/DB changes
  Tests: `admin-cr060-phase2-trees.test.tsx`, `admin-cr059-movies-v5.test.tsx`, `admin-cr057-media-manager.test.tsx`, Admin typecheck & lint
  Effort / schedule / risk: ~2h, low risk
Options: A (Phase 2 TV Tree + Movie Sets Tree in `/content/media-manager`) | B (Defer)
Recommended: A
Decision: Human project owner approved ("proceed phase 2", 2027-01-01).
Outcome: Applied (`TASK-135` verified and complete).

## CR-061: Media Manager Phase 3 â€” OTT Modules (`Live TV & EPG`, `Videos & Shorts`, `Persons`, `Publishing`) (`TASK-136`)

Status: applied
Class: technical
Proposed by: builder/ag-20270101   Date: 2027-01-01   Raised from: human request ("proceed next phase 3")
Change:
Expand `/content/media-manager` (`applications/web/admin/src/components/media-manager/`) with 4 OTT mode tabs:
1. **Live TV & EPG** (`live-tv-epg-panel.tsx`): Channel list (`live_tv`) + right-pane EPG Programme Schedule editor (`adminGetLiveTvSchedule` / `adminReplaceLiveTvSchedule`).
2. **Videos & Shorts** (`tab === "videos"`): Unified `trailer | audio | short` list reusing the master-detail inspector, Edit modal, and Bulk Editor.
3. **Persons** (`persons-panel.tsx`): Cast & Crew directory + inline create/edit/delete inspector (`adminListPersons`, `adminCreatePerson`, `adminUpdatePerson`, `adminDeletePerson`).
4. **Publishing** (`publishing-panel.tsx`): Editorial stage filter (`draft`, `review`, `approved`, `scheduled`, `published`), `publishAt` scheduler, and bulk transitions (`adminBulkTransitionTitles`).
Why: Implements Phase 3 of the Unified Media Manager Suite.
Impact analysis:
  Requirements/stories: CAP-006, US-004, US-005
  Slices and tasks: Adds `TASK-136` (depends on `TASK-135`)
  Contracts and ADRs: UI-only inside `applications/web/admin`; zero backend/OpenAPI/DB changes
  Tests: `admin-cr061-phase3-ott.test.tsx`, `admin-cr060-phase2-trees.test.tsx`, `admin-cr059-movies-v5.test.tsx`, Admin typecheck & lint
  Effort / schedule / risk: ~2h, low risk
Options: A (Phase 3 OTT tabs inside `/content/media-manager`) | B (Defer)
Recommended: A
Decision: Human project owner approved ("proceed next phase 3", 2027-01-01).
Outcome: Applied (`TASK-136` verified and complete).

## CR-062: Media Manager Phase 4 â€” Search & Scrape Merge & Visual Image Chooser (`TASK-137`)

Status: applied
Class: technical
Proposed by: builder/ag-20270101   Date: 2027-01-01   Raised from: human request ("proceed phase 4")
Change:
1. Add **Search & Scrape** merge modal (`applications/web/admin/src/components/media-manager/search-scrape-modal.tsx`) matching tinyMediaManager v5 (`movies14`): search TMDb/OMDb via `adminSearchMetadataImport`, select fields to scrape (`Title`, `Synopsis`, `Year`, `Poster`), toggle `Do not overwrite existing data`, and apply via `adminUpdateTitle`.
2. Add **Visual Image Chooser** modal (`applications/web/admin/src/components/media-manager/image-chooser-modal.tsx`) matching tinyMediaManager v5 (`movies15`/`movies16`): visual candidate grid from TMDb/OMDb + custom image URL input, saving `posterUrl` or `backdropUrl` via `adminUpdateTitle`.
3. Wire both into `media-manager-workbench.tsx` and `media-manager-inspector.tsx`, and add `applications/web/admin/tests/admin-cr062-phase4-scraper.test.tsx`.
Why: Implements Phase 4 of the Unified Media Manager Suite.
Impact analysis:
  Requirements/stories: CAP-006, US-004, US-005
  Slices and tasks: Adds `TASK-137` (depends on `TASK-136`)
  Contracts and ADRs: UI-only inside `applications/web/admin`; zero backend/OpenAPI/DB changes
  Tests: `admin-cr062-phase4-scraper.test.tsx` + all Media Manager tests, typecheck, and lint
  Effort / schedule / risk: ~1.5h, low risk
Options: A (Phase 4 modals using existing provider search & title update APIs) | B (Defer)
Recommended: A
Decision: Human project owner approved ("proceed phase 4", 2027-01-01).
Outcome: Applied (`TASK-137` verified and complete).

## CR-063: Media Manager UI Polish â€” Compact, Spacious & Modern Studio Cockpit (`TASK-138`)

Status: applied
Class: technical
Proposed by: builder/ag-20270101   Date: 2027-01-01   Raised from: human request ("before we proceed to Phase 5 lets work on the UI of the Media manager for a professional look, compact, spacy and modern look and feel")
Change:
1. Add dedicated `.mm-*` layout, sticky split-pane, compact `MÂ·AÂ·TÂ·SÂ·V` status pill, glassmorphic command bar, metadata key-value grid, and modal classes (dark + light mode) to `applications/web/admin/src/app/globals.css`.
2. Update `applications/web/admin/src/app/content/media-manager/page.tsx` and `applications/web/admin/src/components/media-manager/*.tsx` to use the new layout classes while preserving all `data-testid`s and accessibility attributes.
Why: Elevates `/content/media-manager` from generic admin cards to a compact, spacious, modern desktop-grade Media Manager cockpit.
Impact analysis:
  Requirements/stories: CAP-006, US-004, NFR-A11Y-001
  Slices and tasks: Adds `TASK-138` (depends on `TASK-137`)
  Contracts and ADRs: UI-only inside `applications/web/admin`
  Tests: All existing Media Manager tests (`CR-057`, `CR-059`, `CR-060`, `CR-061`, `CR-062`), Admin typecheck & lint
  Effort / schedule / risk: ~1h, low risk
Options: A (Dedicated `.mm-*` Crimson-Obsidian Studio CSS + component polish) | B (Keep generic cards)
Recommended: A
Decision: Human project owner requested UI polish on 2027-01-01.
Outcome: Applied (`TASK-138` verified and complete).

## CR-064: Person Page Review â€” Bug Fixes, Pagination, Bulk Status & UI Enhancements (`TASK-139`)

Status: applied
Class: technical
Proposed by: builder/ag-20270101   Date: 2027-01-01   Raised from: human request ("review the person page, fix bugs, pendings, UI enhancements")
Change:
1. Fix & enhance `applications/web/admin/src/app/content/persons/page.tsx`:
   - Add 250ms debounced search `q` to prevent per-keystroke API spam.
   - Add server pagination controls (`Previous` / `Next`, `page` / `totalPages` / `total` count).
   - Move `Quick View` into a centered studio modal (`.mm-modal-backdrop` + `.mm-modal-dialog`) instead of rendering below the directory grid.
   - Add Bulk `Publish` / `Set Draft` actions alongside `Bulk delete`.
   - Apply `.mm-shell`, `.mm-command-bar`, `.mm-filter-bar`, `.mm-table`, `.mm-footer-bar` studio styling.
2. Upgrade `applications/web/admin/src/components/media-manager/persons-panel.tsx`:
   - Add 250ms debounced search, status filter, multi-select `Bulk Delete`, avatar thumbnails, and full inspector fields (`thumbnailUrl` preview, `categoryId`, `tagIds`, `knownAs`, `placeOfBirth`, `birthDate`, `deathDate`, `officialSite`, `biography`) using `.mm-*` studio classes.
Why: Resolves per-keystroke search spam, missing pagination, off-screen Quick View, missing bulk status actions, and incomplete inspector fields on Person pages.
Impact analysis:
  Requirements/stories: CAP-006, US-004, NFR-A11Y-001
  Slices and tasks: Adds `TASK-139` (depends on `TASK-138`)
  Contracts and ADRs: UI-only inside `applications/web/admin`; zero backend/OpenAPI/DB changes
  Tests: `admin-person-taxonomy.test.tsx`, `admin-cr061-phase3-ott.test.tsx`, `admin-cr043-routing.test.tsx`, Admin typecheck & lint
  Effort / schedule / risk: ~1h, low risk
Options: A (Fix & polish both `/content/persons` and `PersonsPanel`) | B (`/content/persons` only)
Recommended: A
Decision: Human project owner requested Person page review on 2027-01-01.
Outcome: Applied (`TASK-139` verified and complete).

## CR-065: Media Manager Feature Parity Pass (`TASK-140`)

Status: applied
Class: technical
Proposed by: builder/ag-20270101   Date: 2027-01-01   Raised from: human request ("before we remove the separate media managers, lets bring in their features into the Media Manager, it could be the UI, the logic or anything that is important")
Change:
Bring all remaining features from the separate Content Studio pages into `/content/media-manager`:
1. `media-manager-workbench.tsx`: Add **Grid / List View** toggle (poster cover cards), **Server Pagination** (`page`, `totalPages`, `total`, Previous/Next), **Editorial Status** column, and quick **Categories / Genres / Tags** links.
2. `persons-panel.tsx`: Add **Grid / List View** toggle (3:4 portrait cards `.mm-person-grid`), **1-click Publish / Set Draft** per card/row, **Bulk Publish / Set Draft**, **Category & Tag filters**, **Sort + Asc/Desc**, and **Server Pagination**.
3. `publishing-panel.tsx`: Add **Search**, **Type / Maturity filters**, and a **Right-Pane Readiness Inspector** (`M·A·T·S·V` publish-blocker checklist).
4. `live-tv-epg-panel.tsx`: Add **Inline `+ Create Channel` Modal** (`adminCreateTitle` with `live_tv`, `channelNumber`, `streamUrl`).
Why: Ensures 100% feature parity inside Media Manager before any separate Content Studio menus are retired.
Impact analysis:
  Requirements/stories: CAP-006, US-004, US-005
  Slices and tasks: Adds `TASK-140` (depends on `TASK-139`)
  Contracts and ADRs: UI-only inside `applications/web/admin`
  Tests: All Media Manager tests (`CR-057`, `CR-059`–`CR-062`), Admin typecheck & lint
  Effort / schedule / risk: ~1.5h, low risk
Options: A (Bring full parity into `/content/media-manager`) | B (Defer)
Recommended: A
Decision: Human project owner requested full parity on 2027-01-01.
Outcome: Applied (`TASK-140` verified and complete).

## CR-066: Media Manager Phase 5 — Content Studio Sidebar Consolidation (`TASK-141`)

Status: applied
Class: scope
Proposed by: builder/ag-20270102   Date: 2027-01-02   Raised from: human request ("proceed" on Phase 5)
Change:
1. Consolidate `Content Studio` (`id: "content"`) in `applications/web/admin/src/lib/admin-navigation.ts` to 2 Level-2 entries:
   - **Media Manager** (`/content/media-manager`, `cnt-media-manager`) with 7 Level-3 tabs (`Movies`, `TV Shows`, `Movie Sets`, `Live TV & EPG`, `Videos & Shorts`, `Persons`, `Publishing`).
   - **Import** (`/content/import-wizard`, `cnt-import`) with `Data Preparation` (`/content/import-prep`) and library wizards.
2. Retire the redundant separate Level-2 sidebar entries (`Movies`, `TV Shows`, `Live TV`, `Videos`, `Shorts`, `Person`, `Publishing Workflow`) while keeping all detail/create/taxonomy pages (`/content/[id]`, `/content/new`, `/content/live/create`, `/content/persons/[id]`, `/content/categories|genres|tags|collections`) and legacy list routes intact as non-sidebar fallback URLs.
3. Map the new `cnt-mm-*` Level-3 icons in `applications/web/admin/src/components/admin-shell.tsx` and update navigation tests (`admin-cr032-navigation.test.ts`, `admin-cr043-routing.test.tsx`, `admin-ui-cleanup.test.tsx`).
Why: Completes Phase 5 of the Unified Media Manager Suite.
Impact analysis:
  Requirements/stories: CAP-006, US-004, NFR-A11Y-001
  Slices and tasks: Adds `TASK-141` (depends on `TASK-140`)
  Contracts and ADRs: `contracts/ui_contracts.md`
  Tests: Navigation & unique-icon tests + Admin typecheck & lint
  Effort / schedule / risk: ~0.5h, low risk
Options: A (Consolidate sidebar to Media Manager + Import while keeping detail/create/taxonomy & fallback URLs) | B (Keep all duplicate sidebar entries)
Recommended: A
Decision: Human project owner approved ("proceed", 2027-01-02).
Outcome: Applied (`TASK-141` verified and complete).

## CR-067: Media Manager Full Columns, Collapsible Preview Pane & Back-Link Routing (`TASK-142`)

Status: applied
Class: technical
Proposed by: builder/ag-20270102   Date: 2027-01-02   Raised from: human request ("include Type, Maturity, Version, Status, Action and the view modes as well. for the Preview detail pane at the right make it as a side tab that can be collapsed, or it shows when an item is clicked")
Change:
1. Add `Type`, `Maturity`, `Version`, `Status`, and `Action` (`Edit`, `Delete`) columns to `applications/web/admin/src/components/media-manager/media-manager-workbench.tsx` (List & Grid views).
2. Make the right Preview Detail Pane collapsible (`inspectorOpen` state, `.mm-split-pane--full` in `globals.css`), opening automatically when an item is clicked and collapsible via a header button or toolbar toggle.
3. Update the `« Back to …` link in `applications/web/admin/src/app/content/[id]/page.tsx` to return to `/content/media-manager?tab=movies|tv|live|videos`.
Why: Brings full catalog table columns into Media Manager, maximizes table width when the preview pane is collapsed, and routes Back navigation from `/content/[id]` back into Media Manager.
Impact analysis:
  Requirements/stories: CAP-006, US-004, US-005
  Slices and tasks: Adds `TASK-142` (depends on `TASK-141`)
  Contracts and ADRs: UI-only inside `applications/web/admin`
  Tests: Media Manager tests (`CR-057`, `CR-059`–`CR-062`), Admin typecheck & lint
  Effort / schedule / risk: ~1h, low risk
Options: A (Add columns + collapsible on-click preview + Back-link routing first; retire old list pages & 13 legacy tests in follow-up) | B (Delete old pages immediately)
Recommended: A
Decision: Human project owner requested columns + collapsible preview + Back-link routing on 2027-01-02.
Outcome: Applied (`TASK-142` verified and complete).






## CR-065: Admin-Controlled Navigation Menu Icons (`TASK-140`)

Status: approved
Class: feature
Proposed by: builder/ag-20270101-063300   Date: 2027-01-01   Raised from: human direction ("proceed with the Full Admin controlled fix" for Desktop App header menu icon mismatches)
Decisions confirmed by human owner 2027-01-01:
- Add optional nullable `icon` field (`string | null`) to `ExperienceNavItem` across OpenAPI (`packages/shared/api_contracts/openapi.json`), backend validation/repository (`content.schema.ts`, `content.repository.ts`), React shared models (`ExperienceNavItemDto`), Admin Menu Builder (`applications/web/admin/src/app/experience/pages/page.tsx`), Flutter networking (`ExperienceNavItemDto`), and Flutter Desktop (`DesktopNavEntry`, `desktopNavIconFor`).
- No DB DDL migration needed because `experience_navigation.items_json` is JSONB.
- When `icon` is set in Admin, Desktop uses it directly; when `icon` is unset/null (`Auto`), Desktop falls back to improved `targetPageSlug` + `label` matching.
Change:
1. `TASK-140`: Update OpenAPI `ExperienceNavItem`, backend Zod schema & record type, React `ExperienceNavItemDto`, Admin `/experience/pages` Menu Builder icon selector, Flutter `ExperienceNavItemDto`, and Flutter Desktop `desktopNavIconFor` + `buildDesktopNavigation` + tests.
Why: Previously `ExperienceNavItem` had no `icon` field, forcing Desktop to guess icons from `targetPageSlug` and a minimal 6-keyword label list, causing icon/label mismatches for custom slugs or renamed labels.
Impact analysis:
  Requirements/stories: CAP-006, US-008, NFR-A11Y-001
  Slices and tasks: Adds `TASK-140` in worktree `agent/ag-20270101-063300`
  Contracts and ADRs: additive nullable `icon` property on `ExperienceNavItem` in `openapi.json` (backward compatible)
  Tests: OpenAPI/backend tests, Admin unit tests, Flutter networking & Desktop widget tests
  Effort / schedule / risk: ~1h, low risk
Options: A (Full Admin-controlled `icon` field + improved Auto fallback) | B (Client-only heuristic)
Recommended: A â€” approved by human owner.
Decision: Human project owner approved ("proceed with the Full Admiin controlled fix") on 2027-01-01.
Outcome: In progress (`TASK-140`).

## CR-066: Visual Material Icon Picker & Custom Icon URL Support (`TASK-141`)

Status: approved
Class: feature
Proposed by: builder/ag-20270101-064300   Date: 2027-01-01   Raised from: human direction ("Lets expand it so it is customizable" â€” Visual Material Icon Picker + Custom Icon URL support)
Decisions confirmed by human owner 2027-01-01:
- Expand `ExperienceNavItem.icon` max length from 64 to 500 chars (`openapi.json`, `content.schema.ts`) to support both Material icon keys and `http(s)://` custom icon URLs.
- Build a searchable visual `NavIconPicker` component in Admin (`applications/web/admin/src/components/nav-icon-picker.tsx`) with ~48 Material icons + Custom Icon URL tab + Auto reset, wired into `applications/web/admin/src/app/experience/pages/page.tsx`.
- Update Flutter Desktop (`applications/flutter/desktop/lib/src/desktop_chrome.dart`) with `desktopNavIconWidget` (renders `CachedMediaImage` for `http(s)://` URLs with graceful Material icon fallback, and maps all ~48 Material icon keys).
Change:
1. `TASK-141`: Update `openapi.json`, `content.schema.ts`, add `NavIconPicker` in Admin, update `desktop_chrome.dart`, and add Admin + Desktop tests.
Why: Gives Admins a visual searchable Material icon picker plus custom image/SVG URL support for header menu items.
Impact analysis:
  Requirements/stories: CAP-006, US-008, NFR-A11Y-001
  Slices and tasks: Adds `TASK-141` in worktree `agent/ag-20270101-064300`
  Contracts and ADRs: increases `ExperienceNavItem.icon` `maxLength` from 64 to 500 (backward compatible)
  Tests: Admin typecheck/tests, Desktop analyze & widget tests
  Effort / schedule / risk: ~1h, low risk
Options: A (Visual Material Icon Picker + Custom Icon URL) | B (Material Picker only) | C (Custom URL only)
Recommended: A â€” approved by human owner.
Decision: Human project owner approved Option A on 2027-01-01.
Outcome: In progress (`TASK-141`).

## CR-058: Web Client Full Desktop App Parity (`TASK-133`â€“`TASK-139`)

Status: approved
Class: feature
Proposed by: builder/ag-20261231-050846   Date: 2026-12-31   Raised from: human request ("Web Client: Analyze the Desktop App and start cloning the exactly how it is implemented nothing should be missed")
Change:
1. Clone the entire Desktop App (`applications/flutter/desktop/lib/src/*`) architecture, UX, and feature set into `applications/web/frontend` (with supporting DTO/client additions in `packages/react/shared_models` and `packages/react/api_client`):
   - **Shell & Chrome (`TASK-133`):** Full-bleed viewport behind 3-capsule floating header (logo pill, screen-centered Admin-driven nav pill with active expand-to-label + multi-column Mega Menu with region watermarks, right actions pill), auto-hide on scroll, announcement bar, popup modal deduplication, `ExperienceFooterConfigDto` footer, `getExperienceBootstrap` (`platform: 'web'` with `defaultDesktopNavigation()` fallback), `/p/[slug]` & `dramas-<region>` routing, authoritative linked-page handling, right-edge hover/pin Section Map rail with scroll-spy & smooth scroll-to-section, keyboard shortcuts (`Ctrl+1..5`, `Ctrl+K`, `Esc`, `Space/K/Left/Right/C/A`), and persisted Web session + 401 token refresh.
   - **Artwork, Extras & All SDUI Renderers (`TASK-134`):** Batched (6-at-a-time) title extras hydration, deterministic FNV-1a bundled `.webp` mock artwork fallbacks in `public/mock/`, and all Desktop SDUI renderers (`main_banner`/`hero_banner`, `simple_banner`/`promo_banner`, `vertical_thumbnail_banner`, `main_card_slider`/`hero_carousel`, `collection_rail`, `top_ten_slider`, `continue_watching`, `collection_grid`, `genre_tag_widget`/`category_filter_bar`, `persons_card_rail`, `tvshow_season`, `tvshow_tab`), neighbor-push hover cards with Play/Add-to-Playlist/Info actions, rank badges, and `"See More"` modal grid.
   - **Live TV & EPG Guide (`TASK-135`):** Consumer `getLiveTvSchedule()` in `@tongdontv/react-api-client`, `/live-tv` & `live_tv_guide` renderer with hero preview + live progress bar + Next Programme, `Now on Live TV`/`Movies` tabs, channel filter, 4-hour EPG timeline (`-1h`/`+1h`), proportional cells, floating preview card, and 29-hour deterministic mock schedule fallback.
   - **Playlists & Queue (`TASK-136`):** `/playlists` & Add-to-Playlist modal/context with `localStorage` persistence (schema v1 + seed playlists), grid view (search, filter, sort, create tile, 2Ã—2 collage cards), detail view (Play All, Shuffle, Add Movies, Favorite, Clear, reorderable queue).
   - **Title Detail & Inline Playback (`TASK-137`):** Full-bleed backdrop + gradient scrims, metadata, synopsis toggle, IMDb/maturity badges, season selector, action bar (`Start Watching`, `Watch List`, `Favourite`, `Share`, `Add to Playlist`, `Download` notice), bottom fact strip, right accordion panel (`Overview`, `Episodes`, `Casts`, `Crew`, `Recommended Menu`, `Related Movies`, `Reviews`), `localStorage` resume store, and inline player + `/watch/[titleId]`.
   - **Login Media Showcase, Search & Account/Plans (`TASK-138`):** Full-bleed trailer backdrop switcher, 7s auto-advancing top trailer carousel, Now Playing block, Sign In / Create Account accordion on `/auth/login` & `/auth/register`, Search page/modal, and Account/Profiles/Devices/Codec-Matrix/Subscription Plans/Entitlements views.
   - **Verification & E2E (`TASK-139`):** Comprehensive Vitest + Playwright E2E suite, typecheck, lint, and `next build`.
Why: Brings Consumer Web (`applications/web/frontend`) to exact 1:1 feature, layout, and behavioral parity with the Desktop App (`applications/flutter/desktop`).
Impact analysis:
  Requirements/stories: CAP-001, CAP-002, CAP-003, CAP-004, CAP-005, CAP-006, US-001, US-002, US-003
  Slices and tasks: Adds `TASK-133`â€“`TASK-139`
  Contracts and ADRs: Additive consumer Live TV schedule method in `packages/react/api_client` / `packages/react/shared_models`; zero backend DB schema changes
  Tests: Vitest unit/component tests + Playwright E2E + `typecheck`, `lint`, `build`
  Effort / schedule / risk: ~12h across 7 tasks, medium risk
Options: A (`platform: "web"` with Desktop fallback nav + `localStorage` for Playlists/Resume + full-bleed `/auth/login` & `/browse` home) | B (backend playlist endpoints + separate `/` marketing page)
Recommended: A
Decision: Human project owner approved Option A ("Approved to change the request, go ahead with the recommended", 2026-12-31).
Outcome: Approved; implementing `TASK-133`–`TASK-139`.

## CR-067: Shared Flutter Client Core Package (`tongdon_client_core`) & Mobile Headless Architecture Parity (`TASK-142`)

Status: approved
Class: architecture
Proposed by: builder/ag-20270102-125500   Date: 2027-01-02   Raised from: human request ("analyse the Desktop app and how it is implemented, we should implement the way the desktop app is implemented, but the UI we willwork on later" → "proceed with option 2")
Change:
1. Extract platform-agnostic Flutter client-core logic from `applications/flutter/desktop/lib/src/` into a new shared package `packages/flutter/client_core` (`tongdon_client_core`):
   - `artwork.dart`: `TongdonArtwork` & `TongdonArtworkScope` (`InheritedWidget`)
   - `catalog.dart`: `TongdonCatalogSource`, `TongdonHttpCatalogSource`, `StaticTongdonCatalogSource`, `tongdonCatalogSourceProvider`
   - `title_extras.dart`: `TongdonCastMember`, `TongdonTitleExtras`, `TongdonTitleExtrasSource`, `TongdonTitleHierarchySource`, HTTP/Static implementations, `tongdonTitleExtrasSourceProvider`
   - `experience.dart`: `TongdonNavEntry`, `TongdonPageKind`, `DramaRegion`, genres/regions/live categories, `TongdonPageTarget`, `buildClientNavigation`, `clientPageIsLinked`, `clientLogoShowsText`, `clientHeaderActions`, `clientAccentColor`, `sectionsFromRails`, `buildClientFallbackSections`
   - `resume_store.dart`: `ClientResumeRecord`, `ClientResumeStore`, `InMemoryClientResumeStore`, `FileClientResumeStore`, `clientResumeStoreProvider`
   - `playlist_store.dart` & `playlist_scope.dart`: `ClientPlaylistKind`, `ClientPlaylistEntry`, `ClientPlaylist`, `ClientPlaylistSort`, `ClientPlaylistFilter`, `ClientPlaylistDraft`, `ClientPlaylistStore`, `InMemoryClientPlaylistStore`, `FileClientPlaylistStore`, `clientPlaylistStoreProvider`, `ClientPlaylistScope`
2. Re-wire `applications/flutter/desktop` to consume `tongdon_client_core` via thin backward-compatible `typedef` / forwarding shims so zero Desktop behavior or UI breaks.
3. Re-wire `applications/flutter/mobile` to depend on `tongdon_client_core` and adopt Desktop's headless data/state architecture (`TongdonPageTarget`, `_pageRequestSeq` race guard, `_bootstrapCache`, non-blocking catalog & artwork hydration, best-effort `continueWatching`, `ClientResumeStore` persistence on heartbeat/stop, `TongdonArtworkScope` & `ClientPlaylistScope`, `buildClientNavigation(platform: 'mobile')`, `buildClientFallbackSections`, popup dedup tracking, and SDUI section-type aliases `hero_banner`/`promo_banner`/`hero_carousel`/`category_filter_bar`) while preserving Mobile's existing UI and hardening (lifecycle observer, audio focus, deep-link auth guard, flavors, store receipts).
Why: Eliminates duplication between Desktop and Mobile clients and brings Mobile onto the same testable, interface-driven architecture as Desktop before Mobile UI work begins.
Impact analysis:
  Requirements/stories: CAP-001, CAP-002, CAP-004, CAP-005, CAP-006
  Slices and tasks: Adds `TASK-142`
  Contracts and ADRs: New internal Flutter package `packages/flutter/client_core`; zero backend, API contract, or DB schema changes
  Tests: Unit/widget tests in `packages/flutter/client_core`, existing Desktop test suite, existing + new Mobile tests
  Effort / schedule / risk: ~3h, low-medium risk (backward-compatible shims keep Desktop unchanged)
Options: A (duplicate logic inside `applications/flutter/mobile/lib/src/`) | B (extract shared `packages/flutter/client_core` package used by Desktop & Mobile)
Recommended: B
Decision: Human project owner approved Option 2 (shared package) on 2027-01-02.
Outcome: In progress (`TASK-142`).

## CR-068: App Experience Layout Save, Export & Import (`TASK-143`)
Status: approved
Class: scope
Proposed by: builder/ag-20270102-133500   Date: 2027-01-02   Raised from: human request (Save, Import & Export App Experience layouts — page builder, widget builders, headers & menus — for cross-machine test runs)
Change: Add `GET /api/v1/admin/experience/export` and `POST /api/v1/admin/experience/import` (in `applications/backend/api/src/modules/content/**`, `packages/shared/api_contracts/openapi.json`, `contracts/api_contracts.md`), add React DTOs & API client methods (`packages/react/shared_models/**`, `packages/react/api_client/**`), and add Save/Export/Import controls to `/experience`, `/experience/studio`, and `/experience/pages` (`applications/web/admin/**`). Bundle exports pure layout only (pages, widget sections, headers, and navigation menus) and strips content bindings (`titleIds`, `collectionId`, `parentTitleId`, `items`) and excludes visual appearance/themes/font-studio.
Why: Allows operators to save, export, and import all App Experience page/widget layouts and header/menu structures across computers for test runs without recreating layouts or leaking machine-specific content UUIDs.
Impact analysis:
  Requirements/stories: CAP-003, CAP-006, US-004, US-005
  Slices and tasks: Adds `TASK-143`
  Contracts and ADRs: `contracts/api_contracts.md`, `packages/shared/api_contracts/openapi.json` (zero DB DDL changes)
  Tests: OpenAPI contract test, backend unit tests for export/import & content-binding stripping, React API client tests, Admin Vitest UI tests
  Effort / schedule / risk: ~3h, low risk
Options: A (Backend bundle export/import + Admin UI) | B (Frontend-only multi-call export/import)
Recommended: A
Decision: Human project owner clarified pure-layout scope (page builder, widget builders, headers & menus; no themes or content); Option A applied.
Outcome: Implementing `TASK-143` on `agent/ag-20270102-133500`.
