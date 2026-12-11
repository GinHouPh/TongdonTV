---
tier: 4
role: frontend-implementation-guide
depends-on: contracts/ui_contracts.md · contracts/design_system.md · contracts/api_contracts.md · architecture/system_design.md
feeds-into: execution/tasks.md · implementation/testing_strategy.md
owner: AI-generated · human-approved
updated: 2026-12-12
---

# Frontend guide

> AI instruction: All frontends consume `packages/shared/api_contracts` and `packages/shared/design_tokens` via clean-room implementations (`DR-006`). Never trust local subscription state to unlock playback (`DR-001`, `DR-003`).

---

## Platform stacks (`TONGDONTV_MASTER_PLAN.md` § 1.1)

| Target | Workspace | State & Networking | Shared Packages |
|---|---|---|---|
| Consumer Web | `applications/web/frontend/` | React / Next.js + `Zustand` (UI state) + `TanStack Query` (server cache) | `packages/react/{design_system,shared_models,api_client}` |
| Admin Console | `applications/web/admin/` | React / Next.js + `Zustand` + `TanStack Query` | `packages/react/{design_system,shared_models,api_client}` |
| Mobile (Android/iOS) | `applications/flutter/mobile/` | Flutter + `Riverpod` + `Dio` | `packages/flutter/{design_system,shared_models,networking,playback}` |
| Desktop (Win/macOS/Linux) | `applications/flutter/desktop/` | Flutter + `Riverpod` + `Dio` | `packages/flutter/{design_system,shared_models,networking,playback}` |
| Smart TV & CTV | `applications/tv/` | Validated per target OS after `SPK-001` | Consumes `packages/shared/{api_contracts,design_tokens}` |

---

## Mandatory client rules

1. **All 4 UI states:** Every remote-data screen/rail implements `loading`, `empty`, `error`, and `unauthorized/restricted` states.
2. **SSR/Cache isolation (Web):** Public catalog SSR/CDN responses never include personalized profile, watchlist, or entitlement data.
3. **Playback security:** Request `POST /api/v1/playback/authorize` on play; never persist raw signed stream URLs or DRM license tokens in `localStorage` or logs (`DR-005`).
4. **Checkout honesty:** After payment redirect or IAP return, display pending/reconciling status until backend `GET /api/v1/me/entitlements` confirms activation (`DR-003`).
5. **TV / Keyboard a11y:** Every interactive element supports visible focus indicators and predictable directional/keyboard navigation.
