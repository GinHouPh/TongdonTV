---
role: architecture-decision-records
format: append-only — never edit past entries
read: scan at session start · read fully before making architectural decisions
owner: AI appends · human reviews
---

# Architecture Decisions Log (ADR)

> AI instruction: Before making any architectural decision, scan this log. Never edit or delete past entries; mark superseded entries as `SUPERSEDED by ADR-NNN`.

---

## ADR-001: Modular Monolith over Microservices for v1
**Date:** 2026-12-12  
**Status:** accepted  
**Decided by:** Project Architecture Baseline (`TONGDONTV_MASTER_PLAN.md` § 11)  
**Proposed in:** Initial TongdonTV Architecture  
**Reviewers:** Human Project Owner  

**Context:** TongdonTV spans 19 data domains with tight transactional coupling between Identity, Content Rights, Billing/Webhooks, Entitlements, and Playback Authorization. Splitting into distributed microservices on day 1 adds network/deployment overhead before domain boundaries stabilize.

**Options considered:**
- A. Distributed microservices per domain — independent deploy cadence, but high operational complexity and distributed transaction pain.
- B. Modular monolith API (`applications/backend/api` + `services`) + isolated background/FFmpeg workers (`workers`) — single ACID database, strict module boundaries enforced in `architecture/module_map.md`.
- C. Flat unstructured monolith — fast initial scripts, severe coupling later.

**Decision:** Option B (Modular Monolith + isolated workers). Preserves ACID transactions across billing/entitlements while allowing future extraction of media workers or playback services.

**Consequences:** Agents must enforce `architecture/module_map.md` import rules (`no cross-module repository imports`).
**Reversibility:** costly-to-reverse  
**Requirements/NFRs driving it:** `DR-001`, `DR-003`, `OBJ-001`, `OBJ-004`  
**Affects:** `architecture/system_design.md` · `architecture/module_map.md` · `implementation/backend_guide.md`

---

## ADR-002: Git-native multi-agent coordination (system2specs architecture)
**Date:** 2026-12-12  
**Status:** accepted  
**Decided by:** Human Project Owner  
**Proposed in:** `system2specs` integration  
**Reviewers:** Human Project Owner  

**Context:** Parallel AI coding agents and human contributors need atomic task claims, strict file-scope isolation, and traceability without standing up a central planning server.

**Options considered:**
- A. Ad-hoc markdown checklists only — non-atomic claims and frequent merge conflicts.
- B. External orchestration server — adds infra/vendor coupling.
- C. Git-native `system2specs` substrate — `AGENTS.md`, tiered `.specs/`, worktree isolation, `claim/TASK-NNN` branches, `state/completed/TASK-NNN.md` done-markers, and `specs.sh`.

**Decision:** Option C. Integrates TongdonTV's `docs/TONGDONTV_MASTER_PLAN.md` and `docs/platform-plans/*/EXECUTION_PLAN.md` into `system2specs` under the `Deep` profile.

**Reversibility:** reversible  
**Consequences:** All Build-mode edits require an active task claim and `Scope boundary` compliance.  
**Affects:** `AGENTS.md` · `.specs/_index.md` · `.specs/coordination/**` · `.specs/execution/**` · `.specs/state/**`

---

## ADR-003: Two-mode spec system with human gates (G1–G4)
**Date:** 2026-12-12  
**Status:** accepted  
**Decided by:** Human Project Owner  
**Proposed in:** `system2specs` integration  
**Reviewers:** Human Project Owner  

**Context:** TongdonTV has unresolved scope, TV/DRM, provider, and licensing decisions (`M0-01`–`05`) that must be ratified before code scaffolding.

**Options considered:**
- A. Start coding immediately before resolving providers/scope — high rework risk.
- B. Plan mode (P0–P7, Gates G1–G3) followed by Build mode (`baseline/v1`) and Release mode (Gate G4).

**Decision:** Option B. Spec validation and human gates protect costly/irreversible stack and vendor choices.

**Reversibility:** reversible  
**Consequences:** Coding starts only after Gate G3 (`baseline/v1`).  
**Affects:** `.specs/agents/planning_pipeline.md` · `human_gates.md` · `state/current_state.md`

---

## ADR-004: Multi-platform client topology & provider-adapter boundary
**Date:** 2026-12-12  
**Status:** accepted  
**Decided by:** Project Architecture Baseline (`TONGDONTV_MASTER_PLAN.md` § 1)  
**Proposed in:** Master Plan Consolidation  
**Reviewers:** Human Project Owner  

**Context:** Consumer platforms span Web, Mobile, Desktop, and 7 Smart TV targets, while streaming/CDN/DRM and payment gateways must remain swappable.

**Options considered:**
- A. Force a single UI framework across Web, Mobile, Desktop, and all Smart TVs.
- B. React/Next.js (`Web` + `Admin`), Flutter (`Mobile` + `Desktop`), and per-OS validated Smart TV apps (`applications/tv/`), all consuming one centralized backend and OpenAPI contracts, with streaming/payment vendors behind adapters.

**Decision:** Option B. Avoids unvalidated TV framework assumptions while maximizing code reuse on Web/Admin and Mobile/Desktop.

**Reversibility:** costly-to-reverse  
**Requirements/NFRs driving it:** `OBJ-003`, `R-001`, `R-002`  
**Affects:** `architecture/system_design.md` · `architecture/module_map.md` · `docs/platform-plans/client-tv/EXECUTION_PLAN.md`

---

<!-- Append new ADRs below this line. Increment the number. -->

## ADR-005: v1 MVP Scope & Platform Prioritization (Gate G1)
**Date:** 2026-12-12  
**Status:** accepted  
**Decided by:** Human Project Owner (Gate G1)  
**Proposed in:** Gate G1 Scope Review  
**Reviewers:** Human Project Owner  

**Context:** TongdonTV spans SVOD/TVOD/PPV/AVOD, Web, Mobile, Desktop, 7 Smart TV targets, and optional offline DRM downloads. Attempting full certification of all TV targets, AVOD ad-stitching, and offline DRM downloads in v1 multiplies critical-path risk (`R-001`).

**Options considered:**
- A. Web + Mobile + Desktop VOD (`SVOD` & `TVOD/PPV`) in v1; Smart TV as PoC (`SPK-001`) and offline DRM downloads + AVOD deferred post-v1.
- B. Ship all 7 Smart TV launch targets in v1 alongside Web, Mobile, and Desktop.
- C. Include AVOD ad-stitching and offline DRM downloads in v1 MVP.

**Decision:** Option A. Confirms `A-003`, `A-004`, and `A-005`: v1 MVP focuses on Web, Mobile, Desktop, and Admin Console with `SVOD` and `TVOD/PPV`; Smart TV runs as PoC (`SPK-001` / `TASK-023`) and offline DRM downloads (`native/rust/download_manager`) + AVOD launch post-v1.

**Reversibility:** reversible (post-v1 capabilities added in R2 via `CAP-007`, `CAP-009`, `A-004`)  
**Consequences:** M1 vertical slice targets Web, Mobile, Desktop, and Admin; Smart TV PoC proves OS feasibility without blocking MVP release.  
**Affects:** `foundation/brief.md` · `domain/capabilities.md` · `execution/milestones.md`

---

## ADR-006: Single-Tenant MIT Core with Tenant-Ready Schema Boundaries (Gate G1/G2)
**Date:** 2026-12-12  
**Status:** accepted  
**Decided by:** Human Project Owner (Gate G1/G2)  
**Proposed in:** Gate G1/G2 Tenancy & Licensing Review  
**Reviewers:** Human Project Owner  

**Context:** TongdonTV uses an MIT core license (`LICENSE`) with future commercial SaaS multi-tenancy aspirations (`A-001`, `A-002`, `R-005`).

**Options considered:**
- A. Single-tenant MIT core in v1 with tenant-ready schema boundaries (validated by `SPK-004`).
- B. Full shared-schema multi-tenant SaaS (`tenant_id` + PostgreSQL RLS) from day 1.
- C. Strictly single-tenant deployment with no multi-tenant hooks.

**Decision:** Option A. Keep v1 single-tenant MIT core while structuring schema boundaries cleanly for future tenant isolation; `SPK-004` validates the exact schema/query convention before contracts freeze in `TASK-006`.

**Reversibility:** moderate-to-reverse (mitigated by `SPK-004` boundary design)  
**Consequences:** Avoids day-1 RLS/operational complexity while preventing coupling that would block future SaaS extraction.  
**Affects:** `architecture/system_design.md` (`ARCH-18`) · `architecture/data_model.md` · `execution/spikes.md` (`SPK-004`)

---

## ADR-007: Backend Stack, Monorepo Tooling, CI/CD & Staging Provider Strategy (Gate G2)
**Date:** 2026-12-12  
**Status:** accepted  
**Decided by:** Human Project Owner (Gate G2)  
**Proposed in:** Gate G2 Architecture & Provider Review  
**Reviewers:** Human Project Owner  

**Context:** Fixed stack categories in `foundation/brief.md` require concrete Node.js framework/ORM/queue, monorepo manager, CI/CD, and M1 streaming/payment provider choices before scaffolding `M0`.

**Options considered:**
- A. `pnpm` workspaces + Fastify + Drizzle ORM (or Prisma) + BullMQ (Redis) + GitHub Actions, paired with local MediaMTX/Nginx + Stripe sandbox behind `StreamingProviderAdapter` and `PaymentProviderAdapter`.
- B. `pnpm` workspaces + NestJS + Prisma + BullMQ + GitHub Actions with day-1 managed cloud DRM/CDN commit.
- C. `pnpm` workspaces + Express + Knex + BullMQ + GitLab CI/CD.

**Decision:** Option A (`pnpm` workspaces, Fastify, Drizzle/Prisma, BullMQ on Redis, GitHub Actions; MediaMTX/Nginx + Stripe sandbox behind adapters until staging cloud DRM/CDN selection).

**Reversibility:** costly-to-reverse (framework/ORM), reversible (streaming/payment providers via adapters)  
**Consequences:** `ADR-008` resolves exact ORM choice (`drizzle-orm`); `TASK-001` configures `pnpm` workspaces; `TASK-002` targets GitHub Actions; `SPK-003` validates `StreamingProviderAdapter`.  
**Affects:** `architecture/system_design.md` (`ARCH-10`, `ARCH-14`, `ARCH-19`) · `implementation/infrastructure.md` · `execution/tasks.md`

---

## ADR-008: Drizzle ORM Selection & M0-02 MVP Platform Support Matrix
**Date:** 2026-12-12  
**Status:** accepted  
**Decided by:** Human Project Owner (Gate G3 ratification of P7 recommendation)  
**Proposed in:** P7 Plan Critic Revision Cycle 1  
**Reviewers:** Human Project Owner (Gate G3)  

**Context:** `ADR-007` approved Fastify + Drizzle/Prisma on PostgreSQL, leaving the exact ORM/migration tool and `M0-02` OS/browser minimum matrix open prior to `TASK-001`/`TASK-003`/`TASK-006`.

**Options considered:**
- A. `drizzle-orm` + `drizzle-kit` + `postgres`/`pg` driver, plus concrete `M0-02` Web/Mobile/Desktop bounds.
- B. `Prisma` ORM + Prisma Migrate.

**Decision:** Option A (`drizzle-orm` + `drizzle-kit`). Explicit TypeScript SQL schemas, SQL migration files matching `YYYYMMDDHHMMSS_[description].sql`, and zero native Rust/query-engine binary packaging overhead inside API and BullMQ FFmpeg worker containers. Also locks the initial `M0-02` MVP platform matrix in `foundation/brief.md`.

**Reversibility:** moderate-to-reverse (before `TASK-006` migrations; costly after)  
**Consequences:** Unblocks `TASK-001` Project commands (`drizzle-kit migrate`), `TASK-003` DB core client, and `TASK-006` baseline migrations.  
**Affects:** `implementation/infrastructure.md` · `contracts/database_schema.md` · `foundation/brief.md` · `execution/tasks.md`

---

## ADR-009: M2 Smart TV Launch Targets & Provider Sandbox Continuity (`M2-TV-TARGETS`, `M2-PROVIDERS`)
**Date:** 2026-12-13  
**Status:** accepted  
**Decided by:** Human Project Owner (M2 Gate Decision)  
**Proposed in:** M1 Exit / M2 Kickoff (`CR-005`)  
**Reviewers:** Human Project Owner  

**Context:** `ADR-005` deferred Smart TV launch target selection to `M2` (`SPK-001`, `TASK-023`), and `M2` client hardening (`TASK-024`–`TASK-028`) requires confirming whether to launch all 7 Smart TV OS targets at once or phase them, and whether to block client hardening on paid cloud CDN/DRM/store accounts.

**Options considered:**
- `M2-TV-TARGETS`: A. Android TV/Google TV + LG webOS first (defer Tizen, Fire TV, tvOS, Roku to later) | B. All 7 TV platforms in M2 | C. Defer `PLAT-TV` to M3.
- `M2-PROVIDERS`: A. Keep `MediaMTX`/`MinIO`/`Stripe` test sandboxes for `TASK-024`–`TASK-027` while provisioning cloud DRM/signing secrets | B. Block M2 until production cloud CDN/DRM vendor is provisioned.

**Decision:** Option A for both (`M2-TV-TARGETS`: **Android TV/Google TV + LG webOS** first, deferring Tizen/Fire TV/tvOS/Roku; `M2-PROVIDERS`: continue using **MediaMTX / MinIO / Stripe test sandboxes** for `TASK-024`–`TASK-027` while provisioning cloud DRM/signing secrets).

**Reversibility:** reversible (additional TV targets and cloud CDN/DRM adapters plug in via `applications/tv/**` and `StreamingProviderAdapter` without breaking contracts)  
**Consequences:** Unblocks `TASK-028` (`PLAT-TV`) scoped to Android TV/Google TV and LG webOS (`applications/tv/**`) and allows `TASK-024`–`TASK-027` to proceed immediately on local/sandbox adapters.  
**Affects:** `state/current_state.md` · `execution/tasks.md` (`TASK-028`) · `applications/tv/SPK-001_FEASIBILITY_MATRIX.md`

---

## ADR-010: Server-Driven Multi-Platform Experience Architecture (Unified SDUI v1 + v2)
**Date:** 2026-12-13  
**Status:** accepted  
**Decided by:** Human Project Owner  
**Proposed in:** Admin-to-Client Layout Architecture Review (`CR-008`)  
**Reviewers:** Human Project Owner  

**Context:** Content pages, hero banners, rails, promo strips, and top-level navigation must be designed and published inside the Admin Console (`applications/web/admin`) and accurately reflected across Consumer Web (`Next.js`), Mobile (`Flutter`), Desktop (`Flutter`), and Smart TVs (`ADR-004`). Saving raw HTML/CSS does not render natively on Flutter Desktop/Mobile and breaks 10-foot D-pad focus and accessibility guarantees.

**Options considered:**
- A. **Unified Typed Server-Driven UI (`ExperiencePageSchema` — SDUI Option 1 + Option 2):** Admin Console assembles multi-page layouts (`pageSlug`: `home`, `movies`, `series`, `kids`, custom slugs) and navigation items out of typed OTT section primitives (`hero_banner`, `hero_carousel`, `collection_rail`, `continue_watching`, `promo_banner`, `category_filter_bar`, `collection_grid`) with platform targeting (`all`, `web`, `desktop`, `mobile`, `tv`) and live previews; each client maps those typed section blocks to native React or Flutter widgets using shared `design_tokens`.
- B. Arbitrary freeform HTML/CSS drag-and-drop rendered via WebViews inside Flutter clients.

**Decision:** Option A (`ExperiencePageSchema` typed SDUI Sections + Multi-Page & Navigation Builder). Keeps backend-authoritative `DR-001`/`DR-002` enforcement while ensuring native rendering, WCAG 2.2 AA compliance, and keyboard/D-pad operability on every client without app store redeploys for layout changes. Admin UI design and layout proceeds first; Consumer Client UI renderers follow later.

**Reversibility:** reversible (additive JSON schema inside `experience_configs.layout_json` and OpenAPI)  
**Consequences:** Admin `/experience` becomes a structured visual Section & Navigation Builder with multi-device preview; Consumer Web (`/` and `/p/[slug]`), Flutter Desktop, and Flutter Mobile will later consume the unified typed schema.  
**Affects:** `architecture/system_design.md` · `contracts/ui_contracts.md` · `contracts/design_system.md` · `state/current_state.md`

---

## ADR-011: Multi-DRM Playback Stack (Widevine, FairPlay, PlayReady) (`CR-044`)
**Date:** 2026-12-23  
**Status:** accepted  
**Decided by:** Human Project Owner (`Approved`, `CR-044`)  
**Proposed in:** `CR-044` / `SPK-002B`  
**Reviewers:** Human Project Owner  

**Context:** Production OTT playback requires commercial Multi-DRM (`Widevine`, `FairPlay`, `PlayReady`) across Consumer Web, Admin preview, Flutter Mobile, Flutter Desktop, and Smart TVs (`ADR-009`: Android TV + LG webOS). Open-source desktop engines (`media_kit`/`libmpv` from `SPK-002`) do not ship proprietary CDMs, and plain `<video>` lacks MSE/EME ABR across browsers.

**Options considered:**
- A. **Shaka Player + Native Mobile/TV Engines (`CR-044` Option A):** **Shaka Player** (`shaka-player`, Apache 2.0) headless MSE/EME engine for Consumer Web, Admin preview, LG webOS (with native HLS fallback), and Flutter Desktop (hosted in WebView2 / `WKWebView` over a secure `http://127.0.0.1` / `https://` origin behind `PlaybackEngineAdapter`, verified in `SPK-002B`); **`better_player_plus`** (Apache 2.0) or `video_player` + native DRM channel for Flutter Mobile (`Widevine` Android / `FairPlay` iOS); **`androidx.media3:media3-exoplayer`** (`1.5.1`, Apache 2.0) for Android TV.
- B. Custom C++/WinRT PlayReady + Swift FairPlay native desktop plugins (`Texture` bridge).
- C. Clear-stream-only `media_kit` without DRM.

**Decision:** Option A. Satisfies Widevine, FairPlay, and PlayReady across all targets with MIT/Apache-2.0-compatible licensing, maximizes shared Shaka Player logic across Web, LG webOS, and Desktop, and preserves `PlaybackEngineAdapter` + `DR-005` redaction. CMAF packaging must emit `cenc` (AES-CTR) for PlayReady/Widevine (`SPK-002B` confirmed Windows PlayReady rejects `cbcs`) alongside `cbcs` HLS for Apple FairPlay.

**Reversibility:** reversible (all clients sit behind `PlaybackEngineAdapter` / `StreamingProviderAdapter`; native desktop plugins can later replace the WebView bridge without changing domain/API contracts)  
**Consequences:** `PlaybackAuthorization` adds optional `drm` metadata (`widevineLicenseUrl`, `playreadyLicenseUrl`, `fairplayLicenseUrl`, `fairplayCertificateUrl`, `headers`); Windows Desktop builds using `webview_windows` must set `_SILENCE_EXPERIMENTAL_COROUTINE_DEPRECATION_WARNINGS` on MSVC 14.51+ and serve the player from a secure context (`http://127.0.0.1` / `https://`).  
**Affects:** `contracts/api_contracts.md` · `packages/shared/api_contracts/openapi.json` · `execution/tasks.md` (`TASK-110`–`TASK-113`) · `execution/spikes.md` (`SPK-002B`)
