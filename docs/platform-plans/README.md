# TongdonTV Platform Execution Plans

These plans decompose `TONGDONTV_MASTER_PLAN.md` into platform deliverables governed by the **system2specs** workflow ([`AGENTS.md`](../../AGENTS.md), [`_index.md`](../../.specs/_index.md), [`state/current_state.md`](../../.specs/state/current_state.md)). They assume a centralized Node.js API, PostgreSQL, Redis, shared identity, subscription, entitlement, billing, content, media and playback engines, and shared API/design contracts.

## Platform plans

- [Spec Index (_index.md)](../../.specs/_index.md) — full Tier 0–5 specification map, regeneration rules, and `system2specs` workflow
- [Executable Task Contracts](../../.specs/execution/tasks.md) — canonical `TASK-NNN` definitions for Build mode (`bash .specs/tools/specs.sh next`)
- [High-Level Roadmap Index](tasks.md) — `M0`–`M7` / `OTT-01`–`20` milestone cross-reference
- [Project and Environment Setup](project-setup/EXECUTION_PLAN.md)
- [Backend Platform, Media and Streaming](backend-platform/EXECUTION_PLAN.md)
- [Admin Panel](admin-panel/EXECUTION_PLAN.md)
- [Client Mobile App](client-mobile/EXECUTION_PLAN.md)
- [Client Desktop Apps](client-desktop/EXECUTION_PLAN.md)
- [Client Web App](client-web/EXECUTION_PLAN.md)
- [Smart TV and Streaming Device Apps](client-tv/EXECUTION_PLAN.md)

## Cross-platform delivery order

1. Agree product scope, MVP content types, monetization, supported countries, payment and streaming providers, and service level targets.
2. Establish repository, environments, design tokens, API conventions, OpenAPI contracts, observability and release automation (OTT-01–03).
3. Deliver identity, RBAC, CMS/media lifecycle, provider abstraction, playback authorization, entitlements and commercial APIs (OTT-04–12).
4. Build consumer application slices against stable contracts, starting with authentication, browse, details, playback and account/subscription management (OTT-13–14); TV targets require their own per-OS proof and support matrix.
5. Add live, advertising/PPV, discovery, notifications and analytics by product priority (OTT-15–19).
6. Complete security, compliance, performance, recovery and production readiness (OTT-20).

## Shared release gates

- OpenAPI contract and error/empty/loading behavior agreed before UI integration; generated or typed clients stay aligned.
- Access to content is always decided by backend entitlements, rights/territory and playback authorization; clients never trust local plan state.
- Consumer releases use feature flags and staged rollout, preserve session/playback state where possible, and expose crash/error telemetry.
- Accessibility, localization-ready layouts, privacy-conscious analytics and security review are included in each platform's definition of done.
- Provider, DRM, store, browser, device and country support matrices must be made explicit before promising compatibility.
- Smart TV and streaming device targets (Tizen, webOS, Android TV/Google TV, Fire TV, tvOS, Roku and Chromecast with Google TV) are tracked independently from mobile, desktop and browser web.

## Planning notes

The source plan names Flutter for Android/iOS and Windows/macOS/Linux, React/Next.js for web/admin, Riverpod/Dio for Flutter, Zustand/TanStack Query for React, and HLS/MPEG-DASH delivery. Smart TV and streaming device targets require a separately validated implementation/toolchain per OS. Exact playback and DRM implementation remains provider and platform dependent. Detailed dates, staffing, acceptance thresholds and vendor choices are intentionally left as decisions because the master plan does not specify them.

At this stage, the repository contains reference planning documentation (`docs/`), `system2specs` specifications (`.specs/`), and static third-party visual reference captures (`design-evidence/`); no application code has been scaffolded yet. Keep `design-evidence/` strictly as non-executable layout/theme reference—never copy third-party HTML, scripts, or brand assets into implementation workspaces.
