---
tier: 3
role: design-system-and-tokens
depends-on: foundation/brief.md · domain/nfr.md · domain/capabilities.md
feeds-into: contracts/ui_contracts.md · implementation/frontend_guide.md
owner: AI-generated in P4 · human-approved
sync-rule: If a token or rule changes, regenerate ui_contracts.md component styles and shared design_tokens package.
updated: 2026-12-12
---

# Design system

> AI instruction: Frontend code uses only clean-room tokens and components defined in `packages/shared/design_tokens`, `packages/react/design_system`, and `packages/flutter/design_system`. Treat `design-evidence/` strictly as non-executable visual/layout inspiration (`DR-006`). Never copy third-party HTML, hashed CSS bundles, scripts, or brand assets.

---

## Brand and tone
- **Personality:** Cinematic, fast, trustworthy.
- **Voice:** Concise, clear availability/error copy; never expose raw provider error codes or technical stack traces to viewers.

## Design tokens (synchronized across React & Flutter via `packages/shared/design_tokens`)

| Group | Token | Value (Draft baseline — confirm in `BASE-03`) | Use |
|---|---|---|---|
| Color | `color.accent` | `#f5c518` (gold accent; dark/light high-contrast check required) | Primary CTAs, active nav, play highlights |
| Color | `color.surface.dark` | `#1b1919` | Dark mode primary canvas |
| Color | `color.surface.light` | `#f4f7fe` | Light mode / Admin primary canvas |
| Color | `color.text.primary` | `#ffffff` (dark) / `#0b0f19` (light) | Body & headings |
| Color | `color.semantic.*` | `danger`, `warning`, `success`, `info` | Validation, entitlement & player states |
| Type | `font.family.*`, `font.size.*` | System/open-licensed web & Flutter font stack | 10-foot TV, desktop, mobile, web scales |
| Space | `space.1..8` | 4-pt scale (`4px`..`64px`) | Layout spacing & rail gaps |
| Radius | `radius.sm/md/lg` | `4px` / `8px` / `16px` | Cards, buttons, modals |

## Components

| Component | Variants | States | Notes |
|---|---|---|---|
| Button | primary, secondary, ghost, danger | default, hover, focus, disabled, loading | Visible focus ring for keyboard & TV remote |
| Input / Select | text, password, select, search | default, focus, error, disabled | Inline validation message |
| TitleCard | poster, landscape, ranked | default, hover, focus, restricted, unavailable | Shows entitlement/availability badge cleanly |
| MediaRail | horizontal carousel, grid | loading (skeleton), empty, error, populated | Keyboard & remote directional support |
| VideoPlayer | VOD, live, preview | loading, playing, paused, buffering, error | Subtitles, audio track, quality, resume |

## Responsive & platform rules

| Platform / Breakpoint | Min width / distance | Layout rule |
|---|---|---|
| Mobile | `0px` (touch-first) | Single column, bottom navigation, touch player overlay |
| Tablet | `768px` | Adaptive 2–4 column grids, collapsible rail nav |
| Web / Desktop | `1024px+` | Left/top navigation shell, keyboard shortcuts (`CTRL+K` search), multi-column grids |
| Smart TV (10-foot) | `1280x720` / `1920x1080`+ | Safe overscan margins, directional remote focus ring, zero hover-only controls |

## Admin Console Layout & Navigation Architecture (`CR-008`, `CR-009`, `ADR-010`)
- **Workspace 3-Level Shell (`CR-009`):**
  - **Dock (Level 1 — Bottom Center):** Floating rounded-pill dock anchored at middle-bottom. Inactive items display circular-hoverable icons (`aria-label` + tooltip); the active Level 1 module expands to show icon + label. Holds all 15 Level 1 Admin domains (marking unbuilt backend modules as `[Planned]` -> `/roadmap?module=...`).
  - **Sidebar (Level 2 — Left Full-Height):** Full-height, full-rounded collapsible rail showing Level 2 items for the active Dock module. The top **Logo acts as the toggle button** (icon-only when collapsed; logo mark + `TongdonTV Admin` title when expanded).
  - **Sub-Sidebar (Level 3 — Inset Rounded Panel):** Rounded panel adjacent to the main workspace displaying Level 3 sub-views/actions for the active Level 2 item, with an explicit **Close (`×`) button** and a header reopen control.
  - **Header (Top Right-of-Sidebar):** Rounded header bar starting strictly **after the Sidebar** (never spanning above the left sidebar), displaying breadcrumb path (`Level 1 › Level 2 › Level 3`), contextual action buttons + quick switcher, notifications bell popover, and operator profile/role/MFA menu.
- **UI Authoring Guardrail:** Unimplemented backend modules remain cleanly marked `[Planned]` in navigation (`/roadmap`) until API/RBAC contracts exist; implemented operational modules use dense KPI cards, visual summary/analytics charts, filter bars, slide-over/inset detail views, and accessible `0`-violation tables.
- **SDUI Experience Primitives (`ExperiencePageSchema`, `ADR-010`):** Typed section contracts authored visually in Admin `/experience` and rendered natively across Web, Mobile, Desktop, and TV: `hero_banner`, `hero_carousel`, `collection_rail` (`portrait` | `landscape_16_9` | `top_10_ranked`), `continue_watching`, `promo_banner`, `category_filter_bar`, and `collection_grid`.

## Accessibility
Target: WCAG 2.2 AA (`NFR-A11Y-001`, `NFR-A11Y-002`). Color contrast >= 4.5:1 for normal text, visible focus rings, 100% keyboard/remote operability, captions/subtitles support, `prefers-reduced-motion` honored.
