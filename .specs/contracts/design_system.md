---
tier: 3
role: design-system-and-tokens
depends-on: foundation/brief.md · domain/nfr.md · domain/capabilities.md
feeds-into: contracts/ui_contracts.md · implementation/frontend_guide.md
owner: AI-generated in P4 · human-approved
sync-rule: If a token or rule changes, regenerate ui_contracts.md component styles and shared design_tokens package.
updated: 2026-12-14
---

# Design system

> AI instruction: Frontend code uses only clean-room tokens and components defined in `packages/shared/design_tokens`, `packages/react/design_system`, and `packages/flutter/design_system` (or local app CSS variables mapped strictly to the canonical tokens below). Enforce `DR-006` clean-room IP isolation: never copy third-party brand names, third-party logos, extraction metadata, HTML, hashed CSS bundles, or scripts.

---

## Brand and tone
- **Theme identity:** Editorial Crimson Dark (`D:\PROJECTS\agapeinfosys` design schema — architectural dark-first canvas paired with warm-bone Light theme support).
- **Personality:** Crisp, high-contrast architectural minimalism built on `#0c0c0c` ink, `#141414` alternating surfaces, `#2c2c2c` control boxes, `1px solid #383838` hairline borders, `0px` sharp rectangular geometry across cards/inputs/buttons/sidebars, uppercase `Akshar` display typography + `Roboto` body copy, and bold crimson `#d90429` brand accents (with `9999px` pill reserved for the screen-centered bottom Dock and circular icon containers).
- **Voice:** Concise, clear availability/error copy; never expose raw provider error codes or technical stack traces to viewers.

---

## Surface hierarchy & Color tokens (`CR-014` — `agapeinfosys` Editorial Crimson Dark)

### Dark palette (canonical default)

| Name | CSS Token | Value | Role & usage guardrail |
|---|---|---|---|
| Ink | `--color-ink` | `#0c0c0c` | Deep architectural canvas — cards, main sidebar, modals, alternating bands |
| Surface | `--color-surface` | `#141414` | Primary Admin shell workspace background, sub-sidebar, header bar |
| Box | `--color-box` | `#2c2c2c` | Secondary/solid button fill, muted option surfaces, inactive badge fill |
| Line | `--color-line` | `#383838` | `1px` crisp structural hairline borders on cards, table cells, sidebars, header, and dock |
| Muted | `--color-muted` | `#828282` | Eyebrow labels, uppercase table column headers, secondary timestamps (`5.04:1` on `#0c0c0c`, `4.68:1` on `#141414`) |
| Muted AA (Box) | `--color-muted-aa` | `#949494` | Secondary labels sitting specifically inside `#2c2c2c` Box surfaces (`4.66:1` AA) |
| Body | `--color-body` | `#d8d8d8` | Primary body text, table cells, and sidebar links (`13.4:1` on `#0c0c0c`, `12.1:1` on `#141414`) |
| Headline | `--color-headline` | `#ffffff` | Headings, KPI numerals, active nav text, emphatic labels (`19.5:1` on `#0c0c0c`) |
| Accent Crimson | `--color-accent` | `#d90429` | Signature crimson brand accent — `.btn--accent` fills (`5.49:1` with `#ffffff`), active dock pill, active left sidebar border (`2px`), hover states, `focus-visible` outlines |
| Accent Soft | `--color-accent-soft` | `rgba(217, 4, 41, 0.14)` | Soft crimson tint for `.badge--on` pills, status callouts, and subtle row highlights |
| Accent Text (AA) | `--color-accent-text` | `#ff4d63` | Small `< 18px` crimson links/validation errors on `#0c0c0c`/`#141414` (`>= 5.58:1` AA) |
| On Accent | `--color-on-accent` | `#ffffff` | Immutable white foreground on `#d90429` accent surfaces in both dark and light modes (`5.49:1` AA) |
| Info Blue | `--color-info-blue` | `#56c2ff` | Supporting info chart/status highlight on dark surfaces (`>= 9.4:1`) |
| Success Green | `--color-success-green` | `#59d499` | Supporting success chart/status highlight on dark surfaces (`>= 10.1:1`) |
| Warning Amber | `--color-warning-amber` | `#fbbf24` | Clean-room AA warning status (`>= 11.2:1`) |

### Optional Light theme (`html.light`)

| Name | CSS Token | Value | Purpose |
|---|---|---|---|
| Light Ink | `--color-ink` (`light`) | `#f6f6f3` | Warm architectural canvas |
| Light Surface | `--color-surface` (`light`) | `#ecebe7` | Raised panel / workspace surface |
| Light Box | `--color-box` (`light`) | `#e1e0db` | Control boxes |
| Light Line | `--color-line` (`light`) | `#cdccc6` | Hairline borders |
| Light Muted | `--color-muted` (`light`) | `#64635e` | Subtitles & headers |
| Light Body | `--color-body` (`light`) | `#2b2a28` | Body copy |
| Light Headline | `--color-headline` (`light`) | `#0c0c0c` | Headings & high-emphasis text |
| Accent & On-Accent | `--color-accent` / `--color-on-accent` | `#d90429` / `#ffffff` | Preserved verbatim across dark and light modes |

### Focus ring (`NFR-A11Y-001`)
- Keyboard `:focus-visible` uses `2px solid #d90429` with `3px` outline offset (or high-contrast `#ffffff` on crimson surfaces), ensuring immediate visibility and >= 3:1 non-text contrast across dark and light themes.

---

## Typography (`Akshar` + `Roboto`)

### Font families

| Token | Stack | Weights | Role |
|---|---|---|---|
| `--font-display` | `'Akshar', ui-sans-serif, system-ui, sans-serif` | `400`, `500`, `600` | Display headlines (`h1`–`h6`), section eyebrows (`tracking: 0.24em–0.34em`), `.btn` labels (`0.24em`), `.tag` / `.badge` (`0.14em–0.2em`), table `<th>` headers, KPI numerals, and Dock item labels |
| `--font-body` | `'Roboto', ui-sans-serif, system-ui, sans-serif` | `400`, `500`, `700` | Body prose (`16px`), table cell text, sidebar links, form inputs, and helper descriptions |
| `--font-mono` | `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace` | `400`, `500` | Identifiers, timestamps, slug/keyboard shortcut hints (`Ctrl+K`) |

### Type scale

| Role | Token | Family | Weight | Size | Line height | Letter spacing |
|---|---|---|---|---|---|---|
| `eyebrow` / `tag` | `--text-eyebrow` | `Akshar` | `500` | `12px` | `1.1` | `0.24em` (`uppercase`) |
| `ui-label` / `btn` | `--text-ui-label` | `Akshar` / `Roboto` | `400` / `500` | `14px`–`16px` | `1.2` | `0.24em` (Akshar CTA) / `0.02em` (Roboto) |
| `body` | `--text-body` | `Roboto` | `400` | `16px` | `1.5`–`1.75` | `0.02em` |
| `heading-sm` (`h5`/`h4`) | `--text-heading-sm` | `Akshar` | `400` | `24px` | `1.3` | `0.08em` |
| `heading` (`h2`/`h3`) | `--text-heading` | `Akshar` | `400` | `32px` | `1.3` | `0.04em` |
| `display` (`h1` / KPI) | `--text-display` | `Akshar` | `400` | `48px`–`64px` | `1.1` | `0.06em` |

---

## Spacing, layout & border radius

### Spacing scale
- **Base unit:** `8px` (`--spacing-unit: 8px`), compact control sub-steps `4px` / `12px`, generous section rhythm (`56px` mobile / `72px` tablet / `144px` editorial landing, `16px`–`24px` compact Admin grid rhythm).
- **Layout tokens:** `--container-content: 1300px`, `--card-padding: 24px`, `--element-gap-min: 8px`, `--element-gap-max: 16px`.

### Border radius (Sharp architectural geometry)

| Semantic / Scale Token | Value | Use |
|---|---|---|
| `--radius-sharp` / `--radius-cards` / `--radius-buttons` / `--radius-inputs` / `--radius-badges` | `0px` | Sharp rectangular architectural geometry across cards, panels, buttons, tags, inputs, tables, Sidebars, and Header |
| `--radius-pills` / `--radius-full` | `9999px` | Screen-centered floating Dock pill and active Dock pill item |
| `--radius-iconcontainers` | `99999px` | Circular icon badges (`CircularIconContainer`) and Dock icon triggers |

---

## Elevation & chrome

| Surface / Treatment | CSS Value | Role |
|---|---|---|
| **Architectural Hairline** | `1px solid #383838` (`border: 1px solid var(--color-line)`) | Primary depth mechanism across cards (`#0c0c0c`), tables, tags, sidebars, and headers — zero soft fuzzy outer glows |
| **Dock Elevation & Glass** | `background: color-mix(in srgb, #0c0c0c 95%, transparent); backdrop-filter: blur(12px); border: 1px solid #383838; box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);` | Floating bottom-center capsule Dock |

---

## Components

### Shared OTT & UI primitives

| Component | Variants / Styling | States | Notes |
|---|---|---|---|
| **Button** | `primary` (`.btn--accent`: `#d90429` fill, `#ffffff` text, `0px` corners, `Akshar` uppercase `0.24em` tracking, hover `#ffffff` fill / `#0c0c0c` text), `solid` (`.btn--solid`: `#2c2c2c` fill, `#ffffff` text, hover `#d90429`), `ghost` (`.btn--ghost`: `transparent`, `1px solid #383838`, `#ffffff` text, hover `#d90429`), `danger` (`#991b1b` fill, `#ffffff` text) | default, hover, focus, disabled, loading | `min-height: 44px` tap target; `2px solid #d90429` keyboard focus ring (`3px` offset) |
| **Input / Select** | Clean underline or crisp `1px solid #383838` `0px`-corner inputs on `#0c0c0c` / `#141414`, `Roboto` `16px`, placeholder `#828282`, focus border `#d90429` (`<option>` bg `#2c2c2c` / `#d8d8d8`) | default, focus, error, disabled | Inline validation message in `#ff4d63` (`role="alert"`) |
| **Card / Panel (`.admin-card` / `.td-card`)** | Sharp `0px` corners, `#0c0c0c` Ink background (`border: 1px solid #383838`, `padding: 24px`) over `#141414` canvas | default, hover (`border-color: #d90429` interactive) | Used for KPI stats, analytics panels, Content Studio rows, and modals |
| **BadgeTag / Tag** | `Akshar` uppercase `12px` (`0.14em`–`0.2em` tracking), `0px` corners; neutral `.tag` (`border: 1px solid #383838`, `#828282`), `.badge--on` (`rgba(217, 4, 41, 0.14)` + `#ff4d63`), `.badge--off` (`#2c2c2c` + `#949494`) | static, interactive | Status pills, filter tags, header shortcuts |
| **CircularIconContainer** | `99999px` circle, `1px solid #383838`, `#141414` / `#2c2c2c` fill, hover `#d90429` border/icon | default, hover, active | KPI icons and Dock icons |
| **TitleCard & MediaRail** | `0px` sharp poster (`2:3`), landscape (`16:9`), `1px solid #383838` border with crimson hover border & `scale(1.06)` image zoom | default, hover, focus, restricted, loading, empty, error | Clean architectural media hover treatment |
| **FooterMetaStrip** | `Akshar` uppercase `11px`–`12px` in `#828282`, pipe-separated (`\|`) | static | Technical metadata, build/version strings |

### Do's and Don'ts (enforced in review)
- **Do:** Pair `#141414` (`--color-surface`) workspace canvas with `#0c0c0c` (`--color-ink`) cards and `#383838` (`--color-line`) `1px` borders.
- **Do:** Keep `0px` sharp corners across cards, buttons, inputs, tables, Sidebars, and Header; reserve `9999px` / `99999px` circular geometry for the centered bottom Dock and icon containers.
- **Do:** Use `Akshar` uppercase tracked typography for display titles, KPI figures, table headers, eyebrows, buttons, tags, and Dock items, paired with `Roboto` for body copy.
- **Don't:** Introduce bubbly `16px`–`20px` card radii or coral `#ff6363` / midnight `#040506` tokens once migrated to `CR-014`.
- **Don't:** Copy any third-party branding (`agapeinfosys`, `Qreate Digital`) into TongdonTV source or UI (`DR-006`).

---

## Responsive & platform rules

| Platform / Breakpoint | Min width / distance | Layout rule |
|---|---|---|
| Mobile | `0px` (touch-first) | Single column, bottom circular/capsule Dock, touch player overlay |
| Tablet | `768px` | Adaptive 2–4 column grids, collapsible rail nav |
| Web / Desktop | `1024px+` | Twin flush Sidebars + Header navigation shell, keyboard shortcuts (`CTRL+K`), `max-width: 1300px` centered bands where applicable |
| Smart TV (10-foot) | `1280x720` / `1920x1080`+ | `48px` safe overscan margins, `2px`–`3px` crimson directional remote focus ring, zero hover-only controls |

---

## Admin Console Layout & Navigation Architecture (`CR-008`, `CR-009`, `CR-013`, `CR-014`, `CR-015`, `ADR-010`)
- **Workspace 3-Level Shell (`CR-009` + `CR-013` + `CR-014` palette + `CR-015` compact shell):**
  - **Dock (Level 1 — Viewport-Centered Bottom Pill):** Floating `9999px` pill dock anchored permanently at horizontal viewport center (`position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%)`) with `backdrop-filter: blur(12px)`, `1px solid #383838` (`hover: #d90429`), and `#0c0c0c` translucent fill, remaining centered regardless of Sidebar collapse or Sub-Sidebar open/close state. Active Level 1 module highlights in `#d90429` crimson with `#ffffff` icon and `Akshar` uppercase label. Holds all 15 Level 1 Admin domains (`/roadmap?module=...` for planned modules).
  - **Unified Rounded Sidebar (Level 2) + Sub-Sidebar (Level 3):** Full-height inset (`calc(100vh - 32px)`) rounded-outer (`20px` radius on exposed outer edges) collapsible Level 2 Sidebar (`#0c0c0c`, `240px` expanded / `64px` collapsed) and closable Level 3 Sub-Sidebar (`#141414`, `240px`) share `0px` adjoining gap (`column-gap: 0`) and flush inner seam (`border-top-right-radius: 0`/`border-bottom-right-radius: 0` on Sidebar and zero left radius on Sub-Sidebar when open, restoring `20px` right radius on Sidebar when Sub-Sidebar closes). Top **Logo acts as Sidebar toggle button**; clicking Level 2 items reopens Sub-Sidebar if closed.
  - **Compact Header (`min-height: 60px`, Top Right-of-Sidebar):** Rounded (`16px` radius) `#141414` / 95% backdrop-blurred compact top bar (`border: 1px solid #383838`) starting strictly **after the Sidebar / Sub-Sidebar container**, displaying inline page `<h1>` title + breadcrumb path, compact `.tag` / `Ctrl+K` quick jump, `#d90429` CTA action, notifications popover, operator profile, and icon-only `Sign out` button (no duplicate Header `"Sub-Menu"` button and no redundant `.admin-page-heading` title row inside `<main>`).
  - **State Transitions & Hover Micro-Interactions (`CR-013`, `CR-015`):** Smooth `cubic-bezier(0.22, 1, 0.36, 1)` transitions across grid tracks, sidebar collapse, sub-sidebar width/entry, dock expansion, popovers, and interactive controls. Hovering buttons, cards, and Dock items scales subtly (`scale(1.015)`–`scale(1.1)`) rather than translating vertically, and actionable buttons expose crisp `#0c0c0c`/`#383838` `Akshar` hover/focus hint tooltips (`[data-hint]` / `[data-tooltip]`), with `0ms` / `none` fallback under `@media (prefers-reduced-motion: reduce)`. Non-navigation UI primitives (`.td-btn`, `.td-input`, `.td-card`, tables, sections) use compact vertical padding while preserving comfortable navigation link sizing.
  - **Sign-In & 6-Box MFA OTP (`CR-013`, `CR-015`):** Signing in routes directly to `/dashboard`; when MFA is enabled, TOTP verification renders a 6-box single-digit (`maxLength=1`) accessible OTP input group.
- **UI Authoring Guardrail:** Unimplemented backend modules remain cleanly marked `[Planned]` in navigation (`/roadmap`) until API/RBAC contracts exist; implemented operational modules use dense key-shadow KPI cards, visual summary/analytics charts, recessed `#111214` filter bars, slide-over/inset detail views, and accessible `0`-violation tables.
- **SDUI Experience Primitives (`ExperiencePageSchema`, `ADR-010`):** Typed section contracts authored visually in Admin `/experience` and rendered natively across Web, Mobile, Desktop, and TV: `hero_banner`, `hero_carousel`, `collection_rail` (`portrait` | `landscape_16_9` | `top_10_ranked`), `continue_watching`, `promo_banner`, `category_filter_bar`, and `collection_grid`.

---

## Accessibility
Target: **WCAG 2.2 AA** (`NFR-A11Y-001`, `NFR-A11Y-002`). Normal text contrast `>= 4.5:1` (large text `>= 3.0:1`), `3px` visible focus rings (`2px` offset), `44px` minimum tap targets, `100%` keyboard/remote operability, captions/subtitles support, and `prefers-reduced-motion` honored (`0ms` transitions).
