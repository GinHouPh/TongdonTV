---
tier: 5
role: task-ordering-lanes-and-critical-path
depends-on: execution/tasks.md · execution/milestones.md · architecture/module_map.md
feeds-into: execution/sprint_plan.md
owner: AI-generated · regenerate when tasks.md changes
updated: 2026-12-15
---

# Dependency graph

> AI instruction: This file shows ordering; live status comes from `bash .specs/tools/specs.sh status`.

---

## Dependency tree (M0 & M1)

```text
S-000 Walking skeleton
TASK-001 (Antigravity: monorepo + root configs + Docker PG/Redis/MinIO/MediaMTX)
├── TASK-002 (opencode: GitHub Actions CI + security/MIT/clean-room scans)
├── TASK-007 (Antigravity: shared design_tokens)
└── TASK-003 (Codex: Fastify core + /health/* + /metrics + Pino redactor + Drizzle/Redis)
    ├── TASK-021 (Antigravity: PG backup/restore rehearsal + observability rules) [needs 001,003,006]
    ├── TASK-004 (Antigravity: Admin Next.js skeleton)
    │   └── TASK-005 (pi: Consumer Web Next.js skeleton + S-000 demo) [needs 003,004]
    └── S-001 Contracts & Identity
        TASK-006 (Codex: OpenAPI contracts + Drizzle PG baseline migrations)
        ├── TASK-023 (opencode: Isolated Smart TV PoC / SPK-001, non-blocking) [needs 006,007]
        └── TASK-008 (Codex: Identity + MFA + RBAC + Audit backend)
            ├── TASK-009 (pi: MVP React UI kit + API client + Web Auth/Profile) [needs 005,006,007,008]
            │   └── TASK-010 (Antigravity: Admin MFA + RBAC + Audit + S-001 demo) [needs 004,008,009]
            ├── TASK-011 (opencode: MVP Flutter UI/Net + Mobile Auth/Profile) [needs 006,007,008]
            │   └── TASK-012 (Claude: Flutter Playback pkg after SPK-002) [needs 006,007,011]
            │       └── TASK-013 (Claude: Desktop Auth/Profile & Window shell) [needs 008,011,012]
            └── S-002 CMS, Media, Commerce & Playback (parallel backend lanes)
                ├── TASK-014 (Codex: CMS Catalog + Asset Upload + FFmpeg Worker) [needs 008]
                └── TASK-015 (opencode: Plans + Checkout + Stripe Webhooks + Refunds) [needs 008]
                    └── TASK-016 (Codex: Streaming Adapter + Playback Auth + Continue Watching) [needs 008,014,015]
                        ├── TASK-017 (Antigravity: Admin Studio/Finance/Rails + S-002 demo) [needs 010,014,015,016]
                        ├── TASK-018 (pi: Consumer Web MVP) [needs 009,016]
                        ├── TASK-019 (opencode: Consumer Mobile MVP — decoupled from Desktop) [needs 011,012,016]
                        └── TASK-020 (Claude: Consumer Desktop MVP) [needs 013,016]
                            └── S-003 Verification & MVP Exit
                                TASK-022 (opencode: Cross-Client MVP E2E + S-003 demo) [needs 017..021]
```

## Lanes (parallel work by owner module & agent)

| Lane | Assigned Agent | Owner module | Tasks | Can start after |
|---|---|---|---|---|
| `platform` | Antigravity (`ag`) | `infrastructure`, `contracts-tokens` | `TASK-001`, `TASK-007`, `TASK-021` | — / `TASK-001` / `TASK-006` |
| `ci-qa` | opencode (`xx-oc`) | `infrastructure` (`.github/workflows`) | `TASK-002` | `TASK-001` |
| `backend-core` | Codex (`cx`) | `backend-core`, `shared-contracts` (OpenAPI) | `TASK-003`, `TASK-006` | `TASK-001` / `TASK-003` |
| `web-admin` | Antigravity (`ag`) | `web-admin` | `TASK-004`, `TASK-010`, `TASK-017` | `TASK-003` |
| `web-consumer` | pi (`xx-pi`) | `web-consumer`, `react-packages` | `TASK-005`, `TASK-009`, `TASK-018` | `TASK-004` |
| `backend-domain` | Codex (`cx`) | `backend-identity`, `content`, `media`, `playback` | `TASK-008`, `TASK-014`, `TASK-016` | `TASK-006` |
| `backend-commerce` | opencode (`xx-oc`) | `backend-commerce` | `TASK-015` | `TASK-008` |
| `flutter-mobile` | opencode (`xx-oc`) | `flutter-packages` (UI/net), `flutter-mobile` | `TASK-011`, `TASK-019` | `TASK-008` |
| `flutter-desktop` | Claude (`cc`) | `flutter-packages` (playback), `flutter-desktop` | `TASK-012`, `TASK-013`, `TASK-020` | `TASK-011` |
| `e2e-tests` | opencode (`xx-oc`) | `e2e-tests` | `TASK-022` | `TASK-017`..`021` |
| `tv-clients` | opencode (`xx-oc`) | `tv-clients` (isolated R2 PoC) | `TASK-023` | `TASK-006`, `TASK-007` |

## Parallel groups

| Group | Tasks | Unblocked after |
|---|---|---|
| A | `TASK-002` (opencode), `TASK-003` (Codex), `TASK-007` (Antigravity) | `TASK-001` |
| B | `TASK-004` (Antigravity), `TASK-006` (Codex) | `TASK-003` |
| C | `TASK-009` (pi), `TASK-011` (opencode), `TASK-014` (Codex), `TASK-015` (opencode), `TASK-021` (Antigravity), `TASK-023` (opencode) | `TASK-008` (+ prereqs) |
| D | `TASK-010` (Antigravity), `TASK-012` (Claude) | `TASK-009` / `TASK-011` |
| E | `TASK-017` (Antigravity), `TASK-018` (pi), `TASK-019` (opencode), `TASK-020` (Claude) | `TASK-016` (+ lane prereqs) |

## Shared-file hotspots

| File | Single owner task / rule |
|---|---|
| Root workspace & Docker files (`package.json`, `pnpm-lock.yaml`, `docker-compose.yml`) | `TASK-001` (Antigravity) |
| `packages/shared/api_contracts/**`, `applications/backend/api/drizzle.config.ts` | `TASK-006` (Codex) |
| `packages/shared/design_tokens/**` | `TASK-007` (Antigravity) |
| `packages/react/**` | `TASK-009` (pi; consumed read-only by Admin `TASK-010`, `TASK-017`) |
| `packages/flutter/design_system/**`, `networking/**` | `TASK-011` (opencode; consumed read-only by `TASK-012`, `013`, `019`, `020`) |
| `packages/flutter/playback/**` | `TASK-012` (Claude; consumed read-only by `TASK-019`, `020`) |

## Critical path

`TASK-001 → TASK-003 → TASK-006 → TASK-008 → TASK-014 → TASK-016 → TASK-017/018/019/020 → TASK-022 → TASK-024..028 → TASK-029`

---

## Dependency tree (M2 — `S-004` Platform Completion)

```text
M1 Exit (TASK-022 & TASK-023 complete)
├── TASK-024 (Antigravity: PLAT-ADMIN hardening) [needs 017, 022]
├── TASK-025 (pi: PLAT-WEB hardening) [needs 018, 022]
├── TASK-026 (opencode: PLAT-MOBILE hardening) [needs 019, 022]
├── TASK-027 (Claude: PLAT-DESKTOP hardening) [needs 020, 022]
└── TASK-028 (opencode: PLAT-TV launch targets — gated on M2-TV-TARGETS) [needs 022, 023]
    └── TASK-029 (opencode: M2 Cross-Platform Hardening E2E + S-004 demo) [needs 024..028]
```

### M2 Parallel Group (`F`)

| Group | Tasks | Unblocked after |
|---|---|---|
| F | `TASK-024` (Antigravity), `TASK-025` (pi), `TASK-026` (opencode), `TASK-027` (Claude), `TASK-028` (opencode, gated on `M2-TV-TARGETS`) | `TASK-022` (+ `TASK-023` for `TASK-028`) |

---

## Dependency tree (`S-004A` — Admin Panel Operational Completion, `CR-006`)

```text
TASK-024 (PLAT-ADMIN done)
└── TASK-030 (OpenAPI contracts) [needs 006, 024]
    ├── TASK-031 (Backend Admin endpoints) [needs 030, 008, 014, 015, 016]
    └── TASK-032 (React shared models & API client) [needs 030, 009]
        └── TASK-033 (Admin Panel full workflows) [needs 024, 031, 032]
            └── TASK-034 (Live Docker/API/Admin browser E2E) [needs 022, 033]
```

## Dependency tree (`S-004B` — Admin Modules 14 → 1 → 2 Expansion, `CR-007`)

```text
S-004A Exit (TASK-030..TASK-034 done)
└── TASK-035 (Drizzle migration & OpenAPI contracts) [needs 030]
    ├── TASK-036 (Backend Modules 14, 1, 2 endpoints) [needs 035, 031]
    └── TASK-037 (React models & API client) [needs 035, 032]
        └── TASK-038 (Admin UI Order #1: Module 14 Administration) [needs 033, 036, 037]
            └── TASK-039 (Admin UI Order #2: Module 1 Dashboard Analytics) [needs 038]
                └── TASK-040 (Admin UI Order #3: Module 2 Content Studio Depth) [needs 039]
                    └── TASK-041 (Live Docker/API/Admin E2E) [needs 034, 040]
```

## Dependency tree (`S-004C` — Admin 3-Level Workspace Layout & Design System Sync, `CR-009`–`CR-016`)

```text
S-004B Exit (TASK-035..TASK-041 done)
├── TASK-042 (Admin 3-Level Dock/Sidebar/Sub-Sidebar/Header & Visual Redesign) [needs 041]
│   └── TASK-043 (Live Docker/API/Admin E2E Update) [needs 042]
└── TASK-044 (Sync @tongdontv/design-tokens, React & Flutter Design Systems to CR-010) [needs 007, 009, 011, 041]
    └── TASK-045 (Apply CR-010 Midnight Cockpit Design Schema to Admin Console) [needs 042, 044]
        └── TASK-046 (StreamIt-Inspired Dashboard & Content Studio Layout with CR-010 Primitives) [needs 045]
            └── TASK-047 (Backend ADMIN_MFA_REQUIRED Flag / Temp MFA Disable CR-013) [needs 046]
                └── TASK-048 (Admin Unified Sidebar/Sub-Sidebar, Smooth Animations, Centered Dock & Auth UI CR-013) [needs 046, 047]
                    └── TASK-049 (Live Docker/API/Admin E2E Update CR-013) [needs 043, 047, 048]
    └── TASK-050 (Sync Shared Tokens, React & Flutter Design Systems to agapeinfosys Schema CR-014) [needs 044]
        ├── TASK-052 (Compact Shared React UI Kit Components CR-015) [needs 050]
        └── TASK-051 (Apply agapeinfosys Editorial Crimson Dark Schema to Admin Console CR-014) [needs 048, 050]
            └── TASK-053 (Admin UX Polish: Direct Dashboard, 6-Box OTP, Zoom, Hints, Rounded Sidebars, Compact Header/UI & Icon Sign Out CR-015) [needs 051, 052]
                ├── TASK-054 (Live Stack Admin E2E Update CR-015) [needs 049, 053]
                └── TASK-055 (StreamIt-Inspired Content Filter Drawer, DataTable & Dedicated /content/[id] Edit Page CR-016) [needs 053]
                    └── TASK-056 (Live Stack Admin E2E Update for /content -> /content/[id] CR-016) [needs 054, 055]
```

## Dependency tree (`S-004D` — App Experience SDUI Module, `CR-017`)

```text
S-004C Exit (TASK-042..TASK-056 done)
└── TASK-057 (Forward Migration & OpenAPI Contracts for Experience SDUI) [needs 035]
    ├── TASK-058 (Backend Experience Pages, Sections, Navigation, Appearance & Rollback) [needs 057, 036]
    └── TASK-059 (React Shared Models & Typed API Client for Experience SDUI) [needs 057, 037]
        └── TASK-060 (Admin UI: Visual SDUI Builder, /experience/pages, /experience/appearance & Previews) [needs 055, 058, 059]
            └── TASK-061 (Live Stack Admin E2E for App Experience SDUI Flows) [needs 056, 060]
```

## Dependency tree (`S-004E` — App Experience Builder Remodel, `CR-018`)

```text
S-004D Exit (TASK-057..TASK-061 done)
└── TASK-062 (Forward Migration & OpenAPI Contracts for Header, Footer, 12 OTT Widgets & Bootstrap) [needs 057]
    ├── TASK-063 (Backend Remodeled Widgets, Header, Footer & Bootstrap API) [needs 062, 058]
    └── TASK-064 (React Shared Models & API Client Remodel) [needs 062, 059]
        └── TASK-065 (Admin UI: 3-Pane Page Builder, WP Header/Menu Studio & Footer Builder) [needs 060, 063, 064]
            └── TASK-066 (Live Stack Admin E2E for Remodeled App Experience Module) [needs 061, 065]
```

## Dependency tree (`S-004F` — App Experience Pages Directory & Studio Routing, `CR-019`)

```text
S-004E Exit (TASK-062..TASK-066 done)
└── TASK-067 (OpenAPI Contracts for Page Metadata, Create & Delete Endpoints) [needs 062]
    ├── TASK-068 (Backend Experience Page Create, Delete & Metadata Projection) [needs 067, 063]
    └── TASK-069 (React Shared Models & API Client for Experience Pages) [needs 067, 064]
        └── TASK-070 (Admin UI: /experience Pages Directory, New Page Modal & /experience/studio Route) [needs 065, 068, 069]
            ├── TASK-071 (Live Stack Admin E2E for Pages Directory, Creation Modal & Studio Flow) [needs 066, 070]
            └── TASK-072 (Admin UI Compact Scale: Tighter Sidebars, Typography & Control Density) [needs 070]
```
## Dependency tree (S-008 - Mobile App Experience Native Rendering, CR-020)

```text
TASK-073 (Flutter Experience Bootstrap DTOs and API Client) [needs 011, 019, 026, 063, 068]
└── TASK-074 (Native Flutter Renderers for 12 App Experience Widgets) [needs 073, 019, 026]
    └── TASK-075 (Mobile Bootstrap, Routes, Navigation and App Shell) [needs 071, 073, 074]
        └── TASK-076 (Admin-authored Mobile Experience Integration Verification) [needs 071, 075]
```

TASK-072 (Admin Console compact scale) is independent and does not block S-008.


## Dependency tree (S-009 - Desktop App Experience Native Rendering & Shell Redesign, CR-022)

```text
TASK-013, TASK-020 (Desktop foundation/MVP) + TASK-073, TASK-075 (Flutter bootstrap/renderers)
 ├─▶ TASK-077 (Desktop Shell, Admin-driven Pages, 12 Widget Renderers & Native Templates) [needs 013, 020, 073, 075]
```

TASK-077 is Desktop-only and does not depend on proposed contract CR-021.
