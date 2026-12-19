<div align="center">

# TongdonTV

**Open-source, API-driven multi-platform OTT streaming platform.**

A centralized Node.js backend powering web, admin, mobile, desktop, and smart TV clients —
with catalog management, FFmpeg transcoding, subscription billing, and authorized HLS/DASH playback.

[![CI](https://github.com/GinHouPh/TongdonTV/actions/workflows/ci.yml/badge.svg)](https://github.com/GinHouPh/TongdonTV/actions/workflows/ci.yml)
[![Security](https://github.com/GinHouPh/TongdonTV/actions/workflows/security.yml/badge.svg)](https://github.com/GinHouPh/TongdonTV/actions/workflows/security.yml)
[![Specs Check](https://github.com/GinHouPh/TongdonTV/actions/workflows/specs-check.yml/badge.svg)](https://github.com/GinHouPh/TongdonTV/actions/workflows/specs-check.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-e11d48.svg)](LICENSE)
![Node](https://img.shields.io/badge/Node-22%2B-339933)
![Flutter](https://img.shields.io/badge/Flutter-3.24%2B-02569B)

</div>

---

## Overview

TongdonTV is a full-stack OTT (Over-The-Top) streaming platform organized as a pnpm monorepo.
A single Fastify API and a pool of BullMQ/FFmpeg workers serve every client surface, while
PostgreSQL holds the relational core and Redis drives queues, caching, rate limits, and
playback concurrency leases.

**Platform capabilities**

| Area | What's included |
|---|---|
| Identity & Access | Sign-up/sign-in, MFA (TOTP), profiles, device management, admin RBAC, audit trail |
| Catalog (CMS) | Titles, collections, cast & genres, multi-kind assets, per-territory metadata, TMDb/OMDb/CSV import |
| Media Pipeline | Asset upload, FFmpeg HLS/DASH encoding workers, streaming adapter (MediaMTX local origin) |
| Commerce | Plans, checkout, Stripe webhooks with reconciliation, entitlement ledger |
| Playback | Playback authorization engine, signed stream URLs, continue-watching sync |
| App Experience | Server-driven UI (SDUI) — admin-authored pages, widgets, header/footer rendered live by clients |
| Design System | Clean-room token package + React/Flutter design systems with 15 runtime themes and dark/light modes |

**Client surfaces**

| Surface | Technology | Location |
|---|---|---|
| Admin Console | Next.js (React 19), Zustand, TanStack Query | `applications/web/admin` |
| Consumer Web | Next.js (React 19), Zustand, TanStack Query | `applications/web/frontend` |
| Consumer Mobile | Flutter (Riverpod, Dio) — Android / iOS | `applications/flutter/mobile` |
| Consumer Desktop | Flutter — Windows / macOS / Linux | `applications/flutter/desktop` |
| Smart TV | Android TV (Media3), LG webOS, Tizen/webOS PoC | `applications/tv` |

## Repository Layout

```
TongdonTV/
├── applications/
│   ├── backend/
│   │   ├── api/            # Fastify HTTP API (modules, auth, playback, commerce)
│   │   ├── services/       # Domain services shared by API and workers
│   │   └── workers/        # BullMQ workers (FFmpeg encode, webhooks, email)
│   ├── web/
│   │   ├── admin/          # Admin Console (Next.js, port 3101)
│   │   └── frontend/       # Consumer Web (Next.js, port 3000)
│   ├── flutter/
│   │   ├── mobile/         # Consumer Mobile (Android/iOS)
│   │   └── desktop/        # Consumer Desktop (Windows/macOS/Linux)
│   └── tv/                 # android-tv · webos · tizen-webos · poc
├── packages/
│   ├── react/              # api_client · design_system · shared_models
│   ├── flutter/            # design_system · networking · playback
│   └── shared/             # api_contracts · design_tokens
├── e2e/                    # Playwright cross-client E2E suites
├── infrastructure/         # Docker configs, DB init, Redis, streaming, scripts
├── docs/                   # Master plan and per-platform execution plans
├── design-evidence/        # Non-executable visual reference only
└── .specs/                 # system2specs specification workspace (see below)
```

## Getting Started

### Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Node.js | ≥ 22 LTS | Pinned in `.node-version` |
| pnpm | ≥ 9 | `corepack enable` picks up the pinned version |
| Docker & Docker Compose | recent | PostgreSQL, Redis, object storage, streaming origin, mail stub |
| Flutter | ≥ 3.24 | Only needed for mobile/desktop/TV targets |

### 1. Install

```bash
pnpm install --frozen-lockfile
```

### 2. Configure environment

```bash
cp .env.example .env
```

The template ships with working local-only placeholders (JWT keys, encryption key,
Stripe sandbox stubs). Real credentials are only required for staging/production.
Optional `TMDB_API_KEY` / `OMDB_API_KEY` unlock the metadata importers.

### 3. Start local services

```bash
docker compose up -d
```

| Service | Container | Ports |
|---|---|---|
| PostgreSQL 16 | `tongdontv-postgres` | 5432 |
| Redis 7 | `tongdontv-redis` | 6379 |
| Object storage (RustFS/S3) | `tongdontv-s3` | 9000 · console 9001 |
| MediaMTX streaming origin | `tongdontv-mediamtx` | 8554 · 8888 · 8889 |
| Mailhog (SMTP stub) | `tongdontv-mailhog` | 1025 · UI 8025 |

### 4. Run database migrations

```bash
pnpm --filter @tongdontv/api db:migrate
```

### 5. Start the platform

```bash
pnpm -r --parallel dev
```

| App | URL |
|---|---|
| Fastify API | http://localhost:4000 |
| Consumer Web | http://localhost:3000 |
| Admin Console | http://localhost:3101 |
| API health | `GET /health/live` · `GET /health/ready` |

## Development Commands

Build, test, and lint commands are defined once in
[`.specs/implementation/infrastructure.md`](.specs/implementation/infrastructure.md)
(section "Project commands") — that table is the single source of truth.

| Purpose | Command |
|---|---|
| Install dependencies | `pnpm install --frozen-lockfile` |
| Build all workspaces | `pnpm -r build` |
| Lint / format check | `pnpm -r lint` |
| Type check | `pnpm -r typecheck` |
| Unit tests | `pnpm -r test` |
| Integration tests (needs Docker stack) | `pnpm --filter @tongdontv/api test:integration` |
| End-to-end tests (Playwright) | `pnpm --filter @tongdontv/e2e test` |
| Secret & clean-room scans | `pnpm run scan:secrets && pnpm run scan:cleanroom` |
| Roll back migrations | `pnpm --filter @tongdontv/api db:rollback` |

## Specification-Driven Development

This repository is run with the **[system2specs](AGENTS.md)** methodology: a tiered
specification tree (`.specs/`) governs scope, architecture, contracts, and execution,
and every task lands through a claim branch, test-first implementation, verification
commands, and a merged evidence file.

| Entry point | Contents |
|---|---|
| [`AGENTS.md`](AGENTS.md) | Agent & contributor entry point — golden rules, claim protocol, worktree isolation |
| [`.specs/_index.md`](.specs/_index.md) | Spec file map (Tiers 0–5), profiles, and regeneration rules |
| [`.specs/state/current_state.md`](.specs/state/current_state.md) | Current phase, milestone, and open gates |
| [`.specs/execution/tasks.md`](.specs/execution/tasks.md) | Canonical executable `TASK-NNN` contracts |
| [`docs/TONGDONTV_MASTER_PLAN.md`](docs/TONGDONTV_MASTER_PLAN.md) | 20-phase master plan and per-platform execution plans |

Helper script (optional, bash):

```bash
bash .specs/tools/specs.sh status   # refresh the derived task board
bash .specs/tools/specs.sh next     # pick the next unblocked task
```

## Project Status

- **Phase:** `building` — baseline [`baseline/v2`](.specs/state/current_state.md), Gates G1–G3 approved.
- **Shipped:** M0 (monorepo & walking skeleton), M1 (auth, CMS, commerce, playback MVP),
  M2 (cross-platform hardening + Crimson-Obsidian Studio design system, SDUI builder,
  TMDb/OMDb/CSV metadata import), plus Flutter Desktop & Mobile experience rendering.
- **In progress:** M3/M4 planning, Flutter Mobile experience verification, header profile routing.
- **Deferred:** hardware DRM (Widevine L1, PlayReady, FairPlay) and TV store submissions
  await vendor SDKs and certified build runners — tracked in `.specs/state/known_issues.md`.

## Contributing

All contributions — human or AI-assisted — go through the workflow in
[`AGENTS.md`](AGENTS.md): pick a task from the board, claim it on a `claim/TASK-NNN`
branch, write tests first, keep changes inside the task's scope boundary, and verify
with the commands above before opening a pull request. Specifications, contracts, and
ADRs change only through the change-request protocol in
[`.specs/state/change_requests.md`](.specs/state/change_requests.md).

## Security

Secrets are never committed — CI enforces a pattern scan (`security.yml`, `scan:secrets`)
and `design-evidence/` isolation (`scan:cleanroom`). The Pino log redactor strips
authorization headers, cookies, tokens, and signed stream URLs. See
[`.specs/architecture/security_model.md`](.specs/architecture/security_model.md) for the
full threat model, and report vulnerabilities privately before opening a public issue.

## License

[MIT](LICENSE) © 2026 GinHouPh
