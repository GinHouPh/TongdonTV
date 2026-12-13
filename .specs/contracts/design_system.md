---
tier: 3
role: design-system-and-tokens
depends-on: foundation/brief.md · domain/nfr.md · domain/capabilities.md
feeds-into: contracts/ui_contracts.md · implementation/frontend_guide.md
owner: AI-generated in P4 · human-approved
sync-rule: If a token or rule changes, regenerate ui_contracts.md component styles and shared design_tokens package.
updated: 2026-12-13
---

# Design system

> AI instruction: Frontend code uses only clean-room tokens and components defined in `packages/shared/design_tokens`, `packages/react/design_system`, and `packages/flutter/design_system` (or local app CSS variables mapped strictly to the canonical tokens below). Treat `design-evidence/design-schema/` strictly as non-executable visual/layout reference (`DR-006`). Never copy third-party brand names, third-party logos, extraction metadata, HTML, hashed CSS bundles, or scripts.

---

## Brand and tone
- **Theme identity:** Midnight Command Center, Coral Pulse (`dark`-first power-tool cockpit).
- **Personality:** Cinematic, austere, fast, trustworthy. ~98% achromatic near-black surfaces (`#040506`–`#1b1c1e`) defined by hairline borders, inset highlight strokes, and tactile "keyboard key" inner-shadow elevation rather than heavy drop shadows, punctuated by rationed warm coral (`#ff6363`) brand/active accents and neutral Mist (`#e6e6e6`) primary action surfaces.
- **Voice:** Concise, clear availability/error copy; never expose raw provider error codes or technical stack traces to viewers.

---

## Surface hierarchy (Levels 0–4)

| Level | Name | Token | Hex | Purpose |
|---|---|---|---|---|
| 0 | Canvas | `surface.canvas` / `--color-void-black` | `#040506` | Default page canvas — near-pure black base that all UI sits on |
| 1 | Card | `surface.card` / `--color-ink` | `#07080a` | Elevated content blocks, panels, hero image backdrops (first visible step up) |
| 2 | Recessed | `surface.recessed` / `--color-obsidian` | `#111214` | Input wells, pressed states, recessed containers (paired with `rgba(255,255,255,0.05)` input fill) |
| 3 | Badge | `surface.badge` / `--color-graphite` | `#1b1c1e` | Dense tag surfaces, badge fills, quiet form/monogram tiles *(corrects `#1b1c1` typo in reference `design-schema`)* |
| 4 | Accent Tint | `surface.accentTint` / `--color-ember-hush` | `#452324` | Desaturated warm coral backdrop for brand-anchored cards and highlight surfaces |

---

## Color tokens (`design-evidence/design-schema` clean-room palette)

### Core palette

| Name | CSS Token | Value | Role & usage guardrail |
|---|---|---|---|
| Void Black | `--color-void-black` | `#040506` | Page canvas, dominant background (Level 0) |
| Ink | `--color-ink` | `#07080a` | Card surfaces, elevated panels, media backdrops (Level 1) |
| Obsidian | `--color-obsidian` | `#111214` | Input wells, pressed states, recessed containers (Level 2) |
| Graphite | `--color-graphite` | `#1b1c1e` | Badge surfaces, neutral form states, quiet UI feedback (Level 3) |
| Edge Border | `--color-edge-border` | `#363739` | Hairline 1px borders on glass nav/dock, edge-highlight cards, and tiles |
| Slate | `--color-slate` | `#2f3031` | Dark/ghost button borders and secondary dark button labels |
| Iron | `--color-iron` | `#454647` | Primary button text on Mist (`#e6e6e6`) fills (`7.58:1` contrast) and mid-gray borders |
| Smoke | `--color-smoke` | `#6a6b6c` | Decorative/large metadata & non-critical mono labels (`3.19–3.82:1` on dark; **do not** use for `< 18px` body/form text per WCAG 2.2 AA) |
| Ash | `--color-ash` | `#9c9c9d` | Secondary body text, nav links, placeholders, captions (`6.22–7.44:1` across Levels 0–3, `5.04:1` on Level 4) |
| Mist | `--color-mist` | `#e6e6e6` | Primary neutral action fill for filled CTA buttons on dark surfaces |
| Pure White | `--color-pure-white` | `#ffffff` | Headings, high-emphasis text, active nav hover (`17.05–20.40:1` across Levels 0–3) |
| Coral Pulse | `--color-coral-pulse` | `#ff6363` | **Rationed brand accent** — brand mark, active/live indicator, AI badge fill, hero artwork, active row highlight (`5.86–7.01:1` across Levels 0–3). Never use for general body links or generic CTA fills |
| Ember Hush | `--color-ember-hush` | `#452324` | Warm-tinted card backdrop for coral-anchored surfaces (Level 4) |
| Electric Sky | `--color-electric-sky` | `#63a1ff` | Hero atmospheric gradient mid-tone (decorative hero/SDUI banner artwork only, not UI controls) |
| Cobalt Edge | `--color-cobalt-edge` | `#143ca3` | Hero atmospheric gradient stroke/anchor (decorative artwork only) |
| Deep Space | `--color-deep-space` | `#02193b` | Hero atmospheric gradient darkest blue fill (decorative artwork only) |
| Info Blue | `--color-info-blue` | `#56c2ff` | Supporting highlight wash and info status text on dark surfaces (`8.57–10.25:1`) |
| Success Green | `--color-success-green` | `#59d499` | Supporting highlight wash and success status text on dark surfaces (`9.18–10.98:1`) |

### Semantic, accessibility & legacy compatibility mapping

| Semantic Token | Value | Contrast / Notes (`NFR-A11Y-001`) |
|---|---|---|
| `color.text.primary` | `#ffffff` (`pure-white`) | `>= 13.8:1` across all 5 dark surfaces |
| `color.text.secondary` | `#9c9c9d` (`ash`) | `>= 5.04:1` across all 5 dark surfaces (`>= 4.5:1` AA) |
| `color.text.muted` (AA-safe) | `#8c8d8e` | `5.13–6.13:1` across Levels 0–3 (`#9c9c9d` required on Level 4 `#452324`) |
| `color.text.metaLarge` | `#6a6b6c` (`smoke`) | Use only for large text (`>= 18px` / `14px` bold), icons, or decorative mono separators |
| `color.action.primary.bg` | `#e6e6e6` (`mist`) | Neutral non-chromatic filled CTA background |
| `color.action.primary.fg` | `#454647` (`iron`) / `#040506` | `7.58:1` (`iron`) / `16.34:1` (`void-black`) on `#e6e6e6` |
| `color.semantic.info` | `#56c2ff` (`info-blue`) | `>= 6.95:1` across all dark surfaces |
| `color.semantic.success` | `#59d499` (`success-green`) | `>= 7.44:1` across all dark surfaces |
| `color.semantic.warning` | `#fbbf24` | Clean-room AA amber (`>= 8.28:1` across all dark surfaces) |
| `color.semantic.danger` | `#ff6363` (`coral-pulse` text) / `#991b1b` (solid CTA + `#ffffff`) | `>= 4.75:1` (`#ff6363` text); `8.31:1` (`#ffffff` on `#991b1b` danger button) |
| `color.focus.ring` | `#ffffff` (or `#56c2ff` on light Mist fills) | `3px` visible focus ring with `2px` offset (`NFR-A11Y-001`) |
| `color.surface.light.*` | Deprecated (`#f4f7fe` / `#ffffff`) | Retained only as legacy aliases for existing `M1` packages until `TASK-044` syncs shared packages; TongdonTV UI is dark-first (`#040506`) |

---

## Typography (`DR-006` clean-room stack)

### Font families

| Token | Stack | Weights | OpenType features | Role |
|---|---|---|---|---|
| `--font-inter` | `'Inter', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif` | `400`, `500`, `600` | `'calt', 'kern', 'liga', 'ss03'` | Primary interface typeface (body `16px/400`, nav/labels `13–14px/500`, headings `32–56px/400`, display `64px/600`) |
| `--font-geistmono` | `'GeistMono', 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace` | `300`, `400`, `500` | `'calt', 'kern', 'liga', 'ss03', 'ss09'` | Version strings, technical micro-labels, pipe-separated footer metadata, `10px` uppercase eyebrow tags |
| Icon & numeric glyphs | `Inter` (`font-variant-numeric: tabular-nums`) + clean-room vector icons (`lucide-react` / Material Symbols) | `500`, `700` | `'calt', 'kern', 'liga', 'ss03'` | Cross-platform clean-room replacement for Apple-only `SF Pro` / `SF Pro Text` (`DR-006`); Apple native apps may optionally fall back to system font |

### Type scale

| Role | Token | Family | Weight | Size | Line height | Letter spacing |
|---|---|---|---|---|---|---|
| `mono-micro` (`xs`) | `--text-mono-micro` | `GeistMono` | `300` | `10px` | `1.2` | `0.05em` (`0.5px`) |
| `eyebrow` (`xs-2`) | `--text-eyebrow` | `Inter` | `600` | `11px` | `0.91` | `0.8px` (`0.073em`, uppercase) |
| `mono-meta` (`xs-3`) | `--text-mono-meta` | `GeistMono` | `400` | `12px` | `1.6` | `0.017em` |
| `caption` (`xs-5`/`xs-6`) | `--text-caption` | `Inter` | `400` / `600` | `12px` | `1.15–1.33` | `0.008em` |
| `ui-compact` (`sm-2`..`sm-6`) | `--text-ui-compact` | `Inter` | `400` / `500` | `13px` | `1.15–1.23` | `0.008em` |
| `ui-label` (`sm-8`..`sm-17`) | `--text-ui-label` | `Inter` / `GeistMono` | `500` / `600` | `14px` | `1.14–1.6` | `0.014em` (sans) / `0.021em` (mono) |
| `body` | `--text-body` | `Inter` | `400` / `500` | `16px` | `1.15` (UI) / `1.5` (prose) | `0px` |
| `body-lg` | `--text-body-lg` | `Inter` | `400` | `18px` | `1.15` | `0px` |
| `subheading` | `--text-subheading` | `Inter` | `500` | `20px` | `1.2` | `0.2px` (`0.01em`) |
| `subheading-lg` (`xl-3`) | `--text-subheading-lg` | `Inter` | `400` | `22px` | `1.15` | `0px` |
| `heading-sm` | `--text-heading-sm` | `Inter` | `500` / `600` | `24px` | `1.15–1.17` | `0px` / `-0.002em` |
| `heading` | `--text-heading` | `Inter` | `400` | `32px` | `1.15` | `0px` |
| `heading-lg` (Hero) | `--text-heading-lg` | `Inter` | `400` | `56px` | `1.17` | `0.22px` (`0.004em`) |
| `display` | `--text-display` | `Inter` | `600` | `64px` | `1.1` | `0px` |

---

## Spacing, layout & border radius

### Spacing scale (`8px` base unit)
- **Base unit:** `8px` (`--spacing-unit: 8px`), comfortable density.
- **Scale tokens:** `--spacing-8` (`8px`), `--spacing-16` (`16px`), `--spacing-24` (`24px`), `--spacing-32` (`32px`), `--spacing-40` (`40px`), `--spacing-48` (`48px`), `--spacing-56` (`56px`), `--spacing-64` (`64px`), `--spacing-80` (`80px`), `--spacing-96` (`96px`), `--spacing-120` (`120px`), `--spacing-224` (`224px`).
- **Compact control sub-steps (explicitly permitted):** `4px` (`0.5u`, dense badges/gap) and `12px` (`1.5u`, `8px 12px` horizontal padding on buttons and inputs).
- **Layout tokens (normalized from range strings to valid CSS lengths):**
  - `--page-max-width: 1200px` (consumer/public centered container; hero & Admin workspace shell use full viewport width)
  - `--section-gap-min: 80px`, `--section-gap-max: 120px`
  - `--card-padding: 24px`
  - `--element-gap-min: 8px`, `--element-gap-max: 16px`

### Border radius

| Semantic / Scale Token | Value | Use |
|---|---|---|
| `--radius-badges` | `6px` | Compact badge tags, version pills |
| `--radius-inputs` / `--radius-buttons` / `--radius-lg` | `8px` | Text inputs, buttons, glass nav bar, compact tiles |
| `--radius-lg-2` | `11px` | Nested panel corners |
| `--radius-cards` / `--radius-2xl` | `16px` | Standard feature cards, command/search bars |
| `--radius-largecards` / `--radius-2xl-2` | `20px` | Featured edge-highlight cards, modal shells |
| `--radius-3xl` / `3xl-2` / `3xl-3` / `full` / `full-2` | `31px` / `36px` / `43px` / `86px` / `1000px` | Hero geometry, large rounded Dock/Sidebar shells |
| `--radius-pills` / `--radius-full-3` | `9999px` | Rounded pill buttons, floating Dock pill |
| `--radius-iconcontainers` / `--radius-full-4` | `99999px` | Perfect circular icon containers |

---

## Elevation, shadows & glassmorphism

Elevation relies on **inset highlight strokes + 1px hairline rings** ("keyboard key" tactile treatment) and **backdrop blur**, never heavy outer drop shadows.

| Token | CSS Value | Role |
|---|---|---|
| `--shadow-subtle-3` (**Key Card**) | `rgba(255, 255, 255, 0.05) 0px 1px 0px 0px inset, rgba(255, 255, 255, 0.25) 0px 0px 0px 1px, rgba(0, 0, 0, 0.2) 0px -1px 0px 0px inset` | Signature pressed "keyboard key" card elevation (top highlight, 1px ring, bottom inset) |
| `--shadow-subtle-2` (**Edge Card**) | `rgb(27, 28, 30) 0px 0px 0px 1px, rgb(7, 8, 10) 0px 0px 0px 1px inset` | Edge-highlight cards paired with `1px solid #363739` border |
| `--shadow-subtle-4` (**Button Lift**) | `rgba(0, 0, 0, 0.03) 0px 7px 3px 0px, rgba(0, 0, 0, 0.25) 0px 4px 4px 0px` | Subtle lift on Mist (`#e6e6e6`) filled action buttons |
| `--shadow-sm` | `rgba(0, 0, 0, 0.25) 0px 4px 4px 0px` | Compact dropdown/chip lift |
| `--shadow-lg` | `rgba(215, 201, 175, 0.05) 0px 0px 20px 5px, rgba(215, 201, 175, 0.05) 0px 0px 16px -7px` | Warm ambient highlight glow |
| `--shadow-xl` | `rgba(0, 0, 0, 0.4) 0px 4px 40px 8px, rgba(0, 0, 0, 0.8) 0px 0px 0px 0.5px, rgba(255, 255, 255, 0.3) 0px 0.5px 0px 0px inset` | Modal / floating command palette chrome |
| `--shadow-xl-2` | `rgba(255, 255, 255, 0.03) 0px 0px 40px 20px, rgba(255, 255, 255, 0.3) 0px 0.5px 0px 0px inset` | Elevated preview frame |
| `--shadow-subtle`, `subtle-5`..`subtle-11` | Preserved verbatim from `design-evidence/design-schema/variables.css` | Fine-grained inset highlight & deep atmospheric glass stacks (`blur(48px)` nav/dock/overlays) |
| **Glass Navigation / Dock** | `backdrop-filter: blur(48px); border: 1px solid #363739; background: rgba(7, 8, 10, 0.72);` | Floating top nav bar and Admin bottom-center Dock over `#040506` |
| **Hero Atmospheric Backdrop** | Radial blue wash `rgba(4, 63, 150, 0.7)` to `rgba(6, 18, 37, 0.25)` + blurred diagonal `#ff6363` (`blur >= 40px`) | Full-bleed atmospheric backdrop for consumer hero / SDUI hero banners only |

---

## Components

### Shared OTT & UI primitives

| Component | Variants / Styling | States | Notes |
|---|---|---|---|
| **Button** | `primary` (`#e6e6e6` Mist fill, `#454647` Iron text, `8px` radius, `8px 12px` padding, `--shadow-subtle-4`), `secondary` (transparent/`#111214` fill, `1px solid #2f3031` Slate, `#ffffff` text), `ghost` (transparent, `#9c9c9d` Ash -> `#ffffff` Pure White hover), `danger` (`#991b1b` fill, `#ffffff` text) | default, hover, focus, disabled, loading | Non-chromatic primary CTA by default; `min-height: 44px` tap target on interactive controls; visible focus ring for keyboard & TV remote |
| **Input / Select** | text, password, select, search (`8px` radius, `rgba(255,255,255,0.05)` / `#111214` recessed well, `8px 12px` padding, `#ffffff` `16px/400` text, `#9c9c9d` placeholder, `1px solid #363739`) | default, focus, error, disabled | Inline validation message in `#ff6363` (`role="alert"`) |
| **FeatureCard / EdgeCard** | `key` (`16px` radius, `24px` padding, `#07080a` Ink surface, `--shadow-subtle-3`), `edge` (`16–20px` radius, `1px solid #363739`, `--shadow-subtle-2`) | default, hover, focus | Used for dashboard KPI blocks, studio panels, and feature showcases |
| **BadgeTag** | `#1b1c1e` Graphite fill, `#ffffff` text, `6px` radius, `0 6px` padding (or semantic status wash `#452324` / `#56c2ff` / `#59d499` tints) | static, interactive | Compact inline metadata, version labels, status pills |
| **CircularIconContainer** | `99999px` radius, dark `#111214`/`#1b1c1e` fill, `16–24px` vector icon in `#e6e6e6` | default, hover, active | Used for extension/module tiles and Dock items |
| **TitleCard** | poster (`2:3`), landscape (`16:9`), ranked (`top_10_ranked`) on `#07080a` with `--shadow-subtle-3` | default, hover, focus, restricted, unavailable | Shows entitlement/availability `BadgeTag` cleanly |
| **MediaRail** | horizontal carousel, grid, `HeroGradientBanner` (for `hero_banner` / `hero_carousel` SDUI blocks) | loading (skeleton), empty, error, populated | Keyboard & remote directional support; respects `prefers-reduced-motion` |
| **VideoPlayer** | VOD, live, preview | loading, playing, paused, buffering, error | Subtitles, audio track, quality, resume |
| **FooterMetaStrip** | `GeistMono` `12px/400` in `#9c9c9d` / `#6a6b6c`, pipe-separated (`\|`) | static | Technical metadata, build/version strings, shortcuts |

### Do's and Don'ts (enforced in review)
- **Do:** Use `#040506` (`void-black`) as the canonical page canvas and `#07080a` (`ink`) / `#111214` (`obsidian`) for surface depth.
- **Do:** Reserve `#ff6363` (`coral-pulse`) strictly for the TongdonTV brand mark, active/live indicators, AI badges, hero atmospheric artwork, and active highlighted rows.
- **Do:** Use the "keyboard key" inset shadow stack (`--shadow-subtle-3`) or `1px solid #363739` hairline edge (`--shadow-subtle-2`) instead of heavy outer drop shadows.
- **Do:** Use Mist (`#e6e6e6`) + Iron (`#454647`) neutral filled buttons for primary CTAs and positive tracking (`+0.22px` at `56px/400`) on hero display headlines.
- **Don't:** Use `#ff6363` for body links, general icon accents, or generic primary CTA fills; don't mix multiple saturated accent colors on a single surface.
- **Don't:** Introduce alternating light-theme bands or copy third-party brand names/assets from `design-evidence/`.
- **Don't:** Use `#6a6b6c` (`smoke`) for normal-sized readable body/label text (`< 18px`) — use `#9c9c9d` (`ash`) or `#8c8d8e` to guarantee `>= 4.5:1` WCAG 2.2 AA contrast.

---

## Responsive & platform rules

| Platform / Breakpoint | Min width / distance | Layout rule |
|---|---|---|
| Mobile | `0px` (touch-first) | Single column, bottom navigation, touch player overlay |
| Tablet | `768px` | Adaptive 2–4 column grids, collapsible rail nav |
| Web / Desktop | `1024px+` | Left/top navigation shell, keyboard shortcuts (`CTRL+K` search), multi-column grids (`max-width: 1200px` for consumer prose/catalog bands) |
| Smart TV (10-foot) | `1280x720` / `1920x1080`+ | `48px` safe overscan margins, `3px` directional remote focus ring, zero hover-only controls |

---

## Admin Console Layout & Navigation Architecture (`CR-008`, `CR-009`, `CR-013`, `ADR-010`)
- **Workspace 3-Level Shell (`CR-009` + `CR-013` unified Midnight Cockpit shell):**
  - **Dock (Level 1 — Viewport-Centered Bottom):** Floating `9999px` pill dock anchored permanently at horizontal viewport center (`position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%)`) with `backdrop-filter: blur(48px)`, `1px solid #363739`, and translucent `#07080a` fill over `#040506`, remaining screen-centered regardless of Sidebar collapse or Sub-Sidebar open/close state. Inactive items display circular-hoverable (`99999px`) icons (`aria-label` + tooltip); the active Level 1 module expands smoothly to show icon + label. Holds all 15 Level 1 Admin domains (marking unbuilt backend modules as `[Planned]` -> `/roadmap?module=...`).
  - **Unified Sidebar (Level 2) + Sub-Sidebar (Level 3 — Left Twin Container):** Full-height (`calc(100vh - 32px)`) collapsible Level 2 Sidebar and closable Level 3 Sub-Sidebar share `0px` adjoining gap (`column-gap: 0`) and flush inner border radius (`border-top-right-radius: 0` / `border-bottom-right-radius: 0` on Sidebar and zero left radius on Sub-Sidebar when open) so they appear as **one unified Midnight Cockpit container**, transitioning smoothly back to a fully rounded card when Sub-Sidebar closes (`×` button + header reopen control). Top **Logo acts as the Sidebar toggle button** (icon-only when collapsed; brand mark + `TongdonTV Admin` title when expanded).
  - **State Transitions (`CR-013`):** Grid tracks, sidebar width/radius, sub-sidebar entry, dock pill expansion, popovers, quick-jump, cards, and active states animate smoothly (`cubic-bezier(0.22, 1, 0.36, 1)`), with `0ms` / `none` fallback under `@media (prefers-reduced-motion: reduce)`.
  - **Header (Top Right-of-Sidebar):** Rounded (`16px` radius) `#07080a` header bar starting strictly **after the Sidebar / Sub-Sidebar container**, displaying breadcrumb path (`Level 1 › Level 2 › Level 3`), contextual Mist/Slate action buttons + quick switcher (`GeistMono` shortcut hint), notifications bell popover, and operator profile/role menu.
- **UI Authoring Guardrail:** Unimplemented backend modules remain cleanly marked `[Planned]` in navigation (`/roadmap`) until API/RBAC contracts exist; implemented operational modules use dense key-shadow KPI cards, visual summary/analytics charts, recessed `#111214` filter bars, slide-over/inset detail views, and accessible `0`-violation tables.
- **SDUI Experience Primitives (`ExperiencePageSchema`, `ADR-010`):** Typed section contracts authored visually in Admin `/experience` and rendered natively across Web, Mobile, Desktop, and TV: `hero_banner`, `hero_carousel`, `collection_rail` (`portrait` | `landscape_16_9` | `top_10_ranked`), `continue_watching`, `promo_banner`, `category_filter_bar`, and `collection_grid`.

---

## Accessibility
Target: **WCAG 2.2 AA** (`NFR-A11Y-001`, `NFR-A11Y-002`). Normal text contrast `>= 4.5:1` (large text `>= 3.0:1`), `3px` visible focus rings (`2px` offset), `44px` minimum tap targets, `100%` keyboard/remote operability, captions/subtitles support, and `prefers-reduced-motion` honored (`0ms` transitions).
