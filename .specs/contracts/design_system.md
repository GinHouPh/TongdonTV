---
tier: 3
role: design-system-and-tokens
depends-on: foundation/brief.md · domain/nfr.md · domain/capabilities.md
feeds-into: contracts/ui_contracts.md · implementation/frontend_guide.md
owner: AI-generated in P4 · human-approved
sync-rule: If a token or rule changes, regenerate ui_contracts.md component styles and shared design_tokens package.
updated: 2026-12-19
---

# Design system

> AI instruction: Web frontend code uses only clean-room tokens and components defined in `packages/shared/design_tokens` and `packages/react/design_system` (or local app CSS variables mapped strictly to the canonical tokens below). Enforce `DR-006` clean-room IP isolation: never copy third-party brand names, third-party logos, extraction metadata, or non-TongdonTV copy into application source.

---

## Brand and tone
- **Theme identity:** **Crimson-Obsidian Studio** (`CR-023` — clean-room adoption of `design-evidence/design-schema` across Web shared tokens, React UI kit, Admin Console, and Consumer Web; Flutter packages retain existing compiled tokens).
- **Personality:** Atmospheric deep-obsidian dark-glass OTT studio built on `#060608` base canvas, `#050507` pitch auth canvas, radial ambient stage glow bleeds (`--theme-ambient` → `--theme-ambient-mid`), frosted obsidian glass (`rgba(13, 13, 17, 0.82)` + `backdrop-filter: blur(24px)`), subtle `1px solid rgba(255, 255, 255, 0.075)` hairlines, rounded studio surfaces (`28px` cards, `20px` borderless full-bleed cover cards with `inset 0 -1px 0 rgba(255, 255, 255, 0.18)` rim & foreground centered titles, `12px` controls, `9999px` pills), `Plus Jakarta Sans` + `JetBrains Mono` typography, and `Crimson Velvet` (`#e11d48`) default accent with 15 user-selectable runtime theme swatches.
- **Voice:** Concise, clear availability/error copy; never expose raw provider error codes or technical stack traces to viewers.

---

## Surface hierarchy & Color tokens (`CR-023` — Crimson-Obsidian Studio)

### Base Dark-Glass Palette

| Name | CSS Token | Value | Role & usage guardrail |
|---|---|---|---|
| Canvas Base | `--studio-canvas` | `#060608` | Primary app obsidian canvas background |
| Canvas Deep | `--studio-canvas-deep` | `#050507` | Auth / splash pitch-black backdrop |
| Glass Rail / Header | `--studio-glass-bg` | `rgba(13, 13, 17, 0.82)` | Frosted sidebars, header chrome & floating Dock (`backdrop-filter: blur(24px)`) |
| Studio Surface | `--studio-surface` | `#121216` | Primary studio card & container base |
| Surface Elevated | `--studio-surface-elevated` | `#17171d` | Elevated modals, drawers, popovers & player surfaces |
| Input Fill | `--studio-input-bg` | `rgba(255, 255, 255, 0.045)` | Form input / search / filter fill (`focus`: `rgba(255, 255, 255, 0.065)`) |
| Subtle Border | `--studio-border` | `rgba(255, 255, 255, 0.075)` | Hairline borders on studio cards, chrome & dividers |
| Input Border | `--studio-input-border` | `rgba(255, 255, 255, 0.09)` | Default input hairline (`focus`: `var(--theme-accent)`) |
| Cover Bottom Rim | `--studio-cover-bottom-rim` | `rgba(255, 255, 255, 0.18)` | Subtle `inset 0 -1px 0` inner rim highlight keeping borderless cards crisp on obsidian canvas |
| Text Primary | `--color-headline` | `#f4f4f6` / `#ffffff` | Headings, active labels, foreground cover typography |
| Text Secondary | `--color-body` | `rgba(255, 255, 255, 0.65)` | Body prose, metadata, secondary table cells |
| Text Muted | `--color-muted` | `rgba(255, 255, 255, 0.45)` | Captions, table headers, subtle hints (AA >= 4.5:1 paired on dark obsidian surfaces) |
| Semantic Success | `--color-success-green` | `#10b981` | Active / verified / ready status |
| Semantic Warning | `--color-warning-amber` | `#f59e0b` | Pending / queued / warning states |
| Semantic Danger | `--color-accent-text` | `#f43f5e` | Validation errors, destructive warnings, denied state |
| Semantic Info | `--color-info-blue` | `#38bdf8` | Informational metrics and status highlights |

### Default Accent (`Crimson Velvet`) & 15 Runtime Theme Swatches
- **Default CSS Custom Properties (overwritten live at runtime by `applyStudioSwatch()` and persisted in `localStorage`):**
  - `--theme-accent`: `#e11d48` (`Crimson Velvet`)
  - `--theme-accent-soft`: `#ff2d55`
  - `--theme-glow`: `rgba(225, 29, 72, 0.44)`
  - `--theme-ambient`: `#690c1d`
  - `--theme-ambient-mid`: `#28040c`
- **Supported 15 Swatches (`THEME_SWATCHES`):** `crimson-velvet`, `midnight-ocean`, `magenta-pulse`, `obsidian-noir`, `royal-amethyst`, `ruby-solid`, `ivory-contrast`, `graphite-studio`, `slate-stage`, `electric-cobalt`, `amber-ember`, `lime-pulse`, `emerald-choir`, `lagoon-teal`, `copper-warm`.
- **Dark / Light Appearance Modes (`CR-025`, `html[data-studio-mode="light"]`):** All 15 accent themes operate in both `dark` (default Obsidian `#060608` canvas / `#121216` cards) and `light` (`#f6f7fb` paper canvas / `#ffffff` cards / `rgba(255, 255, 255, 0.86)` frosted glass / `#0f172a` & `#475569` slate ink, `color-scheme: light`). Selecting the white `ivory-contrast` (`Pure Contrast`) swatch sets `defaultMode: "light"` with `#0f172a` ink accent and `#ffffff` on-accent contrast (`--on-theme-accent`), while dark/light monochrome accents (`obsidian-noir`) adapt contrast safely across both modes.
- **Jewel Badges (`--jewel-*`):** `ruby`, `emerald`, `amethyst`, `amber`, `cobalt` rich saturated linear-gradient pills.
- **8 Cover Palettes (`COVER_PALETTES`):** Saturated full-bleed gradients assigned deterministically by `hashPaletteForId(seed)` when artwork is absent.

### Focus ring (`NFR-A11Y-001`)
- Keyboard `:focus-visible` uses `2px solid var(--theme-accent, #e11d48)` with `3px` outline offset (or crisp `#ffffff` on bright accent fills) and `box-shadow: 0 0 0 3px color-mix(in srgb, var(--theme-accent) 22%, transparent)` on focused `.studio-input` controls.

---

## Typography (`Plus Jakarta Sans` + `JetBrains Mono`)

| Token | Stack | Weights | Role |
|---|---|---|---|
| `--studio-font-sans` / `--font-sans` | `'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif` | `400`, `500`, `600`, `700`, `800` | Display titles, UI labels, body copy, cover card titles |
| `--studio-font-mono` / `--font-mono` | `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace` | `400`, `500` | Slugs, IDs, counts, timestamps, shortcut badges (`Ctrl+K`), hex swatches |

### Type scale
- `heroTitle`: `1.875rem` (`30px`) · `pageTitle`: `1.5rem` (`24px`) · `sectionTitle`: `1rem` (`16px`) · `coverTitlePortrait`: `0.875rem` (`14px`) · `coverTitleLandscape`: `0.9375rem` (`15px`) · `body`: `0.875rem` (`14px`) · `caption`: `0.75rem` (`12px`) · `micro`: `0.625rem` (`10px`).

---

## Spacing, radii, elevation & cover grids

### Border radius (Rounded Dark-Glass Studio Geometry)

| Semantic Token | Value | Use |
|---|---|---|
| `--studio-radius-pill` | `9999px` | `ViewModeToggle` pills, floating Dock pill, badge pills, circular `ThemeSwatchPicker` swatches & icon containers |
| `--studio-radius-control` | `12px` | Buttons (`.accent-btn`, `.td-btn`), `.studio-input` fields, compact nav icon tiles, sidebar toggles |
| `--studio-radius-cover` | `20px` | Borderless full-bleed `CoverCard` items & sidebar/header rounded shell chrome |
| `--studio-radius-card` | `28px` | Elevated frosted `.studio-card` / `.td-card` containers and Studio workspaces |

### Elevation & Backdrops
- **`.studio-backdrop`:** Radial ambient top bleed (`var(--theme-ambient)` → `var(--theme-ambient-mid)` → `transparent`) + subtle lower-right glow over `#060608`.
- **`.login-backdrop`:** Radial bottom & top ambient glow over `#050507`.
- **`.studio-card`:** `linear-gradient(180deg, rgba(23, 23, 29, 0.9), rgba(16, 16, 21, 0.94))`, `1px solid var(--studio-border)`, `28px` radius, `0 20px 50px -15px rgba(0,0,0,0.72), inset 0 1px 0 rgba(255,255,255,0.05)`, `backdrop-filter: blur(22px)`.
- **`.studio-cover-card`:** Zero outer border (`border: 0`), `20px` radius, full-bleed artwork/gradient, layered shadow `0 16px 32px -8px rgba(0, 0, 0, 0.88), inset 0 -1px 0 rgba(255, 255, 255, 0.18)` (hover lifts to `translateY(-4px)` / `scale(1.015)` cleanly with `prefers-reduced-motion` disabled fallback).

### Responsive Fluid Grids
- **Portrait Thumbnail (`3:4`):** `.studio-grid-portrait` — `grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 20px;`
- **Landscape Square Grid (`16:10`):** `.studio-grid-landscape` — `grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 20px;`

### Admin Console Spacing Scale (`CR-045`, implementation tokens)
- Admin-only tokens in `applications/web/admin/src/app/globals.css`: `--space-1: 4px`, `--space-2: 8px`, `--space-3: 12px`, `--space-4: 16px`, `--space-5: 20px`, `--space-6: 24px`, `--page-pad: 16px 20px 28px`, `--dock-clearance: 88px`, `--touch-min: 36px`.
- Page canvas and right-pane gaps use the scale; wide tables sit in horizontally scrollable wrappers; header/toolbar wrap instead of clipping; KPI/form/grid layouts stack at tablet/phone widths. Colors, radii, and typography are unchanged.

---

## Components

| Component | Styling & Behavior | Notes |
|---|---|---|
| **`Button` (`.td-btn`, `.accent-btn`)** | `primary` uses `.accent-btn` gradient (`135deg, var(--theme-accent-soft), var(--theme-accent)`), glow shadow `0 10px 28px -6px var(--theme-glow)`, `12px` radius; `secondary` / `ghost` use glass/hairline fills | `min-height: 36px` compact / `44px` touch min where required; active press `scale(0.985)` |
| **`Input` (`.td-input`, `.studio-input`)** | `12px` radius, `rgba(255,255,255,0.045)` fill, `1px solid rgba(255,255,255,0.09)` hairline, focus glow `var(--theme-accent)` | Accessible `role="alert"` validation errors in `#f43f5e` |
| **`CoverCard`** | Borderless `20px` rounded card (`portrait` `3:4` or `landscape` `16:10`), full-bleed image or deterministic `hashPaletteForId(seed)` gradient with subtle SVG geometric arcs, top badges, centered foreground title/subtitle/caption, bottom translucent action slot | Zero bottom fade-to-black; crisp bottom inner rim |
| **`ViewModeToggle`** | Glass `9999px` pill segmented tablist switching `list` (`List`), `thumbnail` (`Thumbnail`), and `grid` (`Square Grid`) with glowing active pill | Used in Admin Content Studio & Consumer Web Browse |
| **`ThemeSwatchPicker`** | Appearance mode toggle (`Dark` · `Light`) + 15 circular color swatch buttons (`44px–54px`) with contrast-safe border/checkmark badge calling `applyStudioMode()` / `applyStudioSwatch()` & `localStorage` persistence | Live Light/Dark + ambient accent re-theming across all 15 themes without reload |

---

## Admin Console Layout & Navigation Architecture (`CR-009`, `CR-013`, `CR-015`, `CR-023`)
- **Preserved 3-Level Workspace Shell with Crimson-Obsidian Skin (`CR-023`):**
  - **Dock (Level 1 — Viewport-Centered Bottom Pill):** Floating `9999px` frosted `.studio-glass` capsule anchored at horizontal viewport center (`position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%)`) with `1px solid rgba(255,255,255,0.075)`, active pill in `linear-gradient(135deg, var(--theme-accent-soft), var(--theme-accent))` + `--theme-glow`.
  - **Unified Rounded Sidebar (Level 2) + Sub-Sidebar (Level 3):** Rounded-outer (`20px` outer corners, flush `0px` seam between Sidebar & Sub-Sidebar when open), `64px` collapsed / `240px` expanded Sidebar + `240px` Sub-Sidebar using `.studio-glass` (`rgba(13, 13, 17, 0.82)` + `blur(24px)`) and `1px solid rgba(255, 255, 255, 0.075)`. Top logo toggles Sidebar collapse; active items glow with `--theme-accent` / `--theme-glow`.
  - **Compact Header (`min-height: 60px`, Top Right-of-Sidebar):** Rounded (`16px`–`20px`) frosted `.studio-glass` bar showing inline `<h1>` title, breadcrumbs, quick search / `Ctrl+K`, theme swatch trigger / popover (`ThemeSwatchPicker`), primary action CTA, operator status, and icon-only `Sign out` button.
  - **Fluid Content Stage:** `.studio-backdrop` radial ambient canvas with `100%` fluid `<main>` width (`max-width: none`) hosting `.studio-card` (`28px` radius) surfaces and Content Library `ViewModeToggle` (`List` DataTable / `Thumbnail` `3:4` `CoverCard` / `Square Grid` `16:10` `CoverCard`).

---

## Accessibility
Target: **WCAG 2.2 AA** (`NFR-A11Y-001`, `NFR-A11Y-002`). Normal text contrast `>= 4.5:1` (large text `>= 3.0:1`), `2px` visible focus rings (`3px` offset), `100%` keyboard operability, captions/subtitles support, and `prefers-reduced-motion` honored (`0ms` transitions).
