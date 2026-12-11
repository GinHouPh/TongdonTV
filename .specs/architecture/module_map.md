---
tier: 2
role: module-boundaries-and-path-ownership
depends-on: architecture/system_design.md · domain/capabilities.md
feeds-into: execution/tasks.md (Scope boundary) · execution/dependency_graph.md · implementation/backend_guide.md · implementation/frontend_guide.md
owner: AI-generated in P4 · human-approved at Gate G2
sync-rule: If a module or path changes, regenerate the Scope boundary of every task that touches it and re-run `specs.sh check`.
updated: 2026-12-12
---

# Module map & path ownership

> AI instruction: This file is the source for task **scope boundaries**. Every source path belongs to exactly one module. A task's `INCLUDED` paths must come from the paths below. Modules may depend only on the modules listed in `May depend on`; a dependency that is not listed is a defect.

---

## Modules

| Module | Responsibility | Owned paths | May depend on | Exposes |
|---|---|---|---|---|
| `infrastructure` | Root monorepo configs, Docker Compose, CI, local storage/mail/streaming stubs, backups/observability | `.gitignore`, `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `tsconfig.base.json`, `.node-version`, `eslint.config.*`, `.prettierrc*`, `docker-compose.yml`, `.env.example`, `.github/**`, `infrastructure/**` | — | Local PG/Redis/MediaMTX/MinIO, CI gates, PITR backups |
| `shared-contracts` | OpenAPI specs, design tokens, shared docs | `packages/shared/**` | — | OpenAPI schemas, token definitions |
| `backend-core` | App entrypoint, config, DB/Redis clients, logging redaction, errors, health, Drizzle schema & migrations | `applications/backend/api/package.json`, `applications/backend/api/tsconfig.json`, `applications/backend/api/drizzle.config.ts`, `applications/backend/api/src/app.ts`, `applications/backend/api/src/server.ts`, `applications/backend/api/src/core/**`, `applications/backend/api/src/db/**`, `applications/backend/api/migrations/**`, `applications/backend/services/package.json`, `applications/backend/services/tsconfig.json`, `applications/backend/services/core/**` | `shared-contracts` | Internal core utilities, `/health/*`, module router auto-discovery |
| `backend-identity` | Consumer/admin auth, MFA, RBAC, profiles, devices, audit | `applications/backend/api/src/modules/identity/**`, `applications/backend/services/identity/**` | `backend-core` | `/auth/**`, `/profiles/**`, `/devices/**`, `/admin/rbac/**` |
| `backend-content` | CMS catalog, taxonomy, editorial workflow, homepage config | `applications/backend/api/src/modules/content/**`, `applications/backend/services/content/**` | `backend-core`, `backend-identity` | `/catalog/**`, `/experience/**`, `/admin/content/**` |
| `backend-media` | Asset ingest, FFmpeg worker pipeline, storage metadata | `applications/backend/api/src/modules/media/**`, `applications/backend/workers/package.json`, `applications/backend/workers/tsconfig.json`, `applications/backend/workers/media/**` | `backend-core`, `backend-content` | `/admin/assets/**`, media jobs |
| `backend-playback` | Streaming/CDN/DRM adapters, playback auth, watch progress, live orchestration | `applications/backend/api/src/modules/playback/**`, `applications/backend/services/streaming/**` | `backend-core`, `backend-identity`, `backend-content`, `backend-commerce` | `/playback/authorize`, `/me/continue-watching`, `/live/**` |
| `backend-commerce` | Plans, subscriptions, billing, webhooks, entitlements | `applications/backend/api/src/modules/commerce/**`, `applications/backend/services/commerce/**` | `backend-core`, `backend-identity` | `/plans/**`, `/subscriptions/**`, `/webhooks/payments/**` |
| `react-packages` | Shared React design system, models, typed API client | `packages/react/**` | `shared-contracts` | UI components, typed hooks |
| `web-consumer` | Consumer Next.js web application | `applications/web/frontend/**` | `react-packages`, `shared-contracts` | Consumer web routes |
| `web-admin` | Administration Next.js console | `applications/web/admin/**` | `react-packages`, `shared-contracts` | Admin console routes |
| `flutter-packages` | Shared Flutter design system, models, Dio client, playback | `packages/flutter/**` | `shared-contracts` | Shared Dart packages |
| `flutter-mobile` | Android & iOS consumer app | `applications/flutter/mobile/**` | `flutter-packages` | Mobile binaries |
| `flutter-desktop` | Windows, macOS & Linux consumer app | `applications/flutter/desktop/**` | `flutter-packages` | Desktop binaries |
| `tv-clients` | Isolated Smart TV proof & OS apps | `applications/tv/**` | `shared-contracts` | TV targets per validated OS |
| `native-rust` | Scoped native services (FFI/media/downloads if approved) | `native/rust/**` | `shared-contracts` | Explicit FFI/service interfaces |
| `e2e-tests` | Cross-client end-to-end verification suite | `e2e/**` | `shared-contracts` | Playwright/API/client E2E suites |

## Shared and restricted paths

| Path | Why restricted | Who may change it |
|---|---|---|
| `.specs/contracts/**`, `packages/shared/api_contracts/**` | Frozen API/schema/UI contracts | Architect / contract task via `state/change_requests.md` |
| `.github/**`, root lockfiles, `infrastructure/**` | Affects every workspace & CI pipeline | Task with `Required capabilities: devops` |
| `applications/backend/**/migrations/**` | Ordered shared database state | Task explicitly scoped to DB migrations |
| `design-evidence/**` | Read-only visual reference archive | Never modified by Build tasks (`DR-006`) |

## Dependency rules

1. Dependencies point inward: Clients (`web`, `flutter`, `tv`) → REST API → Application Services → Repositories → PostgreSQL/Redis.
2. A backend module never imports another module's internal repository or DB tables directly; use module interfaces.
3. Consumer and Admin frontends never import backend modules directly; consume generated/typed contracts from `packages/shared/api_contracts` only.
4. Circular dependencies between modules or packages are forbidden.

## Architecture fitness functions

| Rule | Check | Where it runs |
|---|---|---|
| No forbidden cross-module imports | ESLint / TS project references & Dart analyzer | CI |
| No overlapping `INCLUDED` task scopes without dependency ordering | `bash .specs/tools/specs.sh check` | CI |
| No third-party `design-evidence/` scripts or assets outside `design-evidence/` | CI pattern/license check | CI |

## Reuse

| Name | Path | Purpose |
|---|---|---|
| Design tokens | `packages/shared/design_tokens` | Single source of truth for React & Flutter themes |
| OpenAPI contracts | `packages/shared/api_contracts` | Shared DTOs, schemas, and client generation |
| React UI kit | `packages/react/design_system` | Shared components for `web/frontend` and `web/admin` |
| Flutter UI & networking | `packages/flutter/{design_system,networking,playback}` | Shared foundation for `flutter/mobile` and `flutter/desktop` |
