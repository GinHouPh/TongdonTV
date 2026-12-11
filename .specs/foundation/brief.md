---
tier: 0
role: source-of-truth
owner: human (AI drafts from the goal statement, human approves at Gate G1)
triggers-regen: all tiers below
updated: 2026-12-12
---

# Product brief

> AI instruction: This is the root source of truth. Do not infer requirements that are not stated here. Draft it from the human's goal statement in P0–P2, mark every inferred item `[ASSUMED]` and copy it to `foundation/assumptions.md`. Ask the human only for what cannot be inferred or what is expensive to get wrong (see `agents/human_gates.md`). Every downstream spec derives from this file.

---

## Project control (decided at P0)

| Setting | Value | Notes |
|---|---|---|
| **Profile** | Deep | Multi-platform OTT (Web, Admin, Mobile, Desktop, 7 Smart TV targets), centralized commerce, DRM, FFmpeg pipeline, multi-tenant readiness |
| **Autonomy level** | A2 | Gated (default): human approves G1 (Scope), G2 (Architecture/Vendors), G3 (Baseline), G4 (Release) |
| **Mode now** | Plan | Mirrored in `state/current_state.md` |
| **Human attention budget** | Batched per gate (G1, G2, G3) | Questions are consolidated with recommended defaults |
| **Cost / time budget** | `M0–M1: 5 parallel agent lanes (~133–176 active engineering hours across TASK-001..023; ~127–168h excluding isolated TASK-023; 2–3 weeks elapsed); $0 cloud sandbox budget in M0–M1` | Ratified at Gate G3 (`baseline/v1`) |
| **Change tolerance** | `<= 1 task` with zero contract/scope impact | Contract or scope changes require `state/change_requests.md` |

---

## What it is

**Product name:** TongdonTV

**Description:** An open-source, API-driven multi-platform OTT (Over-The-Top) streaming platform providing centralized content management, media transcoding, playback authorization, subscriptions/billing, analytics, and synchronized consumer streaming apps across web, mobile, desktop, and smart TVs.

**Goal statement (verbatim from the human):**
> Consolidate the TongdonTV OTT platform architecture (`docs/TONGDONTV_MASTER_PLAN.md`) and platform execution plans (`docs/platform-plans/`) into a spec-driven, traceable engineering baseline using the `system2specs` workflow before starting implementation.

## The problem it solves

Building a multi-platform OTT service often fragments authentication, entitlement logic, media workflows, and UI conventions across separate web, mobile, desktop, and TV codebases. TongdonTV solves this with one centralized Node.js backend, authoritative server-side entitlement and playback authorization engines, shared OpenAPI contracts, and a unified design-token system feeding independent React and Flutter/TV clients.

## Business context

| Item | Answer |
|---|---|
| Business model / why it matters | Supports SVOD, AVOD, TVOD, PPV, and hybrid monetization on an MIT-licensed core with multi-tenant SaaS readiness |
| Target market and size | `[ASSUMED — A-001]` Independent media operators, niche/regional streaming services, and commercial OTT deployments |
| Competitors or alternatives | Commercial turnkey OTT SaaS platforms and monolithic WordPress/CMS plugins |
| Build vs. buy conclusion | Build centralized business engines, CMS, and client apps; adopt/integrate external streaming, CDN, DRM, and payment providers behind adapter interfaces |

## Who uses it (stakeholders)

| Role | Core need | Decision power |
|---|---|---|
| Viewer (Guest / Registered) | Browse catalog, watch trailers/AVOD, subscribe or rent/purchase, stream reliably on any device | End user |
| Profile / Household Member | Personalized watchlist, continue watching, language/playback prefs, age-restricted viewing | End user |
| Content Editor / Publisher | Upload/ingest media, manage metadata/collections, curate homepage layouts, approve & publish titles | Operational |
| Support / Finance Operator | Inspect accounts/devices/subscriptions, issue authorized refunds/credits, monitor billing & compliance | Operational |
| Platform Super Admin | Manage RBAC, streaming/CDN/DRM/payment integrations, rights/geo rules, feature flags, audit logs | Administrative |
| Project Owner / Sponsor | Approves MVP scope, vendor selections, budgets, and production releases | Approves gates G1–G4 |

## Objectives and success metrics

| ID | Objective | Metric | Target | How measured | Priority |
|---|---|---|---|---|---|
| OBJ-001 | Deliver a single centralized OTT backend authoritative for identity, rights, entitlements, and playback authorization | Unauthorized playback bypasses | 0 unauthorized stream grants across API/client tests | Automated authorization & contract test suite | Must |
| OBJ-002 | Enable end-to-end content ingest, FFmpeg packaging, review, and publication via Admin Console | Time from upload to published VOD | Measurable per media profile; 100% state transitions audited | Staging pipeline telemetry & audit logs | Must |
| OBJ-003 | Ship a consistent consumer MVP vertical slice (auth, browse, details, playback, subscription) across approved client platforms | E2E vertical slice pass rate per declared platform | 100% of declared support matrix passes slice demos | E2E & playback compatibility test suite | Must |
| OBJ-004 | Support extensible monetization (SVOD/TVOD/PPV/AVOD) and live streaming with webhook-reconciled ledger accuracy | Payment-to-entitlement reconciliation mismatch | 0 un-reconciled confirmed payments in staging | Billing webhook & ledger reconciliation tests | Must (`SVOD/TVOD/PPV`) / Should (Live & AVOD in R2) |
| OBJ-005 | Maintain production-ready security, observability, and disaster recovery | RPO / RTO & CI gate compliance | Targets finalized in `domain/nfr.md` at G1/G2 | Restore drills & CI security/quality checks | Must |

## Non-negotiable constraints

- [ ] **Authoritative backend:** Clients never compute entitlements or trust local payment callbacks; all access decisions are enforced server-side.
- [ ] **Provider-independent streaming:** Media storage, transcoding orchestration, CDN, DRM, and payment integrations sit behind adapter interfaces.
- [ ] **Clean-room IP & licensing:** Core repository uses MIT (`LICENSE`); `design-evidence/` is strictly non-executable visual reference (no copying third-party HTML, ad/analytics scripts, or brand assets).
- [ ] **TV platform independence:** Smart TV targets (Tizen, webOS, Android TV, Fire TV, tvOS, Roku, Chromecast with Google TV) require per-OS proof-of-concept validation before committing code reuse.
- [ ] **No unverified runtime claims:** Every task requires tests and verification evidence before merge.

## Tech stack (fixed decisions only)

<!-- List only what is already decided in TONGDONTV_MASTER_PLAN.md. Concrete framework/vendor choices are proposed at G2. -->

| Layer | Choice | Reason |
|---|---|---|
| Language(s) | TypeScript/Node.js (Backend & Web), Dart (Flutter), Rust (scoped native services) | Specified in `TONGDONTV_MASTER_PLAN.md` § 1.1 |
| Framework(s) | React / Next.js + Zustand + TanStack Query (Web & Admin); Flutter + Riverpod + Dio (Mobile & Desktop); TV frameworks validated per OS | Specified in `TONGDONTV_MASTER_PLAN.md` § 1.1 |
| Database & Cache | PostgreSQL (source of truth) + Redis (cache/sessions/queues) | Specified in `TONGDONTV_MASTER_PLAN.md` § 1.1 |
| Media & Streaming | FFmpeg processing; HLS / MPEG-DASH delivery; MediaMTX / Nginx / third-party streaming + CDN/DRM adapters | Specified in `TONGDONTV_MASTER_PLAN.md` § 1.1 |
| Contracts & API | REST + OpenAPI (`packages/shared/api_contracts`) | Specified in `TONGDONTV_MASTER_PLAN.md` § 1.1 & OTT-03 |
| Hosting & CI/CD | Pending Gate G2 ADR (GitHub Actions or GitLab CI/CD) | Master plan leaves concrete cloud/CI vendor open |

## Out of scope (this release — confirmed at Gate G1 / ADR-005)

- Full certification/launch of all 7 Smart TV targets in initial v1 MVP (keep TV proof-of-concept in `SPK-001` / R2; select launch targets at M2).
- Offline DRM downloads (`native/rust/download_manager`) in initial v1 MVP (`A-004`).
- `AVOD` ad-stitching/measurement (`CAP-009`) and Live TV/EPG (`CAP-008`) — deferred to R2 (`ADR-005`).
- Third-party merchandising/e-commerce or editorial blog publishing outside OTT video/live/audio metadata.

## M0-02 Platform Support Matrix (v1 MVP)

| Platform | Minimum Supported Versions | Playback / DRM Scope (M1) | Distribution |
|---|---|---|---|
| Consumer Web & Admin | Chrome 115+, Firefox 115+, Safari 16.4+, Edge 115+ | Clear HLS/DASH (MSE/EME adapter ready; cloud DRM in staging/M2) | Docker / Next.js SSR |
| Mobile (`flutter-mobile`) | Android 10+ (API 29+), iOS 15+ | Clear HLS/DASH; PlayReady/Widevine/FairPlay adapters in M2 | Internal test builds (M1) |
| Desktop (`flutter-desktop`) | Windows 10+, macOS 12+, Ubuntu 22.04+ LTS | Clear HLS/DASH (`SPK-002` verified plugin; fallback documented) | Signed installers in M2 |
| Smart TV (`tv-clients`) | Tizen, webOS, Android TV, Fire TV, tvOS, Roku, Chromecast | Proof-of-concept matrix only in M1 (`SPK-001`, `ADR-005`) | R2 launch selection |

## Team and resources

| Item | Answer |
|---|---|
| Humans available and roles | Project Owner (`GinHouPh`); workstream owners to be assigned in `M0-05` |
| Agent sessions / models available | Multi-agent CLI/IDE sessions coordinated via Git worktrees (`AGENTS.md` + `specs.sh`) |
| Tools, accounts, access to be provided by humans | Cloud hosting, streaming/CDN/DRM sandboxes, payment sandboxes, app-store/TV developer accounts (pending `M0-03`) |
