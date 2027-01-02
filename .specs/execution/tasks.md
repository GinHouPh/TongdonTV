### TASK-001: Initialize monorepo skeleton, root configs, `.gitignore`, and local Docker dependencies
**Slice:** S-000   **Lane:** platform (Antigravity)   **Complexity:** M
**Governs:** CAP-001 Â· US-001 Â· DR-006
**Objective:** Establish the `pnpm` workspace root (`package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `tsconfig.base.json`, lint/format configs, `.gitignore`, `.env.example`) and `docker-compose.yml` + `infrastructure/` configs for local PostgreSQL 16, Redis 7, MinIO (S3 stub), MediaMTX, and Mailhog matching `implementation/infrastructure.md` Project commands.
**Depends on:** â€”
**Required capabilities:** devops
**Execution mode:** ai_executable
**Spec refs:** `docs/platform-plans/project-setup/EXECUTION_PLAN.md`, `architecture/module_map.md`, `implementation/coding_standards.md`, `implementation/infrastructure.md`, `state/decisions_log.md`
**Context pack:** Ratified stack (`ADR-007`, `ADR-008`: `pnpm` workspaces, Fastify, Drizzle ORM, BullMQ, GitHub Actions); preserve `design-evidence/` strictly read-only.
**Scope boundary:**
  - INCLUDED: `.gitignore`, `.env.example`, `.node-version`, `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `tsconfig.base.json`, `eslint.config.*`, `.prettierrc*`, `docker-compose.yml`, `infrastructure/database/**`, `infrastructure/cache/**`, `infrastructure/streaming/**`, `infrastructure/storage/**`
  - EXCLUDED: `.specs/**`, `applications/**`, `packages/**`, `design-evidence/**`
**Tests first:** Validate clean-checkout `pnpm install --frozen-lockfile`, root `scan:secrets`/`scan:cleanroom` dry runs, and `docker compose config` validation.
**Verification target:** Root install, compose config, and lint/scan commands in `.specs/implementation/infrastructure.md` exit 0.
**Done when:** Local dependencies start reproducibly via `docker compose up -d` and `.specs/state/completed/TASK-001.md` is merged.
**Budget:** Active effort `4â€“6h` (confidence: high) Â· Elapsed `0.5â€“1d` Â· `max_iterations: 3` Â· `escalate_if: Docker service health fails after 3 attempts`
**Review required:** yes   **Risk:** low

### TASK-002: Configure GitHub Actions CI workflow for build, lint, static analysis, secret/pattern scan, and specs check
**Slice:** S-000   **Lane:** ci-qa (opencode)   **Complexity:** S
**Governs:** CAP-001 Â· US-001 Â· DR-006
**Objective:** Add GitHub Actions CI pipelines validating deterministic `pnpm` installs, lint, type-check, tests, secret scanning, MIT license compliance (`A-006`), and `design-evidence/` clean-room isolation on every push/PR.
**Depends on:** TASK-001
**Required capabilities:** devops
**Execution mode:** ai_executable
**Spec refs:** `docs/platform-plans/project-setup/EXECUTION_PLAN.md`, `implementation/infrastructure.md`, `domain/domain_rules.md`
**Context pack:** Read Project commands table from `implementation/infrastructure.md`; keep `.github/workflows/specs-check.yml` active.
**Scope boundary:**
  - INCLUDED: `.github/workflows/ci.yml`, `.github/workflows/security.yml`
  - EXCLUDED: `applications/**`, `packages/**`, `.specs/**`
**Tests first:** Verify CI workflow YAML validity and confirm lint/secret/pattern gates trigger failure on deliberate violation in a test branch.
**Verification target:** CI workflow runs green on clean branch and `bash .specs/tools/specs.sh check --strict` exits 0.
**Done when:** CI run link recorded in `.specs/state/completed/TASK-002.md`.
**Budget:** Active effort `2â€“4h` (confidence: high) Â· Elapsed `0.5d` Â· `max_iterations: 3` Â· `escalate_if: GitHub Actions runner incompatibility`
**Review required:** yes   **Risk:** low

### TASK-003: Implement Node.js Fastify core (`/health/live`, `/health/ready`, `/metrics`, Pino redactor, DB/Redis clients)
**Slice:** S-000   **Lane:** backend-core (Codex)   **Complexity:** M
**Governs:** CAP-001 Â· US-001 Â· DR-005
**Objective:** Initialize `applications/backend/api` and `applications/backend/services` packages, Fastify entrypoint (`app.ts`, `server.ts`) with module-router auto-discovery (`src/core/module_registry.ts` so domain modules mount without editing `app.ts`), `GET /health/live`, `GET /health/ready`, Prometheus `/metrics` baseline, Pino redacted logger (`DR-005`), and Drizzle PostgreSQL + Redis client modules.
**Depends on:** TASK-001
**Required capabilities:** backend, database, testing
**Execution mode:** ai_executable
**Spec refs:** `architecture/system_design.md`, `docs/platform-plans/backend-platform/EXECUTION_PLAN.md`, `contracts/api_contracts.md`, `implementation/backend_guide.md`, `implementation/testing_strategy.md`
**Context pack:** Enforce `DR-005` (no DB credentials in `503` responses or logs); health endpoints live at root `/health/*` (`api_contracts.md`).
**Scope boundary:**
  - INCLUDED: `applications/backend/api/package.json`, `applications/backend/api/tsconfig.json`, `applications/backend/api/src/app.ts`, `applications/backend/api/src/server.ts`, `applications/backend/api/src/core/**`, `applications/backend/services/package.json`, `applications/backend/services/tsconfig.json`, `applications/backend/services/core/**`
  - EXCLUDED: `applications/web/**`, `applications/flutter/**`, `.specs/**`, `design-evidence/**`
**Tests first:** Integration test for `GET /health/ready` (`200` healthy, `503` redacted when DB/Redis down) and logger redaction unit tests.
**Verification target:** Backend core unit and integration tests pass against Docker PostgreSQL/Redis.
**Done when:** Health endpoints and redacted logger pass integration checks and `.specs/state/completed/TASK-003.md` is merged.
**Budget:** Active effort `4â€“6h` (confidence: high) Â· Elapsed `0.5â€“1d` Â· `max_iterations: 3` Â· `escalate_if: workspace dependency resolution blocked`
**Review required:** yes   **Risk:** medium

### TASK-004: Scaffold Admin Console Next.js walking skeleton (`applications/web/admin` -> `/health/ready`)
**Slice:** S-000   **Lane:** web-admin (Antigravity)   **Complexity:** S
**Governs:** CAP-001 Â· US-001
**Objective:** Initialize `applications/web/admin` Next.js package displaying live backend/DB/Redis status from `GET /health/ready`.
**Depends on:** TASK-003
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `docs/platform-plans/admin-panel/EXECUTION_PLAN.md`, `implementation/frontend_guide.md`, `implementation/testing_strategy.md`
**Context pack:** Check `US-001` acceptance criteria; keep clean-room isolation (`DR-006`).
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`
  - EXCLUDED: `applications/web/frontend/**`, `applications/backend/**`, `.specs/**`, `design-evidence/**`
**Tests first:** Playwright smoke test verifying Admin shell renders `/health/ready` healthy and degraded states.
**Verification target:** Admin workspace build, lint, type-check, and smoke test pass.
**Done when:** Admin skeleton demo passes and `.specs/state/completed/TASK-004.md` is merged.
**Budget:** Active effort `3â€“4h` (confidence: high) Â· Elapsed `0.5d` Â· `max_iterations: 3` Â· `escalate_if: Next.js SSR proxy fails locally`
**Review required:** yes   **Risk:** low

### TASK-005: Scaffold Consumer Web Next.js walking skeleton and complete S-000 walking skeleton demo
**Slice:** S-000   **Lane:** web-consumer (pi)   **Complexity:** S
**Governs:** CAP-001 Â· US-001
**Objective:** Initialize `applications/web/frontend` Next.js package displaying live backend readiness from `GET /health/ready` and execute the end-to-end `S-000` walking skeleton demo across Web, Admin, Fastify API, PostgreSQL, and Redis.
**Depends on:** TASK-003, TASK-004
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `docs/platform-plans/client-web/EXECUTION_PLAN.md`, `implementation/frontend_guide.md`, `implementation/testing_strategy.md`, `execution/milestones.md`
**Context pack:** Check `US-001` acceptance criteria and `S-000` demo criteria (`milestones.md`); keep clean-room isolation (`DR-006`).
**Scope boundary:**
  - INCLUDED: `applications/web/frontend/**`
  - EXCLUDED: `applications/web/admin/**`, `applications/backend/**`, `.specs/**`, `design-evidence/**`
**Tests first:** Playwright smoke test verifying Consumer Web shell renders `/health/ready` status and S-000 E2E connectivity.
**Verification target:** Consumer Web build, lint, type-check, and S-000 demo smoke pass.
**Done when:** S-000 demo verified and `.specs/state/completed/TASK-005.md` is merged.
**Budget:** Active effort `3â€“4h` (confidence: high) Â· Elapsed `0.5d` Â· `max_iterations: 3` Â· `escalate_if: S-000 E2E smoke fails`
**Review required:** yes   **Risk:** low

---

## Slice S-001 â€” Contracts, Identity, Profiles & Admin RBAC

### TASK-006: Author frozen OpenAPI contracts and Drizzle PostgreSQL baseline migrations
**Slice:** S-001   **Lane:** contracts-api (Codex)   **Complexity:** L
**Governs:** CAP-001 Â· CAP-002 Â· CAP-003 Â· CAP-004 Â· CAP-005 Â· US-002 Â· US-003 Â· US-004 Â· US-005 Â· US-006 Â· US-007
**Objective:** Publish machine-readable OpenAPI contracts in `packages/shared/api_contracts` and Drizzle PostgreSQL baseline migrations (`applications/backend/api/drizzle.config.ts`, `migrations/**`) incorporating `SPK-004` `tenant_id` boundaries (`ADR-006`, `ADR-008`).
**Depends on:** TASK-003
**Required capabilities:** backend, database, docs
**Execution mode:** ai_executable
**Spec refs:** `architecture/data_model.md`, `architecture/security_model.md`, `contracts/api_contracts.md`, `contracts/database_schema.md`, `execution/spikes.md`, `state/decisions_log.md`
**Context pack:** Match `foundation/glossary.md`, `SPK-004` `tenant_id` convention, and `api_contracts.md` `/api/v1/*` + `/health/*` routes.
**Scope boundary:**
  - INCLUDED: `packages/shared/api_contracts/**`, `applications/backend/api/drizzle.config.ts`, `applications/backend/api/src/db/**`, `applications/backend/api/migrations/**`, `applications/backend/api/package.json`, `pnpm-workspace.yaml`
  - EXCLUDED: `packages/shared/design_tokens/**`, `applications/flutter/**`, `applications/web/**`, `.specs/**`, `design-evidence/**`
**Tests first:** OpenAPI schema validation test + clean PostgreSQL `db:migrate` up/down test.
**Verification target:** Contract validation and Drizzle migration tests pass against local PostgreSQL.
**Done when:** Contracts & baseline migrations validated and `.specs/state/completed/TASK-006.md` merged.
**Budget:** Active effort `6â€“8h` (confidence: medium) Â· Elapsed `1â€“1.5d` Â· `max_iterations: 3` Â· `escalate_if: contract vs data_model mismatch`
**Review required:** yes   **Risk:** medium

### TASK-007: Publish clean-room shared design tokens package (`packages/shared/design_tokens`)
**Slice:** S-001   **Lane:** contracts-tokens (Antigravity)   **Complexity:** M
**Governs:** CAP-001 Â· CAP-006 Â· DR-006
**Objective:** Publish clean-room `packages/shared/design_tokens` (color, typography, spacing, breakpoint, and accessibility contrast tokens) exporting CSS/TS and Dart token artifacts.
**Depends on:** TASK-001
**Required capabilities:** frontend, ui-design
**Execution mode:** ai_executable
**Spec refs:** `contracts/design_system.md`, `contracts/ui_contracts.md`, `implementation/frontend_guide.md`, `domain/domain_rules.md`
**Context pack:** Enforce `DR-006` (`design-evidence/` strictly visual reference only; zero copied CSS/assets/scripts) and WCAG contrast ratios (`NFR-A11Y-001`).
**Scope boundary:**
  - INCLUDED: `packages/shared/design_tokens/**`
  - EXCLUDED: `packages/shared/api_contracts/**`, `applications/**`, `.specs/**`, `design-evidence/**`
**Tests first:** Token build validation, WCAG contrast ratio check (`NFR-A11Y-001`), and generated TS/Dart snapshot test.
**Verification target:** Token package builds cleanly for React and Flutter targets.
**Done when:** Design tokens exported and `.specs/state/completed/TASK-007.md` merged.
**Budget:** Active effort `4â€“5h` (confidence: high) Â· Elapsed `0.5â€“1d` Â· `max_iterations: 3` Â· `escalate_if: WCAG contrast check fails`
**Review required:** yes   **Risk:** low

### TASK-008: Implement centralized Identity, MFA, Profiles, Devices, Admin RBAC & Audit backend
**Slice:** S-001   **Lane:** backend-identity (Codex)   **Complexity:** L
**Governs:** CAP-002 Â· US-002 Â· US-003 Â· DR-004 Â· DR-005
**Objective:** Implement consumer/admin authentication, rotating refresh tokens with reuse-family revocation, Device limits, Profile maturity filtering, mandatory admin TOTP MFA, RBAC guards (`support_operator`, `finance_operator`, etc.), and append-only `AuditEvent` logging.
**Depends on:** TASK-006
**Required capabilities:** backend, database, security, testing
**Execution mode:** ai_executable
**Spec refs:** `architecture/security_model.md`, `domain/domain_rules.md`, `contracts/api_contracts.md`, `implementation/backend_guide.md`, `docs/platform-plans/backend-platform/EXECUTION_PLAN.md`
**Context pack:** Enforce `US-002` token-family revocation, `US-003` admin MFA, and `DR-004` immutable audit trail.
**Scope boundary:**
  - INCLUDED: `applications/backend/api/src/modules/identity/**`, `applications/backend/services/identity/**`
  - EXCLUDED: `applications/web/**`, `applications/flutter/**`, `applications/backend/api/src/modules/commerce/**`, `.specs/**`
**Tests first:** Unit + integration tests for login/refresh reuse, device limit `409`, admin MFA requirement, RBAC `403`, and audit log persistence.
**Verification target:** Identity unit and integration tests pass with `0` auth bypasses (`NFR-SEC-001`).
**Done when:** All `US-002`/`US-003` backend criteria pass and `.specs/state/completed/TASK-008.md` is merged.
**Budget:** Active effort `8â€“10h` (confidence: medium) Â· Elapsed `1.5â€“2d` Â· `max_iterations: 3` Â· `escalate_if: MFA encryption or refresh reuse semantics unclear`
**Review required:** yes   **Risk:** high

### TASK-009: Build MVP shared React UI kit, typed API client, and Consumer Web Auth/Profile slice
**Slice:** S-001   **Lane:** web-consumer (pi)   **Complexity:** L
**Governs:** CAP-002 Â· CAP-006 Â· US-002 Â· DR-006
**Objective:** Build complete MVP `packages/react/*` primitives (`Button`, `Input`, `Card`, `Modal`, `DataTable`, `TitleCard`, `MediaRail`, `Skeleton`, `Toast`, and typed OpenAPI client from `packages/shared/api_contracts`) and implement Consumer Web registration, login, profile selection, and device management flows.
**Depends on:** TASK-005, TASK-006, TASK-007, TASK-008
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/design_system.md`, `domain/nfr.md`, `implementation/frontend_guide.md`, `docs/platform-plans/client-web/EXECUTION_PLAN.md`
**Context pack:** Use Zustand/TanStack Query; honor `DR-006` clean-room tokens and `NFR-A11Y-001` WCAG 2.2 AA (`axe-core`).
**Scope boundary:**
  - INCLUDED: `packages/react/**`, `applications/web/frontend/**`
  - EXCLUDED: `applications/web/admin/**`, `applications/backend/**`, `applications/flutter/**`, `.specs/**`, `design-evidence/**`
**Tests first:** React component tests, auth-flow tests (login, profile switch, device-limit error), and `axe-core` + keyboard navigation checks (`NFR-A11Y-001`).
**Verification target:** `packages/react` and `applications/web/frontend` lint, type-check, unit, and accessibility tests pass.
**Done when:** Shared React kit + Web auth/profile slice verified and `.specs/state/completed/TASK-009.md` merged.
**Budget:** Active effort `8â€“10h` (confidence: medium) Â· Elapsed `1.5â€“2d` Â· `max_iterations: 3` Â· `escalate_if: OpenAPI client codegen fails`
**Review required:** yes   **Risk:** medium

### TASK-010: Build Admin Console MFA Sign-In, RBAC Shell, Audit Viewer & S-001 Auth Demo
**Slice:** S-001   **Lane:** web-admin (Antigravity)   **Complexity:** M
**Governs:** CAP-002 Â· US-003 Â· DR-004 Â· DR-006
**Objective:** Implement Admin Console MFA authentication, permission-aware route/action guards, Role/Operator management, and AuditEvent log viewer consuming `packages/react/*`, plus run the `S-001` Identity & Admin RBAC slice integration verification.
**Depends on:** TASK-004, TASK-008, TASK-009
**Required capabilities:** frontend, security, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `architecture/security_model.md`, `domain/nfr.md`, `implementation/frontend_guide.md`, `docs/platform-plans/admin-panel/EXECUTION_PLAN.md`, `execution/milestones.md`
**Context pack:** Enforce `US-003` MFA requirement, RBAC `403` visibility rules, and `NFR-A11Y-001` (`axe-core`); verify `S-001` demo criteria (`milestones.md`).
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`
  - EXCLUDED: `packages/react/**`, `applications/web/frontend/**`, `applications/backend/**`, `.specs/**`, `design-evidence/**`
**Tests first:** Admin MFA login flow, RBAC unauthorized-action denial, audit table filter, and `axe-core` + keyboard checks.
**Verification target:** Admin Console lint, type-check, unit, Playwright auth, and `S-001` integration demo pass.
**Done when:** Admin auth/RBAC shell + `S-001` demo verified and `.specs/state/completed/TASK-010.md` merged.
**Budget:** Active effort `6â€“8h` (confidence: high) Â· Elapsed `1â€“1.5d` Â· `max_iterations: 3` Â· `escalate_if: cookie/CSRF flow mismatch with Fastify`
**Review required:** yes   **Risk:** medium

### TASK-011: Build MVP shared Flutter Design System/Networking packages and Mobile Auth/Profile slice
**Slice:** S-001   **Lane:** flutter-mobile (opencode)   **Complexity:** L
**Governs:** CAP-002 Â· CAP-006 Â· US-002 Â· DR-006
**Objective:** Initialize complete MVP `packages/flutter/design_system` and `packages/flutter/networking` (Riverpod + Dio + typed DTOs from `design_tokens` + `api_contracts`) and implement Consumer Mobile login, profile selection, and device registration.
**Depends on:** TASK-006, TASK-007, TASK-008
**Required capabilities:** mobile, frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/design_system.md`, `implementation/frontend_guide.md`, `docs/platform-plans/client-mobile/EXECUTION_PLAN.md`
**Context pack:** Use Riverpod/Dio; build complete shared UI widgets (`TitleCard`, `MediaRail`, loading/error states) so Desktop & Mobile consume them cleanly.
**Scope boundary:**
  - INCLUDED: `packages/flutter/design_system/**`, `packages/flutter/networking/**`, `applications/flutter/mobile/**`
  - EXCLUDED: `packages/flutter/playback/**`, `applications/flutter/desktop/**`, `applications/backend/**`, `.specs/**`, `design-evidence/**`
**Tests first:** Flutter widget & auth-flow tests (login, profile switch, device-limit error state).
**Verification target:** `dart analyze` and `flutter test` pass across shared Flutter packages and Mobile app.
**Done when:** Mobile auth/profile slice verified and `.specs/state/completed/TASK-011.md` merged.
**Budget:** Active effort `7â€“9h` (confidence: medium) Â· Elapsed `1.5d` Â· `max_iterations: 3` Â· `escalate_if: Flutter SDK mismatch`
**Review required:** yes   **Risk:** medium

### TASK-012: Build shared Flutter Playback package (`packages/flutter/playback`) after SPK-002
**Slice:** S-001   **Lane:** flutter-playback (Claude)   **Complexity:** M
**Governs:** CAP-006 Â· US-006 Â· DR-001 Â· DR-005
**Objective:** Execute `SPK-002` clear HLS/DASH verification on Flutter Desktop/Mobile, then implement `packages/flutter/playback` (adaptive player wrapper, `30 s` heartbeat reporter, captions/audio selector, safe error states without logging signed URLs).
**Depends on:** TASK-006, TASK-007, TASK-011
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `domain/workflows.md`, `implementation/frontend_guide.md`, `execution/spikes.md`, `docs/platform-plans/client-desktop/EXECUTION_PLAN.md`
**Context pack:** Apply `SPK-002` findings; `native/rust/**` stays excluded unless `SPK-002` proves Rust FFI fallback is strictly required (`change_requests.md` if needed).
**Scope boundary:**
  - INCLUDED: `packages/flutter/playback/**`
  - EXCLUDED: `packages/flutter/design_system/**`, `packages/flutter/networking/**`, `applications/flutter/mobile/**`, `applications/flutter/desktop/**`, `native/rust/**`, `.specs/**`
**Tests first:** Unit & widget tests for player state machine, `30 s` heartbeat timer, caption toggle, and redacted error handling.
**Verification target:** `dart analyze` and `flutter test` pass on `packages/flutter/playback`.
**Done when:** `SPK-002` recorded and `.specs/state/completed/TASK-012.md` merged.
**Budget:** Active effort `5â€“7h` (confidence: medium) Â· Elapsed `1â€“1.5d` Â· `max_iterations: 3` Â· `escalate_if: SPK-002 fails on Windows/macOS/Linux clear HLS/DASH`
**Review required:** yes   **Risk:** medium

### TASK-013: Build Consumer Desktop Auth/Profile & Window/Keyboard shell (`applications/flutter/desktop`)
**Slice:** S-001   **Lane:** flutter-desktop (Claude)   **Complexity:** M
**Governs:** CAP-002 Â· CAP-006 Â· US-002 Â· DR-006
**Objective:** Implement Consumer Desktop login, profile selection, device registration, and responsive window/keyboard navigation shell in `applications/flutter/desktop` consuming `packages/flutter/*`.
**Depends on:** TASK-008, TASK-011, TASK-012
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/design_system.md`, `implementation/frontend_guide.md`, `docs/platform-plans/client-desktop/EXECUTION_PLAN.md`
**Context pack:** Honor `M0-02` Desktop targets (`Windows 10+, macOS 12+, Ubuntu 22.04+`) and `DR-006` clean-room tokens.
**Scope boundary:**
  - INCLUDED: `applications/flutter/desktop/**`
  - EXCLUDED: `packages/flutter/**`, `applications/flutter/mobile/**`, `applications/backend/**`, `.specs/**`
**Tests first:** Desktop auth/profile widget tests and keyboard shortcut/focus navigation tests.
**Verification target:** `dart analyze` and `flutter test` pass on `applications/flutter/desktop`.
**Done when:** Desktop auth/profile shell verified and `.specs/state/completed/TASK-013.md` merged.
**Budget:** Active effort `5â€“7h` (confidence: high) Â· Elapsed `1d` Â· `max_iterations: 3` Â· `escalate_if: OS secure storage plugin issue`
**Review required:** yes   **Risk:** low

---

## Slice S-002 â€” CMS, FFmpeg Media Pipeline, Playback Auth & Commerce Webhooks

### TASK-014: Implement CMS Catalog, Asset Upload & FFmpeg HLS/DASH Worker backend
**Slice:** S-002   **Lane:** backend-content-media (Codex)   **Complexity:** L
**Governs:** CAP-003 Â· CAP-011 Â· US-004 Â· US-005 Â· DR-002 Â· DR-004
**Objective:** Build CMS Title/Collection/Territory/Experience APIs, BullMQ/FFmpeg HLS/DASH packaging worker (`applications/backend/workers/media`), and `WF-001` editorial workflow with server-enforced publish blockers.
**Depends on:** TASK-008
**Required capabilities:** backend, database, testing
**Execution mode:** ai_executable
**Spec refs:** `domain/workflows.md`, `domain/domain_rules.md`, `docs/platform-plans/backend-platform/EXECUTION_PLAN.md`, `implementation/backend_guide.md`
**Context pack:** Enforce `WF-001` (`draft` cannot skip directly to `published`) and `DR-002` (placement != publication).
**Scope boundary:**
  - INCLUDED: `applications/backend/api/src/modules/content/**`, `applications/backend/services/content/**`, `applications/backend/api/src/modules/media/**`, `applications/backend/workers/package.json`, `applications/backend/workers/tsconfig.json`, `applications/backend/workers/media/**`
  - EXCLUDED: `applications/backend/api/src/modules/commerce/**`, `applications/web/admin/**`, `applications/flutter/**`, `.specs/**`
**Tests first:** `WF-001` state-machine tests, idempotent FFmpeg job retry tests, and publish-blocker negative tests.
**Verification target:** Content/media unit & integration suite passes with real Postgres/Redis/MinIO + sample media fixture.
**Done when:** One Title flows upload -> FFmpeg -> review -> publish end-to-end and `.specs/state/completed/TASK-014.md` is merged.
**Budget:** Active effort `8â€“10h` (confidence: medium) Â· Elapsed `1.5â€“2d` Â· `max_iterations: 3` Â· `escalate_if: FFmpeg packaging or MinIO presigned URL fails`
**Review required:** yes   **Risk:** high

### TASK-015: Implement Plans, Checkout, Webhook Reconciliation & Entitlement Ledger backend
**Slice:** S-002   **Lane:** backend-commerce (opencode)   **Complexity:** L
**Governs:** CAP-005 Â· CAP-011 Â· US-007 Â· DR-003 Â· DR-004 Â· DR-005
**Objective:** Implement Plans, Subscriptions, Checkout session creation, Stripe sandbox `PaymentProviderAdapter` with signature-verified idempotent webhook reconciliation (`DR-003`), Entitlement ledger updates, and audited Finance Refund endpoints (`DR-004`).
**Depends on:** TASK-008
**Required capabilities:** backend, database, security, testing
**Execution mode:** ai_executable
**Spec refs:** `domain/workflows.md`, `domain/domain_rules.md`, `architecture/security_model.md`, `contracts/api_contracts.md`, `docs/platform-plans/backend-platform/EXECUTION_PLAN.md`
**Context pack:** Enforce `DR-003` (unique `(provider, provider_event_id)`), `WF-003` (client callbacks never activate entitlements), and `DR-004` audited refunds. Runs in parallel with `TASK-014`.
**Scope boundary:**
  - INCLUDED: `applications/backend/api/src/modules/commerce/**`, `applications/backend/services/commerce/**`
  - EXCLUDED: `applications/backend/api/src/modules/content/**`, `applications/backend/api/src/modules/playback/**`, `applications/web/**`, `.specs/**`
**Tests first:** Unverified webhook rejection (`400/401`), duplicate `(provider, provider_event_id)` idempotency, subscription lifecycle, and finance-role refund audit tests.
**Verification target:** Commerce unit & integration suites pass 100% of billing ledger invariants.
**Done when:** Sandbox checkout/webhook/refund flows verified locally and `.specs/state/completed/TASK-015.md` merged.
**Budget:** Active effort `7â€“9h` (confidence: medium) Â· Elapsed `1.5d` Â· `max_iterations: 3` Â· `escalate_if: Stripe webhook signature edge case`
**Review required:** yes   **Risk:** high

### TASK-016: Implement Streaming Adapter, Playback Authorization Engine & Continue Watching backend
**Slice:** S-002   **Lane:** backend-playback (Codex)   **Complexity:** L
**Governs:** CAP-004 Â· CAP-011 Â· US-006 Â· DR-001 Â· DR-005
**Objective:** Implement `StreamingProviderAdapter` (MediaMTX/Nginx + cloud stub per `SPK-003`), `POST /api/v1/playback/authorize` (`DR-001` + GeoIP + `90 s` Redis concurrency lease with PostgreSQL `playback_sessions` fallback per `ARCH-20`), `POST /api/v1/admin/titles/:id/preview-playback` (`DR-001` preview exception), `/heartbeat`, `/stop`, and `GET /api/v1/me/continue-watching`.
**Depends on:** TASK-008, TASK-014, TASK-015
**Required capabilities:** backend, database, security, testing
**Execution mode:** ai_executable
**Spec refs:** `domain/workflows.md`, `domain/domain_rules.md`, `architecture/security_model.md`, `architecture/system_design.md`, `contracts/api_contracts.md`, `execution/spikes.md`
**Context pack:** Enforce `DR-001`, `WF-002` (`30 s` heartbeat / `90 s` TTL), `ARCH-20` Redis-degraded DB fallback, and `DR-005` (no signed URLs in logs).
**Scope boundary:**
  - INCLUDED: `applications/backend/api/src/modules/playback/**`, `applications/backend/services/streaming/**`
  - EXCLUDED: `applications/backend/api/src/modules/content/**`, `applications/backend/api/src/modules/commerce/**`, `.specs/**`
**Tests first:** Allow/deny tests (missing entitlement, geo-blocked, maturity exceeded, concurrency exceeded), Redis-down fallback test, admin preview audit test, and log redaction test.
**Verification target:** Playback integration suite passes 100% of `DR-001` allow/deny invariants.
**Done when:** Authorized consumer & admin preview playback verified locally and `.specs/state/completed/TASK-016.md` merged.
**Budget:** Active effort `7â€“9h` (confidence: medium) Â· Elapsed `1.5d` Â· `max_iterations: 3` Â· `escalate_if: MediaMTX signed URL mismatch`
**Review required:** yes   **Risk:** high

### TASK-017: Build Admin Content Studio, Finance/Support Views, CMS Rails & S-002 Demo
**Slice:** S-002   **Lane:** web-admin (Antigravity)   **Complexity:** L
**Governs:** CAP-003 Â· CAP-004 Â· CAP-005 Â· US-003 Â· US-004 Â· US-005 Â· US-007 Â· US-008 Â· DR-002 Â· DR-004
**Objective:** Implement Admin Console Content Studio (`WF-001`, asset upload, FFmpeg status, admin preview player), Finance/Support context (customer lookup, audited refunds), and CMS Experience homepage rail builder, plus execute the `S-002` Admin -> FFmpeg -> Webhook -> Playback Auth demo.
**Depends on:** TASK-010, TASK-014, TASK-015, TASK-016
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `docs/platform-plans/admin-panel/EXECUTION_PLAN.md`, `contracts/ui_contracts.md`, `domain/workflows.md`, `domain/nfr.md`, `execution/milestones.md`
**Context pack:** Enforce `DR-002`, `DR-004`, `NFR-A11Y-001` (`axe-core`), and `S-002` slice demo (`milestones.md`).
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`
  - EXCLUDED: `packages/react/**`, `applications/backend/**`, `applications/web/frontend/**`, `.specs/**`, `design-evidence/**`
**Tests first:** Admin Content Studio, Finance refund role check, CMS rail fallback, `axe-core` accessibility tests, and `S-002` API-to-Admin demo test.
**Verification target:** Admin Console unit, `axe-core`, and Playwright E2E tests pass against local backend.
**Done when:** `S-002` Admin + backend pipeline demo passes and `.specs/state/completed/TASK-017.md` is merged.
**Budget:** Active effort `8â€“10h` (confidence: medium) Â· Elapsed `1.5â€“2d` Â· `max_iterations: 3` Â· `escalate_if: upload presigned CORS failure`
**Review required:** yes   **Risk:** medium

---

## Slice S-003 â€” Consumer MVP Integration, Ops Baseline & Verification

### TASK-018: Integrate Consumer Web Browse, Details, Sandbox Checkout & Authorized HLS/DASH Playback
**Slice:** S-003   **Lane:** web-consumer (pi)   **Complexity:** L
**Governs:** CAP-006 Â· US-006 Â· US-007 Â· US-008
**Objective:** Wire CMS homepage rails, continue watching, SSR/SEO catalog browse & search, Title details, sandbox checkout reconciliation, and authorized HLS/DASH VOD playback in `applications/web/frontend`.
**Depends on:** TASK-009, TASK-016
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/user_flows.md`, `domain/nfr.md`, `docs/platform-plans/client-web/EXECUTION_PLAN.md`, `implementation/testing_strategy.md`
**Context pack:** Verify `UF-001` end-to-end; show pending state until backend confirms entitlement; pass `NFR-A11Y-001` (`axe-core` + keyboard).
**Scope boundary:**
  - INCLUDED: `applications/web/frontend/**`
  - EXCLUDED: `applications/web/admin/**`, `applications/backend/**`, `applications/flutter/**`, `.specs/**`, `design-evidence/**`
**Tests first:** Component, `axe-core` accessibility, and Playwright tests for `US-008` (CMS home -> detail -> checkout -> authorized playback + negative cases).
**Verification target:** Consumer Web unit, `axe-core`, and Playwright vertical slice tests pass.
**Done when:** Consumer Web MVP slice passes and `.specs/state/completed/TASK-018.md` is merged.
**Budget:** Active effort `8â€“10h` (confidence: medium) Â· Elapsed `1.5â€“2d` Â· `max_iterations: 3` Â· `escalate_if: browser MSE HLS/DASH playback flake`
**Review required:** yes   **Risk:** high

### TASK-019: Integrate Consumer Mobile Browse, Details, Checkout & Authorized Playback (Android/iOS)
**Slice:** S-003   **Lane:** flutter-mobile (opencode)   **Complexity:** L
**Governs:** CAP-006 Â· US-006 Â· US-007 Â· US-008
**Objective:** Wire CMS homepage rails, continue watching, search/browse, Title details, checkout/restore entry points, and authorized HLS/DASH playback in `applications/flutter/mobile` (decoupled from Desktop UI).
**Depends on:** TASK-011, TASK-012, TASK-016
**Required capabilities:** mobile, frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/user_flows.md`, `docs/platform-plans/client-mobile/EXECUTION_PLAN.md`, `implementation/testing_strategy.md`
**Context pack:** Verify `UF-001` end-to-end; rely strictly on server-confirmed entitlement before playback.
**Scope boundary:**
  - INCLUDED: `applications/flutter/mobile/**`
  - EXCLUDED: `applications/flutter/desktop/**`, `applications/backend/**`, `.specs/**`, `design-evidence/**`
**Tests first:** Mobile integration tests covering CMS home -> detail -> purchase/restore pending -> authorized playback + negative cases.
**Verification target:** Mobile `dart analyze` and `flutter test` vertical slice checks pass.
**Done when:** Consumer Mobile MVP slice passes and `.specs/state/completed/TASK-019.md` is merged.
**Budget:** Active effort `7â€“9h` (confidence: medium) Â· Elapsed `1.5d` Â· `max_iterations: 3` Â· `escalate_if: mobile player plugin error`
**Review required:** yes   **Risk:** high

### TASK-020: Integrate Consumer Desktop Browse, Details, Checkout & Authorized Playback (Windows/macOS/Linux)
**Slice:** S-003   **Lane:** flutter-desktop (Claude)   **Complexity:** L
**Governs:** CAP-006 Â· US-006 Â· US-007 Â· US-008
**Objective:** Wire CMS homepage rails, continue watching, search/browse, Title details, sandbox checkout, keyboard/mouse player controls, and authorized clear HLS/DASH playback in `applications/flutter/desktop`.
**Depends on:** TASK-013, TASK-016
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/user_flows.md`, `docs/platform-plans/client-desktop/EXECUTION_PLAN.md`, `implementation/testing_strategy.md`, `execution/spikes.md`
**Context pack:** Honor `SPK-002` & `M0-02` Desktop targets; handle unsupported codecs gracefully without leaking signed URLs.
**Scope boundary:**
  - INCLUDED: `applications/flutter/desktop/**`
  - EXCLUDED: `applications/flutter/mobile/**`, `applications/backend/**`, `.specs/**`, `design-evidence/**`
**Tests first:** Desktop integration tests for `US-008` (CMS home -> detail -> checkout -> playback + keyboard shortcuts + geo-blocked/codec error handling).
**Verification target:** Desktop `dart analyze`, `flutter test`, and OS playback smoke checks pass on declared MVP targets.
**Done when:** Consumer Desktop MVP slice passes and `.specs/state/completed/TASK-020.md` is merged.
**Budget:** Active effort `7â€“9h` (confidence: medium) Â· Elapsed `1.5d` Â· `max_iterations: 3` Â· `escalate_if: Desktop OS codec incompatibility`
**Review required:** yes   **Risk:** high

### TASK-021: Implement MVP PostgreSQL Backup/Restore Script & Observability Baseline (`CAP-011`)
**Slice:** S-003   **Lane:** platform (Antigravity)   **Complexity:** M
**Governs:** CAP-011 Â· US-001 Â· DR-005
**Objective:** Implement automated PostgreSQL backup + non-production restore rehearsal script (`RTO <= 1 h`, `RPO <= 15 min` validation) and Prometheus/alert rules config (`infrastructure/observability/**`, `infrastructure/backup/**`) satisfying MVP `CAP-011` & `OBJ-005` baseline.
**Depends on:** TASK-001, TASK-003, TASK-006
**Required capabilities:** devops, database, testing
**Execution mode:** ai_executable
**Spec refs:** `implementation/infrastructure.md`, `operations/runbook.md`, `domain/nfr.md`, `domain/capabilities.md`
**Context pack:** Rehearse restore steps documented in `operations/runbook.md` against Docker PostgreSQL; ensure zero secrets in backup logs (`DR-005`).
**Scope boundary:**
  - INCLUDED: `infrastructure/backup/**`, `infrastructure/observability/**`
  - EXCLUDED: `applications/**`, `packages/**`, `.specs/**`
**Tests first:** Automated backup-and-restore smoke test against ephemeral Docker PostgreSQL container verifying schema + row-count integrity.
**Verification target:** Restore rehearsal script exits 0 and Prometheus alert rules validate cleanly.
**Done when:** Backup/restore drill passes locally and `.specs/state/completed/TASK-021.md` is merged.
**Budget:** Active effort `4â€“6h` (confidence: high) Â· Elapsed `0.5â€“1d` Â· `max_iterations: 3` Â· `escalate_if: pg_dump/restore version mismatch`
**Review required:** yes   **Risk:** medium

### TASK-022: Run Cross-Client Consumer MVP E2E Verification Suite & S-003 Demo
**Slice:** S-003   **Lane:** e2e-tests (opencode)   **Complexity:** L
**Governs:** CAP-006 Â· US-006 Â· US-007 Â· US-008
**Objective:** Build and execute the end-to-end verification suite (`e2e/**`) covering Admin CMS publish -> Consumer Web/Mobile/Desktop browse, checkout webhook verification, authorized playback, and negative geo/entitlement/concurrency scenarios (`S-003` MVP exit demo).
**Depends on:** TASK-017, TASK-018, TASK-019, TASK-020, TASK-021
**Required capabilities:** testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/user_flows.md`, `implementation/testing_strategy.md`, `execution/milestones.md`, `domain/nfr.md`
**Context pack:** Verify `UF-001`â€“`UF-003` and `US-008` positive/negative flows; Smart TV PoC stays isolated in `TASK-023` so MVP E2E is never blocked on TV toolchains.
**Scope boundary:**
  - INCLUDED: `e2e/**`
  - EXCLUDED: `applications/**`, `packages/**`, `.specs/**`, `design-evidence/**`
**Tests first:** Cross-platform Playwright + API E2E suite for `US-008` and `NFR-SEC-001`/`002` checks.
**Verification target:** `pnpm --filter @tongdontv/e2e test` passes 100% on integrated `main`.
**Done when:** `S-003` MVP demo passes on `main` and `.specs/state/completed/TASK-022.md` is merged.
**Budget:** Active effort `6â€“8h` (confidence: medium) Â· Elapsed `1â€“1.5d` Â· `max_iterations: 3` Â· `escalate_if: cross-client E2E flakiness`
**Review required:** yes   **Risk:** high

### TASK-023: Validate Smart TV PoC Scaffolds (`applications/tv`, isolated non-blocking R2 prep)
**Slice:** S-003   **Lane:** tv-clients (opencode)   **Complexity:** M
**Governs:** CAP-007 Â· US-008
**Objective:** Create isolated Smart TV PoC scaffolds (`applications/tv/**`) and document `SPK-001` remote-focus & HLS/DRM toolchain feasibility per `docs/platform-plans/client-tv/EXECUTION_PLAN.md` without blocking MVP `TASK-022`.
**Depends on:** TASK-006, TASK-007
**Required capabilities:** frontend, testing
**Execution mode:** ai_assisted
**Spec refs:** `docs/platform-plans/client-tv/EXECUTION_PLAN.md`, `execution/spikes.md`, `state/decisions_log.md`
**Context pack:** Strictly non-blocking PoC per Gate G1 (`ADR-005`); consumes frozen OpenAPI & design tokens only.
**Scope boundary:**
  - INCLUDED: `applications/tv/**`
  - EXCLUDED: `e2e/**`, `applications/backend/**`, `applications/web/**`, `applications/flutter/**`, `.specs/**`
**Tests first:** Remote D-pad focus navigation unit/smoke check on PoC shell.
**Verification target:** TV PoC scaffold lint/focus smoke passes and feasibility matrix is documented.
**Done when:** TV PoC feasibility validated for M2 selection and `.specs/state/completed/TASK-023.md` merged.
**Budget:** Active effort `6â€“8h` (confidence: low) Â· Elapsed `1â€“2d` Â· `max_iterations: 3` Â· `escalate_if: proprietary TV SDK unavailable locally`
**Review required:** yes   **Risk:** medium

---

## Slice S-004 â€” Platform Completion (M2 Rolling Wave)

### TASK-024: Harden Admin Console operational workflows, governance views, and accessibility (`PLAT-ADMIN`)
**Slice:** S-004   **Lane:** web-admin (Antigravity)   **Complexity:** L
**Governs:** CAP-006 Â· CAP-011 Â· US-003 Â· US-005 Â· US-008
**Objective:** Complete M2 `PLAT-ADMIN` hardening in `applications/web/admin/**`: bookmarkable filters and explicit loading/empty/error/permission-denied states across Content Studio, Customer/Support, Finance/Reconciliation, Rights/Territory, and Experience Rails; preview-by-device (including 10-foot TV layout variants), masked secrets/provider health cards, responsive desktop/tablet layout, and `axe-core` keyboard accessibility coverage.
**Depends on:** TASK-017, TASK-022
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/user_flows.md`, `docs/platform-plans/admin-panel/EXECUTION_PLAN.md`, `implementation/frontend_guide.md`, `implementation/testing_strategy.md`, `domain/nfr.md`
**Context pack:** Honor `DR-004` RBAC/audit invariants and `DR-005` secret masking; consume existing OpenAPI & `@tongdontv/react-*` packages read-only.
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`
  - EXCLUDED: `applications/web/frontend/**`, `applications/backend/**`, `packages/**`, `.specs/**`, `design-evidence/**`
**Tests first:** Playwright + `axe-core` specs for Admin RBAC permission-denied states, secret masking, bulk-safe editorial transitions, and responsive tablet/desktop navigation.
**Verification target:** `pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint && pnpm --filter @tongdontv/admin build && pnpm --filter @tongdontv/admin test && pnpm --filter @tongdontv/admin test:e2e` exits 0.
**Done when:** `PLAT-ADMIN` acceptance checks pass and `.specs/state/completed/TASK-024.md` is merged.
**Budget:** Active effort `8â€“10h` (confidence: high) Â· Elapsed `1.5d` Â· `max_iterations: 3` Â· `escalate_if: missing backend contract for governance view`
**Review required:** yes   **Risk:** medium

### TASK-025: Harden Consumer Web SEO, CSP/security headers, cross-tab sign-out, and playback recovery (`PLAT-WEB`)
**Slice:** S-004   **Lane:** web-consumer (pi)   **Complexity:** L
**Governs:** CAP-006 Â· CAP-011 Â· US-006 Â· US-008 Â· DR-005 Â· DR-006
**Objective:** Complete M2 `PLAT-WEB` production hardening in `applications/web/frontend/**`: canonical URLs and structured catalog metadata without indexing private/geo-blocked states, Next.js CSP and security headers, cross-tab sign-out and session isolation, browser HLS/DASH/EME capability detection with graceful unsupported-device messaging, and network/token-expiry playback recovery across Chrome/Firefox/Safari/Edge targets.
**Depends on:** TASK-018, TASK-022
**Required capabilities:** frontend, security, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/user_flows.md`, `docs/platform-plans/client-web/EXECUTION_PLAN.md`, `implementation/frontend_guide.md`, `implementation/testing_strategy.md`, `domain/nfr.md`
**Context pack:** Honor `M0-02` browser matrix, `DR-005` token redaction (never cache signed URLs in public storage), and `DR-006` clean-room UI tokens.
**Scope boundary:**
  - INCLUDED: `applications/web/frontend/**`
  - EXCLUDED: `applications/web/admin/**`, `applications/backend/**`, `packages/**`, `.specs/**`, `design-evidence/**`
**Tests first:** Unit and Playwright specs verifying CSP headers, cross-tab logout invalidation, private-route `noindex`, EME/codec unsupported fallback, and stream retry recovery.
**Verification target:** `pnpm --filter @tongdontv/web-consumer typecheck && pnpm --filter @tongdontv/web-consumer lint && pnpm --filter @tongdontv/web-consumer build && pnpm --filter @tongdontv/web-consumer test && pnpm --filter @tongdontv/web-consumer test:e2e` exits 0.
**Done when:** `PLAT-WEB` acceptance checks pass and `.specs/state/completed/TASK-025.md` is merged.
**Budget:** Active effort `8â€“10h` (confidence: high) Â· Elapsed `1.5d` Â· `max_iterations: 3` Â· `escalate_if: browser MSE/EME incompatibility`
**Review required:** yes   **Risk:** medium

### TASK-026: Harden Consumer Mobile lifecycle, accessibility scaling, store receipt hooks, and release builds (`PLAT-MOBILE`)
**Slice:** S-004   **Lane:** flutter-mobile (opencode)   **Complexity:** L
**Governs:** CAP-006 Â· US-002 Â· US-006 Â· US-007 Â· US-008
**Objective:** Complete M2 `PLAT-MOBILE` readiness in `applications/flutter/mobile/**`: dev/staging/prod flavor config, app background/foreground & audio-focus interruption recovery, accessibility text scaling & screen-reader semantics across auth/browse/detail/player/checkout, server-verified store receipt/restore UI adapter hooks (`DR-003`), and Android/iOS build/signing configuration.
**Depends on:** TASK-019, TASK-022
**Required capabilities:** mobile, frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/user_flows.md`, `docs/platform-plans/client-mobile/EXECUTION_PLAN.md`, `implementation/frontend_guide.md`, `implementation/testing_strategy.md`, `domain/nfr.md`
**Context pack:** Honor `M0-02` Android 10+ / iOS 15+ matrix and `A-004` (offline DRM downloads remain out of scope unless explicitly enabled via CR).
**Scope boundary:**
  - INCLUDED: `applications/flutter/mobile/**`
  - EXCLUDED: `applications/flutter/desktop/**`, `applications/backend/**`, `packages/**`, `.specs/**`, `design-evidence/**`
**Tests first:** Flutter widget/lifecycle tests covering background/resume playback state, accessibility large-text overflow/semantics, deep-link auth guard, and store restore failure/pending states.
**Verification target:** `dart analyze --fatal-infos` and `flutter test` pass cleanly inside `applications/flutter/mobile`.
**Done when:** `PLAT-MOBILE` acceptance checks pass and `.specs/state/completed/TASK-026.md` is merged.
**Budget:** Active effort `8â€“10h` (confidence: medium) Â· Elapsed `1.5â€“2d` Â· `max_iterations: 3` Â· `escalate_if: Android/iOS signing or store SDK credential gap`
**Review required:** yes   **Risk:** medium

### TASK-027: Harden Consumer Desktop windowing, keyboard matrix, codec fallback, and installer packaging (`PLAT-DESKTOP`)
**Slice:** S-004   **Lane:** flutter-desktop (Claude)   **Complexity:** L
**Governs:** CAP-006 Â· US-006 Â· US-008
**Objective:** Complete M2 `PLAT-DESKTOP` readiness in `applications/flutter/desktop/**`: resizable/multi-monitor DPI scaling & minimum window bounds, full keyboard-only navigation & player shortcut matrix with focus restoration, per-OS (Windows/macOS/Linux) codec & DRM capability fallback matrix (`SPK-002`), resume persistence across app restart, and desktop packaging/update metadata.
**Depends on:** TASK-020, TASK-022
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/user_flows.md`, `docs/platform-plans/client-desktop/EXECUTION_PLAN.md`, `implementation/frontend_guide.md`, `implementation/testing_strategy.md`, `execution/spikes.md`
**Context pack:** Honor `M0-02` Windows 10+ / macOS 12+ / Ubuntu 22.04+ LTS matrix and `SPK-002` clear HLS/DASH findings without leaking signed URLs (`DR-005`).
**Scope boundary:**
  - INCLUDED: `applications/flutter/desktop/**`
  - EXCLUDED: `applications/flutter/mobile/**`, `applications/backend/**`, `packages/**`, `.specs/**`, `design-evidence/**`
**Tests first:** Flutter Desktop widget/integration tests for keyboard-only traversal, window resize/scaling bounds, restart resume persistence, and unsupported-codec redaction.
**Verification target:** `dart analyze --fatal-infos` and `flutter test` pass cleanly inside `applications/flutter/desktop`.
**Done when:** `PLAT-DESKTOP` acceptance checks pass and `.specs/state/completed/TASK-027.md` is merged.
**Budget:** Active effort `8â€“10h` (confidence: medium) Â· Elapsed `1.5â€“2d` Â· `max_iterations: 3` Â· `escalate_if: Desktop signing/notarization or native codec dependency block`
**Review required:** yes   **Risk:** medium

### TASK-028: Implement Smart TV launch targets, 10-foot playback/DRM, and store packaging (`PLAT-TV`)
**Slice:** S-004   **Lane:** tv-clients (opencode)   **Complexity:** L
**Governs:** CAP-007 Â· US-008
**Objective:** Implement the Gate-approved M2 Smart TV launch targets (`Android TV / Google TV` and `LG webOS` per `ADR-009`, deferring Tizen, Fire TV, tvOS, and Roku) in `applications/tv/**` building on `SPK-001` (`applications/tv/SPK-001_FEASIBILITY_MATRIX.md`): 10-foot overscan-safe UI, full remote D-pad focus/back-restoration model, device activation/profile selection, backend-authorized HLS/DASH playback with DRM/sandbox adapter validation, and LG Content Store / Google Play TV packaging manifests.
**Depends on:** TASK-022, TASK-023
**Required capabilities:** frontend, testing
**Execution mode:** ai_assisted
**Spec refs:** `docs/platform-plans/client-tv/EXECUTION_PLAN.md`, `applications/tv/SPK-001_FEASIBILITY_MATRIX.md`, `contracts/ui_contracts.md`, `execution/spikes.md`, `state/decisions_log.md`
**Context pack:** `ADR-009` selects `Android TV / Google TV` and `LG webOS` for M2 using MediaMTX/sandbox streams while vendor DRM/store signing keys are provisioned; strictly keep target code isolated under `applications/tv/**`.
**Scope boundary:**
  - INCLUDED: `applications/tv/**`
  - EXCLUDED: `applications/backend/**`, `applications/web/**`, `applications/flutter/**`, `e2e/**`, `.specs/**`, `design-evidence/**`
**Tests first:** Remote-only D-pad navigation, focus restoration, expired-session recovery, and authorized stream contract tests for `Android TV / Google TV` and `LG webOS`.
**Verification target:** Target TV builds, remote navigation tests, and playback capability checks pass for `Android TV / Google TV` and `LG webOS`.
**Done when:** `Android TV / Google TV` and `LG webOS` pass `PLAT-TV` acceptance criteria and `.specs/state/completed/TASK-028.md` is merged.
**Budget:** Active effort `8â€“12h` (confidence: low) Â· Elapsed `2â€“3d` Â· `max_iterations: 3` Â· `escalate_if: vendor TV SDK or certified hardware unavailable`
**Review required:** yes   **Risk:** high

### TASK-029: Run M2 Cross-Platform Hardening E2E & Release-Readiness Suite (`S-004` demo)
**Slice:** S-004   **Lane:** e2e-tests (opencode)   **Complexity:** M
**Governs:** CAP-006 Â· CAP-007 Â· US-008
**Objective:** Expand `e2e/**` to verify M2 `S-004` end-to-end hardening across Admin Console (`TASK-024`), Consumer Web (`TASK-025`), Mobile (`TASK-026`), Desktop (`TASK-027`), and approved Smart TV targets (`TASK-028`), validating security headers, cross-tab sign-out, accessibility gates, and cross-client parity against live backend services.
**Depends on:** TASK-024, TASK-025, TASK-026, TASK-027, TASK-028
**Required capabilities:** testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/user_flows.md`, `implementation/testing_strategy.md`, `execution/milestones.md`, `domain/nfr.md`
**Context pack:** Extends live `e2e/tests/s003-mvp.spec.ts` baseline (`TASK-022`) without modifying application source packages.
**Scope boundary:**
  - INCLUDED: `e2e/**`
  - EXCLUDED: `applications/**`, `packages/**`, `.specs/**`, `design-evidence/**`
**Tests first:** Playwright + cross-platform M2 regression suite covering CSP/cross-tab logout, Admin governance/RBAC states, and `S-004` release-readiness checks.
**Verification target:** `pnpm --filter @tongdontv/e2e typecheck && pnpm --filter @tongdontv/e2e lint && pnpm --filter @tongdontv/e2e test` exits 0.
**Done when:** `S-004` M2 demo passes on `main` and `.specs/state/completed/TASK-029.md` is merged.
**Budget:** Active effort `5â€“7h` (confidence: medium) Â· Elapsed `1d` Â· `max_iterations: 3` Â· `escalate_if: cross-platform E2E flakiness`
**Review required:** yes   **Risk:** medium

---

## Slice S-004A â€” Admin Panel Operational Completion (`CR-006`)

### TASK-030: Update OpenAPI contracts for Admin Operational Endpoints (`CR-006`)
**Slice:** S-004A   **Lane:** backend-core (Antigravity)   **Complexity:** S
**Governs:** CAP-002 Â· CAP-003 Â· CAP-005 Â· US-003 Â· US-004 Â· US-005 Â· US-007
**Objective:** Update `packages/shared/api_contracts/openapi.json` to document existing `POST /api/v1/admin/titles/{id}/territories` and add schemas + path contracts for `GET /api/v1/admin/titles/summary`, `GET /api/v1/admin/jobs`, `POST /api/v1/admin/jobs/{id}/retry`, `GET /api/v1/admin/users/{id}`, `GET /api/v1/admin/users/{id}/billing`, `GET /api/v1/admin/commerce/summary`, and `GET /api/v1/admin/providers` matching `contracts/api_contracts.md` (`CR-006`).
**Depends on:** TASK-006, TASK-024
**Required capabilities:** backend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/api_contracts.md`, `contracts/database_schema.md`, `architecture/security_model.md`, `state/change_requests.md`
**Context pack:** Zero SQL schema changes (`CR-006`); preserve all existing OpenAPI operation IDs and response schemas.
**Scope boundary:**
  - INCLUDED: `packages/shared/api_contracts/**`
  - EXCLUDED: `applications/**`, `packages/react/**`, `packages/flutter/**`, `.specs/**`
**Tests first:** Validate OpenAPI JSON schema structure and presence of all 8 Admin paths (`territories`, `titles/summary`, `jobs`, `jobs/{id}/retry`, `users/{id}`, `users/{id}/billing`, `commerce/summary`, `providers`).
**Verification target:** OpenAPI JSON parses cleanly with valid path/schema refs and `pnpm --filter @tongdontv/api-contracts` (or node contract check) exits 0.
**Done when:** OpenAPI contract updated cleanly and `.specs/state/completed/TASK-030.md` is merged.
**Budget:** Active effort `1â€“2h` (confidence: high) Â· Elapsed `0.25d` Â· `max_iterations: 3` Â· `escalate_if: OpenAPI schema conflict`
**Review required:** yes   **Risk:** low

### TASK-031: Implement Backend Admin Operational Endpoints across Identity, Content, Media, and Commerce (`CR-006`)
**Slice:** S-004A   **Lane:** backend-domain (Antigravity)   **Complexity:** L
**Governs:** CAP-002 Â· CAP-003 Â· CAP-005 Â· US-003 Â· US-004 Â· US-005 Â· US-007 Â· DR-004 Â· DR-005
**Objective:** Implement module-isolated backend Admin operational endpoints in `applications/backend/api/src/modules/**`: `GET /api/v1/admin/providers` (masked secrets `DR-005`), `GET /api/v1/admin/users/:id` (user + profiles + devices), `GET /api/v1/admin/users/:id/billing` & `GET /api/v1/admin/commerce/summary`, `GET /api/v1/admin/jobs` & `POST /api/v1/admin/jobs/:id/retry` (safe retry with `DR-004` audit), and `GET /api/v1/admin/titles/summary`.
**Depends on:** TASK-030, TASK-008, TASK-014, TASK-015, TASK-016
**Required capabilities:** backend, database, security, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/api_contracts.md`, `contracts/database_schema.md`, `architecture/module_map.md`, `architecture/security_model.md`, `implementation/backend_guide.md`, `implementation/testing_strategy.md`
**Context pack:** Honor `module_map.md` zero cross-module repository imports; enforce MFA + role RBAC (`401`/`403`) + audit logging (`DR-004`) + secret masking (`DR-005`).
**Scope boundary:**
  - INCLUDED: `applications/backend/api/src/modules/**`
  - EXCLUDED: `applications/web/**`, `applications/flutter/**`, `packages/**`, `.specs/**`
**Tests first:** Failing-first module unit tests and live PostgreSQL/Redis integration tests covering allow/deny (`403`), `404`, job retry idempotency/audit, and `DR-005` secret masking on `GET /admin/providers`.
**Verification target:** `pnpm --filter @tongdontv/api typecheck && pnpm --filter @tongdontv/api lint && pnpm --filter @tongdontv/api build && pnpm --filter @tongdontv/api test && pnpm --filter @tongdontv/api test:integration` exits 0.
**Done when:** All backend Admin endpoints pass unit + PG/Redis integration suites and `.specs/state/completed/TASK-031.md` is merged.
**Budget:** Active effort `5â€“7h` (confidence: high) Â· Elapsed `1d` Â· `max_iterations: 3` Â· `escalate_if: module boundary conflict`
**Review required:** yes   **Risk:** medium

### TASK-032: Extend React Shared Models and Typed API Client for Admin Operations (`CR-006`)
**Slice:** S-004A   **Lane:** web-consumer (Antigravity)   **Complexity:** S
**Governs:** CAP-002 Â· CAP-003 Â· CAP-005 Â· CAP-006 Â· US-003 Â· US-004 Â· US-005 Â· US-007
**Objective:** Update `packages/react/shared_models/**` and `packages/react/api_client/**` with DTOs and `TongdonApiClient` methods for `adminListTitles` (`TitleDetailDto`), `adminUpdateTitle`, `adminUpsertTerritoryRight`, `adminGetTitleSummary`, `adminListMediaJobs`, `adminRetryMediaJob`, `adminGetUserDetail`, `adminGetUserBilling`, `adminGetCommerceSummary`, and `adminListProviders`.
**Depends on:** TASK-030, TASK-009
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/api_contracts.md`, `packages/shared/api_contracts/openapi.json`, `implementation/frontend_guide.md`, `architecture/module_map.md`
**Context pack:** Preserve backward compatibility for all existing Consumer Web & Admin Console client calls.
**Scope boundary:**
  - INCLUDED: `packages/react/shared_models/**`, `packages/react/api_client/**`
  - EXCLUDED: `applications/**`, `packages/flutter/**`, `.specs/**`
**Tests first:** Vitest unit tests in `packages/react/api_client/src/client.test.ts` verifying request paths, payloads, and `409`/`403` error propagation for the new Admin methods.
**Verification target:** `pnpm --filter @tongdontv/react-shared-models build && pnpm --filter @tongdontv/react-api-client typecheck && pnpm --filter @tongdontv/react-api-client lint && pnpm --filter @tongdontv/react-api-client build && pnpm --filter @tongdontv/react-api-client test` exits 0.
**Done when:** Shared React models/client pass all checks and `.specs/state/completed/TASK-032.md` is merged.
**Budget:** Active effort `2â€“3h` (confidence: high) Â· Elapsed `0.5d` Â· `max_iterations: 3` Â· `escalate_if: DTO mismatch with OpenAPI`
**Review required:** yes   **Risk:** low

### TASK-033: Wire Full Admin Panel Workflows (Content Edit, Territories, Multi-Kind Assets, Media Queue, Customer Detail, RBAC Edit, Live Providers & Summary) (`CR-006`)
**Slice:** S-004A   **Lane:** web-admin (Antigravity)   **Complexity:** L
**Governs:** CAP-002 Â· CAP-003 Â· CAP-005 Â· CAP-006 Â· US-003 Â· US-004 Â· US-005 Â· US-007 Â· US-008
**Objective:** Complete operational Admin Panel UX in `applications/web/admin/**`: live Dashboard summary cards (`/dashboard`), Title metadata editing with optimistic lock `409` handling, multi-kind asset upload selector, per-title Territory Rights editor, and Approve/Schedule/Archive transitions (`/content`), Media Processing Queue & safe Retry page (`/jobs`), live Customer Profiles/Devices/Subscriptions/Entitlements/Transactions inspection + refund prefill (`/finance`), RBAC role permission editor (`/settings/rbac`), and live database-backed Provider list/secret rotation (`/settings/providers`).
**Depends on:** TASK-024, TASK-031, TASK-032
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/api_contracts.md`, `docs/platform-plans/admin-panel/EXECUTION_PLAN.md`, `implementation/frontend_guide.md`, `domain/nfr.md`
**Context pack:** Maintain 0 `axe-core` violations (`NFR-A11Y-001`), responsive desktop/tablet layout, `DR-005` secret masking, and full compatibility with existing `S-002`/`M2` Admin tests.
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`
  - EXCLUDED: `applications/web/frontend/**`, `applications/backend/**`, `packages/**`, `.specs/**`, `design-evidence/**`
**Tests first:** Failing-first Vitest + `axe-core` and Playwright specs covering Title edit/`409` conflict, territory rights upsert, multi-kind asset upload, `/jobs` retry, customer detail + refund prefill, RBAC `PATCH` edit, `/settings/providers` live fetch, and `/dashboard` summary metrics.
**Verification target:** `pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint && pnpm --filter @tongdontv/admin build && pnpm --filter @tongdontv/admin test && pnpm --filter @tongdontv/admin test:e2e` exits 0.
**Done when:** All Admin Panel workflows pass unit, `axe-core`, and Playwright E2E checks and `.specs/state/completed/TASK-033.md` is merged.
**Budget:** Active effort `6â€“8h` (confidence: high) Â· Elapsed `1d` Â· `max_iterations: 3` Â· `escalate_if: Next.js build or a11y failure`
**Review required:** yes   **Risk:** medium

### TASK-034: Run Live Stack Admin Panel E2E Verification against Docker PostgreSQL, Redis, and Fastify API (`CR-006`)
**Slice:** S-004A   **Lane:** e2e-tests (Antigravity)   **Complexity:** M
**Governs:** CAP-002 Â· CAP-003 Â· CAP-005 Â· CAP-006 Â· US-003 Â· US-004 Â· US-005 Â· US-007 Â· US-008
**Objective:** Build and run a zero-mock Playwright browser E2E suite (`e2e/tests/admin-live.spec.ts` + helper updates in `e2e/tests/helpers/live-stack.ts`) booting real PostgreSQL + Redis + Fastify API + Next.js Admin Console (`:3101`) to verify MFA sign-in, Dashboard summaries, Content Title create/edit/territory/asset/publish, `/jobs` retry, Experience rails, Finance customer detail & audited refund, RBAC role edit, Providers masked list/update, and Audit Logs with zero console/page errors.
**Depends on:** TASK-022, TASK-033
**Required capabilities:** testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/api_contracts.md`, `implementation/testing_strategy.md`, `docs/platform-plans/admin-panel/EXECUTION_PLAN.md`, `domain/nfr.md`
**Context pack:** Reuses `e2e/tests/helpers/live-stack.ts` PostgreSQL/Redis ephemeral DB harness without modifying `applications/**`.
**Scope boundary:**
  - INCLUDED: `e2e/tests/admin-live.spec.ts`, `e2e/tests/helpers/live-stack.ts`
  - EXCLUDED: `applications/**`, `packages/**`, `.specs/**`, `design-evidence/**`
**Tests first:** Failing-first `e2e/tests/admin-live.spec.ts` targeting live `:3101` Admin Console + `:4000` Fastify API.
**Verification target:** `pnpm --filter @tongdontv/e2e typecheck && pnpm --filter @tongdontv/e2e lint && pnpm --filter @tongdontv/e2e test` exits 0 against live Docker PG/Redis.
**Done when:** Live Admin E2E passes 100% with 0 console/runtime errors and `.specs/state/completed/TASK-034.md` is merged.
**Budget:** Active effort `3â€“5h` (confidence: high) Â· Elapsed `0.5d` Â· `max_iterations: 3` Â· `escalate_if: live API/DB startup or auth flow failure`
**Review required:** yes   **Risk:** low

---

### TASK-035: Author Forward Migration & OpenAPI Contracts for Admin Modules 14, 1 & 2 (`CR-007`)
**Slice:** S-004B   **Lane:** backend-core (Antigravity)   **Complexity:** M
**Governs:** CAP-002 Â· CAP-003 Â· CAP-004 Â· CAP-005 Â· CAP-006 Â· US-003 Â· US-004 Â· US-005 Â· US-007 Â· US-008
**Objective:** Add forward Drizzle migration `applications/backend/api/migrations/20261213110000_admin_modules_14_1_2.sql` (+ `.down.sql` and `_journal.json`) for `security_policies` and `titles` metadata extensions (`genres`, `cast_crew`, `related_title_ids`), update `applications/backend/api/src/db/migrations.integration.test.ts` to apply and roll back all journal migrations cleanly, and extend `packages/shared/api_contracts/openapi.json` & `openapi.test.mjs` with `/api/v1/admin/admins*`, `/api/v1/admin/security/policy`, `/api/v1/admin/analytics/{business,streaming}`, extended `Title` fields (`audio` type, `parentTitleId`, `genres`, `castCrew`, `relatedTitleIds`), `/api/v1/admin/collections*`, and `/api/v1/admin/titles/:id/assets`.
**Depends on:** TASK-030
**Required capabilities:** database, architecture, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/database_schema.md`, `contracts/api_contracts.md`, `packages/shared/api_contracts/openapi.json`
**Context pack:** Keep `20261212040000_baseline.sql` immutable; forward migration must roll back cleanly via `rollback.ts`.
**Scope boundary:**
  - INCLUDED: `applications/backend/api/migrations/**`, `applications/backend/api/src/db/**`, `packages/shared/api_contracts/**`
  - EXCLUDED: `applications/backend/api/src/modules/**`, `applications/web/**`, `applications/flutter/**`, `.specs/**`
**Tests first:** Failing-first checks in `packages/shared/api_contracts/openapi.test.mjs`, `applications/backend/api/src/db/openapi.test.ts`, and `applications/backend/api/src/db/migrations.integration.test.ts`.
**Verification target:** `node --test packages/shared/api_contracts/openapi.test.mjs && pnpm --filter @tongdontv/api test src/db/openapi.test.ts` and forward/rollback PG integration exit 0.
**Done when:** Migration & OpenAPI tests pass cleanly and `.specs/state/completed/TASK-035.md` is merged.
**Budget:** Active effort `2â€“3h` (confidence: high) Â· Elapsed `0.5d` Â· `max_iterations: 3` Â· `escalate_if: Drizzle rollback conflict`
**Review required:** yes   **Risk:** low

### TASK-036: Implement Backend Admin Endpoints for Modules 14, 1 & 2 (`CR-007`)
**Slice:** S-004B   **Lane:** backend-domain (Antigravity)   **Complexity:** L
**Governs:** CAP-002 Â· CAP-003 Â· CAP-004 Â· CAP-005 Â· US-003 Â· US-004 Â· US-005 Â· US-007 Â· DR-004 Â· DR-005
**Objective:** Implement module-isolated backend endpoints across `applications/backend/api/src/modules/**`: Identity (`/admin/admins*`, `/admin/admins/:id/reset-mfa`, `/admin/security/policy`), Commerce (`GET /admin/analytics/business`), Playback (`GET /admin/analytics/streaming`), Content (extended title types/hierarchy/`genres`/`castCrew`/`relatedTitleIds` + `/admin/collections*`), and Media (`GET /admin/titles/:id/assets`). Update `identity.integration.test.ts` and `admin-ops.integration.test.ts` to run `migrate()` across all Drizzle migrations.
**Depends on:** TASK-035, TASK-031
**Required capabilities:** backend, database, security, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/api_contracts.md`, `contracts/database_schema.md`, `architecture/module_map.md`, `architecture/security_model.md`
**Context pack:** Enforce `module_map.md` zero cross-module repository imports, self-lockout/self-demotion protection (`409`), `DR-004` audit events, and `DR-005` secret redaction.
**Scope boundary:**
  - INCLUDED: `applications/backend/api/src/modules/**`
  - EXCLUDED: `applications/web/**`, `applications/flutter/**`, `packages/**`, `applications/backend/api/migrations/**`, `.specs/**`
**Tests first:** Failing-first unit & PG16/Redis7 integration suites covering allow/deny (`403`), self-demotion guard, security policy persistence, business/streaming analytics aggregations, collections CRUD, and title assets list.
**Verification target:** `pnpm --filter @tongdontv/api typecheck && pnpm --filter @tongdontv/api lint && pnpm --filter @tongdontv/api build && pnpm --filter @tongdontv/api test` + integration tests exit 0.
**Done when:** All backend unit & PG/Redis integration tests pass and `.specs/state/completed/TASK-036.md` is merged.
**Budget:** Active effort `6â€“8h` (confidence: high) Â· Elapsed `1d` Â· `max_iterations: 3` Â· `escalate_if: module boundary violation`
**Review required:** yes   **Risk:** medium

### TASK-037: Extend React Shared Models & API Client for Admin Modules 14, 1 & 2 (`CR-007`)
**Slice:** S-004B   **Lane:** web-consumer (Antigravity)   **Complexity:** M
**Governs:** CAP-002 Â· CAP-003 Â· CAP-004 Â· CAP-005 Â· CAP-006 Â· US-003 Â· US-004 Â· US-005 Â· US-007 Â· US-008
**Objective:** Extend `packages/react/shared_models/**` and `packages/react/api_client/**` with DTOs and typed methods for Admin Users (`adminListAdmins`, `adminCreateAdmin`, `adminUpdateAdmin`, `adminResetAdminMfa`), Security Policies (`adminGetSecurityPolicy`, `adminUpdateSecurityPolicy`), Business & Streaming Analytics (`adminGetBusinessAnalytics`, `adminGetStreamingAnalytics`), Extended Titles, Collections (`adminListCollections`, `adminCreateCollection`, `adminUpdateCollection`, `adminDeleteCollection`), and Title Assets (`adminListTitleAssets`).
**Depends on:** TASK-035, TASK-032
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/api_contracts.md`, `packages/shared/api_contracts/openapi.json`, `implementation/frontend_guide.md`
**Context pack:** Preserve full backward compatibility with all Consumer Web & Admin Console callers.
**Scope boundary:**
  - INCLUDED: `packages/react/shared_models/**`, `packages/react/api_client/**`
  - EXCLUDED: `applications/**`, `packages/flutter/**`, `.specs/**`
**Tests first:** Failing-first Vitest specs in `packages/react/api_client/src/client.test.ts` validating paths, payloads, and error handling.
**Verification target:** `pnpm --filter @tongdontv/react-shared-models build && pnpm --filter @tongdontv/react-api-client typecheck && pnpm --filter @tongdontv/react-api-client lint && pnpm --filter @tongdontv/react-api-client build && pnpm --filter @tongdontv/react-api-client test` exits 0.
**Done when:** Shared React SDK passes build, lint, typecheck, and Vitest and `.specs/state/completed/TASK-037.md` is merged.
**Budget:** Active effort `2â€“3h` (confidence: high) Â· Elapsed `0.5d` Â· `max_iterations: 3` Â· `escalate_if: DTO mismatch`
**Review required:** yes   **Risk:** low

### TASK-038: Build Admin UI Module 14 â€” Admin Users & Security/Access Policies (`CR-007`)
**Slice:** S-004B   **Lane:** web-admin (Antigravity)   **Complexity:** M
**Governs:** CAP-002 Â· US-003 Â· DR-004 Â· DR-005
**Objective:** Implement Admin Module 14 completion in `applications/web/admin/**`: `/settings/admins` (list operators, create/invite operator with one-time TOTP setup secret banner, update roles/status, reset MFA & revoke active sessions, self-guard feedback) and `/settings/security` (recent denied/failure security events, active sessions summary, tenant access/lockout/MFA/IP-allowlist policy form), plus `admin-shell.tsx` navigation & `/dashboard` shortcuts.
**Depends on:** TASK-033, TASK-036, TASK-037
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/api_contracts.md`, `docs/platform-plans/admin-panel/EXECUTION_PLAN.md`, `domain/nfr.md`
**Context pack:** Maintain `super_admin` `403` guards, `DR-005` secret hygiene, 0 `axe-core` violations, and backward compatibility with all existing Admin suites.
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`
  - EXCLUDED: `applications/web/frontend/**`, `applications/backend/**`, `packages/**`, `.specs/**`
**Tests first:** Failing-first Vitest (`axe-core`) and Playwright Chromium tests for `/settings/admins` & `/settings/security`.
**Verification target:** `pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint && pnpm --filter @tongdontv/admin build && pnpm --filter @tongdontv/admin test && pnpm --filter @tongdontv/admin test:e2e` exits 0.
**Done when:** Module 14 Admin UI passes all checks and `.specs/state/completed/TASK-038.md` is merged.
**Budget:** Active effort `4â€“5h` (confidence: high) Â· Elapsed `0.5d` Â· `max_iterations: 3` Â· `escalate_if: a11y or Next.js build error`
**Review required:** yes   **Risk:** low

### TASK-039: Build Admin UI Module 1 â€” Dashboard Business & Streaming Analytics (`CR-007`)
**Slice:** S-004B   **Lane:** web-admin (Antigravity)   **Complexity:** M
**Governs:** CAP-004 Â· CAP-005 Â· CAP-006 Â· US-003 Â· US-007 Â· US-008
**Objective:** Implement Admin Module 1 completion in `applications/web/admin/**`: upgrade `/dashboard` with interactive date range selector (`7d` / `30d` / `90d`), **Business Analytics** panel (Revenue, Refunds, Active/Trialing/Canceled Subscriptions, Plan breakdown, Revenue trend, and Finance CSV export), and **Streaming Analytics** panel (Active Streams, Total Sessions, Completed Watches, Avg Position, Platform Breakdown `web`/`mobile`/`desktop`/`tv`, and Top Streamed Titles), strictly preserving role-based visibility and existing `/dashboard` tests.
**Depends on:** TASK-038
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/api_contracts.md`, `docs/platform-plans/admin-panel/EXECUTION_PLAN.md`, `domain/nfr.md`
**Context pack:** Strict sequential order (`TASK-038` Module 14 -> `TASK-039` Module 1); maintain 0 `axe-core` violations and existing `/dashboard` test stability.
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`
  - EXCLUDED: `applications/web/frontend/**`, `applications/backend/**`, `packages/**`, `.specs/**`
**Tests first:** Failing-first Vitest (`axe-core`) and Playwright Chromium specs covering date-range toggle, Business Analytics, Streaming Analytics, and CSV export.
**Verification target:** `pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint && pnpm --filter @tongdontv/admin build && pnpm --filter @tongdontv/admin test && pnpm --filter @tongdontv/admin test:e2e` exits 0.
**Done when:** Module 1 Dashboard Analytics passes all checks and `.specs/state/completed/TASK-039.md` is merged.
**Budget:** Active effort `3â€“5h` (confidence: high) Â· Elapsed `0.5d` Â· `max_iterations: 3` Â· `escalate_if: mock call count conflict with legacy dashboard tests`
**Review required:** yes   **Risk:** low

### TASK-040: Build Admin UI Module 2 â€” Content Studio Hierarchy, Collections, Cast/Genres & Assets Manager (`CR-007`)
**Slice:** S-004B   **Lane:** web-admin (Antigravity)   **Complexity:** L
**Governs:** CAP-003 Â· US-004 Â· US-005
**Objective:** Implement Admin Module 2 completion in `applications/web/admin/**` (`/content`): type & parent hierarchy selector (`movie`, `series`, `season`, `episode`, `short`, `trailer`, `audio` + `parentTitleId`), Genres/Categories, Cast & Crew, and Related Titles inputs across create & edit forms, per-title **Media Assets Manager** panel (`GET /admin/titles/:id/assets` listing kind/status/duration/storageKey + upload progress state), and **Categories & Collections** CRUD manager (`/admin/collections` supporting create, edit, title assignment, and delete).
**Depends on:** TASK-039
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/api_contracts.md`, `docs/platform-plans/admin-panel/EXECUTION_PLAN.md`, `domain/nfr.md`
**Context pack:** Strict sequential order (`TASK-039` Module 1 -> `TASK-040` Module 2); preserve all existing `S-002`/`M2`/`CR-006` Content Studio tests and 0 `axe-core` violations.
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`
  - EXCLUDED: `applications/web/frontend/**`, `applications/backend/**`, `packages/**`, `.specs/**`
**Tests first:** Failing-first Vitest (`axe-core`) and Playwright Chromium specs for Series/Episode hierarchy, Genres/Cast/Related edit, Assets Manager load, and Collections CRUD.
**Verification target:** `pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint && pnpm --filter @tongdontv/admin build && pnpm --filter @tongdontv/admin test && pnpm --filter @tongdontv/admin test:e2e` exits 0.
**Done when:** Module 2 Content Studio passes all checks and `.specs/state/completed/TASK-040.md` is merged.
**Budget:** Active effort `5â€“7h` (confidence: high) Â· Elapsed `1d` Â· `max_iterations: 3` Â· `escalate_if: Content Studio regression or a11y error`
**Review required:** yes   **Risk:** medium

### TASK-041: Live Stack Admin E2E Verification for Modules 14, 1 & 2 (`CR-007`)
**Slice:** S-004B   **Lane:** e2e-tests (Antigravity)   **Complexity:** M
**Governs:** CAP-002 Â· CAP-003 Â· CAP-004 Â· CAP-005 Â· CAP-006 Â· US-003 Â· US-004 Â· US-005 Â· US-007 Â· US-008
**Objective:** Update `e2e/tests/helpers/live-stack.ts` to run full Drizzle migrations (`migrate()`) + seed playback sessions/collections/security baselines, and expand `e2e/tests/admin-live.spec.ts` to verify Modules **14 â†’ 1 â†’ 2** end-to-end against live PG16 + Redis 7 + Fastify API + Next.js Admin (`:3101`) with zero console or page errors.
**Depends on:** TASK-034, TASK-040
**Required capabilities:** testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/api_contracts.md`, `implementation/testing_strategy.md`
**Context pack:** Zero mocks against real PG16/Redis7; keep `s003-mvp.spec.ts` passing cleanly alongside Admin E2E.
**Scope boundary:**
  - INCLUDED: `e2e/tests/admin-live.spec.ts`, `e2e/tests/helpers/live-stack.ts`
  - EXCLUDED: `applications/**`, `packages/**`, `.specs/**`
**Tests first:** Failing-first live E2E assertions in `e2e/tests/admin-live.spec.ts` for `/settings/admins`, `/settings/security`, `/dashboard` Business/Streaming Analytics, and `/content` hierarchy/collections/assets.
**Verification target:** `pnpm --filter @tongdontv/e2e typecheck && pnpm --filter @tongdontv/e2e lint && pnpm --filter @tongdontv/e2e test` exits 0 against live Docker PG/Redis.
**Done when:** Full live E2E suite passes with 0 errors and `.specs/state/completed/TASK-041.md` is merged.
**Budget:** Active effort `3â€“4h` (confidence: high) Â· Elapsed `0.5d` Â· `max_iterations: 3` Â· `escalate_if: live DB/API assertion failure`
**Review required:** yes   **Risk:** low

### TASK-042: Build Admin Console 3-Level Workspace Shell (Dock, Sidebar, Sub-Sidebar, Header) & Visual Redesign (`CR-009`)
**Slice:** S-004C   **Lane:** web-admin (Antigravity)   **Complexity:** L
**Governs:** CAP-002 Â· CAP-003 Â· CAP-005 Â· CAP-006 Â· US-003 Â· US-004 Â· US-005 Â· US-007 Â· US-008
**Objective:** Implement the 3-level Admin Console navigation model and visual redesign in `applications/web/admin/**`: (1) middle-bottom rounded **Dock** for Level 1 modules (icon-only inactive, circular hover highlight, icon + label active), (2) full-height full-rounded collapsible left **Sidebar** for Level 2 items whose **Logo acts as collapse/expand toggle** (icon when collapsed, logo + name when expanded), (3) rounded **Sub-Sidebar** for Level 3 items with a **close (`Ã—`) button** (+ header reopen toggle) synced with route sub-sections/tabs, (4) rounded top **Header** starting strictly after the Sidebar (breadcrumbs, contextual action buttons, quick-jump modal, notifications bell popover, operator profile/MFA/sign-out menu), `/roadmap` view for planned modules, and polished dark workspace theme & responsive layout across existing Admin routes.
**Depends on:** TASK-041
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/design_system.md`, `contracts/ui_contracts.md`, `docs/TONGDONTV_MASTER_PLAN.md`, `domain/nfr.md`
**Context pack:** Preserve all existing Admin functionality (`14 -> 1 -> 2` + `CR-006` + `M2` hardening), bookmarkable URL filters, RBAC checks, and 0 `axe-core` violations.
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`
  - EXCLUDED: `applications/web/frontend/**`, `applications/backend/**`, `packages/**`, `e2e/**`, `.specs/**`
**Tests first:** Failing-first Vitest (`axe-core`) and Playwright Chromium specs covering Dock L1 switching (icon vs icon+label active), Sidebar L2 logo collapse toggle, Sub-Sidebar L3 close/reopen, Header breadcrumb/notifications/profile starting after Sidebar, and `/roadmap`.
**Verification target:** `pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint && pnpm --filter @tongdontv/admin build && pnpm --filter @tongdontv/admin test && pnpm --filter @tongdontv/admin test:e2e` exits 0.
**Done when:** All Admin unit, accessibility, build, and Playwright tests pass cleanly and `.specs/state/completed/TASK-042.md` is merged.
**Budget:** Active effort `5â€“7h` (confidence: high) Â· Elapsed `0.5d` Â· `max_iterations: 3` Â· `escalate_if: accessibility or layout regression across routes`
**Review required:** yes   **Risk:** low

### TASK-043: Update Live Stack Admin E2E for 3-Level Dock/Sidebar/Sub-Sidebar Navigation (`CR-009`)
**Slice:** S-004C   **Lane:** e2e-tests (Antigravity)   **Complexity:** S
**Governs:** CAP-002 Â· CAP-003 Â· CAP-005 Â· CAP-006 Â· US-003 Â· US-004 Â· US-005 Â· US-007 Â· US-008
**Objective:** Update `e2e/tests/admin-live.spec.ts` to verify navigating Modules **14 â†’ 1 â†’ 2** and core `CR-006` routes through the new 3-level **Dock (L1) â†’ Sidebar (L2) â†’ Sub-Sidebar (L3) + Header** workspace shell against live Docker PG16/Redis7, Fastify API, and Next.js Admin (`:3101`) with zero console/page errors.
**Depends on:** TASK-042
**Required capabilities:** testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/design_system.md`, `contracts/ui_contracts.md`, `implementation/testing_strategy.md`
**Context pack:** Keep `s003-mvp.spec.ts` passing unchanged alongside `admin-live.spec.ts`.
**Scope boundary:**
  - INCLUDED: `e2e/tests/admin-live.spec.ts`
  - EXCLUDED: `applications/**`, `packages/**`, `.specs/**`
**Tests first:** Run live E2E before/after updating `e2e/tests/admin-live.spec.ts` selectors for Dock + Sidebar navigation.
**Verification target:** `pnpm --filter @tongdontv/e2e typecheck && pnpm --filter @tongdontv/e2e lint && pnpm --filter @tongdontv/e2e test` exits 0 against live Docker PG/Redis.
**Done when:** Full live E2E suite passes with 0 errors and `.specs/state/completed/TASK-043.md` is merged.
**Budget:** Active effort `1â€“2h` (confidence: high) Â· Elapsed `0.25d` Â· `max_iterations: 3` Â· `escalate_if: live E2E selector mismatch`
**Review required:** yes   **Risk:** low

### TASK-044: Sync Shared Design Tokens & React/Flutter Design Systems to Updated `design_system.md` Schema (`CR-010`)
**Slice:** S-004C   **Lane:** platform (Antigravity)   **Complexity:** M
**Governs:** CAP-001 Â· CAP-006 Â· US-001 Â· US-008 Â· DR-006
**Objective:** Update `packages/shared/design_tokens` (`src/tokens.mjs`, `scripts/build.mjs`, `test/design-tokens.test.mjs`, generated `dist/*`), `packages/react/design_system` (`src/styles.css`, `src/primitives.tsx`, `src/design-system.test.tsx`), and `packages/flutter/design_system` (`lib/src/tokens.dart`, `lib/src/theme.dart`, `test/design_system_test.dart`) to expose the clean-room `CR-010` Midnight Cockpit / Coral Pulse palette (`#040506` canvas, `#07080a` ink card, `#111214` obsidian recessed, `#1b1c1e` graphite badge, `#452324` ember hush, `#363739` edge border, `#e6e6e6`/`#454647` Mist/Iron neutral CTA, `#ff6363` coral pulse, `#56c2ff` info blue, `#59d499` success green), Inter + GeistMono type scale, 8px spacing scale, named radii, and `--shadow-subtle-3` / `--shadow-subtle-2` / `blur(48px)` tokens while enforcing `DR-006` clean-room IP isolation and `NFR-A11Y-001` WCAG 2.2 AA (`>= 4.5:1`) contrast across all text/surface pairs.
**Depends on:** TASK-007, TASK-009, TASK-011, TASK-041
**Required capabilities:** frontend, flutter, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/design_system.md`, `domain/nfr.md`, `domain/domain_rules.md`, `implementation/frontend_guide.md`
**Context pack:** Enforce `DR-006` (zero third-party brand names, logos, or extraction metadata in `design-evidence/design-schema/`), retain backward-compatible legacy `--td-*` / `TongdonDesignTokens` aliases where needed by existing M1 apps until `TASK-025`â€“`TASK-029` resume, and keep `#6a6b6c` (`smoke`) restricted to large/decorative metadata while mapping AA-safe muted text to `#9c9c9d` (`ash`) or `#8c8d8e`.
**Scope boundary:**
  - INCLUDED: `packages/shared/design_tokens/**`, `packages/react/design_system/**`, `packages/flutter/design_system/**`
  - EXCLUDED: `applications/**`, `packages/shared/api_contracts/**`, `packages/react/api_client/**`, `packages/react/shared_models/**`, `packages/flutter/networking/**`, `packages/flutter/playback/**`, `e2e/**`, `.specs/**`, `design-evidence/**`
**Tests first:** Failing-first assertions in `packages/shared/design_tokens/test/design-tokens.test.mjs`, `packages/react/design_system/src/design-system.test.tsx`, and `packages/flutter/design_system/test/design_system_test.dart` verifying the new canonical token values, WCAG 2.2 AA contrast (`>= 4.5:1`), zero `axe-core` violations, and `DR-006` clean-room checks.
**Verification target:** `pnpm --filter @tongdontv/design-tokens build && pnpm --filter @tongdontv/design-tokens typecheck && pnpm --filter @tongdontv/design-tokens lint && pnpm --filter @tongdontv/design-tokens test && pnpm --filter @tongdontv/react-design-system build && pnpm --filter @tongdontv/react-design-system typecheck && pnpm --filter @tongdontv/react-design-system lint && pnpm --filter @tongdontv/react-design-system test` (plus `flutter analyze && flutter test` in `packages/flutter/design_system`) exits 0.
**Done when:** All token generation, WCAG contrast, React `axe-core`, and Flutter design system tests pass cleanly and `.specs/state/completed/TASK-044.md` is merged.
**Budget:** Active effort `3â€“5h` (confidence: high) Â· Elapsed `0.5d` Â· `max_iterations: 3` Â· `escalate_if: contrast or downstream M1 app compilation failure`
**Review required:** yes   **Risk:** low

### TASK-045: Apply `CR-010` Midnight Cockpit Design Schema to Admin Console (`CR-011`)
**Slice:** S-004C   **Lane:** web-admin (Antigravity)   **Complexity:** M
**Governs:** CAP-001 Â· CAP-002 Â· CAP-003 Â· CAP-005 Â· CAP-006 Â· US-003 Â· US-004 Â· US-005 Â· US-007 Â· US-008 Â· DR-006
**Objective:** Update `applications/web/admin/src/app/globals.css` and `applications/web/admin/src/components/admin-icons.tsx` to consume the canonical `CR-010` Midnight Cockpit / Coral Pulse tokens from `@tongdontv/design-tokens/css` and `@tongdontv/react-design-system` (`#040506` void-black canvas, `#07080a` ink panels, `#111214` obsidian recessed wells, `#1b1c1e` graphite badges, `#363739` hairline borders, `#e6e6e6`/`#454647` Mist/Iron neutral primary actions, `#ff6363` coral-pulse rationed brand mark/active accent, `#56c2ff` info, `#59d499` success, `--shadow-subtle-3` key-shadow inset elevation, `blur(48px)` glass dock, `Inter` + `GeistMono` typography) while preserving all `CR-009` 3-level Dock/Sidebar/Sub-Sidebar/Header geometry, `0` `axe-core` violations (`NFR-A11Y-001`), and existing Playwright selectors.
**Depends on:** TASK-042, TASK-044
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/design_system.md`, `contracts/ui_contracts.md`, `domain/nfr.md`, `implementation/frontend_guide.md`
**Context pack:** Preserve `CR-009` twin full-height Sidebar/Sub-Sidebar geometry and non-overlapping Dock placement (`admin-cr009-shell.spec.ts`), `DR-006` clean-room isolation, and `NFR-A11Y-001` WCAG 2.2 AA contrast.
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`
  - EXCLUDED: `applications/web/frontend/**`, `applications/backend/**`, `packages/**`, `e2e/**`, `.specs/**`, `design-evidence/**`
**Tests first:** Failing-first Vitest assertions in `applications/web/admin/tests/admin-cr010-theme.test.tsx` verifying `globals.css` binds to `@tongdontv/design-tokens/css` `CR-010` variables (`--color-void-black`, `--color-ink`, `--color-obsidian`, `--color-edge-border`, `--color-mist`, `--color-coral-pulse`, `--shadow-subtle-3`, `blur(48px)`, `--font-inter`, `--font-geistmono`) without legacy `#0a0e16`/`#63d3c1` overrides, and `AdminBrandMark` renders `#ff6363`.
**Verification target:** `pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint && pnpm --filter @tongdontv/admin build && pnpm --filter @tongdontv/admin test && pnpm --filter @tongdontv/admin test:e2e` exits 0.
**Done when:** All Admin unit, accessibility, build, and Playwright specs pass cleanly and `.specs/state/completed/TASK-045.md` is merged.
**Budget:** Active effort `1.5â€“2.5h` (confidence: high) Â· Elapsed `0.25d` Â· `max_iterations: 3` Â· `escalate_if: accessibility contrast or CR-009 geometry regression`
**Review required:** yes   **Risk:** low

### TASK-046: Redesign Admin Dashboard & Content Studio with StreamIt-Inspired OTT Layout & `CR-010` Design Schema Primitives (`CR-012`)
**Slice:** S-004C   **Lane:** web-admin (Antigravity)   **Complexity:** L
**Governs:** CAP-001 Â· CAP-002 Â· CAP-003 Â· CAP-005 Â· CAP-006 Â· US-003 Â· US-004 Â· US-005 Â· US-007 Â· US-008 Â· DR-006
**Objective:** Preserve the `CR-009` 3-level Navigation Shell (`Dock`, `Sidebar`, `Sub-Sidebar`, `Header`) and upgrade `applications/web/admin` pages (`/dashboard`, `/content`, shared `src/components/admin-charts.tsx` & `globals.css`) to visibly implement the `CR-010` design schema (`Card` key-shadow `#07080a` panels, `CircularIconContainer`, `BadgeTag`, `FooterMetaStrip`, `Mist`/`Iron` primary CTAs, rationed `Coral Pulse` `#ff6363` accents, `GeistMono` uppercase eyebrows, and `Inter` `400`-weight large numerals with `tabular-nums`) combined with the approved StreamIt OTT layout takeaways: (1) `/dashboard` hero banner + equal-height 8-col KPI sparkline grid + 4-col AA-safe multi-hue breakdown donut card, Business & Streaming SVG trend/bar charts, and zero-overflow summary table; (2) `/content` Content Studio action/filter toolbar + structured media catalog rows (artwork tile + title/genres/meta stack + status `BadgeTag` + grouped workflow/asset/territory actions) without horizontal overflow at `1280px`.
**Depends on:** TASK-045
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/design_system.md`, `contracts/ui_contracts.md`, `domain/nfr.md`, `implementation/frontend_guide.md`
**Context pack:** Enforce `DR-006` clean-room IP (zero copied StreamIt HTML/CSS/assets), `NFR-A11Y-001` (`0` `axe-core` violations and `>= 4.5:1` contrast), and preserve all existing `CR-006`/`CR-007`/`CR-009` test labels and live E2E selectors (`e2e/tests/admin-live.spec.ts`).
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`
  - EXCLUDED: `applications/web/frontend/**`, `applications/backend/**`, `packages/**`, `e2e/**`, `.specs/**`, `design-evidence/**`
**Tests first:** Failing-first Vitest assertions in `applications/web/admin/tests/admin-cr012-layout.test.tsx` verifying `/dashboard` renders equal-height KPI sparkline cards (`CircularIconContainer`, `BadgeTag`, SVG sparklines, breakdown chart) + `FooterMetaStrip` + clean summary table, and `/content` renders the Content Studio toolbar + media artwork/badge row structure, both with `0` `axe-core` violations.
**Verification target:** `pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint && pnpm --filter @tongdontv/admin build && pnpm --filter @tongdontv/admin test && pnpm --filter @tongdontv/admin test:e2e` exits 0.
**Done when:** All Admin unit, accessibility, build, and Playwright specs pass cleanly and `.specs/state/completed/TASK-046.md` is merged.
**Budget:** Active effort `3â€“4h` (confidence: high) Â· Elapsed `0.5d` Â· `max_iterations: 3` Â· `escalate_if: accessibility or E2E selector regression`
**Review required:** yes   **Risk:** low

### TASK-047: Add Backend `ADMIN_MFA_REQUIRED` Flag & Temporarily Disable Mandatory Admin MFA (`CR-013`)
**Slice:** S-004C   **Lane:** backend-domain (Antigravity)   **Complexity:** S
**Governs:** CAP-002 Â· US-003 Â· NFR-SEC-003 Â· DR-004
**Objective:** Update `applications/backend/api/src/modules/identity/identity.service.ts`, `identity.router.ts`, and `identity.repository.ts` so mandatory TOTP MFA enforcement is controlled by `IdentityServiceOptions.mfaRequired` (wired from `process.env.ADMIN_MFA_REQUIRED === "true"`, defaulting to `false` per `CR-013` `"disable MFA for now"`). When `mfaRequired` is `false`, `login()` returns `{ user, mfaRequired: false, tokens }` directly on valid credentials and `assertAdminAuthorized()` allows authenticated admin-role sessions without `claims.mfaVerified === true` while continuing to enforce RBAC role checks (`ERR_FORBIDDEN`) and audit logging; when `mfaRequired` is `true`, full TOTP challenge + verification enforcement operates unchanged.
**Depends on:** TASK-046
**Required capabilities:** backend, testing
**Execution mode:** ai_executable
**Spec refs:** `architecture/security_model.md`, `domain/nfr.md`, `contracts/api_contracts.md`, `implementation/backend_guide.md`
**Context pack:** Preserve `POST /api/v1/auth/mfa/verify` and `enforceAdminMfa=true` unit test coverage so MFA can be re-enabled anytime via `ADMIN_MFA_REQUIRED=true` without code rewrites; never disable RBAC role authorization or audit logging (`DR-004`).
**Scope boundary:**
  - INCLUDED: `applications/backend/api/**`
  - EXCLUDED: `applications/web/**`, `applications/mobile/**`, `applications/desktop/**`, `applications/tv/**`, `packages/**`, `e2e/**`, `.specs/**`
**Tests first:** Failing-first unit test in `applications/backend/api/src/modules/identity/identity.test.ts` verifying default (`mfaRequired=false`) password-only Admin login returns tokens immediately and accesses admin endpoints while RBAC denies non-admin/insufficient roles, plus explicit `mfaRequired: true` option test verifying TOTP challenge/verify enforcement remains functional.
**Verification target:** `pnpm --filter @tongdontv/api typecheck && pnpm --filter @tongdontv/api lint && pnpm --filter @tongdontv/api build && pnpm --filter @tongdontv/api test` exits 0.
**Done when:** All `@tongdontv/api` checks pass with 0 failures and `.specs/state/completed/TASK-047.md` is merged.
**Budget:** Active effort `1â€“1.5h` (confidence: high) Â· Elapsed `0.25d` Â· `max_iterations: 3` Â· `escalate_if: RBAC denial regression or integration mismatch`
**Review required:** yes   **Risk:** low

### TASK-048: Unify Admin Sidebar/Sub-Sidebar Seam, Add Smooth Animations, Center Dock & Disable Admin MFA UI (`CR-013`)
**Slice:** S-004C   **Lane:** web-admin (Antigravity)   **Complexity:** M
**Governs:** CAP-001 Â· CAP-002 Â· CAP-006 Â· US-001 Â· US-003 Â· NFR-A11Y-001 Â· DR-006
**Objective:** Update `applications/web/admin` (`src/app/globals.css`, `src/components/admin-shell.tsx`, `src/app/login/page.tsx`, `src/app/dashboard/page.tsx`, and test suites) per `CR-013`: (1) remove separation gap between Main Sidebar (`.admin-sidebar`) and Sub-Sidebar (`.admin-subsidebar`) (`column-gap: 0`, flush inner border radius & shared surface seam when open) so both rails appear as one unified panel; (2) anchor `.admin-dock` permanently to viewport horizontal center (`position: fixed; left: 50%; transform: translateX(-50%); bottom: 16px;`) regardless of sidebar collapse or sub-sidebar open/close state; (3) apply smooth `cubic-bezier(0.22, 1, 0.36, 1)` animations/transitions across layout/sidebar/sub-sidebar/dock/popover/card state changes with full `@media (prefers-reduced-motion: reduce)` disablement; (4) disable mandatory Admin MFA UI gates by default (`NEXT_PUBLIC_ADMIN_MFA_REQUIRED=false`), allowing password-only Admin `/login` and unlocking `AdminShell` / `/dashboard` with `accessToken`.
**Depends on:** TASK-046, TASK-047
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/design_system.md`, `contracts/ui_contracts.md`, `architecture/security_model.md`, `domain/nfr.md`
**Context pack:** Preserve `admin-cr009-shell.test.tsx` DOM parent/unmount semantics for Sub-Sidebar, enforce `DR-006` clean-room IP and `0` `axe-core` violations (`NFR-A11Y-001`), and keep mocked & unit test suites aligned with `CR-013`.
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`
  - EXCLUDED: `applications/backend/**`, `applications/web/frontend/**`, `packages/**`, `e2e/**`, `.specs/**`
**Tests first:** Failing-first checks in `applications/web/admin/tests/admin-cr009-shell.test.tsx`, `admin-cr009-shell.spec.ts`, and `admin-auth-rbac.test.tsx` verifying 0px gap between `.admin-sidebar` and `.admin-subsidebar`, viewport-centered `.admin-dock` across collapsed/open states, smooth motion rules + reduced-motion media query, password-only `/login` + `AdminShell` access, and `0` `axe-core` violations.
**Verification target:** `pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint && pnpm --filter @tongdontv/admin build && pnpm --filter @tongdontv/admin test && pnpm --filter @tongdontv/admin test:e2e` exits 0.
**Done when:** All `@tongdontv/admin` build, unit, `axe-core`, and Playwright checks pass cleanly and `.specs/state/completed/TASK-048.md` is merged.
**Budget:** Active effort `1.5â€“2.5h` (confidence: high) Â· Elapsed `0.25d` Â· `max_iterations: 3` Â· `escalate_if: accessibility or layout geometry failure`
**Review required:** yes   **Risk:** low

### TASK-049: Update Live Stack Admin E2E for `CR-013` Password-Only Login & Centered Dock
**Slice:** S-004C   **Lane:** testing (Antigravity)   **Complexity:** S
**Governs:** CAP-001 Â· CAP-002 Â· CAP-003 Â· CAP-005 Â· CAP-006
**Objective:** Update `e2e/tests/admin-live.spec.ts` to sign into the Admin Console using the `CR-013` password-only flow (when MFA is disabled by default) and assert zero gap between Sidebar & Sub-Sidebar and viewport-centered Dock geometry across sidebar states against the live Fastify/PG/Redis/Admin stack.
**Depends on:** TASK-043, TASK-047, TASK-048
**Required capabilities:** testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/design_system.md`, `architecture/security_model.md`, `implementation/testing_strategy.md`
**Context pack:** Keep `s003-mvp.spec.ts` passing unchanged alongside `admin-live.spec.ts`.
**Scope boundary:**
  - INCLUDED: `e2e/tests/admin-live.spec.ts`
  - EXCLUDED: `applications/**`, `packages/**`, `.specs/**`
**Tests first:** Run live E2E before/after updating `e2e/tests/admin-live.spec.ts` for `CR-013` password-only login + unified sidebar/centered dock checks.
**Verification target:** `pnpm --filter @tongdontv/e2e typecheck && pnpm --filter @tongdontv/e2e lint && pnpm --filter @tongdontv/e2e test` exits 0 against live Docker PG/Redis.
**Done when:** Live Admin & MVP E2E pass with 0 errors and `.specs/state/completed/TASK-049.md` is merged.
**Budget:** Active effort `1h` (confidence: high) Â· Elapsed `0.25d` Â· `max_iterations: 3` Â· `escalate_if: live stack startup or API error`
**Review required:** yes   **Risk:** low

### TASK-050: Sync Shared Design Tokens & React/Flutter Design Systems to `agapeinfosys` Editorial Crimson Dark Schema (`CR-014`)
**Slice:** S-004C   **Lane:** platform (Antigravity)   **Complexity:** M
**Governs:** CAP-001 Â· CAP-006 Â· US-001 Â· US-008 Â· DR-006 Â· NFR-A11Y-001
**Objective:** Update `packages/shared/design_tokens` (`src/tokens.mjs`, `scripts/build.mjs`, `test/design-tokens.test.mjs`, generated `dist/*`), `packages/react/design_system` (`src/styles.css`, `src/primitives.tsx`, `src/design-system.test.tsx`), and `packages/flutter/design_system` (`lib/src/tokens.dart`, `lib/src/theme.dart`, `lib/src/widgets.dart`, `test/design_system_test.dart`) to adopt the clean-room `CR-014` `agapeinfosys` Editorial Crimson Dark design schema (`#0c0c0c` ink, `#141414` surface, `#2c2c2c` box, `#383838` line, `#828282`/`#949494` muted, `#d8d8d8` body, `#ffffff` headline, `#d90429` crimson accent, `rgba(217, 4, 41, 0.14)` accent-soft, `#ffffff` on-accent, `#ff4d63` AA-safe crimson text, light theme `#f6f6f3`/`#ecebe7`/`#e1e0db`/`#cdccc6`/`#64635e`/`#2b2a28`, `Akshar` display + `Roboto` body typography, sharp `0px` corners on cards/inputs/buttons/badges and `9999px` pill Dock/circle tokens).
**Depends on:** TASK-044
**Required capabilities:** frontend, flutter, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/design_system.md`, `domain/nfr.md`, `domain/domain_rules.md`, `implementation/frontend_guide.md`
**Context pack:** Enforce `DR-006` clean-room IP (zero third-party names/branding from `D:\PROJECTS\agapeinfosys`), guarantee WCAG 2.2 AA contrast (`>= 4.5:1`) and `0` `axe-core` violations, and retain `dist/tokens.css` variables needed by M1/M2 packages.
**Scope boundary:**
  - INCLUDED: `packages/shared/design_tokens/**`, `packages/react/design_system/**`, `packages/flutter/design_system/**`
  - EXCLUDED: `applications/**`, `packages/shared/api_contracts/**`, `packages/react/api_client/**`, `packages/react/shared_models/**`, `packages/flutter/networking/**`, `packages/flutter/playback/**`, `e2e/**`, `.specs/**`
**Tests first:** Failing-first assertions in `packages/shared/design_tokens/test/design-tokens.test.mjs`, `packages/react/design_system/src/design-system.test.tsx`, and `packages/flutter/design_system/test/design_system_test.dart` verifying `#0c0c0c` / `#141414` / `#2c2c2c` / `#383838` / `#d90429`, `Akshar` & `Roboto`, `0px` architectural card/button radii, AA contrast ratios, and `0` `axe-core` violations.
**Verification target:** `pnpm --filter @tongdontv/design-tokens build && pnpm --filter @tongdontv/design-tokens typecheck && pnpm --filter @tongdontv/design-tokens lint && pnpm --filter @tongdontv/design-tokens test && pnpm --filter @tongdontv/react-design-system build && pnpm --filter @tongdontv/react-design-system typecheck && pnpm --filter @tongdontv/react-design-system lint && pnpm --filter @tongdontv/react-design-system test` (plus `flutter analyze && flutter test` in `packages/flutter/design_system`) exits 0.
**Done when:** All token generation, WCAG contrast, React `axe-core`, and Flutter design system checks pass cleanly and `.specs/state/completed/TASK-050.md` is merged.
**Budget:** Active effort `1.5â€“2h` (confidence: high) Â· Elapsed `0.25d` Â· `max_iterations: 3` Â· `escalate_if: contrast or Flutter compile regression`
**Review required:** yes   **Risk:** low

### TASK-051: Apply `agapeinfosys` Editorial Crimson Dark Design Schema to Admin Console (`CR-014`)
**Slice:** S-004C   **Lane:** web-admin (Antigravity)   **Complexity:** M
**Governs:** CAP-001 Â· CAP-002 Â· CAP-003 Â· CAP-005 Â· CAP-006 Â· US-001 Â· US-003 Â· DR-006 Â· NFR-A11Y-001
**Objective:** Update `applications/web/admin` (`src/app/globals.css`, `src/components/admin-icons.tsx`, `src/components/admin-charts.tsx`, `src/app/dashboard/page.tsx`, and tests) to adopt the `CR-014` `agapeinfosys` Editorial Crimson Dark schema (`#0c0c0c` ink, `#141414` surface, `#2c2c2c` box, `#383838` `1px` architectural borders, `#828282`/`#d8d8d8`/`#ffffff`, `#d90429` crimson accent, `Akshar` display + `Roboto` body typography, sharp `0px` architectural cards/buttons/inputs/tags/sidebars/header, and `#d90429` active pill inside the fixed screen-centered `9999px` Dock) while preserving all `CR-009` + `CR-012` + `CR-013` shell behaviors (0px Sidebar+Sub-Sidebar seam, fixed centered Dock, smooth `cubic-bezier(0.22, 1, 0.36, 1)` animations, StreamIt KPI/Content layouts, and password-only login).
**Depends on:** TASK-048, TASK-050
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/design_system.md`, `contracts/ui_contracts.md`, `domain/nfr.md`, `implementation/frontend_guide.md`
**Context pack:** Enforce `DR-006` clean-room isolation, `0` `axe-core` violations (`NFR-A11Y-001`), sharp `0px` architectural corners alongside `9999px` pill Dock geometry, and update `admin-cr010-theme.test.tsx` + `admin-cr012-layout.test.tsx` cleanly to assert `CR-014` tokens.
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`
  - EXCLUDED: `applications/web/frontend/**`, `applications/backend/**`, `packages/**`, `e2e/**`, `.specs/**`
**Tests first:** Failing-first checks in `applications/web/admin/tests/admin-cr010-theme.test.tsx` & `admin-cr012-layout.test.tsx` verifying `globals.css` uses `--color-ink`, `--color-surface`, `--color-box`, `--color-line`, `--color-accent`, `--font-display` (`Akshar`), `--font-body` (`Roboto`), sharp `0px` card/button radius, no stale `#040506` / `#ff6363` Midnight Cockpit tokens, and `AdminBrandMark` renders `#d90429`.
**Verification target:** `pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint && pnpm --filter @tongdontv/admin build && pnpm --filter @tongdontv/admin test && pnpm --filter @tongdontv/admin test:e2e` exits 0.
**Done when:** All Admin unit, `axe-core`, build, and Playwright specs pass cleanly and `.specs/state/completed/TASK-051.md` is merged.
**Budget:** Active effort `1.5â€“2h` (confidence: high) Â· Elapsed `0.25d` Â· `max_iterations: 3` Â· `escalate_if: contrast or layout regression`
**Review required:** yes   **Risk:** low

### TASK-052: Compact Shared React UI Kit Non-Navigation Primitives (`CR-015`)
**Slice:** S-004C   **Lane:** platform (Antigravity)   **Complexity:** S
**Governs:** CAP-001 Â· CAP-006 Â· US-001 Â· NFR-A11Y-001
**Objective:** Update `packages/react/design_system/src/styles.css` and `src/design-system.test.tsx` to slightly scale down shared React UI component footprints (`td-btn` `min-height: 36px; padding: 6px 12px; font-size: 13px;`, `td-input` `min-height: 36px; padding: 6px 10px; font-size: 14px;`, `td-card` `padding: 16px;`, `td-badge` `padding: 2px 6px; font-size: 11px;`, `td-icon-circle` `padding: 10px;`) across consumer and admin React surfaces while preserving zoom hover transitions, WCAG AA contrast, and `0` `axe-core` violations.
**Depends on:** TASK-050
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/design_system.md`, `domain/nfr.md`
**Context pack:** Do not shrink navigation item dimensions; keep all existing M1/M2 consumer and admin tests green.
**Scope boundary:**
  - INCLUDED: `packages/react/design_system/**`
  - EXCLUDED: `packages/shared/**`, `packages/flutter/**`, `applications/**`, `e2e/**`, `.specs/**`
**Tests first:** Failing-first checks in `packages/react/design_system/src/design-system.test.tsx` verifying compact `.td-btn`, `.td-input`, and `.td-card` rules (`min-height: 36px`, `padding: 16px`, zoom hover `scale(1.03)`) and `0` `axe-core` violations.
**Verification target:** `pnpm --filter @tongdontv/react-design-system build && pnpm --filter @tongdontv/react-design-system typecheck && pnpm --filter @tongdontv/react-design-system lint && pnpm --filter @tongdontv/react-design-system test` exits 0.
**Done when:** All `@tongdontv/react-design-system` checks pass cleanly and `.specs/state/completed/TASK-052.md` is merged.
**Budget:** Active effort `45m` (confidence: high) Â· Elapsed `0.15d` Â· `max_iterations: 3` Â· `escalate_if: contrast or downstream build regression`
**Review required:** yes   **Risk:** low

### TASK-053: Implement Admin Direct Dashboard Route, 6-Box MFA OTP, Zoom Hover, Hints, Rounded Sidebars, Compact Header/UI & Icon Sign Out (`CR-015`)
**Slice:** S-004C   **Lane:** web-admin (Antigravity)   **Complexity:** M
**Governs:** CAP-001 Â· CAP-002 Â· CAP-006 Â· US-001 Â· US-003 Â· NFR-A11Y-001
**Objective:** Update `applications/web/admin` (`src/app/login/page.tsx`, new `src/components/mfa-otp-input.tsx`, `src/components/admin-icons.tsx`, `src/components/admin-shell.tsx`, `src/app/globals.css`, page controls, and tests) per `CR-015`: (1) navigate directly to `/dashboard` via `useRouter().push("/dashboard")` upon sign-in; (2) replace the single TOTP field with `<MfaOtpInput>` rendering 6 individual 1-digit numeric boxes (`maxLength=1`, auto-advance, paste split, Backspace/Arrow navigation); (3) replace vertical/horizontal hover translations with subtle scale zoom transforms (`scale(1.015)`â€“`scale(1.1)`) honoring `prefers-reduced-motion`; (4) add `[data-hint]` / `[data-tooltip]` hover/focus hint tooltips across shell & action buttons (`overflow: visible` on Dock); (5) restore rounded `20px` outer corners on `.admin-sidebar` & `.admin-subsidebar` (flush `0px` seam between them) and rounded `.admin-header` while keeping `CR-014` Editorial Crimson Dark palette & `Akshar`/`Roboto` typography; (6) compact collapsed Sidebar width by 20% (`80px` -> `64px`) and Header height by 20% (`76px` -> `60px`); (7) remove the `"Sub-Menu"` button from Header; (8) replace `"Sign out"` button with an icon button (`SignOutIcon`, `aria-label="Sign out"`); (9) remove `.admin-page-heading` top row inside `<main>` on all screens and place `<h1 className="admin-header-title">{title}</h1>` inline inside the compact Header; (10) scale down non-navigation Admin UI components while leaving navigation items full size.
**Depends on:** TASK-051, TASK-052
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/design_system.md`, `contracts/ui_contracts.md`, `domain/nfr.md`
**Context pack:** Enforce `DR-006` clean-room IP, `0` `axe-core` violations (`NFR-A11Y-001`), Zustand session preservation across client-side `router.push("/dashboard")`, and update Playwright suites for direct `/dashboard` arrival and header Sub-Menu removal.
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`
  - EXCLUDED: `applications/web/frontend/**`, `applications/backend/**`, `packages/**`, `e2e/**`, `.specs/**`
**Tests first:** Failing-first checks in `applications/web/admin/tests/admin-auth-rbac.test.tsx`, `admin-cr009-shell.test.tsx`, and `admin-cr010-theme.test.tsx` verifying `router.push("/dashboard")` on sign-in, 6 distinct 1-digit MFA OTP inputs (entry + paste), zoom-on-hover CSS (`scale(...)`), `[data-hint]` hints, `64px` collapsed sidebar & `60px` header, rounded `20px` sidebar corners, removed header `"Sub-Menu"` button & `.admin-page-heading`, icon `"Sign out"` button, and `0` `axe-core` violations.
**Verification target:** `pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint && pnpm --filter @tongdontv/admin build && pnpm --filter @tongdontv/admin test && pnpm --filter @tongdontv/admin test:e2e` exits 0.
**Done when:** All Admin unit, `axe-core`, build, and Playwright checks pass cleanly and `.specs/state/completed/TASK-053.md` is merged.
**Budget:** Active effort `2â€“2.5h` (confidence: high) Â· Elapsed `0.3d` Â· `max_iterations: 3` Â· `escalate_if: session state loss on redirect or a11y regression`
**Review required:** yes   **Risk:** low

### TASK-054: Update Live Stack Admin E2E for Direct Dashboard Routing on Sign-In (`CR-015`)
**Slice:** S-004C   **Lane:** testing (Antigravity)   **Complexity:** S
**Governs:** CAP-001 Â· CAP-002 Â· CAP-003 Â· CAP-005 Â· CAP-006
**Objective:** Update `e2e/tests/admin-live.spec.ts` to expect direct automatic arrival on `/dashboard` immediately after signing in on `/login` (`CR-015`) while verifying unified rounded sidebar seam, viewport-centered dock, compact collapsed width (`64px`), and Modules 14 -> 1 -> 2 workflows against live Docker PG/Redis.
**Depends on:** TASK-049, TASK-053
**Required capabilities:** testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/design_system.md`, `implementation/testing_strategy.md`
**Context pack:** Keep `s003-mvp.spec.ts` passing unchanged alongside `admin-live.spec.ts`.
**Scope boundary:**
  - INCLUDED: `e2e/tests/admin-live.spec.ts`
  - EXCLUDED: `applications/**`, `packages/**`, `.specs/**`
**Tests first:** Run `@tongdontv/e2e test` before/after updating `e2e/tests/admin-live.spec.ts` direct `/dashboard` assertion.
**Verification target:** `pnpm --filter @tongdontv/e2e typecheck && pnpm --filter @tongdontv/e2e lint && pnpm --filter @tongdontv/e2e test` exits 0 against live Docker PG/Redis.
**Done when:** Live Admin & MVP E2E pass cleanly and `.specs/state/completed/TASK-054.md` is merged.
**Budget:** Active effort `30â€“45m` (confidence: high) Â· Elapsed `0.15d` Â· `max_iterations: 3` Â· `escalate_if: live stack startup failure`
**Review required:** yes   **Risk:** low

### TASK-055: StreamIt-Inspired Content Library Filter Toolbar, Media DataTable & Dedicated `/content/[id]` Edit Page (`CR-016`)
**Slice:** S-004C   **Lane:** web-admin (Antigravity)   **Complexity:** M
**Governs:** CAP-001 Â· CAP-003 Â· CAP-006 Â· US-004 Â· US-005 Â· DR-006 Â· NFR-A11Y-001
**Objective:** Update `applications/web/admin` (`src/app/content/page.tsx`, new `src/app/content/[id]/page.tsx`, `src/app/globals.css`, and Admin unit/Playwright tests) per `CR-016`: (1) restructure `/content` toolbar into StreamIt's clean opposed 2-cluster bar (left bulk actions + selection count; right `Editorial Status` quick filter + `Search titles` + `Advanced Filter` drawer button + `+ New Draft` button) with secondary filters (`Filter by type`, `Filter by maturity`, `Upload asset kind`, `Schedule publishAt`, `Clear filters`) neatly housed inside a right-hand slide-over `Advanced Filter` drawer; (2) replace stacked 10-button rows with a horizontally scrollable StreamIt-style media DataTable (`admin-media-table`) with Checkbox, composite **Media** cell (thumbnail/initials + clickable `<Link href="/content/${item.id}">` title + genres + slug/version metadata), **Type**, **Maturity**, **Version**, **Status** badge, and compact **Action** icon buttons (`Edit` linking to `/content/[id]`, `Preview`, `Publish`, `Archive`) with `[data-hint]` tooltips; (3) build `/content/[id]` inside `AdminShell` with `<< Back to Content Studio` navigation and 4 clean tabs (`Metadata & Cast`, `Media Assets & Quality`, `Territory Rights`, `Publishing & WF-001`) strictly using `CR-014`/`CR-015` Editorial Crimson Dark tokens (`0` `axe-core` violations); (4) update affected Admin Vitest & Playwright specs (`admin-cr006-workflows.*`, `admin-cr007-module2.*`, `admin-s002-e2e.spec.ts`, `admin-m2-hardening.spec.ts`) and add failing-first coverage for `/content/[id]` & the `Advanced Filter` drawer.
**Depends on:** TASK-053
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/design_system.md`, `domain/nfr.md`
**Context pack:** Strictly clean-room (`DR-006`), `0` `axe-core` violations (`NFR-A11Y-001`), preserve `Create Editorial Draft` & `Categories & Collections` flows on `/content`, and maintain `?section=create`/`collections`/`metadata`/`assets`/`territories` navigation clarity.
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`
  - EXCLUDED: `applications/web/frontend/**`, `applications/backend/**`, `packages/**`, `e2e/**`, `.specs/**`
**Tests first:** Failing-first unit + `axe-core` checks in `applications/web/admin/tests/admin-cr016-content-edit.test.tsx`, `admin-cr006-workflows.test.tsx`, and `admin-cr007-module2.test.tsx` verifying the opposed toolbar, `Advanced Filter` slide-over drawer, DataTable columns/icon actions, and `/content/[id]` 4-tab editing/assets/territory/WF-001 flows.
**Verification target:** `pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint && pnpm --filter @tongdontv/admin build && pnpm --filter @tongdontv/admin test && pnpm --filter @tongdontv/admin test:e2e` exits 0.
**Done when:** All Admin unit, `axe-core`, build, and Playwright checks pass cleanly and `.specs/state/completed/TASK-055.md` is merged.
**Budget:** Active effort `2â€“2.5h` (confidence: high) Â· Elapsed `0.3d` Â· `max_iterations: 3` Â· `escalate_if: API contract mismatch or a11y regression`
**Review required:** yes   **Risk:** low

### TASK-056: Update Live Stack Admin E2E for Content Studio DataTable & `/content/[id]` Edit Flow (`CR-016`)
**Slice:** S-004C   **Lane:** testing (Antigravity)   **Complexity:** S
**Governs:** CAP-001 Â· CAP-003 Â· CAP-006
**Objective:** Update `e2e/tests/admin-live.spec.ts` to exercise the StreamIt-inspired Content Studio DataTable, `Advanced Filter` drawer, and navigation into `/content/[id]` for title metadata edit, asset upload & inspection, territory rights, and `WF-001` publish transitions against live Docker PostgreSQL/Redis (`s003-mvp.spec.ts` remains green).
**Depends on:** TASK-054, TASK-055
**Required capabilities:** testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `implementation/testing_strategy.md`
**Context pack:** Keep `s003-mvp.spec.ts` passing unchanged alongside `admin-live.spec.ts`.
**Scope boundary:**
  - INCLUDED: `e2e/tests/admin-live.spec.ts`
  - EXCLUDED: `applications/**`, `packages/**`, `.specs/**`
**Tests first:** Run `@tongdontv/e2e test` before/after updating `e2e/tests/admin-live.spec.ts` for `/content` -> `/content/[id]` flow.
**Verification target:** `pnpm --filter @tongdontv/e2e typecheck && pnpm --filter @tongdontv/e2e lint && pnpm --filter @tongdontv/e2e test` exits 0 against live Docker PG/Redis.
**Done when:** Live Admin & MVP E2E pass cleanly and `.specs/state/completed/TASK-056.md` is merged.
**Budget:** Active effort `30â€“45m` (confidence: high) Â· Elapsed `0.15d` Â· `max_iterations: 3` Â· `escalate_if: live stack startup failure`
**Review required:** yes   **Risk:** low

### TASK-057: Author Forward Migration & OpenAPI Contracts for App Experience SDUI (`CR-017`)
**Slice:** S-004D   **Lane:** contracts (Antigravity)   **Complexity:** M
**Governs:** CAP-003 Â· CAP-006 Â· US-008 Â· DR-002
**Objective:** Author forward/down PostgreSQL migration `20261214100000_app_experience_sdui.sql` (+ `_journal.json` entry `idx: 2`) extending `experience_configs` (`page_slug`, `version`, `(tenant_id, page_slug, platform, status, published_at DESC)` index) and adding `experience_navigation` & `experience_appearance`, and update `packages/shared/api_contracts/openapi.json` + contract tests (`packages/shared/api_contracts/openapi.test.mjs`, `applications/backend/api/src/db/openapi.test.ts`, `migrations.integration.test.ts`) for `ExperiencePageSchema v1`, `/admin/experience/*`, and `/experience/pages/:slug`.
**Depends on:** TASK-035
**Required capabilities:** backend, database, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/database_schema.md`, `contracts/api_contracts.md`, `state/decisions_log.md` (`ADR-010`)
**Context pack:** Forward-only migration (`ADR-008`); preserve backward compatibility for existing `/experience/home` & `/admin/experience` callers.
**Scope boundary:**
  - INCLUDED: `applications/backend/api/migrations/**`, `applications/backend/api/src/db/**`, `packages/shared/api_contracts/**`
  - EXCLUDED: `applications/web/**`, `applications/flutter/**`, `.specs/**`
**Tests first:** Failing-first OpenAPI contract validation and Drizzle migration apply/rollback integration test.
**Verification target:** `node --test packages/shared/api_contracts/openapi.test.mjs && pnpm --filter @tongdontv/api typecheck && pnpm --filter @tongdontv/api test:integration` (migration test) exits 0.
**Done when:** Forward/down migration + OpenAPI checks pass cleanly and `.specs/state/completed/TASK-057.md` is merged.
**Budget:** Active effort `2h` (confidence: high) Â· Elapsed `0.25d` Â· `max_iterations: 3` Â· `escalate_if: PG migration rollback mismatch`
**Review required:** yes   **Risk:** low

### TASK-058: Implement Backend App Experience SDUI, Navigation, Appearance & Rollback Endpoints (`CR-017`)
**Slice:** S-004D   **Lane:** backend (Antigravity)   **Complexity:** M
**Governs:** CAP-003 Â· CAP-006 Â· US-008 Â· DR-001 Â· DR-002 Â· DR-004
**Objective:** Extend `applications/backend/api/src/modules/content/**` (`content.repository.ts`, `content.service.ts`, `content.controller.ts`, `content.router.ts`) to support `pageSlug`, collection-bound section resolution alongside `titleIds`, version history & rollback (`GET /admin/experience/history`, `POST /admin/experience/rollback`), `/admin/experience/pages`, `/admin/experience/navigation`, `/admin/experience/appearance`, and public `GET /experience/pages/:slug`, enforcing `DR-001`/`DR-002`/maturity filters publicly and `DR-004` audit logging on mutations.
**Depends on:** TASK-057, TASK-036
**Required capabilities:** backend, database, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/api_contracts.md`, `architecture/module_map.md`, `domain/domain_rules.md`
**Context pack:** Stay strictly inside `content` module (`module_map.md`); keep in-memory & Postgres repository parity.
**Scope boundary:**
  - INCLUDED: `applications/backend/api/src/modules/content/**`
  - EXCLUDED: `applications/web/**`, `packages/**`, `.specs/**`
**Tests first:** Failing-first unit & PG/Redis integration tests in `content.test.ts` and `content.integration.test.ts`.
**Verification target:** `pnpm --filter @tongdontv/api typecheck && pnpm --filter @tongdontv/api lint && pnpm --filter @tongdontv/api build && pnpm --filter @tongdontv/api test` + `content.integration.test.ts` exits 0.
**Done when:** All unit & PG integration tests pass and `.specs/state/completed/TASK-058.md` is merged.
**Budget:** Active effort `3h` (confidence: high) Â· Elapsed `0.5d` Â· `max_iterations: 3` Â· `escalate_if: PG query mismatch with in-memory repo`
**Review required:** yes   **Risk:** low

### TASK-059: Extend React Shared Models & Typed API Client for App Experience SDUI (`CR-017`)
**Slice:** S-004D   **Lane:** react-sdk (Antigravity)   **Complexity:** S
**Governs:** CAP-006 Â· US-008
**Objective:** Add typed `ExperienceSectionDto`, `ExperiencePageDto`, `ExperienceVersionSummaryDto`, `ExperienceNavItemDto`, `ExperienceAppearanceDto` models in `packages/react/shared_models/src/index.ts` (preserving `HomeExperienceDto`) and typed methods (`adminGetExperience({ platform, pageSlug })`, `adminListExperiencePages`, `adminGetExperienceHistory`, `adminRollbackExperience`, `adminGetNavigation`, `adminUpdateNavigation`, `adminGetAppearance`, `adminUpdateAppearance`) in `packages/react/api_client/src/index.ts` + `client.test.ts`.
**Depends on:** TASK-057, TASK-037
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/api_contracts.md`, `implementation/frontend_guide.md`
**Context pack:** Keep existing Consumer Web & Admin SDK methods strictly backward-compatible.
**Scope boundary:**
  - INCLUDED: `packages/react/shared_models/**`, `packages/react/api_client/**`
  - EXCLUDED: `applications/**`, `.specs/**`
**Tests first:** Failing-first assertions in `packages/react/api_client/src/client.test.ts`.
**Verification target:** `pnpm --filter @tongdontv/react-shared-models build && pnpm --filter @tongdontv/react-shared-models typecheck && pnpm --filter @tongdontv/react-api-client build && pnpm --filter @tongdontv/react-api-client typecheck && pnpm --filter @tongdontv/react-api-client lint && pnpm --filter @tongdontv/react-api-client test` exits 0.
**Done when:** React SDK builds & passes all tests cleanly and `.specs/state/completed/TASK-059.md` is merged.
**Budget:** Active effort `1.5h` (confidence: high) Â· Elapsed `0.25d` Â· `max_iterations: 3` Â· `escalate_if: Consumer Web type regression`
**Review required:** yes   **Risk:** low

### TASK-060: Build Admin UI App Experience SDUI Builder, `/experience/pages`, `/experience/appearance` & Previews (`CR-017`)
**Slice:** S-004D   **Lane:** web-admin (Antigravity)   **Complexity:** L
**Governs:** CAP-003 Â· CAP-006 Â· US-004 Â· US-005 Â· US-008 Â· DR-002 Â· DR-006
**Objective:** Implement the full App Experience module inside `applications/web/admin/**`: (1) upgrade `/experience` with a Page Slug manager (`home`, `movies`, `series`, `kids`, custom slugs), searchable Title & Collection picker, Ordered Typed Section Stack builder (`hero_banner`, `hero_carousel`, `collection_rail`, `continue_watching`, `promo_banner`, `category_filter_bar`, `collection_grid`), `DR-002` unpublished/geo badges, Version History & 1-Click Rollback, and Multi-Device Preview tabs (`web`, `desktop`, `mobile`, `tv` 10-foot safe frame); (2) add `/experience/pages` (Cross-Client Navigation Menu & Promotional Banners builder) and `/experience/appearance` (Theme presets & Scheduled Popups/Announcements); (3) wire routes cleanly in `admin-navigation.ts` (`status: "live"`).
**Depends on:** TASK-055, TASK-058, TASK-059
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/design_system.md`, `domain/nfr.md`
**Context pack:** Follow `CR-014`/`CR-015` Editorial Crimson Dark tokens (`0` `axe-core` violations, `DR-006` clean-room), preserve all existing `/experience` tests (bookmarkable platform filter, 10-foot TV preview), and support Dock/Sidebar/Sub-Sidebar Level 3 sections.
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`
  - EXCLUDED: `applications/web/frontend/**`, `applications/backend/**`, `packages/**`, `e2e/**`, `.specs/**`
**Tests first:** Failing-first Vitest (`axe-core`) and Playwright Chromium tests covering section builder, Title/Collection picker, version rollback, `/experience/pages`, `/experience/appearance`, and multi-device previews.
**Verification target:** `pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint && pnpm --filter @tongdontv/admin build && pnpm --filter @tongdontv/admin test && pnpm --filter @tongdontv/admin test:e2e` exits 0.
**Done when:** All Admin unit, `axe-core`, build, and Playwright suites pass and `.specs/state/completed/TASK-060.md` is merged.
**Budget:** Active effort `4â€“5h` (confidence: high) Â· Elapsed `0.5d` Â· `max_iterations: 3` Â· `escalate_if: legacy experience test breakage or a11y error`
**Review required:** yes   **Risk:** low

### TASK-061: Live Stack Admin E2E Verification for App Experience SDUI Module (`CR-017`)
**Slice:** S-004D   **Lane:** testing (Antigravity)   **Complexity:** M
**Governs:** CAP-003 Â· CAP-006 Â· US-008 Â· DR-002
**Objective:** Update `e2e/tests/admin-live.spec.ts` to verify the complete App Experience SDUI flow against live Docker PG16/Redis7, Fastify API, and Admin Console (`:3101`): navigate via `App Experience` Dock -> `/experience`, `/experience/pages`, `/experience/appearance`, create & verify draft isolation (`DR-002`), publish collection-bound section & navigation item, configure announcement popup, test Rollback, inspect 10-Foot TV preview, and confirm zero console/page errors alongside `s003-mvp.spec.ts`.
**Depends on:** TASK-056, TASK-060
**Required capabilities:** testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/api_contracts.md`, `implementation/testing_strategy.md`
**Context pack:** Zero mocks against real PG16/Redis7; keep `s003-mvp.spec.ts` green.
**Scope boundary:**
  - INCLUDED: `e2e/tests/admin-live.spec.ts`
  - EXCLUDED: `applications/**`, `packages/**`, `.specs/**`
**Tests first:** Run live E2E before/after updating `e2e/tests/admin-live.spec.ts` for `/experience/*` flows.
**Verification target:** `pnpm --filter @tongdontv/e2e typecheck && pnpm --filter @tongdontv/e2e lint && pnpm --filter @tongdontv/e2e test` exits 0 against live Docker PG/Redis.
**Done when:** Live Admin & MVP E2E pass cleanly and `.specs/state/completed/TASK-061.md` is merged.
**Budget:** Active effort `1â€“1.5h` (confidence: high) Â· Elapsed `0.25d` Â· `max_iterations: 3` Â· `escalate_if: live DB/API assertion mismatch`
**Review required:** yes   **Risk:** low

### TASK-062: Author Forward Migration & OpenAPI Contracts for App Experience Remodel (`CR-018`)
**Slice:** S-004E   **Lane:** contracts (Antigravity)   **Complexity:** M
**Governs:** CAP-003 Â· CAP-006 Â· US-008 Â· DR-002
**Objective:** Author forward/down PostgreSQL migration `20261215120000_app_experience_remodel.sql` (+ `_journal.json` `idx: 3`) extending `experience_navigation` (`header_json`) and `experience_appearance` (`footer_json`), and update `packages/shared/api_contracts/openapi.json` + contract tests (`packages/shared/api_contracts/openapi.test.mjs`, `applications/backend/api/src/db/openapi.test.ts`, `migrations.integration.test.ts`) for hierarchical `parentId` navigation, 3-part header (`logo`, `style`, `actions`), footer columns, 12 OTT widgets, and `GET /api/v1/experience/bootstrap`.
**Depends on:** TASK-057
**Required capabilities:** backend, database, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/database_schema.md`, `contracts/api_contracts.md`, `state/decisions_log.md` (`ADR-010`)
**Context pack:** Forward-only additive migration (`ADR-008`); maintain full backward compatibility with `CR-017` callers.
**Scope boundary:**
  - INCLUDED: `applications/backend/api/migrations/**`, `applications/backend/api/src/db/**`, `packages/shared/api_contracts/**`
  - EXCLUDED: `applications/web/**`, `applications/flutter/**`, `.specs/**`
**Tests first:** Failing-first OpenAPI contract validation and Drizzle migration apply/rollback integration test.
**Verification target:** `node --test packages/shared/api_contracts/openapi.test.mjs && pnpm --filter @tongdontv/api typecheck && pnpm --filter @tongdontv/api exec vitest run src/db/openapi.test.ts && pnpm --filter @tongdontv/api exec vitest run src/db/migrations.integration.test.ts` exits 0.
**Done when:** Forward/down migration + OpenAPI checks pass cleanly and `.specs/state/completed/TASK-062.md` is merged.
**Budget:** Active effort `1.5h` (confidence: high) Â· Elapsed `0.2d` Â· `max_iterations: 3` Â· `escalate_if: PG migration rollback mismatch`
**Review required:** yes   **Risk:** low

### TASK-063: Implement Backend Remodeled Widgets, Header, Footer & Bootstrap APIs (`CR-018`)
**Slice:** S-004E   **Lane:** backend (Antigravity)   **Complexity:** M
**Governs:** CAP-003 Â· CAP-006 Â· US-008 Â· DR-001 Â· DR-002 Â· DR-004
**Objective:** Extend `applications/backend/api/src/modules/content/**` to persist/return `header` + `parentId` nav hierarchy on `experience_navigation`, `footer` on `experience_appearance`, all 12 OTT widget types (`main_banner`, `main_card_slider`, `vertical_thumbnail_banner`, `simple_banner`, `collection_rail`, `collection_grid`, `top_ten_slider`, `genre_tag_widget`, `persons_card_rail`, `tvshow_season`, `tvshow_tab`, `continue_watching`) with genre/tag/series/person resolution, and `GET /api/v1/experience/bootstrap` enforcing `DR-001`/`DR-002`/maturity filtering and `DR-004` audit events.
**Depends on:** TASK-062, TASK-058
**Required capabilities:** backend, database, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/api_contracts.md`, `architecture/module_map.md`, `domain/domain_rules.md`
**Context pack:** Stay strictly inside `content` module (`module_map.md`); keep in-memory & Postgres repository parity.
**Scope boundary:**
  - INCLUDED: `applications/backend/api/src/modules/content/**`
  - EXCLUDED: `applications/web/**`, `packages/**`, `.specs/**`
**Tests first:** Failing-first unit & PG/Redis integration tests in `content.test.ts` and `content.integration.test.ts`.
**Verification target:** `pnpm --filter @tongdontv/api typecheck && pnpm --filter @tongdontv/api lint && pnpm --filter @tongdontv/api build && pnpm --filter @tongdontv/api test` + `content.integration.test.ts` exits 0.
**Done when:** All unit & PG integration tests pass and `.specs/state/completed/TASK-063.md` is merged.
**Budget:** Active effort `2.5h` (confidence: high) Â· Elapsed `0.4d` Â· `max_iterations: 3` Â· `escalate_if: PG query mismatch with in-memory repo`
**Review required:** yes   **Risk:** low

### TASK-064: Extend React Shared Models & Typed API Client for Experience Remodel (`CR-018`)
**Slice:** S-004E   **Lane:** react-sdk (Antigravity)   **Complexity:** S
**Governs:** CAP-006 Â· US-008
**Objective:** Extend `packages/react/shared_models/src/index.ts` and `packages/react/api_client/src/index.ts` + `client.test.ts` with hierarchical `parentId` on `ExperienceNavItemDto`, `ExperienceHeaderConfigDto`, `ExperienceFooterConfigDto`, `ExperienceBootstrapDto`, all 12 widget `ExperienceSectionType` values & inspector fields, and `getExperienceBootstrap`.
**Depends on:** TASK-062, TASK-059
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/api_contracts.md`, `implementation/frontend_guide.md`
**Context pack:** Preserve backward compatibility for existing Web & Admin SDK callers.
**Scope boundary:**
  - INCLUDED: `packages/react/shared_models/**`, `packages/react/api_client/**`
  - EXCLUDED: `applications/**`, `.specs/**`
**Tests first:** Failing-first assertions in `packages/react/api_client/src/client.test.ts`.
**Verification target:** `pnpm --filter @tongdontv/react-shared-models build && typecheck && lint && pnpm --filter @tongdontv/react-api-client build && typecheck && lint && test` exits 0.
**Done when:** React SDK builds & passes all tests cleanly and `.specs/state/completed/TASK-064.md` is merged.
**Budget:** Active effort `1h` (confidence: high) Â· Elapsed `0.15d` Â· `max_iterations: 3` Â· `escalate_if: Consumer Web type regression`
**Review required:** yes   **Risk:** low

### TASK-065: Build Remodeled 3-Pane Page Builder, WP Header/Menu Studio & Footer Builder (`CR-018`)
**Slice:** S-004E   **Lane:** web-admin (Antigravity)   **Complexity:** L
**Governs:** CAP-003 Â· CAP-006 Â· US-004 Â· US-005 Â· US-008 Â· DR-002 Â· DR-006
**Objective:** Remodel `applications/web/admin/**`: (1) `/experience` into an Elementor-style 3-pane Page Builder (Top bar with `Mix`, `Movies`, `TV Shows`, `Videos`, `Live TV`, `+ New Page`; **Left** draggable/clickable Widget Toolbox across all 12 OTT widgets; **Middle** Section Canvas Stack highlighting the top Hero/Banner slot + reorder/duplicate/delete + `DR-002` badges + Preview/History; **Right** Contextual Properties Inspector with Media/Collection/Series/Genre/Person picker & `/content/[id]` link); (2) `/experience/pages` into WordPress-style Menu & 3-Part Header Studio (Created Pages Browser + nested Indent/Outdent Menu Tree + Logo square/rectangle & Action Area quick buttons + Header preview); (3) `/experience/appearance` adding the Footer Builder (company copy, variable copyright, column Quick Links) alongside Theme Presets & Popups; (4) update `admin-navigation.ts` labels cleanly (`Page Builder`, `Header & Menus`, `Footer & Appearance`) and keep `0` `axe-core` violations.
**Depends on:** TASK-060, TASK-063, TASK-064
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/design_system.md`, `domain/nfr.md`
**Context pack:** Strictly clean-room (`DR-006`), `CR-014`/`CR-015` Editorial Crimson Dark tokens, `0` `axe-core` violations, update affected Admin E2E/unit specs inside `applications/web/admin/tests/**` for renamed navigation links while preserving bookmarkable filter & 10-foot TV preview behavior.
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`
  - EXCLUDED: `applications/web/frontend/**`, `applications/backend/**`, `packages/**`, `e2e/**`, `.specs/**`
**Tests first:** Failing-first Vitest (`axe-core`) and Playwright Chromium tests for 3-pane toolbox drag/click, WordPress sub-menu indent/outdent + header logo/actions, and Footer Builder.
**Verification target:** `pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint && pnpm --filter @tongdontv/admin build && pnpm --filter @tongdontv/admin test && pnpm --filter @tongdontv/admin test:e2e` exits 0.
**Done when:** All Admin unit, `axe-core`, build, and Playwright suites pass and `.specs/state/completed/TASK-065.md` is merged.
**Budget:** Active effort `4â€“5h` (confidence: high) Â· Elapsed `0.5d` Â· `max_iterations: 3` Â· `escalate_if: a11y violation or legacy test failure`
**Review required:** yes   **Risk:** low

### TASK-066: Live Stack Admin E2E Verification for Remodeled App Experience Module (`CR-018`)
**Slice:** S-004E   **Lane:** testing (Antigravity)   **Complexity:** M
**Governs:** CAP-003 Â· CAP-006 Â· US-008 Â· DR-002
**Objective:** Update `e2e/tests/admin-live.spec.ts` to verify the remodeled App Experience workflow against live Docker PG16/Redis7, Fastify API, and Admin Console (`:3101`): 3-pane Page Builder widget insertion & properties binding (`main_banner`, `top_ten_slider`, `continue_watching`), WordPress-style hierarchical `Header & Menus` save/publish (Logo + nested sub-menu + Action buttons), `Footer & Appearance` save/publish, and public `GET /api/v1/experience/bootstrap` verification (`0` console/page errors, `s003-mvp.spec.ts` green).
**Depends on:** TASK-061, TASK-065
**Required capabilities:** testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/api_contracts.md`, `implementation/testing_strategy.md`
**Context pack:** Zero mocks against real PG16/Redis7; keep `s003-mvp.spec.ts` green.
**Scope boundary:**
  - INCLUDED: `e2e/tests/admin-live.spec.ts`
  - EXCLUDED: `applications/**`, `packages/**`, `.specs/**`
**Tests first:** Run live E2E before/after updating `e2e/tests/admin-live.spec.ts`.
**Verification target:** `pnpm --filter @tongdontv/e2e typecheck && pnpm --filter @tongdontv/e2e lint && pnpm --filter @tongdontv/e2e test` exits 0 against live Docker PG/Redis.
**Done when:** Live Admin & MVP E2E pass cleanly and `.specs/state/completed/TASK-066.md` is merged.
**Budget:** Active effort `1â€“1.5h` (confidence: high) Â· Elapsed `0.25d` Â· `max_iterations: 3` Â· `escalate_if: live DB/API assertion mismatch`
**Review required:** yes   **Risk:** low

---

### TASK-067: Author OpenAPI Contracts for Experience Page Metadata, Create & Delete Endpoints (`CR-019`)
**Slice:** S-004F   **Lane:** contracts (Antigravity)   **Complexity:** S
**Governs:** CAP-003 Â· CAP-006 Â· US-008 Â· DR-004
**Objective:** Update `packages/shared/api_contracts/openapi.json` (+ `openapi.test.mjs`, `applications/backend/api/src/db/openapi.test.ts`) to add `ExperiencePageMeta` (`pageName`, `description`, `thumbnailUrl`, `seoTitle`) inside `ExperienceLayoutInput` / `HomeExperience`, extend `ExperiencePageSummary` (`GET /api/v1/admin/experience/pages`) with `pageName`, `description`, `thumbnailUrl`, `updatedAt`, and add `POST /api/v1/admin/experience/pages` (`201`, `409 ERR_CONFLICT` duplicate) + `DELETE /api/v1/admin/experience/pages/:pageSlug` (`204`).
**Depends on:** TASK-062
**Required capabilities:** contracts, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/api_contracts.md`, `state/change_requests.md`
**Context pack:** Uses existing `experience_configs.layout_json` JSONB â€” zero SQL schema migration required; keep backward compatibility for existing Experience callers.
**Scope boundary:**
  - INCLUDED: `packages/shared/api_contracts/**`, `applications/backend/api/src/db/openapi.test.ts`
  - EXCLUDED: `applications/backend/api/src/modules/**`, `applications/web/**`, `packages/react/**`, `.specs/**`
**Tests first:** Failing-first assertions in `packages/shared/api_contracts/openapi.test.mjs` and `applications/backend/api/src/db/openapi.test.ts`.
**Verification target:** `node --test packages/shared/api_contracts/openapi.test.mjs && pnpm --filter @tongdontv/api exec vitest run src/db/openapi.test.ts` exits 0.
**Done when:** OpenAPI contract tests pass cleanly and `.specs/state/completed/TASK-067.md` is merged.
**Budget:** Active effort `45m` (confidence: high) Â· Elapsed `0.1d` Â· `max_iterations: 3` Â· `escalate_if: OpenAPI validator conflict`
**Review required:** yes   **Risk:** low

### TASK-068: Implement Backend Experience Page Create, Delete & Metadata Projection (`CR-019`)
**Slice:** S-004F   **Lane:** backend-domain (Antigravity)   **Complexity:** M
**Governs:** CAP-003 Â· CAP-006 Â· US-004 Â· US-008 Â· DR-004
**Objective:** Extend `applications/backend/api/src/modules/content/{content.schema.ts,content.repository.ts,content.service.ts,content.controller.ts,content.router.ts}` to persist `pageMeta` (`pageName`, `description`, `thumbnailUrl`, `seoTitle`), project metadata in `GET /api/v1/admin/experience/pages`, implement `POST /api/v1/admin/experience/pages` (validating duplicate `(pageSlug, platform)` with `409 ERR_CONFLICT`, creating initial layout with optional starter Hero widget & `DR-004` audit), and implement `DELETE /api/v1/admin/experience/pages/:pageSlug` (`404` if missing, `204` audited `DR-004`).
**Depends on:** TASK-063, TASK-067
**Required capabilities:** backend, postgresql, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/api_contracts.md`, `domain/domain_rules.md`
**Context pack:** Enforce `content_editor` / `super_admin` RBAC + `DR-004` audit events in both PG16 and in-memory repositories.
**Scope boundary:**
  - INCLUDED: `applications/backend/api/src/modules/content/**`
  - EXCLUDED: `applications/web/**`, `packages/**`, `.specs/**`
**Tests first:** Failing-first unit & PG16 integration tests in `content.test.ts` and `content.integration.test.ts`.
**Verification target:** `pnpm --filter @tongdontv/api typecheck && pnpm --filter @tongdontv/api lint && pnpm --filter @tongdontv/api build && pnpm --filter @tongdontv/api test` + `content.integration.test.ts` exits 0.
**Done when:** All unit & PG16 integration tests pass and `.specs/state/completed/TASK-068.md` is merged.
**Budget:** Active effort `1.5h` (confidence: high) Â· Elapsed `0.25d` Â· `max_iterations: 3` Â· `escalate_if: PG JSONB query mismatch`
**Review required:** yes   **Risk:** low

### TASK-069: Extend React Shared Models & Typed API Client for Experience Pages (`CR-019`)
**Slice:** S-004F   **Lane:** react-sdk (Antigravity)   **Complexity:** S
**Governs:** CAP-006 Â· US-008
**Objective:** Extend `packages/react/shared_models/src/index.ts` and `packages/react/api_client/src/index.ts` + `client.test.ts` with `ExperiencePageMetaDto`, extended `ExperiencePageSummaryDto` (`pageName`, `description`, `thumbnailUrl`, `updatedAt`), `CreateExperiencePageRequest`, `adminCreateExperiencePage`, and `adminDeleteExperiencePage`.
**Depends on:** TASK-064, TASK-067
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/api_contracts.md`, `implementation/frontend_guide.md`
**Context pack:** Keep optional fields backward-compatible across Web & Admin packages.
**Scope boundary:**
  - INCLUDED: `packages/react/shared_models/**`, `packages/react/api_client/**`
  - EXCLUDED: `applications/**`, `.specs/**`
**Tests first:** Failing-first assertions in `packages/react/api_client/src/client.test.ts`.
**Verification target:** `pnpm --filter @tongdontv/react-shared-models build && typecheck && lint && pnpm --filter @tongdontv/react-api-client build && typecheck && lint && test` exits 0.
**Done when:** React SDK packages build and pass all tests cleanly and `.specs/state/completed/TASK-069.md` is merged.
**Budget:** Active effort `45m` (confidence: high) Â· Elapsed `0.1d` Â· `max_iterations: 3` Â· `escalate_if: typecheck regression`
**Review required:** yes   **Risk:** low

### TASK-070: Build /experience Pages Directory, New Page Modal & /experience/studio Route (`CR-019`)
**Slice:** S-004F   **Lane:** web-admin (Antigravity)   **Complexity:** L
**Governs:** CAP-003 Â· CAP-006 Â· US-004 Â· US-008 Â· DR-002 Â· DR-004 Â· DR-006
**Objective:** Update `applications/web/admin/**` to implement the `App Experience > Page Builder > Pages` workflow: (1) `/experience` becomes the **Pages** directory with live search (`pageName` / `pageSlug`), status & platform filters, sort (`Updated`, `Name`, `Slug`, `Version`), `Grid` / `List` view mode toggle, page items displaying Thumbnail, Page Name, `/slug`, Status, Platform, Version, Section count, **`Edit`** (opens `/experience/studio?pageSlug=...&platform=...`), and **`Delete`** (confirm dialog + API delete), plus **`+ New Page`** button opening the **New Page Creation Modal** (`Page Name`, auto-slug/`Slug`, `Thumbnail URL` + preview, `Description`, `Target Platform`, `Starter Hero Layout`, `Initial Status`) that creates the page and opens `/experience/studio`; (2) `/experience/studio` renders the 3-Pane Widget Studio with `â† Back to Pages` breadcrumb, Page Metadata panel, Widget Toolbox, Section Stack, Properties Inspector, Multi-Device & 10-Foot TV Preview, and Version History & Rollback; (3) update `admin-navigation.ts` Level 3 Sub-Sidebar (`Pages` -> `/experience`, `3-Pane Widget Studio` -> `/experience/studio`, `Multi-Device & 10-Foot TV Preview`, `Version History & Rollback`).
**Depends on:** TASK-065, TASK-068, TASK-069
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/design_system.md`, `domain/nfr.md`
**Context pack:** Strictly clean-room (`DR-006`), `CR-014`/`CR-015` Editorial Crimson Dark tokens, `0` `axe-core` violations, update Admin Vitest/Playwright specs in `applications/web/admin/tests/**` for `/experience` -> `/experience/studio` routing while keeping bookmarkable filters and 10-foot TV preview tests green.
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`
  - EXCLUDED: `applications/web/frontend/**`, `applications/backend/**`, `packages/**`, `e2e/**`, `.specs/**`
**Tests first:** Failing-first Vitest (`axe-core`) and Playwright Chromium tests for `/experience` Pages screen (search, filter, sort, Grid/List toggle, `+ New Page` modal, Edit/Delete) routing cleanly into `/experience/studio`.
**Verification target:** `pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint && pnpm --filter @tongdontv/admin build && pnpm --filter @tongdontv/admin test && pnpm --filter @tongdontv/admin test:e2e` exits 0.
**Done when:** All Admin unit, `axe-core`, build, and Playwright tests pass and `.specs/state/completed/TASK-070.md` is merged.
**Budget:** Active effort `3â€“4h` (confidence: high) Â· Elapsed `0.4d` Â· `max_iterations: 3` Â· `escalate_if: a11y violation or legacy test failure`
**Review required:** yes   **Risk:** low

### TASK-071: Live Stack Admin E2E Verification for Pages Directory, Creation Modal & Studio Flow (`CR-019`)
**Slice:** S-004F   **Lane:** testing (Antigravity)   **Complexity:** M
**Governs:** CAP-003 Â· CAP-006 Â· US-008 Â· DR-002 Â· DR-004
**Objective:** Update `e2e/tests/admin-live.spec.ts` to verify `App Experience > Page Builder > Pages` end-to-end against live PG16/Redis7: browse Pages directory, toggle Grid/List view & filter, click `+ New Page` -> submit Page Name/Slug/Thumbnail/Description -> land in `/experience/studio` -> insert widgets & save/rollback -> navigate back to `/experience`, verify Edit & Delete page persistence, plus `Header & Menus`, `Footer & Appearance`, and `GET /api/v1/experience/bootstrap` (`0` console/page errors, `s003-mvp.spec.ts` green).
**Depends on:** TASK-066, TASK-070
**Required capabilities:** testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/api_contracts.md`, `implementation/testing_strategy.md`
**Context pack:** Zero mocks against real PG16/Redis7; keep `s003-mvp.spec.ts` and `s004-hardening.spec.ts` green.
**Scope boundary:**
  - INCLUDED: `e2e/tests/admin-live.spec.ts`
  - EXCLUDED: `applications/**`, `packages/**`, `.specs/**`
**Tests first:** Verify failing E2E on updated UI before finalizing `e2e/tests/admin-live.spec.ts`.
**Verification target:** `pnpm --filter @tongdontv/e2e typecheck && pnpm --filter @tongdontv/e2e lint && pnpm --filter @tongdontv/e2e test` exits 0 against live Docker PG/Redis.
**Done when:** All live E2E specs pass cleanly and `.specs/state/completed/TASK-071.md` is merged.
**Budget:** Active effort `1h` (confidence: high) Â· Elapsed `0.2d` Â· `max_iterations: 3` Â· `escalate_if: live DB/API assertion mismatch`
**Review required:** yes   **Risk:** low

---

### TASK-072: Scale Down Admin Console UI Sizes, Sidebars, Typography & Control Density (`CR-019`)
**Slice:** S-004F   **Lane:** web-admin (Antigravity)   **Complexity:** S
**Governs:** CAP-006 Â· US-008 Â· DR-006
**Objective:** Compact the overall Admin Console visual scale in `applications/web/admin/src/app/globals.css` (~18â€“22% tighter typography via root `13px` rem base, `184px` twin Sidebar/Sub-Sidebar widths, tighter outer/card/button/input/table/grid paddings, compact Dock items, and tighter App Experience Page Directory & 3-Pane Studio sizing) while keeping `0` `axe-core` violations and existing shell geometry contracts (`64px` collapsed sidebar, equal Sidebar/Sub-Sidebar width & height, `60px` header min-height).
**Depends on:** TASK-070
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/design_system.md`
**Context pack:** Strictly clean-room (`DR-006`); apply scale adjustments inside `applications/web/admin/**` without weakening shared `@tongdontv/react-design-system` tests.
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`
  - EXCLUDED: `packages/**`, `applications/backend/**`, `e2e/**`, `.specs/**`
**Tests first:** Failing-first CSS scale assertions in `applications/web/admin/tests/admin-cr009-shell.test.tsx`.
**Verification target:** `pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint && pnpm --filter @tongdontv/admin build && pnpm --filter @tongdontv/admin exec vitest run --maxWorkers=2 && pnpm --filter @tongdontv/admin exec playwright test --workers=1` exits 0.
**Done when:** All Admin unit, `axe-core`, build, and Playwright suites pass cleanly and `.specs/state/completed/TASK-072.md` is merged.
**Budget:** Active effort `45m` (confidence: high) Â· Elapsed `0.1d` Â· `max_iterations: 3` Â· `escalate_if: Playwright geometry check fails`
**Review required:** yes   **Risk:** low
---

### TASK-073: Add Flutter Models and API Client for App Experience Bootstrap (CR-020)
**Slice:** S-008   **Lane:** flutter-mobile   **Complexity:** M
**Governs:** CAP-006, US-008, DR-002, DR-006
**Objective:** Extend the existing Flutter networking package to decode the frozen ExperiencePageSchema v1 bootstrap response for platform=mobile, including page metadata/sections, hierarchical navigation/header, and appearance/theme/footer/popups; add a typed client request for GET /api/v1/experience/bootstrap with pageSlug and optional profileId.
**Depends on:** TASK-011, TASK-019, TASK-026, TASK-063, TASK-068
**Required capabilities:** mobile, frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/api_contracts.md`, `contracts/ui_contracts.md`, `state/decisions_log.md` (ADR-010), `implementation/frontend_guide.md`, `implementation/testing_strategy.md`
**Context pack:** Preserve the existing endpoint/schema and Flutter networking conventions. Do not change OpenAPI or backend code. Keep Desktop consumers of the shared Flutter networking package backward-compatible.
**Scope boundary:**
  - INCLUDED: packages/flutter/networking/**
  - EXCLUDED: applications/**, packages/shared/**, packages/react/**, packages/flutter/design_system/**, packages/flutter/playback/**, .specs/**
**Tests first:** Flutter unit tests for valid and optional bootstrap fields, all 12 widget type discriminators, hierarchical navigation, unknown widget type handling, malformed payloads, and encoded platform/pageSlug/profileId query parameters.
**Verification target:** dart analyze --fatal-infos and flutter test pass in packages/flutter/networking; run existing Desktop networking consumer checks defined in implementation/infrastructure.md.
**Done when:** Mobile bootstrap responses decode through the typed Flutter API client without contract drift and .specs/state/completed/TASK-073.md is merged.
**Budget:** Active effort 3-4h (confidence: medium) Â· max_iterations: 3 Â· escalate_if: the frozen API contract cannot represent a currently authored Mobile widget/config.
**Review required:** yes   **Risk:** medium

### TASK-074: Build Native Flutter Renderers for App Experience Widgets (CR-020)
**Slice:** S-008   **Lane:** flutter-mobile   **Complexity:** L
**Governs:** CAP-006, US-008, DR-002, DR-006
**Objective:** Implement Mobile-native renderers for all 12 existing App Experience widget types: main_banner, main_card_slider, vertical_thumbnail_banner, simple_banner, collection_rail, collection_grid, top_ten_slider, genre_tag_widget, persons_card_rail, tvshow_season, tvshow_tab, and continue_watching. Preserve Admin-authored section order and content bindings while applying Mobile layout, shared Flutter design tokens, safe areas, text scaling, and accessible semantics. Use design-evidence/ott_mobile_4_screens.html only as non-executable visual reference.
**Depends on:** TASK-073, TASK-019, TASK-026
**Required capabilities:** mobile, frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/design_system.md`, `docs/platform-plans/client-mobile/EXECUTION_PLAN.md`, `implementation/frontend_guide.md`, `implementation/testing_strategy.md`, `state/decisions_log.md` (ADR-010)
**Context pack:** Flutter owns native rendering and layout. Admin supplies typed structure/content. Do not embed Admin HTML/CSS, copy prototype scripts/assets, or modify shared design tokens/packages.
**Scope boundary:**
  - INCLUDED: applications/flutter/mobile/**
  - EXCLUDED: applications/flutter/desktop/**, applications/backend/**, packages/**, applications/web/**, e2e/**, .specs/**, design-evidence/**
**Tests first:** Flutter widget tests for each of the 12 widget renderers, renderer ordering, missing/empty content, unknown section fallback, large text, screen-reader semantics, and action callbacks to existing browse/detail/playback routes.
**Verification target:** dart analyze --fatal-infos and flutter test pass in applications/flutter/mobile.
**Done when:** Every schema widget type has a tested native renderer and .specs/state/completed/TASK-074.md is merged.
**Budget:** Active effort 8-12h (confidence: medium) Â· max_iterations: 3 Â· escalate_if: existing content DTOs cannot represent a widget binding without changing the frozen contract.
**Review required:** yes   **Risk:** medium

### TASK-075: Integrate Experience Bootstrap with Mobile Routes and App Shell (CR-020)
**Slice:** S-008   **Lane:** flutter-mobile   **Complexity:** M
**Governs:** CAP-006, US-008, DR-002, DR-006
**Objective:** Connect the Mobile app to the bootstrap client and native renderer. Resolve home and configured pageSlug routes, render Admin-authored navigation/header/footer and supported appearance settings through existing Flutter tokens, preserve profile/auth route guards, and handle loading, empty, unpublished/missing page, and recoverable network-error states.
**Depends on:** TASK-073, TASK-074, TASK-071
**Required capabilities:** mobile, frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/api_contracts.md`, `contracts/ui_contracts.md`, `contracts/user_flows.md`, `contracts/design_system.md`, `docs/platform-plans/client-mobile/EXECUTION_PLAN.md`, `implementation/frontend_guide.md`
**Context pack:** Request platform=mobile and the active pageSlug/profileId. The backend remains authoritative for publication, territory, maturity, and entitlement filtering. Preserve existing auth, checkout, and playback flows; no payment, playback, or server behavior changes.
**Scope boundary:**
  - INCLUDED: applications/flutter/mobile/**
  - EXCLUDED: applications/flutter/desktop/**, applications/backend/**, packages/**, applications/web/**, e2e/**, .specs/**, design-evidence/**
**Tests first:** Flutter tests for bootstrap success/failure states, default/custom pageSlug routing, hierarchical navigation destinations, profile/auth guard preservation, header/footer/theme fallback, and accessibility behavior.
**Verification target:** dart analyze --fatal-infos and flutter test pass in applications/flutter/mobile.
**Done when:** Mobile routes render published bootstrap data using native widgets and .specs/state/completed/TASK-075.md is merged.
**Budget:** Active effort 5-7h (confidence: medium) Â· max_iterations: 3 Â· escalate_if: published Mobile pages require an unapproved navigation or API contract change.
**Review required:** yes   **Risk:** medium

### TASK-076: Verify Admin-authored Experience Delivery in Flutter Mobile (CR-020)
**Slice:** S-008   **Lane:** flutter-mobile   **Complexity:** M
**Governs:** CAP-006, US-008, DR-002, DR-006
**Objective:** Add a deterministic end-to-end proof that a page and navigation authored/published through the existing Admin Experience flow are returned for platform=mobile and rendered by Flutter Mobile with the same pageSlug, widget types, section order, and content bindings. Verify mobile-targeted versus all-platform publication and that unpublished/unavailable content is not exposed.
**Depends on:** TASK-071, TASK-075
**Required capabilities:** mobile, frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/api_contracts.md`, `contracts/ui_contracts.md`, `implementation/testing_strategy.md`, `docs/platform-plans/client-mobile/EXECUTION_PLAN.md`, `state/decisions_log.md` (ADR-010)
**Context pack:** Reuse existing Admin live-stack fixture patterns and the public bootstrap endpoint. Compare structure and data, not Web/Admin pixel geometry. Do not add new backend or Admin application behavior.
**Scope boundary:**
  - INCLUDED: applications/flutter/mobile/**, e2e/tests/admin-live.spec.ts
  - EXCLUDED: applications/backend/**, applications/web/admin/**, applications/web/frontend/**, packages/**, .specs/**, design-evidence/**
**Tests first:** Flutter integration test consuming a published Mobile bootstrap fixture and asserting native renderer output; live-stack E2E assertion that Admin-published mobile/all pages return the expected ordered widget schema from GET /api/v1/experience/bootstrap?platform=mobile&pageSlug=....
**Verification target:** dart analyze --fatal-infos and flutter test in applications/flutter/mobile; pnpm --filter @tongdontv/e2e typecheck, lint, and test against live test stack.
**Done when:** The live Admin-to-bootstrap path and Flutter rendering assertions pass, documenting the same authored structure with client-native layout in .specs/state/completed/TASK-076.md.
**Budget:** Active effort 4-6h (confidence: medium) Â· max_iterations: 3 Â· escalate_if: the live test environment cannot publish a deterministic Mobile page without modifying frozen contracts or using production credentials.
**Review required:** yes   **Risk:** medium

### TASK-077: Redesign Flutter Desktop Shell and Render Admin-authored App Experience Pages (CR-022)
**Slice:** S-009   **Lane:** flutter-desktop   **Complexity:** L
**Governs:** CAP-006, US-008, DR-002, DR-005, DR-006
**Objective:** Replace the legacy Desktop NavigationRail shell in applications/flutter/desktop with a custom borderless rounded window shell whose three-area header carries the Admin-configured logo, navigation menus loaded from App Experience bootstrap data (filtered for platform=desktop/all and active items, sorted and nested), header action buttons (search, library, playlist, account) and minimize/restore/close window controls. Render every Admin-authored page either dynamically from ExperienceBootstrapDto or through native Desktop templates for Mix, Movies, TV Shows, Videos, Shorts, Live TV, Genres and Dramas (with separate genre and drama regional classifications) when a page is unpublished for desktop. Hero banners fill the available width; section titles are centered without container chrome; title cards are rounded portrait posters with title and hover actions, slight hover zoom and neighboring-card push; all 12 existing section widget types render natively. Preserve existing auth, profile, device registration, search, plans/checkout, playback, resume, codec redaction and keyboard shortcut flows. Do not modify shared Flutter packages, backend, Admin, Mobile or contracts; consume existing DTO fields (section artworkUrl or placeholders) without CR-021.
**Depends on:** TASK-013, TASK-020, TASK-027, TASK-073, TASK-075
**Required capabilities:** desktop, flutter, frontend, testing
**Execution mode:** ai_executable
**Spec refs:** contracts/api_contracts.md, contracts/ui_contracts.md, contracts/design_system.md, docs/platform-plans/client-desktop/EXECUTION_PLAN.md, implementation/frontend_guide.md, implementation/testing_strategy.md, state/decisions_log.md (ADR-010)
**Context pack:** Native Flutter owns all Desktop layout, hover motion and chrome; Admin supplies typed structure/content only. Fully rounded outer window and header, no native title bar, dark cinematic surface, 64px+ hit targets and keyboard focus cues. Keep existing test flow keys (desktop-login-*, desktop-nav-browse, desktop-nav-plans, desktop-search-input, desktop-watch-now, desktop-resume-banner, desktop-codec-matrix-banner, desktop-register-device, desktop-subscribe-*) working while migrating fixtures from /experience/home to /experience/bootstrap with platform=desktop. The design brief's full category lists are Admin data; Desktop renders published Admin data and provides sensible built-in template navigation/pages as fallback without hardcoding operator content in shared packages.
**Scope boundary:**
  - INCLUDED: applications/flutter/desktop/**
  - EXCLUDED: packages/**, applications/backend/**, applications/web/**, applications/flutter/mobile/**, e2e/**, .specs/**, design-evidence/**
**Tests first:** Failing-first Flutter widget tests for bootstrap request with platform=desktop, navigation filtering/sorting/nesting, three-area header and window controls, all 12 widget renderers, native template pages and classification, centered section titles, hover zoom/push, and migrated auth/playback/resume/shortcut/vertical-slice tests.
**Verification target:** dart analyze --fatal-infos and flutter test pass in applications/flutter/desktop; flutter build windows --debug succeeds for the native frame changes.
**Done when:** Desktop shell, header, Admin-driven pages, 12 widget renderers and native page templates pass analysis and tests, and .specs/state/completed/TASK-077.md is merged.
**Budget:** Active effort 6-9h (confidence: medium) Â· max_iterations: 3 Â· escalate_if: a native window capability requires changing a shared package or frozen contract.
**Review required:** yes   **Risk:** medium

---

## Slice S-010 â€” Crimson-Obsidian Studio Design System Web Rollout (`CR-023`)

### TASK-078: Sync Shared Design Tokens to Crimson-Obsidian Studio Schema (`CR-023`)
**Slice:** S-010   **Lane:** design-tokens   **Complexity:** M
**Governs:** CAP-001 Â· CAP-006 Â· US-001 Â· US-008 Â· DR-006
**Objective:** Update `packages/shared/design_tokens/**` to emit the canonical `CR-023` Crimson-Obsidian Studio palette (`#060608` canvas, `#050507` deep, `rgba(13,13,17,0.82)` glass, `#121216`/`#17171d` surfaces, `rgba(255,255,255,0.075)` borders), `Plus Jakarta Sans` + `JetBrains Mono` font tokens, `28px`/`20px`/`12px`/`9999px` radii, shadows, grid track tokens, 15 `THEME_SWATCHES`, 8 `COVER_PALETTES`, and 5 `jewelBadges` across ESM, JSON, and `tokens.css` while preserving existing Dart `TongdonDesignTokens` symbols cleanly for Flutter packages.
**Depends on:** TASK-050
**Required capabilities:** design, frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/design_system.md`, `state/change_requests.md` (`CR-023`)
**Context pack:** Clean-room tokens only (`DR-006`); preserve Dart token field signatures so Flutter packages continue compiling untouched.
**Scope boundary:**
  - INCLUDED: `packages/shared/design_tokens/**`
  - EXCLUDED: `applications/**`, `packages/react/**`, `packages/flutter/**`, `.specs/**`, `design-evidence/**`
**Tests first:** Update `packages/shared/design_tokens/test/design-tokens.test.mjs` to assert Crimson-Obsidian palette hexes, 15 swatches, 8 cover palettes, radii, font stacks, and CSS custom property emission.
**Verification target:** `pnpm --filter @tongdontv/design-tokens build && pnpm --filter @tongdontv/design-tokens lint && pnpm --filter @tongdontv/design-tokens test` exits 0.
**Done when:** Shared tokens build/test cleanly and `.specs/state/completed/TASK-078.md` is merged.
**Budget:** Active effort 1h (confidence: high) Â· max_iterations: 3 Â· escalate_if: Dart token break
**Review required:** yes   **Risk:** low

### TASK-079: Upgrade React Design System to Crimson-Obsidian Studio (`CR-023`)
**Slice:** S-010   **Lane:** react-design-system   **Complexity:** M
**Governs:** CAP-001 Â· CAP-006 Â· US-008 Â· DR-006 Â· NFR-A11Y-001
**Objective:** Update `packages/react/design_system/**` with clean-room Crimson-Obsidian Studio utilities (`studio-backdrop`, `login-backdrop`, `studio-card`, `studio-glass`, `studio-input`, `accent-btn`, `studio-grid-portrait`, `studio-grid-landscape`), dynamic `theme-engine` (`THEME_SWATCHES`, `COVER_PALETTES`, `applyStudioSwatch`, `initStudioTheme`, `hashPaletteForId`), and accessible React components `CoverCard`, `ViewModeToggle`, and `ThemeSwatchPicker`, while restyling existing `Button`, `Card`, `Input`, `Badge`, `Toast`, `Skeleton`, `TitleCard`, and `MediaRail`.
**Depends on:** TASK-078, TASK-052
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/design_system.md`, `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-023`)
**Context pack:** Zero third-party brand strings (`DR-006`), WCAG AA focus rings, `0` `axe-core` violations.
**Scope boundary:**
  - INCLUDED: `packages/react/design_system/**`
  - EXCLUDED: `applications/**`, `packages/shared/**`, `packages/flutter/**`, `.specs/**`, `design-evidence/**`
**Tests first:** Expand `packages/react/design_system/src/design-system.test.tsx` to cover `CoverCard` (portrait/landscape & artwork/seed fallback), `ViewModeToggle`, `ThemeSwatchPicker` (15 swatches + `localStorage` persistence), and `axe-core` a11y checks.
**Verification target:** `pnpm --filter @tongdontv/design-system build && typecheck && lint && test` exits 0.
**Done when:** React UI kit compiles, passes tests with `0` a11y violations, and `.specs/state/completed/TASK-079.md` is merged.
**Budget:** Active effort 1.5h (confidence: high) Â· max_iterations: 3 Â· escalate_if: downstream React API breakage
**Review required:** yes   **Risk:** low

### TASK-080: Apply Crimson-Obsidian Studio Schema to Admin Console While Preserving 3-Level Shell (`CR-023`)
**Slice:** S-010   **Lane:** web-admin   **Complexity:** L
**Governs:** CAP-001 Â· CAP-006 Â· US-008 Â· DR-006 Â· NFR-A11Y-001
**Objective:** Apply the `CR-023` Crimson-Obsidian Studio visual system to `applications/web/admin/**` while preserving the 3-level Dock/Sidebar/Sub-Sidebar + compact Header architecture: load `Plus Jakarta Sans` + `JetBrains Mono` in `layout.tsx`, initialize `initStudioTheme()` client-side, update `globals.css` & shell/cards/tables/modals/inputs to obsidian glass (`rgba(13,13,17,0.82)` + ambient radial `.studio-backdrop` / `.login-backdrop`, `28px`/`20px`/`12px` radii, `.accent-btn`), integrate `ThemeSwatchPicker` (15 live swatches) in Header/Experience Appearance, and integrate `ViewModeToggle` (`List` Â· `Thumbnail` Â· `Square Grid`) + `CoverCard` cards in Content Studio (`/content`).
**Depends on:** TASK-055, TASK-060, TASK-065, TASK-070, TASK-072, TASK-079
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/design_system.md`, `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-023`)
**Context pack:** Keep existing 3-level Dock/Sidebar/Sub-Sidebar structure, direct `/dashboard` redirect on sign-in, 6-box MFA OTP, compact header, and `/content/[id]` workflow working cleanly.
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`
  - EXCLUDED: `applications/web/frontend/**`, `applications/flutter/**`, `applications/backend/**`, `packages/**`, `.specs/**`, `design-evidence/**`
**Tests first:** Update `applications/web/admin/tests/**` (`admin-cr010-theme.test.tsx`, `admin-cr009-shell.test.tsx`, `admin-cr016-content-library.test.tsx`) to verify Crimson-Obsidian tokens, 3-level frosted glass shell, live `ThemeSwatchPicker` switching, and Content Studio `ViewModeToggle` + `CoverCard` modes.
**Verification target:** `pnpm --filter @tongdontv/web-admin build && typecheck && lint && test` exits 0.
**Done when:** Admin Console passes build/typecheck/lint/unit tests and `.specs/state/completed/TASK-080.md` is merged.
**Budget:** Active effort 2h (confidence: medium) Â· max_iterations: 3 Â· escalate_if: E2E/unit selector conflict
**Review required:** yes   **Risk:** medium

### TASK-081: Apply Crimson-Obsidian Studio Schema to Consumer Web (`CR-023`)
**Slice:** S-010   **Lane:** web-consumer   **Complexity:** M
**Governs:** CAP-006 Â· US-001 Â· US-008 Â· DR-005 Â· DR-006 Â· NFR-A11Y-001
**Objective:** Upgrade `applications/web/frontend/**` from legacy `--night` / `#7b6bff` CSS tokens to `CR-023` Crimson-Obsidian Studio: load `Plus Jakarta Sans` + `JetBrains Mono`, apply `.studio-backdrop` / `.login-backdrop` / frosted navbar / `.studio-card` panels / `.accent-btn`, wire `initStudioTheme()` + `ThemeSwatchPicker` switcher in Account/Header, and render Browse / Search rails with borderless `CoverCard` + `ViewModeToggle` while preserving SEO, CSP/`no-store` headers, cross-tab sign-out, and playback recovery (`TASK-025`).
**Depends on:** TASK-079, TASK-025
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/design_system.md`, `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-023`)
**Context pack:** Preserve all `/title/[slug]`, `/watch/[titleId]`, `/profiles`, `/plans`, `/account`, `/robots.txt`, CSP, and cross-tab auth behaviors (`DR-005`, `DR-006`).
**Scope boundary:**
  - INCLUDED: `applications/web/frontend/**`
  - EXCLUDED: `applications/web/admin/**`, `applications/flutter/**`, `applications/backend/**`, `packages/**`, `.specs/**`, `design-evidence/**`
**Tests first:** Expand `applications/web/frontend/tests/**` to verify Crimson-Obsidian styling/theme initialization, `CoverCard` browse/view-mode rendering, preserved cross-tab sign-out, and `0` `axe-core` violations.
**Verification target:** `pnpm --filter @tongdontv/web-consumer build && typecheck && lint && test` exits 0.
**Done when:** Consumer Web passes build/typecheck/lint/tests and `.specs/state/completed/TASK-081.md` is merged.
**Budget:** Active effort 1.5h (confidence: high) Â· max_iterations: 3 Â· escalate_if: CSP/Next font conflict
**Review required:** yes   **Risk:** low

### TASK-082: Verify Crimson-Obsidian Web E2E Across Admin & Consumer Web (`CR-023`)
**Slice:** S-010   **Lane:** e2e-tests   **Complexity:** M
**Governs:** CAP-001 Â· CAP-006 Â· US-008 Â· DR-005 Â· DR-006
**Objective:** Update and run live stack Playwright E2E tests (`e2e/**`) covering Admin Console 3-level Crimson-Obsidian shell, live 15-swatch `ThemeSwatchPicker` persistence, Content Studio `ViewModeToggle` (`List` / `Thumbnail` / `Square Grid`), and Consumer Web `CoverCard` + `S-003`/`S-004` flows against Docker PostgreSQL & Redis.
**Depends on:** TASK-080, TASK-081, TASK-029
**Required capabilities:** testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/design_system.md`, `implementation/testing_strategy.md`, `state/change_requests.md` (`CR-023`)
**Context pack:** Zero changes to application source (`e2e/**` only).
**Scope boundary:**
  - INCLUDED: `e2e/**`
  - EXCLUDED: `applications/**`, `packages/**`, `.specs/**`, `design-evidence/**`
**Tests first:** Update `e2e/tests/admin-live.spec.ts` and `e2e/tests/s004-hardening.spec.ts` for Crimson-Obsidian shell/swatch/view-mode verification.
**Verification target:** `pnpm --filter @tongdontv/e2e typecheck && pnpm --filter @tongdontv/e2e lint && pnpm --filter @tongdontv/e2e test` exits 0.
**Done when:** Live Playwright suite passes cleanly and `.specs/state/completed/TASK-082.md` is merged.
**Budget:** Active effort 1h (confidence: high) Â· max_iterations: 3 Â· escalate_if: flaky headless glass/scroll assertion
**Review required:** yes   **Risk:** low

### TASK-083: Route Admin Root (`/`) Directly to `/dashboard` and Consolidate System Health (`CR-024`)
**Slice:** S-010   **Lane:** web-admin   **Complexity:** XS
**Governs:** CAP-001 Â· CAP-006 Â· US-001 Â· US-008
**Objective:** Replace the M0 walking-skeleton page at `applications/web/admin/src/app/page.tsx` with a direct Next.js redirect to `/dashboard`, update `"System Health"` links in `src/components/admin-shell.tsx` to target `/dashboard#system-health`, anchor `id="system-health"` in `src/app/dashboard/page.tsx`, and update `tests/smoke.spec.ts`.
**Depends on:** TASK-080
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-024`)
**Context pack:** Preserve `AdminShell` auth gate and Readiness/SystemHealth panels on `/dashboard`.
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`
  - EXCLUDED: `applications/web/frontend/**`, `applications/flutter/**`, `applications/backend/**`, `packages/**`, `e2e/**`, `.specs/**`
**Tests first:** Add `applications/web/admin/tests/admin-cr024-root-redirect.test.tsx` asserting `/` invokes `redirect("/dashboard")` and `AdminShell` `"System Health"` points to `/dashboard#system-health`.
**Verification target:** `pnpm --filter @tongdontv/admin test && typecheck && lint && build` exits 0.
**Done when:** Admin passes test/typecheck/lint/build and `.specs/state/completed/TASK-083.md` is merged.
**Budget:** Active effort 0.5h (confidence: high) Â· max_iterations: 2 Â· escalate_if: redirect breaks SSR build
**Review required:** no   **Risk:** low

### TASK-084: Add Light Mode Tokens & Swatch Metadata to Shared Design Tokens (`CR-025`)
**Slice:** S-010   **Lane:** design-tokens   **Complexity:** S
**Governs:** CAP-001 Â· CAP-006 Â· DR-006 Â· NFR-A11Y-001
**Objective:** Extend `packages/shared/design_tokens` (`src/tokens.mjs`, `scripts/build.mjs`, `dist/*`, `test/design-tokens.test.mjs`) with `THEME_MODES` (`dark`, `light`), `defaultMode`/`onAccent`/`isLightSwatch` metadata on `THEME_SWATCHES` (setting `defaultMode: "light"` on `ivory-contrast` Pure Contrast and `#09090b` `onAccent` where WCAG contrast requires it), and complete `html[data-studio-mode="light"]` CSS variable overrides in `tokens.css` so all 15 themes work in both Dark and Light modes.
**Depends on:** TASK-078
**Required capabilities:** frontend, design-system, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/design_system.md`, `state/change_requests.md` (`CR-025`)
**Context pack:** Preserve all existing Dart `TongdonDesignTokens` constants and `DR-006` clean-room IP isolation.
**Scope boundary:**
  - INCLUDED: `packages/shared/design_tokens/**`
  - EXCLUDED: `packages/react/**`, `applications/**`, `e2e/**`, `.specs/**`
**Tests first:** Expand `packages/shared/design_tokens/test/design-tokens.test.mjs` for Light mode WCAG >= 4.5:1 contrast, `ivory-contrast` `defaultMode: "light"`, `onAccent` contrast, and `tokens.css` `data-studio-mode="light"` overrides.
**Verification target:** `pnpm --filter @tongdontv/design-tokens build && lint && test` exits 0.
**Done when:** Token build/lint/tests pass and `.specs/state/completed/TASK-084.md` is merged.
**Budget:** Active effort 0.5h (confidence: high) Â· max_iterations: 2 Â· escalate_if: contrast check failure
**Review required:** no   **Risk:** low

### TASK-085: Add Dark/Light Mode Switcher & All-Theme Light Styles to React Design System (`CR-025`)
**Slice:** S-010   **Lane:** design-system   **Complexity:** M
**Governs:** CAP-001 Â· CAP-006 Â· US-001 Â· DR-005 Â· DR-006 Â· NFR-A11Y-001
**Objective:** Update `packages/react/design_system` (`src/theme-engine.ts`, `src/studio.tsx`, `src/styles.css`, `src/index.ts`, `src/design-system.test.tsx`) to support `applyStudioMode`, `getStudioMode`, Dark/Light segmented mode buttons in `ThemeSwatchPicker`, automatic `"light"` activation on `"Pure Contrast"` selection, contrast-safe checkmarks & `--on-theme-accent`, and full `html[data-studio-mode="light"]` styles across all Studio and `.td-*` components.
**Depends on:** TASK-084, TASK-079
**Required capabilities:** frontend, design-system, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/design_system.md`, `state/change_requests.md` (`CR-025`)
**Context pack:** Guard `localStorage` access cleanly for SSR and Node 26 test environments; preserve zero auth token persistence (`DR-005`).
**Scope boundary:**
  - INCLUDED: `packages/react/design_system/**`
  - EXCLUDED: `packages/shared/**`, `applications/**`, `e2e/**`, `.specs/**`
**Tests first:** Expand `packages/react/design_system/src/design-system.test.tsx` to verify Dark/Light toggle, `Pure Contrast` white swatch switching `data-studio-mode="light"`, switching any of the 15 swatches inside Light mode, and `0` `axe-core` violations in Light mode.
**Verification target:** `pnpm --filter "@tongdontv/react-design-system..." build && pnpm --filter @tongdontv/react-design-system typecheck && lint && test` exits 0.
**Done when:** Build/typecheck/lint/tests pass cleanly and `.specs/state/completed/TASK-085.md` is merged.
**Budget:** Active effort 0.75h (confidence: high) Â· max_iterations: 2 Â· escalate_if: contrast regression in axe-core
**Review required:** no   **Risk:** low

### TASK-086: Apply Light Mode Support to Admin Console (`CR-025`)
**Slice:** S-010   **Lane:** web-admin   **Complexity:** S
**Governs:** CAP-001 Â· CAP-006 Â· DR-006 Â· NFR-A11Y-001
**Objective:** Update `applications/web/admin/src/app/globals.css` with complete `html[data-studio-mode="light"]` semantic and surface styles for Admin Sidebar, Sub-Sidebar, Header, Dock, Popovers, Cards, Tables, Hero Banners, Inputs, and Accent CTAs, and add Vitest + `axe-core` verification in `applications/web/admin/tests/admin-cr023-studio.test.tsx`.
**Depends on:** TASK-085, TASK-083
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/design_system.md`, `state/change_requests.md` (`CR-025`)
**Context pack:** Preserve 3-level Dock/Sidebar/Sub-Sidebar shell geometry, hover zoom/hints, and existing Dark default.
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`
  - EXCLUDED: `applications/web/frontend/**`, `applications/flutter/**`, `applications/backend/**`, `packages/**`, `e2e/**`, `.specs/**`
**Tests first:** Extend `applications/web/admin/tests/admin-cr023-studio.test.tsx` to verify Light toggle & `"Pure Contrast"` white swatch + Light mode accent switching with `0` `axe-core` violations.
**Verification target:** `pnpm --filter @tongdontv/admin test && typecheck && lint && build` exits 0.
**Done when:** Admin tests/typecheck/lint/build pass and `.specs/state/completed/TASK-086.md` is merged.
**Budget:** Active effort 0.5h (confidence: high) Â· max_iterations: 2 Â· escalate_if: Next CSS build error
**Review required:** no   **Risk:** low

### TASK-087: Apply Light Mode Support to Consumer Web (`CR-025`)
**Slice:** S-010   **Lane:** web-consumer   **Complexity:** S
**Governs:** CAP-001 Â· CAP-006 Â· US-008 Â· DR-005 Â· DR-006 Â· NFR-A11Y-001
**Objective:** Update `applications/web/frontend/src/app/globals.css` with complete `html[data-studio-mode="light"]` rules for frosted navbar, popovers, status cards, backdrop glows, and focus rings, and extend `applications/web/frontend/tests/consumer-cr023-studio.test.tsx` to test Light toggle & `"Pure Contrast"` white swatch with `0` `axe-core` violations.
**Depends on:** TASK-085, TASK-081
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/design_system.md`, `state/change_requests.md` (`CR-025`)
**Context pack:** Preserve `TASK-025` CSP/SEO/`no-store`/cross-tab sign-out and `DR-005` tokenless `localStorage`.
**Scope boundary:**
  - INCLUDED: `applications/web/frontend/**`
  - EXCLUDED: `applications/web/admin/**`, `applications/flutter/**`, `applications/backend/**`, `packages/**`, `e2e/**`, `.specs/**`
**Tests first:** Extend `applications/web/frontend/tests/consumer-cr023-studio.test.tsx` for Light mode + `"Pure Contrast"` + accent switch in Light mode with `0` `axe-core` violations.
**Verification target:** `pnpm --filter @tongdontv/web-consumer test && typecheck && lint && build` exits 0.
**Done when:** Consumer Web tests/typecheck/lint/build pass and `.specs/state/completed/TASK-087.md` is merged.
**Budget:** Active effort 0.5h (confidence: high) Â· max_iterations: 2 Â· escalate_if: CSP/test regression
**Review required:** no   **Risk:** low

### TASK-088: Enable Header Profile Click Routing to `/profile` Page (`CR-026`)
**Slice:** S-010   **Lane:** web-admin   **Complexity:** S
**Governs:** CAP-001 Â· CAP-002 Â· US-001 Â· US-003 Â· NFR-A11Y-001
**Objective:** Make the operator profile area in `applications/web/admin/src/components/admin-shell.tsx` link to `/profile` (keeping `"Sign out"` icon button as a valid sibling), style `.admin-profile-link` in `src/app/globals.css`, and create `applications/web/admin/src/app/profile/page.tsx` displaying operator identity, assigned roles, MFA/session status, and `ThemeSwatchPicker`.
**Depends on:** TASK-086, TASK-100
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-026`)
**Context pack:** Accessible to any authenticated admin operator (`0` `axe-core` violations, clean link semantics).
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`
  - EXCLUDED: `applications/web/frontend/**`, `applications/flutter/**`, `applications/backend/**`, `packages/**`, `e2e/**`, `.specs/**`
**Tests first:** Add `applications/web/admin/tests/admin-cr026-profile.test.tsx` asserting Header contains `<Link href="/profile">` and `AdminProfilePage` renders operator metadata, roles, appearance picker, and `0` `axe-core` violations.
**Verification target:** `pnpm --filter @tongdontv/admin test && typecheck && lint && build` exits 0.
**Done when:** Admin passes tests/typecheck/lint/build and `.specs/state/completed/TASK-088.md` is merged.
**Budget:** Active effort 0.5h (confidence: high) Â· max_iterations: 2 Â· escalate_if: shell test failure
**Review required:** no   **Risk:** low

### TASK-089: Build Reusable Main Hero Banner Component for Web (`main_banner`/`hero_banner`) with Consumer Web SDUI Renderer & Admin Preview (`CR-027`)
**Slice:** S-010   **Lane:** web-design-system   **Complexity:** M
**Governs:** CAP-001 Â· CAP-006 Â· US-008 Â· DR-002 Â· DR-006 Â· NFR-A11Y-001
**Objective:** Add a reusable `MainHeroBanner` component to `packages/react/design_system/**` rendering a typed `main_banner`/`hero_banner` `ExperienceSectionDto` (artwork or deterministic gradient placeholder, eyebrow, headline, type/maturity pills, synopsis, curated CTA + contextual More Info) per the Crimson-Obsidian Studio design system and the Flutter Desktop hero pattern. Add a Consumer Web SDUI section renderer in `applications/web/frontend/**` mapping Admin-authored `main_banner`/`hero_banner` sections from `getHomeExperience` (with legacy `hero.titleId` fallback) to `MainHeroBanner`, rendered at the top of `/browse`. Update the Admin Studio device preview in `applications/web/admin/**` to render the same component for hero sections. Preserve frozen contracts (`main_banner` toolbox/backend types, OpenAPI), Flutter renderers, and Consumer Web auth/playback behavior.
**Depends on:** TASK-079, TASK-081, TASK-085
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/design_system.md`, `state/change_requests.md` (`CR-027`)
**Context pack:** `main_banner` already exists in Admin toolbox, backend `SECTION_TYPES`, shared models/OpenAPI, and Flutter Desktop `_DesktopHeroBanner`; Consumer Web `/browse` currently ignores `sections` and consumes only legacy `rails`. Hero copy rules mirror Desktop: headline = section `headline` ?? first item title ?? section title; subheadline = `subheadline` ?? first item synopsis; eyebrow shown when section title differs from headline; CTA from `ctaLabel`/`ctaHref`; artwork from `artworkUrl` with gradient fallback.
**Scope boundary:**
  - INCLUDED: `packages/react/design_system/**`, `applications/web/frontend/**`, `applications/web/admin/**`
  - EXCLUDED: `applications/backend/**`, `applications/flutter/**`, `packages/shared/**`, `packages/react/shared_models/**`, `packages/react/api_client/**`, `e2e/**`, `.specs/**`
**Tests first:** Add design-system Vitest + `axe-core` coverage for `MainHeroBanner` (populated/placeholder/CTA/More-Info states) and Consumer Web Vitest for the SDUI renderer (`main_banner`, `hero_banner`, legacy `hero.titleId` fallback, non-hero passthrough) with `0` `axe-core` violations.
**Verification target:** `pnpm --filter @tongdontv/react-design-system test && pnpm --filter @tongdontv/web-consumer test && typecheck && lint && build` (plus Admin build) exits 0.
**Done when:** Design-system + Consumer Web tests/typecheck/lint/build pass, Admin builds, a live preview shows the hero rendering Admin content, and `.specs/state/completed/TASK-089.md` is merged.
**Budget:** Active effort 1h (confidence: high) Â· max_iterations: 2 Â· escalate_if: contract gap in section DTO or axe violation
**Review required:** no   **Risk:** low

### TASK-094: Content Studio Backend â€” `live_tv` Type, Type-Filtered List, Delete/Bulk-Delete, CSV Import (`CR-032`)
**Slice:** S-010   **Lane:** content-studio   **Complexity:** L
**Governs:** CAP-003 Â· US-004 Â· US-005 Â· DR-001 Â· DR-004 Â· DR-005 Â· NFR-A11Y-001
**Objective:** Backend foundation for the Content Studio restructure: add `live_tv` to `TitleType` (shared models + OpenAPI enum + DB constraint/migration if present); add a repeatable/comma-separated `type` query filter (OR semantics) to `GET /admin/titles`; add `DELETE /api/v1/admin/titles/:id` (hard delete, `409` guard when the title is published, audited `cms.title.delete`) and `POST /api/v1/admin/titles/bulk-delete` (`{ ids }` â†’ per-id `{ id, status, error? }` results, single audit event); add `POST /api/v1/admin/titles/import/csv` (`{ rows: TitleWrite[] }`, max 500 rows) reusing the create path with per-row results and no batch abort. DTOs + `adminDeleteTitle`/`adminBulkDeleteTitles`/`adminImportTitlesCsv` client methods; coverage in `openapi.test.ts`.
**Depends on:** TASK-093
**Required capabilities:** backend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/api_contracts.md`, `state/change_requests.md` (`CR-032`), `implementation/infrastructure.md`
**Context pack:** Content module patterns from TASK-093 (`content.service.ts` `adminCreateTitle`, `requireRole`/audit, `createInMemoryContentRepository`), `TitleType` in `packages/react/shared_models`, migrations under `infrastructure/database/` if a type check constraint exists.
**Scope boundary:**
  - INCLUDED: `applications/backend/api/src/modules/content/**`, `applications/backend/services/content/**`, `packages/react/shared_models/**`, `packages/react/api_client/**`, `packages/shared/api_contracts/**`, `applications/backend/api/src/db/openapi.test.ts`, `infrastructure/database/**`
  - EXCLUDED: `applications/web/**`, `applications/flutter/**`, `applications/tv/**`, `native/**`, `e2e/**`
**Tests first:** Failing-first Vitest with stubbed repositories: type filter returns only matching types; delete removes draft + `409` on published; bulk-delete mixed results + audit; CSV import creates drafts, per-row errors don't abort, >500 rows `400`; RBAC `403` on all three new operations; `openapi.test.ts` extended.
**Verification target:** `pnpm --filter @tongdontv/api test && typecheck && lint && build && pnpm --filter @tongdontv/services test && pnpm --filter @tongdontv/react-api-client test && pnpm --filter @tongdontv/react-shared-models typecheck && lint && build` exits 0.
**Done when:** Verification target passes, scope check clean, and `.specs/state/completed/TASK-094.md` is merged.
**Budget:** Active effort 2h (confidence: medium) Â· max_iterations: 3 Â· escalate_if: delete must cascade beyond title/assets/rights or a DB type constraint needs a manual migration decision
**Review required:** no   **Risk:** medium

### TASK-095: Admin Navigation â€” Content Studio Per-Media Libraries & Import (`CR-032`)
**Slice:** S-010   **Lane:** content-studio   **Complexity:** S
**Governs:** CAP-003 Â· US-004 Â· DR-004 Â· NFR-A11Y-001
**Objective:** Restructure Admin navigation under root Content Studio: remove the `Content Library & Filters` level-3 entry; add level-2 entries Movies (`/content`), TV Shows (`/content/tv`), Live TV (`/content/live`), Videos (`/content/videos`), Shorts (`/content/shorts`), and Import (`/content/import`); keep Categories & Collections and Media Assets Manager groups. Update any nav-active-state helpers/tests that referenced the removed entry.
**Depends on:** TASK-094
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-032`)
**Context pack:** `applications/web/admin/src/lib/admin-navigation.ts` (Content Studio group ~L127), `admin-shell.tsx` action defs, existing nav tests.
**Scope boundary:**
  - INCLUDED: `applications/web/admin/src/lib/admin-navigation.ts`, `applications/web/admin/src/components/admin-shell.tsx`, `applications/web/admin/tests/**`
  - EXCLUDED: `applications/web/admin/src/app/**`, `applications/backend/**`, `packages/**`
**Tests first:** Failing-first Vitest: nav tree contains the five libraries + Import with the expected hrefs, `Content Library & Filters` absent, active-state resolves `/content/tv` etc. to Content Studio; `0` axe violations where a shell render is asserted.
**Verification target:** `pnpm --filter @tongdontv/admin test && typecheck && lint` exits 0.
**Done when:** Verification target passes, scope check clean, and `.specs/state/completed/TASK-095.md` is merged.
**Budget:** Active effort 45m (confidence: high) Â· max_iterations: 2 Â· escalate_if: nav model needs a shape change beyond level-2/3 entries
**Review required:** no   **Risk:** low

### TASK-096: Admin Per-Media Content Libraries â€” Parameterized List/Edit, Delete & Bulk Delete (`CR-032`)
**Slice:** S-010   **Lane:** content-studio   **Complexity:** L
**Governs:** CAP-003 Â· US-004 Â· US-005 Â· DR-004 Â· NFR-A11Y-001
**Objective:** Replace the single mixed library with five parameterized library routes â€” Movies `/content`, TV Shows `/content/tv`, Live TV `/content/live`, Videos `/content/videos`, Shorts `/content/shorts` â€” driven by one per-media config (type filter sent server-side via TASK-094 `type` param, create-draft type defaults, per-media table columns, edit-page section visibility incl. parent picker for season/episode and channel/stream fields for `live_tv`). Row action: replace Archive with Delete (confirm dialog) using `adminDeleteTitle`; toolbar gains selection-aware Bulk Delete (confirm, per-result toast incl. published-blocked ids) using `adminBulkDeleteTitles`. Remove the CR-031 Import Metadata card from `/content` (moved by TASK-097). `/content/[id]` URLs stay stable; its Back link returns to the title's media library. `0` axe violations.
**Depends on:** TASK-094, TASK-095
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-032`)
**Context pack:** Current `/content` page (toolbar, Advanced Filter drawer, select/bulk-submit, row actions incl. Archive) and `/content/[id]` edit page; `content-helpers.ts` type/status lists; TASK-094 client methods.
**Scope boundary:**
  - INCLUDED: `applications/web/admin/src/app/content/**`, `applications/web/admin/src/lib/content-helpers.ts`, `applications/web/admin/tests/**`
  - EXCLUDED: `applications/web/admin/src/lib/admin-navigation.ts`, `applications/web/admin/src/components/**`, `applications/backend/**`, `packages/**`
**Tests first:** Failing-first Vitest per library (route renders only its types via server `type` param, Delete replaces Archive, bulk delete flow + blocked-id reporting, create defaults per media, edit-page section visibility for series/live_tv), updated CR-016-era tests, `0` axe violations.
**Verification target:** `pnpm --filter @tongdontv/admin test && typecheck && lint && build` exits 0.
**Done when:** Verification target passes, scope check clean, and `.specs/state/completed/TASK-096.md` is merged.
**Budget:** Active effort 2-3h (confidence: medium) Â· max_iterations: 3 Â· escalate_if: existing CR-016 tests assert the removed Archive/mixed-library behavior and cannot be updated without weakening intent
**Review required:** no   **Risk:** medium

### TASK-097: Admin Import Wizards â€” TMDb, OMDb & CSV (`CR-032`)
**Slice:** S-010   **Lane:** content-studio   **Complexity:** M
**Governs:** CAP-003 Â· US-004 Â· US-005 Â· DR-004 Â· DR-005 Â· NFR-A11Y-001
**Objective:** New `/content/import` page (Content Studio > Import) with three stepped wizards: TMDb (search â†’ results â†’ confirm import as draft), OMDb (search/IMDb-id â†’ results â†’ confirm), and CSV (file picker â†’ client-side parse + preview table â†’ required-column check â†’ submit rows via TASK-094 `adminImportTitlesCsv` â†’ per-row results panel). Reuses CR-031 search/import endpoints and client methods; keys remain server-side only. Success toasts link to the created draft; errors surface per step. `0` axe violations.
**Depends on:** TASK-094, TASK-096
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/api_contracts.md`, `state/change_requests.md` (`CR-032`)
**Context pack:** CR-031 Import Metadata card logic on `/content` (source toggle, search, import, IMDb lookup) to be reworked into wizards; TASK-094 CSV endpoint/DTOs; `parseCsvList` helper precedent in `content-helpers.ts`.
**Scope boundary:**
  - INCLUDED: `applications/web/admin/src/app/content/import/**`, `applications/web/admin/tests/**`
  - EXCLUDED: `applications/web/admin/src/app/content/page.tsx`, `applications/web/admin/src/app/content/[id]/**`, `applications/backend/**`, `packages/**`
**Tests first:** Failing-first Vitest: TMDb wizard searchâ†’import, OMDb wizard IMDb-id path, CSV wizard parse/preview/submit with per-row results + missing-column error, step navigation/back, `0` axe violations.
**Verification target:** `pnpm --filter @tongdontv/admin test && typecheck && lint && build` exits 0.
**Done when:** Verification target passes, scope check clean, and `.specs/state/completed/TASK-097.md` is merged.
**Budget:** Active effort 2h (confidence: medium) Â· max_iterations: 3 Â· escalate_if: CSV shape needs columns beyond TitleWrite fields
**Review required:** no   **Risk:** medium

### TASK-090: Build Reusable Main Card Slider Component for Web (`main_card_slider`/`hero_carousel`) with Consumer Web SDUI Renderer & Admin Preview (`CR-028`)
**Slice:** S-010   **Lane:** web-design-system   **Complexity:** M
**Governs:** CAP-001 Â· CAP-006 Â· US-008 Â· DR-002 Â· DR-006 Â· NFR-A11Y-001
**Objective:** Add a reusable `MainCardSlider` component to `packages/react/design_system/**` rendering a typed `main_card_slider`/`hero_carousel` `ExperienceSectionDto` as an interactive landscape card carousel (active slide headline/subheadline/pills/CTA, thumbnail strip with roving selection, keyboard navigation, `maxItems` cap, empty state) per the Crimson-Obsidian Studio design system and the Flutter Desktop landscape pattern. Extend the Consumer Web SDUI renderer in `applications/web/frontend/**` to map slider sections to `MainCardSlider` rendered in authored order on `/browse`. Extend the Admin Studio device preview in `applications/web/admin/**` to render the same component for slider sections. Preserve frozen contracts, Flutter renderers, and Consumer Web auth/playback behavior.
**Depends on:** TASK-089
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/design_system.md`, `state/change_requests.md` (`CR-028`)
**Context pack:** `main_card_slider` already exists in Admin toolbox, backend `SECTION_TYPES`, shared models/OpenAPI, and Flutter Desktop (landscape rail); Consumer Web renderer from TASK-089 handles only hero types. Section copy overrides (`headline`/`subheadline`/`ctaLabel`/`ctaHref`/`artworkUrl`) apply to the active slide, mirroring `MainHeroBanner` fallback rules; `maxItems` caps visible slides (default all).
**Scope boundary:**
  - INCLUDED: `packages/react/design_system/**`, `applications/web/frontend/**`, `applications/web/admin/**`
  - EXCLUDED: `applications/backend/**`, `applications/flutter/**`, `packages/shared/**`, `packages/react/shared_models/**`, `packages/react/api_client/**`, `e2e/**`, `.specs/**`
**Tests first:** Add design-system Vitest + `axe-core` coverage for `MainCardSlider` (populated slides, thumbnail/keyboard selection, CTA override, `maxItems` cap, empty state) and Consumer Web Vitest for slider mapping (`main_card_slider`, `hero_carousel`, hero regression) with `0` `axe-core` violations.
**Verification target:** `pnpm --filter @tongdontv/react-design-system test && pnpm --filter @tongdontv/web-consumer test && typecheck && lint && build` (plus Admin build) exits 0.
**Done when:** Design-system + Consumer Web + Admin tests/typecheck/lint/build pass, a live preview shows the slider rendering Admin content, and `.specs/state/completed/TASK-090.md` is merged.
**Budget:** Active effort 1h (confidence: high) Â· max_iterations: 2 Â· escalate_if: contract gap in section DTO or axe violation
**Review required:** no   **Risk:** low

### TASK-091: Build Dedicated Desktop Vertical Thumbnail Banner Renderer (`vertical_thumbnail_banner`) (`CR-029`)
**Slice:** S-010   **Lane:** flutter-desktop   **Complexity:** M
**Governs:** CAP-001 Â· CAP-006 Â· US-008 Â· DR-002 Â· DR-006 Â· NFR-A11Y-001
**Objective:** In `applications/flutter/desktop/**` only, replace the generic portrait-rail rendering of `vertical_thumbnail_banner` with a dedicated `_DesktopVerticalThumbnailBanner` in `desktop_renderer.dart`: landscape backdrop (section `artworkUrl`, else mock banner/gradient placeholder via existing Desktop artwork helpers) showing the active title's copy (section `headline`/`subheadline`/`ctaLabel`/`ctaHref` overrides, then bound title/synopsis), type/maturity pills, accent CTA and More Info actions wired to existing `onCtaSelected`/`onTitleSelected` callbacks, plus a vertical switcher rail of portrait thumbnails (selection activates that title's backdrop/copy; focusable/keyboard-friendly; `maxItems` honored; empty state when no items). Preserve every other Desktop section renderer, bootstrap fallback pages, auth/profile/playback flows, and native runners. No DTO, shared-package, backend, Admin, or Web changes.
**Depends on:** TASK-027, TASK-077
**Required capabilities:** flutter, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/design_system.md`, `state/change_requests.md` (`CR-029`)
**Context pack:** Desktop is the only target platform for this series (owner direction 2026-12-19); TASK-089/TASK-090 Web components stay parked. Current code: `desktop_renderer.dart` case `vertical_thumbnail_banner` â†’ `_buildRailSection(context, posterWidth: 176)`; fallback pages in `desktop_experience.dart` already emit `vertical_thumbnail_banner` (TV Shows trending, Shorts spotlight, maxItems 12); Admin toolbox describes the widget as "Backdrop banner paired with a vertical switcher rail". Reuse `_DesktopHeroBanner` copy rules and `DesktopMockArtwork` placeholder behavior.
**Scope boundary:**
  - INCLUDED: `applications/flutter/desktop/**`
  - EXCLUDED: `applications/web/**`, `applications/backend/**`, `packages/**`, `e2e/**`, `.specs/**`
**Tests first:** Add Flutter widget tests for the vertical thumbnail banner (backdrop/copy of first item, thumbnail selection switching active title, CTA/More Info callbacks, `maxItems` cap, empty state) while keeping the existing desktop suite green.
**Verification target:** `flutter analyze --fatal-infos lib test && flutter test` in `applications/flutter/desktop` exits 0 (plus Windows debug build when available).
**Done when:** Desktop analyze/tests pass, a live desktop preview shows the banner + switcher rendering Admin content, and `.specs/state/completed/TASK-091.md` is merged.
**Budget:** Active effort 1h (confidence: high) Â· max_iterations: 2 Â· escalate_if: DTO/artwork gap or focus regression
**Review required:** no   **Risk:** low

### TASK-092: Complete Desktop Main Hero Banner Renderer (`main_banner`/`hero_banner`) (`CR-030`)
**Slice:** S-010   **Lane:** flutter-desktop   **Complexity:** M
**Governs:** CAP-001 Â· CAP-006 Â· US-008 Â· DR-002 Â· DR-006 Â· NFR-A11Y-001
**Objective:** In `applications/flutter/desktop/**` only, complete `_DesktopHeroBanner` in `desktop_renderer.dart` to the canonical Admin-widget rules: Admin `headline`/`subheadline`/`ctaLabel`/`ctaHref`/`artworkUrl` overrides win, otherwise the first bound title drives copy (headline = title, subheadline = synopsis, type/maturity pills) with a contextual `Watch {title}` CTA (href `/watch/{titleId}` when no Admin href) and a `More Info` action bound to that title. Render the CTA whenever a label resolves and `More Info` whenever a bound title + title callback exist (today both actions disappear when Admin sets no `ctaLabel`). Preserve leading-banner full-viewport sizing behind the floating header, non-leading framed sizing (clamped half-viewport, bottom-rounded clip), the `artworkUrl` â†’ mock section banner â†’ gradient/initials placeholder backdrop chain, eyebrow/pill/scrim presentation, every other Desktop renderer, fallback pages, auth/profile/playback flows, and native runners. No DTO, shared-package, backend, Admin, or Web changes.
**Depends on:** TASK-091
**Required capabilities:** flutter, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/design_system.md`, `state/change_requests.md` (`CR-030`)
**Context pack:** Desktop is the only target platform for this series (owner direction 2026-12-19); TASK-089/TASK-090 Web components stay parked. Current code: `_DesktopHeroBanner` renders headline/subheadline/pills correctly but gates the whole actions row on `section.ctaLabel` (no contextual Watch fallback, More Info hidden without an Admin CTA). Canonical reference: design-system `MainHeroBanner` fallback rules (TASK-089). Admin toolbox: "Primary spotlight hero for Mix, Movies, TV Shows, Videos or Live TV." Existing suite asserts leading-hero full-viewport rects (`desktop-hero-fallback-mix-hero` 1400Ã—900) and CTA keys; fallback heroes carry Admin `ctaLabel`s so they must stay green.
**Scope boundary:**
  - INCLUDED: `applications/flutter/desktop/**`
  - EXCLUDED: `applications/web/**`, `applications/backend/**`, `packages/**`, `e2e/**`, `.specs/**`
**Tests first:** Add focused Flutter widget tests for the Desktop hero (first-title copy/pills + contextual Watch href + More Info routing, Admin overrides winning, leading fill-viewport vs non-leading framed sizing, artwork fallback chain, no-items title-only state) while keeping the existing desktop suite green.
**Verification target:** `flutter analyze --fatal-infos lib test && flutter test` in `applications/flutter/desktop` exits 0 (plus Windows debug build when available).
**Done when:** Desktop analyze/tests pass, a live desktop preview shows the hero rendering Admin content, and `.specs/state/completed/TASK-092.md` is merged.
**Budget:** Active effort 1h (confidence: high) Â· max_iterations: 2 Â· escalate_if: fallback-page sizing regression or CTA routing change
**Review required:** no   **Risk:** low

### TASK-093: Astral-Style Desktop Main Hero Banner Redesign (`main_banner`/`hero_banner`) (`CR-031`)
**Slice:** S-010   **Lane:** flutter-desktop   **Complexity:** L
**Governs:** CAP-001 Â· CAP-006 Â· US-008 Â· DR-002 Â· DR-006 Â· NFR-A11Y-001
**Objective:** In `applications/flutter/desktop/**` only, restyle `_DesktopHeroBanner` to the owner's Astral reference: details area with a large outlined two-digit index number beside the bold headline, a meta line (maturity/type pills + `Genre: â€¦` from the section `genres` when authored; star icons only from a real score â€” none exists in the frozen DTO, so none render), and exactly the Watch CTA + More Info actions (NO session schedule, NO book-session button). Make the hero a slider over the bound items (`maxItems` cap): numbered portrait poster cards (two-digit number above card, title label below) plus circular prev/next pagination buttons on the backdrop; selecting a card/button wraps prev/next and re-targets backdrop/number/copy/actions to that item (Admin headline/subheadline/ctaLabel/ctaHref/artworkUrl overrides still win when authored). Hidden slider when <2 items; no `Today`/`Tomorrow` or top section headers in the hero. Preserve leading full-viewport vs non-leading framed sizing, the artwork/mock/placeholder backdrop chain (per active item), every other Desktop renderer, fallback pages, auth/profile/playback flows, DTO and contracts. No backend/shared/Web changes (per-title `genres` hydration gap is a documented follow-up).
**Depends on:** TASK-092
**Required capabilities:** flutter, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/design_system.md`, `state/change_requests.md` (`CR-031`)
**Context pack:** Desktop-only series; TASK-089/090 Web parked. Current `_DesktopHeroBanner` is stateless, first-item only, eyebrow + pills + synopsis + actions (CR-030 rules must be preserved: contextual `Watch {title}` â†’ `/watch/{id}`). Reference image: `uploads/image-4.webp` (owner-supplied). Fallback page builders (`desktop_experience.dart`) emit heroes with 0â€“1 items, so the redesign must degrade gracefully; existing tests assert leading-hero rects (1400Ã—900 @1400Ã—900) and `desktop-hero-*`/`desktop-cta-*`/`desktop-hero-info-*` keys.
**Scope boundary:**
  - INCLUDED: `applications/flutter/desktop/**`
  - EXCLUDED: `applications/web/**`, `applications/backend/**`, `packages/**`, `e2e/**`, `.specs/**`
**Tests first:** Extend `desktop_main_hero_test.dart`: number marker per active item, genre line from section genres, card selection switching copy/actions, prev/next wrap-around, no schedule/book strings, single/no-item heroes hide the slider; keep the existing suite green.
**Verification target:** `flutter analyze --fatal-infos lib test && flutter test` in `applications/flutter/desktop` exits 0 (plus Windows debug build when available).
**Done when:** Desktop analyze/tests pass, a live desktop preview shows the Astral-style hero rendering Admin content, and `.specs/state/completed/TASK-093.md` is merged.
**Budget:** Active effort 2h (confidence: medium) Â· max_iterations: 2 Â· escalate_if: fallback layout regression or missing artwork for active items
**Review required:** no   **Risk:** low

### TASK-098: Standalone New Title page and import workflow fixes (`CR-032` follow-up)
**Slice:** S-010   **Lane:** web-admin   **Complexity:** S
**Governs:** CAP-003 Â· US-004 Â· DR-002
**Objective:** Move the manual title-creation form out of the Content Studio library page into its own `/content/new` route (`?library=movies|tv|live|videos|shorts`), extract it as `components/import/create-title-form.tsx`, redirect legacy `?section=create` deep-links to it, and fix the TMDb/OMDb/CSV import workflow so a completed import refreshes the visible library.
**Depends on:** TASK-097
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-032`)
**Context pack:** Delivered directly on `main` by the owner's session; this definition was reconstructed from the merged evidence `.specs/state/completed/TASK-098.md` so the spec set and the evidence set stay consistent (`specs.sh check --strict` fails on evidence files with no task definition).
**Scope boundary:**
  - INCLUDED: `applications/web/admin/src/app/content/new/**`, `applications/web/admin/src/components/import/**`, `applications/web/admin/src/app/content/page.tsx`
  - EXCLUDED: `applications/web/frontend/**`, `applications/backend/**`, `packages/**`, `e2e/**`
**Tests first:** Admin tests covering the new-title route, the legacy `?section=create` redirect, and post-import library refresh.
**Verification target:** `pnpm --filter @tongdontv/admin test && typecheck && lint && build` exits 0.
**Done when:** Works on `main` and `.specs/state/completed/TASK-098.md` is merged.
**Budget:** Active effort 1h (confidence: high) Â· max_iterations: 2 Â· escalate_if: â€”
**Review required:** no   **Risk:** low

### TASK-099: Separate List, Edit and Import surfaces; resolve WF-001 menu (`CR-032` follow-up)
**Slice:** S-010   **Lane:** web-admin   **Complexity:** S
**Governs:** CAP-003 Â· US-004 Â· DR-002
**Objective:** Make every Content Studio library route list-only, move the import wizards onto a dedicated `/content/import-wizard` route with its own library switcher and `?source=tmdb|omdb|csv` preselection, redirect legacy `?section=import` deep-links there, and keep editing on `/content/[id]`.
**Depends on:** TASK-098
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-032`)
**Context pack:** Delivered directly on `main` by the owner's session; this definition was reconstructed from the merged evidence `.specs/state/completed/TASK-099.md`. Several `/content` suites still assert the pre-split inline import section (see `state/known_issues.md`) and are being repaired separately.
**Scope boundary:**
  - INCLUDED: `applications/web/admin/src/app/content/import-wizard/**`, `applications/web/admin/src/app/content/page.tsx`
  - EXCLUDED: `applications/web/frontend/**`, `applications/backend/**`, `packages/**`, `e2e/**`
**Tests first:** Admin tests asserting the list-only library page, the import-wizard route, and the legacy deep-link redirects.
**Verification target:** `pnpm --filter @tongdontv/admin test && typecheck && lint && build` exits 0.
**Done when:** Works on `main` and `.specs/state/completed/TASK-099.md` is merged.
**Budget:** Active effort 1h (confidence: high) Â· max_iterations: 2 Â· escalate_if: â€”
**Review required:** no   **Risk:** low

### TASK-100: Restore green trunk â€” spec scope ordering, dead code, dependency advisories, and claim-artifact cleanup (`CR-033`)
**Slice:** S-011   **Lane:** platform (devops)   **Complexity:** S
**Governs:** CAP-001 Â· DR-005 Â· DR-006
**Objective:** Return `main` to a green CI baseline by (a) adding the missing `Depends on` edges for every pair of tasks whose `INCLUDED` scopes are identical (`TASK-077` â†’ `TASK-027`; `TASK-080` â†’ `TASK-060`, `TASK-065`, `TASK-070`, `TASK-072`), (b) deleting the unused `TITLE_COLUMNS` constant in `content.repository.ts`, (c) pinning `pnpm.overrides.postcss` to `>=8.5.23` in the root manifest and regenerating the lockfile so all four open `postcss` advisories resolve, and (d) removing the 13 `.specs/coordination/claims/*.claim.md` artifacts that were wrongly merged into `main` (protocol Â§3.3). No application behaviour may change.
**Depends on:** â€”
**Required capabilities:** devops, backend, testing
**Execution mode:** ai_executable
**Spec refs:** `coordination/protocol.md` (Â§3.3 claim branches, Â§4 scope enforcement, Â§7 merge authority), `implementation/infrastructure.md` (CI/CD gates), `state/change_requests.md` (`CR-033`)
**Context pack:** Verified failing gates on trunk: `specs.sh check --strict` (17 identical-scope pairs), `pnpm run lint` (unused `TITLE_COLUMNS`), `pnpm audit --prod --audit-level=high` (2 high + 2 moderate `postcss` via `next`, patched at `>=8.5.23`). The two red admin harness tests are deliberately out of scope; they belong to `TASK-099` because `applications/web/admin/**` is claimed by `TASK-088`. Do not weaken or skip any check; do not touch `.specs/tools/specs.sh`.
**Scope boundary:**
  - INCLUDED: `.specs/execution/tasks.md`, `.specs/state/change_requests.md`, `.specs/coordination/claims/**`, `applications/backend/api/src/modules/content/content.repository.ts`, `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `.github/workflows/ci.yml`
  - EXCLUDED: `applications/web/**`, `applications/flutter/**`, `e2e/**`, `packages/**`, `design-evidence/**`, `.specs/tools/**`
**Tests first:** Re-run `bash .specs/tools/specs.sh check --strict`, `pnpm run lint` and `pnpm audit --prod --audit-level=high` to capture the failures before editing, then prove each goes green after.
**Verification target:** `bash .specs/tools/specs.sh check --strict`, `pnpm install --frozen-lockfile`, `pnpm run lint`, `pnpm run typecheck`, `pnpm run build` and `pnpm audit --prod --audit-level=high` all exit 0. The two `@tongdontv/admin` harness suites that abort on a duplicate React instance are excluded here by design and are owned by the concurrent admin-lane session; `pnpm -r test` must show only those two known failures and nothing else.
**Done when:** Trunk gates above are green, `specs.sh scope TASK-098` shows no out-of-scope file, and `.specs/state/completed/TASK-098.md` is merged.
**Budget:** Active effort 1â€“2h (confidence: high) Â· max_iterations: 3 Â· escalate_if: the `postcss` override breaks `next build`
**Review required:** yes   **Risk:** low

### TASK-101: Per-item Categories, Collections, Genres & Tags on every Content Studio item; remove standalone Categories & Collections surface (`CR-036`)
**Slice:** S-010   **Lane:** web-admin + api   **Complexity:** M
**Governs:** CAP-003 Â· US-004 Â· US-005
**Objective:** Remove the standalone "Categories & Collections" Admin page/nav group (`/content/collections`, `cnt-collections`); add Category + Collections fields to the shared `/content/[id]` editor (all five libraries: Movies, TV Shows, Live TV, Videos, Shorts) copying the Person edit pattern (`content/persons/[id]/page.tsx` General card: Category dropdown from `adminListCategories()`, searchable Tag checkboxes from `adminListTags()`). Genres/Tags already exist there and stay. Backend: `titles.category_id` migration (FK to `categories`), `categoryId` + `collectionIds` accepted on title write (validated against existing category/collections), serialized in `metadata`, collection membership synced to canonical `collection_items`. Legacy `?section=collections` redirects to `/content`.
**Depends on:** TASK-096
**Required capabilities:** frontend, backend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/api_contracts.md`, `state/change_requests.md` (`CR-036`)
**Context pack:** Person General card (`content/persons/[id]/page.tsx` lines 423â€“488), shared editor Metadata categories (`content/[id]/page.tsx`), `content.schema.ts` `TitleWriteSchema`, `content.repository.ts` collections + `buildTitleValues`/`mapTitleRow`, `admin-navigation.ts` `cnt-collections`.
**Scope boundary:**
  - INCLUDED: `applications/web/admin/src/app/content/**`, `applications/web/admin/src/lib/admin-navigation.ts`, `applications/web/admin/tests/**`, `applications/backend/api/src/modules/content/**`, `applications/backend/api/src/modules/taxonomy/**`, `applications/backend/api/migrations/**`, `packages/react/shared_models/**`, `packages/react/api_client/**`, `packages/shared/api_contracts/**`, `e2e/tests/admin-live.spec.ts`, `.specs/state/change_requests.md`, `.specs/execution/tasks.md`, `.specs/state/completed/TASK-101.md`
  - EXCLUDED: `applications/web/frontend/**`, `applications/flutter/**`, `applications/backend/services/**`, `packages/react/design_system/**`
**Tests first:** API tests for category/collectionIds round-trip + unknown-id rejection + collection_items sync; admin tests for the four fields on the edit page (incl. a live_tv item), nav removal, and legacy redirect. Update the suites that asserted the removed surface (CR-007 module-2, CR-009 shell, CR-032 navigation, admin-live E2E) rather than deleting coverage.
**Verification target:** `pnpm --filter @tongdontv/admin test && typecheck && lint && build` and `pnpm --filter @tongdontv/api test && typecheck && lint` exit 0; `bash .specs/tools/specs.sh check --strict` 0 failures.
**Done when:** `specs.sh scope TASK-101` shows no out-of-scope file and `.specs/state/completed/TASK-101.md` evidence is written.
**Budget:** Active effort 2h (confidence: medium) Â· max_iterations: 3 Â· escalate_if: the uncommitted taxonomy WIP on this tree conflicts with the new migration
**Review required:** no   **Risk:** low-medium

### TASK-102: Manage Collections, Genres & Tags from every library menu; media edit only assigns existing items (`CR-037`)
**Slice:** S-010   **Lane:** web-admin + api   **Complexity:** M
**Governs:** CAP-003 Â· US-004 Â· US-005
**Objective:** Follow-up to CR-036/TASK-101: taxonomy creation moves out of media edit mode into per-menu management. Each of the five library menus (Movies, TV Shows, Live TV, Videos, Shorts) gains level-3 entries â€” Collections, Genres, Tags â€” linking to shared management pages scoped by origin (`?from=<libraryId>`, shared sets not per-library silos). Restores a Collections management page (`/content/collections`) with per-library usage counts; adds a first-class `genres` table + `/admin/genres` CRUD (mirroring taxonomy/tags) with per-library usage; tags page gains a library chip row with counts. The shared `/content/[id]` editor becomes assignment-only: Genres/Tags free-text entry removed (pick from managed items, link to manage), Categories/Collections pickers unchanged. Title writes validate `genres[]` against the genres table (`ERR_VALIDATION` on unknown names).
**Depends on:** TASK-101
**Required capabilities:** frontend, backend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/api_contracts.md`, `state/change_requests.md` (`CR-037`)
**Context pack:** `admin-navigation.ts` library level-2 groups + `cnt-person` group, `/content/tags` + `/content/categories` management pages, taxonomy module (`src/modules/taxonomy/`), shared editor Genres/Tags/Categories/Collections sections (`content/[id]/page.tsx`), `content.schema.ts`, `content.repository.ts` (genres jsonb), `content.service.ts` `validateTitleTaxonomy`.
**Scope boundary:**
  - INCLUDED: `applications/web/admin/src/app/content/**`, `applications/web/admin/src/lib/admin-navigation.ts`, `applications/web/admin/src/lib/content-helpers.ts`, `applications/web/admin/tests/**`, `applications/backend/api/src/modules/content/**`, `applications/backend/api/src/modules/taxonomy/**`, `applications/backend/api/migrations/**`, `packages/react/shared_models/**`, `packages/react/api_client/**`, `packages/shared/api_contracts/**`, `e2e/tests/admin-live.spec.ts`, `.specs/state/change_requests.md`, `.specs/execution/tasks.md`, `.specs/state/completed/TASK-102.md`
  - EXCLUDED: `applications/web/frontend/**`, `applications/flutter/**`, `applications/backend/services/**`, `packages/react/design_system/**`
**Tests first:** API tests for genre CRUD + unknown-genre rejection on title write + genre assignment round-trip; admin tests for level-3 entries under all five libraries, assign-only editor (no free-text genre creation), management pages with `?from=` scoping. Repoint (don't delete) the CR-036-era assertions.
**Verification target:** `pnpm --filter @tongdontv/admin test && typecheck && lint && build` and `pnpm --filter @tongdontv/api test && typecheck && lint` exit 0 (pre-existing unrelated failures documented in evidence); `bash .specs/tools/specs.sh check --strict` 0 failures.
**Done when:** `specs.sh scope TASK-102` shows no CR-037 out-of-scope file (pre-existing WIP noise excluded) and `.specs/state/completed/TASK-102.md` evidence is written.
**Budget:** Active effort 3h (confidence: medium) Â· max_iterations: 3 Â· escalate_if: the genres table conflicts with stored `titles.genres` jsonb values from imports (seed-if-missing strategy covers it)
**Review required:** no   **Risk:** low-medium

### TASK-104: Admin Panel UI Cleanup and Improvement (`CR-038`)
**Slice:** S-010   **Lane:** web-admin   **Complexity:** M
**Governs:** CAP-003 Â· US-004 Â· CAP-006
**Objective:** Implement CR-038 verbatim on main: (1) Global â€” remove "Admin Studio" logo sub, all Level-3 menu descriptions + `description` field, "Level 3 Sections" kicker; header breadcrumbs-only (no H1 row); wider sidebar/sub-sidebar padding and improved spacing throughout. (2) Content Studio â€” icon-only + hover-tooltip action buttons on every library page (Submit for review, Bulk Approve, Bulk Publish, Send to Draft, Territorial Rights, Delete Selected, Advanced Filter, Import, New Draft) in a one-row toolbar; no in-page duplicate breadcrumbs; Person independent of Movies routing (resolveActiveLevel2/dock prefer Person for /content/persons|ategories|ags, and its level-3 Categories/Tags are Person's own); New Title/New Draft scoped per-library (shell CTA carries ?library=<active>, library pages already scoped); real Media & Assets Manager at /content/assets replacing dead ?section=assets link. (3) App Experience â€” Pages list fullwidth; Widget Studio Section->Widget rename, sticky toolbox/properties panes, collapsible categories, square 2-column widget thumbnails (icon+add+name), draggable stack with drop indicator, tabbed Widget Properties, device preview (desktop/mobile/tablet/TV icons in page header) opening a dimmed/blurred modal.
**Depends on:** TASK-102
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-038`)
**Context pack:** `components/admin-shell.tsx`, `components/admin-icons.tsx`, `lib/admin-navigation.ts`, `app/globals.css`, `app/content/**` (page.tsx toolbar, persons/*, new/*, assets), `app/experience/page.tsx`, `app/experience/studio/page.tsx`, `lib/experience-helpers.ts`, `app/roadmap/page.tsx` (renders l3.description).
**Scope boundary:**
  - INCLUDED: `applications/web/admin/src/**`, `applications/web/admin/tests/**`, `e2e/tests/admin-live.spec.ts`, `.specs/state/change_requests.md`, `.specs/execution/tasks.md`, `.specs/state/completed/TASK-104.md`
  - EXCLUDED: `applications/web/frontend/**`, `applications/flutter/**`, `applications/backend/**`, `packages/**`
**Tests first:** new admin-ui-cleanup suite (logo sub gone, no descriptions rendered, no Level 3 kicker, header single row, icon-only toolbar buttons keep aria-labels + counts, Person resolves independent, per-library New Draft href, Assets Manager route present, Widget Studio rename + sticky panes + collapsible categories + 2-col square widgets + modal preview). Repoint CR-009/CR-019/bulk/navigation assertions to the new labels; do not delete coverage.
**Verification target:** `pnpm --filter @tongdontv/admin test && typecheck && lint && build` exit 0 (pre-existing unrelated failures documented); `bash .specs/tools/specs.sh check --strict` 0 failures.
**Done when:** `specs.sh scope TASK-104` shows no CR-038 out-of-scope file (pre-existing WIP noise excluded) and `.specs/state/completed/TASK-104.md` evidence is written.
**Budget:** Active effort 4h (confidence: medium) Â· max_iterations: 3 Â· escalate_if: Button component cannot render icon-only without design-system change (use native icon buttons instead)
**Review required:** no   **Risk:** low-medium

### TASK-103: WF-001 Scheduled Publish & Rights-Expiry Worker (`CR-034`)
**Slice:** S-010   **Lane:** media-publishing   **Complexity:** M
**Governs:** CAP-003 Â· US-005 Â· DR-002 Â· DR-004
**Objective:** Add a periodic worker sweep that promotes due `scheduled` titles only after re-evaluating server-side publish blockers, unpublishes titles whose allowed territory rights are no longer active, and records append-only system audit events. Use conditional status updates for race safety and idempotency; provide in-memory and PostgreSQL repository implementations without changing APIs, schema, status enums, or DTOs.
**Depends on:** TASK-014
**Required capabilities:** backend, testing
**Execution mode:** ai_executable
**Spec refs:** `domain/workflows.md` (`WF-001`), `domain/domain_rules.md` (editorial lifecycle, DR-002, DR-004), `domain/user_stories.md` (`US-005`), `state/change_requests.md` (`CR-034`), `implementation/backend_guide.md`, `implementation/infrastructure.md`
**Context pack:** Follow `transcode_worker.ts` repository patterns; reuse `evaluatePublishBlockers`, audit metadata redaction, and the existing `titles`/`media_assets`/`territory_rights`/`audit_events` schema. Rights expiry transitions to existing `draft` status; a new `unpublished` status is out of scope.
**Scope boundary:**
  - INCLUDED: `applications/backend/workers/media/publish_scheduler.ts`, `applications/backend/workers/media/publish_scheduler.test.ts`, `applications/backend/workers/media/index.ts`
  - EXCLUDED: `applications/backend/api/**`, `applications/backend/services/**`, `applications/web/**`, `applications/flutter/**`, `packages/**`, `e2e/**`, `infrastructure/**`
**Tests first:** Cover due/not-due promotion, fire-time blockers, expired/active/disallowed rights, idempotency, manual-transition race, audit rows, and redacted metadata.
**Verification target:** `pnpm --filter @tongdontv/workers test && typecheck && lint && build` exits 0; scope check is clean.
**Done when:** Verification passes and `.specs/state/completed/TASK-103.md` is merged.
**Budget:** Active effort 2h (confidence: medium) Â· max_iterations: 3 Â· escalate_if: schema lacks a required field or blocker semantics require a contract change
**Review required:** yes   **Risk:** low

### TASK-105: Admin-controllable Live TV guide widget (`CR-039`)
**Slice:** S-010   **Lane:** api + web-admin + flutter-desktop   **Complexity:** M
**Governs:** CAP-003 - US-004 - CAP-006
**Objective:** Add the dedicated `live_tv_guide` experience widget end to end: additive section/starter enum values in shared models, OpenAPI, backend schema/service; Admin Studio toolbox entry, layout/data controls, starter page default and page directory description; desktop fixed Live TV screen honouring channel, genre, max-channel, hero-mode and Movies-tab bindings over the bundled mock schedule; web renderer safely ignores the widget. Schedule/EPG storage and endpoint remain a follow-up slice.
**Depends on:** TASK-104
**Required capabilities:** frontend, backend, flutter-desktop, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `contracts/api_contracts.md`, `state/change_requests.md` (`CR-039`)
**Context pack:** `packages/react/shared_models/src/index.ts`, `packages/shared/api_contracts/openapi.json`, `applications/backend/api/src/modules/content/content.{schema,service,test}.ts`, `applications/web/admin/src/lib/experience-helpers.ts`, `applications/web/admin/src/app/experience/{page,studio/page}.tsx`, `applications/flutter/desktop/lib/src/{desktop_app,desktop_live_tv}.dart`, `applications/flutter/desktop/test/{desktop_experience,desktop_live_tv}_test.dart`.
**Scope boundary:**
  - INCLUDED: `packages/react/shared_models/**`, `packages/shared/api_contracts/**`, `applications/backend/api/src/modules/content/**`, `applications/web/admin/src/**`, `applications/web/admin/tests/admin-live-tv-guide.test.ts`, `applications/flutter/desktop/lib/src/desktop_app.dart`, `applications/flutter/desktop/lib/src/desktop_live_tv.dart`, `applications/flutter/desktop/test/desktop_live_tv_test.dart`, `applications/flutter/desktop/test/desktop_experience_test.dart`, `.specs/state/change_requests.md`, `.specs/execution/tasks.md`, `.specs/state/completed/TASK-105.md`
  - EXCLUDED: `applications/web/frontend/**` (renderer already skips unknown types), `applications/backend/services/**`, `e2e/**`, `infrastructure/**`, schedule/EPG storage migrations and endpoints
**Tests first:** desktop tests for guide channel resolution (match + synthesized unmatched, deterministic, genre filter, max channels, explicit empty source, pinned hero, hidden Movies tab) and `live_tv_guide` bootstrap bindings; API test for live_tv_guide save/hydrate/DR-002 bootstrap + starter page defaults; admin helper tests for toolbox/meta/draft/starter/payload preservation.
**Verification target:** `flutter analyze` and `flutter test` in `applications/flutter/desktop`; `pnpm --filter @tongdontv/api test && typecheck`; `pnpm --filter @tongdontv/admin test -- tests/admin-live-tv-guide.test.ts tests/admin-cr017-experience.test.tsx tests/admin-cr019-experience-pages.test.tsx && typecheck && lint` exit 0 (pre-existing unrelated warnings/failures documented).
**Done when:** Verification passes and `.specs/state/completed/TASK-105.md` records evidence; schedule/EPG endpoint is explicitly left for the next slice.
**Budget:** Active effort 2h (confidence: medium) - max_iterations: 3 - escalate_if: new DTO fields or a schema migration are needed, or existing seeded published pages must change shape
**Review required:** yes   **Risk:** low-medium

### TASK-106: Live TV schedule storage, endpoints and desktop consumption (`CR-040`)
**Slice:** S-010   **Lane:** api + flutter-desktop   **Complexity:** M
**Governs:** CAP-003 - US-004 - CAP-006 - DR-002 - DR-004
**Objective:** Move the Live TV schedule/EPG out of the bundled mock: add the `live_tv_programmes` table keyed to `live_tv` titles, repository methods (in-memory + PostgreSQL), a DR-002 public `GET /api/v1/live-tv/schedule` endpoint with `from`/`to`/`channel` filtering, audited admin read/replace endpoints, OpenAPI/shared-contract updates, and networking/desktop consumption that maps fetched channels to the fixed Live TV screen and falls back to the bundled mock when the request fails or returns no scheduled channels.
**Depends on:** TASK-105
**Required capabilities:** backend, flutter-desktop, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/api_contracts.md`, `contracts/database_schema.md`, `state/change_requests.md` (`CR-040`)
**Context pack:** `applications/backend/api/src/modules/content/content.{repository,service,controller,router,schema,test}.ts`, `applications/backend/api/migrations/20261219180000_live_tv_stream_fields.sql`, `packages/flutter/networking/lib/src/{api_client,models}.dart`, `packages/flutter/networking/test/api_client_test.dart`, `applications/flutter/desktop/lib/src/{desktop_app,desktop_live_tv}.dart`, `applications/flutter/desktop/test/{desktop_live_tv,desktop_experience}_test.dart`, `packages/shared/api_contracts/openapi.json`.
**Scope boundary:**
  - INCLUDED: `applications/backend/api/migrations/20261222000000_live_tv_schedule*.sql`, `applications/backend/api/src/modules/content/**`, `packages/flutter/networking/**`, `applications/flutter/desktop/lib/src/desktop_app.dart`, `applications/flutter/desktop/lib/src/desktop_live_tv.dart`, `applications/flutter/desktop/test/desktop_live_tv_test.dart`, `applications/flutter/desktop/test/desktop_experience_test.dart`, `packages/shared/api_contracts/openapi.json`, `.specs/contracts/api_contracts.md`, `.specs/contracts/database_schema.md`, `.specs/state/change_requests.md`, `.specs/execution/tasks.md`, `.specs/state/completed/TASK-106.md`
  - EXCLUDED: `applications/web/**` (Admin schedule editor UI is a later slice), `applications/web/frontend/**`, `applications/backend/services/**`, `e2e/**`, `infrastructure/**`, unrelated WIP files
**Tests first:** backend tests for admin schedule get/replace round-trip + replacement, public window/channel filtering, DR-002 visibility (draft, future publish, territory, non-live_tv), validation (`from >= to`, `start >= end`, non-live_tv channel), role denial and success audit; networking test for `/api/v1/live-tv/schedule` parsing/query; desktop tests for schedule mapping, guide bindings over fetched channels and mock fallback on failed/empty schedule.
**Verification target:** `pnpm --filter @tongdontv/api test && typecheck`; `flutter test` in `packages/flutter/networking` and `applications/flutter/desktop` plus `flutter analyze` in desktop; `bash .specs/tools/specs.sh check` exit clean.
**Done when:** Verification passes, the new migration is applied locally for the live demo seed (if database reachable), and `.specs/state/completed/TASK-106.md` records evidence.
**Budget:** Active effort 3h (confidence: medium) - max_iterations: 3 - escalate_if: existing published experience pages must change shape or the desktop fixed visual structure would need to change
**Review required:** yes   **Risk:** low-medium

### TASK-107: Admin Live TV Schedule & EPG editor (`CR-041`)
**Slice:** S-010   **Lane:** web-admin + react-shared   **Complexity:** M
**Governs:** CAP-003 - US-004 - CAP-006
**Objective:** Complete the Live TV module in Admin: add shared schedule DTOs and React API-client methods for the CR-040 admin schedule endpoints, build the `/content/live/schedule` channel/programme editor (channel picker, editable programme rows, validation, save/replace, reload, toasts, loading/empty/error states), and link to it from the Live TV navigation, library toolbar and channel edit page.
**Depends on:** TASK-106
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-041`)
**Context pack:** `packages/react/shared_models/src/index.ts`, `packages/react/api_client/src/index.ts`, `packages/react/api_client/src/client.test.ts`, `applications/web/admin/src/app/content/{page.tsx,genres/page.tsx}`, `applications/web/admin/src/app/content/[id]/page.tsx`, `applications/web/admin/src/lib/{admin-navigation.ts,content-helpers.ts}`, `applications/web/admin/tests/admin-cr032-libraries.test.tsx`, `applications/web/admin/tests/admin-cr032-navigation.test.ts`.
**Scope boundary:**
  - INCLUDED: `packages/react/shared_models/src/index.ts`, `packages/react/api_client/src/index.ts`, `packages/react/api_client/src/client.test.ts`, `applications/web/admin/src/app/content/live/schedule/page.tsx`, `applications/web/admin/src/app/content/page.tsx`, `applications/web/admin/src/app/content/[id]/page.tsx`, `applications/web/admin/src/lib/admin-navigation.ts`, `applications/web/admin/tests/admin-live-tv-schedule.test.tsx`, `applications/web/admin/tests/admin-cr032-navigation.test.ts`, `.specs/contracts/ui_contracts.md`, `.specs/state/change_requests.md`, `.specs/execution/tasks.md`, `.specs/state/completed/TASK-107.md`
  - EXCLUDED: `applications/backend/**`, `applications/flutter/**`, `packages/flutter/**`, `applications/web/frontend/**`, `e2e/**`, `infrastructure/**`, unrelated WIP files (`globals.css`, `admin-ui-cleanup.test.tsx`, `TASK-104.md`, `TASK-105/106` deliverables)
**Tests first:** api-client test for GET query encoding + PUT body; admin page tests for channel list loading (empty and populated), default/URL-selected channel schedule load, add/edit/remove programme rows, client validation (missing title, end before start, max 500), PUT replace payload with ISO timestamps, success/error toasts, channel switching, and axe-core zero violations; navigation test asserting the Live TV "Schedule & EPG" sub-entry.
**Verification target:** `pnpm --filter @tongdontv/react-api-client test && typecheck`; `pnpm --filter @tongdontv/admin test -- tests/admin-live-tv-schedule.test.tsx tests/admin-cr032-navigation.test.ts tests/admin-cr032-libraries.test.tsx && typecheck && lint && build` exit 0 (pre-existing unrelated failures documented).
**Done when:** Verification passes and `.specs/state/completed/TASK-107.md` records evidence.
**Budget:** Active effort 3h (confidence: medium) - max_iterations: 3 - escalate_if: backend contract changes are needed or existing admin routes/pages must change behavior
**Review required:** yes   **Risk:** low

### TASK-108: Live TV taxonomy decision + Create Channel & Stream module (\CR-042\)
**Slice:** S-010   **Lane:** web-admin   **Complexity:** M
**Governs:** CAP-003 - US-004 - CAP-006 - DR-002
**Objective:** Resolve the Live TV Collections/Genres/Tags question (keep, shared taxonomy with managed genres feeding the public guide category) and implement the dedicated \/content/live/create\ "Create Channel & Stream" Admin module over the existing \POST /api/v1/admin/titles\ contract, with channel/stream fields, assign-only Category/Collections/Genres/Tags pickers, validation, loading/error/success states, and entry points from the Live TV navigation, library toolbar, legacy redirect and schedule empty state.
**Depends on:** TASK-107
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** \contracts/ui_contracts.md\, \state/change_requests.md\ (\CR-042\), \state/change_requests.md\ (\CR-036\, \CR-037\)
**Context pack:** \pplications/web/admin/src/app/content/{page.tsx,new/page.tsx,live/schedule/page.tsx}\, \pplications/web/admin/src/components/import/create-title-form.tsx\, \pplications/web/admin/src/app/content/[id]/page.tsx\, \pplications/web/admin/src/lib/{admin-navigation.ts,content-helpers.ts}\, \packages/react/api_client/src/index.ts\, \packages/react/shared_models/src/index.ts\, \pplications/backend/api/src/modules/content/content.service.ts\.
**Scope boundary:**
  - INCLUDED: \pplications/web/admin/src/app/content/live/create/page.tsx\, \pplications/web/admin/src/components/live-tv/live-tv-create-screen.tsx\, \pplications/web/admin/src/app/content/new/page.tsx\, \pplications/web/admin/src/app/content/page.tsx\, \pplications/web/admin/src/app/content/live/schedule/page.tsx\, \pplications/web/admin/src/lib/admin-navigation.ts\, \pplications/web/admin/tests/admin-live-tv-create.test.tsx\, \pplications/web/admin/tests/admin-live-tv-schedule.test.tsx\, \pplications/web/admin/tests/admin-cr032-navigation.test.ts\, \.specs/contracts/ui_contracts.md\, \.specs/state/change_requests.md\, \.specs/execution/tasks.md\, \.specs/state/completed/TASK-108.md\
  - EXCLUDED: \pplications/backend/**\, \pplications/flutter/**\, \packages/flutter/**\, \packages/react/**\, \pplications/web/frontend/**\, \2e/**\, \infrastructure/**\, unrelated WIP files (\globals.css\, \dmin-ui-cleanup.test.tsx\, \TASK-104.md\, \packages/react/design_system/**\)
**Tests first:** new admin page test for taxonomy loading/error+retry, auto-slug, client validation (name/slug/stream URL), ordered genre selection and guide-category note, Category/Collections/Tags assignment, POST body assertions, success links (edit/schedule/library), and axe-core zero violations; nav test asserting the Live TV "Create Channel & Stream" entry points to \/content/live/create\; schedule empty-state link expectation updated; back-compat render at \/content/new?library=live\.
**Verification target:** \pnpm --filter @tongdontv/admin test -- tests/admin-live-tv-create.test.tsx tests/admin-live-tv-schedule.test.tsx tests/admin-cr032-navigation.test.ts tests/admin-cr032-libraries.test.tsx tests/admin-content-new-title.test.tsx && typecheck && lint && build\ exit 0 (pre-existing unrelated warnings/failures documented); \ash .specs/tools/specs.sh check\ clean.
**Done when:** Verification passes and \.specs/state/completed/TASK-108.md\ records evidence.
**Budget:** Active effort 3h (confidence: medium) - max_iterations: 3 - escalate_if: backend/API/schema changes are needed or Live TV taxonomy must be removed from shared taxonomy pages
**Review required:** yes   **Risk:** low

### TASK-109: Content Studio routing, taxonomy scope & navigation stability (CR-043)
**Slice:** S-010   **Lane:** web-admin   **Complexity:** M
**Governs:** CAP-003 - US-004 - CAP-006
**Objective:** Fix Content Studio routing across Movies, TV Shows, Live TV, Videos, Shorts and Person: make `resolveActiveLevel2`/level-3 resolution query-aware (`?from=`, `?library=`, `?section=`), make AdminShell react to query-only navigation and reset stale overrides, drive taxonomy pages (`/content/collections`, `/content/genres`, `/content/tags`) from the URL with chip-driven `router.replace`, remove Person > Collections and route Person taxonomy links through `/content/tags?from=persons`, scope content-edit taxonomy links to the title's library, and stop the sidebar/sub-sidebar/content blink caused by entry animations replaying on every page mount.
**Depends on:** TASK-108
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-043`, `CR-036`, `CR-037`, `CR-042`)
**Context pack:** `applications/web/admin/src/lib/{admin-navigation.ts,content-helpers.ts}`, `applications/web/admin/src/components/admin-shell.tsx`, `applications/web/admin/src/app/content/{taxonomy-library-chips.tsx,collections/page.tsx,genres/page.tsx,tags/page.tsx,persons/page.tsx,persons/[id]/page.tsx,categories/page.tsx,[id]/page.tsx}`, `applications/web/admin/src/app/globals.css`.
**Scope boundary:**
  - INCLUDED: `applications/web/admin/src/lib/admin-navigation.ts`, `applications/web/admin/src/lib/use-location-search.ts`, `applications/web/admin/src/components/admin-shell.tsx`, `applications/web/admin/src/app/globals.css`, `applications/web/admin/src/app/content/taxonomy-library-chips.tsx`, `applications/web/admin/src/app/content/collections/page.tsx`, `applications/web/admin/src/app/content/genres/page.tsx`, `applications/web/admin/src/app/content/tags/page.tsx`, `applications/web/admin/src/app/content/[id]/page.tsx`, `applications/web/admin/src/app/content/persons/page.tsx`, `applications/web/admin/src/app/content/persons/[id]/page.tsx`, `applications/web/admin/src/app/content/categories/page.tsx`, `applications/web/admin/tests/admin-cr043-routing.test.tsx`, `applications/web/admin/tests/admin-cr032-navigation.test.ts`, `applications/web/admin/tests/admin-ui-cleanup.test.tsx`, `applications/web/admin/tests/admin-cr016-content-edit.test.tsx`, `.specs/contracts/ui_contracts.md`, `.specs/state/change_requests.md`, `.specs/execution/tasks.md`, `.specs/state/completed/TASK-109.md`
  - EXCLUDED: `applications/backend/**`, `applications/flutter/**`, `packages/flutter/**`, `packages/react/**`, `applications/web/frontend/**`, `e2e/**`, `infrastructure/**`, unrelated WIP files (`TASK-104.md`, `TASK-105/106/107/108` deliverables)
**Tests first:** navigation resolver tests for `parseNavQuery`, query-aware `resolveActiveLevel2` (all five libraries + Person + bare defaults + `?library=` create/import), `resolveActiveLevel3` matching path + query params, and Person > Collections removal; routing tests for taxonomy chips updating the URL via `router.replace`, same-pathname `?from=` scope reactivity, header/back/sibling links preserving scope, Person Tag scope without Collections, content-edit taxonomy links scoped to the title library, AdminShell query-only navigation via `history.replaceState` updating level-2/level-3/breadcrumb/sub-sidebar, and CSS asserting no replaying animations on shell chrome.
**Verification target:** `pnpm --filter @tongdontv/admin test -- tests/admin-cr043-routing.test.tsx tests/admin-cr032-navigation.test.ts tests/admin-ui-cleanup.test.tsx tests/admin-person-taxonomy.test.tsx tests/admin-cr016-content-edit.test.tsx tests/admin-cr009-shell.test.tsx tests/admin-content-new-title.test.tsx tests/admin-live-tv-create.test.tsx tests/admin-live-tv-schedule.test.tsx tests/admin-cr032-libraries.test.tsx tests/admin-cr007-module2.test.tsx tests/admin-cr007-module1.test.tsx tests/admin-cr032-import-wizards.test.tsx && typecheck && lint && build` exit 0 (pre-existing unrelated warnings documented); `bash .specs/tools/specs.sh check` clean.
**Done when:** Verification passes and `.specs/state/completed/TASK-109.md` records evidence.
**Budget:** Active effort 2h (confidence: high) - max_iterations: 3 - escalate_if: backend/API/schema changes are required or shared taxonomy must be removed from a library
**Review required:** yes   **Risk:** low

### TASK-110: Backend & Shared SDK Multi-DRM `PlaybackAuthorization` Contract (`CR-044`, `ADR-011`)
**Slice:** S-011   **Lane:** backend-and-sdks   **Complexity:** M
**Governs:** CAP-005 - CAP-007 - US-005 - NFR-SEC-001
**Objective:** Extend `StreamingProviderAdapter` and `POST /api/v1/playback/authorize` (`applications/backend/services/streaming/`, `applications/backend/api/`) plus `packages/react/shared_models`, `packages/react/api_client`, and `packages/flutter/networking` to emit and parse optional `PlaybackDrmConfig` (`widevineLicenseUrl`, `playreadyLicenseUrl`, `fairplayLicenseUrl`, `fairplayCertificateUrl`, `headers`) with `DR-005` log/error redaction.
**Depends on:** TASK-016
**Required capabilities:** backend, typescript, dart, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/api_contracts.md`, `packages/shared/api_contracts/openapi.json`, `state/decisions_log.md` (`ADR-011`), `state/change_requests.md` (`CR-044`)
**Context pack:** `applications/backend/services/streaming/provider_adapter.ts`, `packages/react/shared_models/src/index.ts`, `packages/flutter/networking/lib/src/models.dart`.
**Scope boundary:**
  - INCLUDED: `applications/backend/services/streaming/**`, `applications/backend/api/src/modules/playback/**`, `packages/react/shared_models/**`, `packages/react/api_client/**`, `packages/flutter/networking/**`, `.specs/state/completed/TASK-110.md`
  - EXCLUDED: `applications/web/**`, `applications/flutter/**`, `applications/tv/**`, `packages/flutter/playback/**`
**Tests first:** Unit and contract tests for `PlaybackAuthorization` with/without `drm`, `StreamingProviderAdapter` multi-DRM license URL generation, and `DR-005` redaction of DRM license URLs and headers.
**Verification target:** Backend streaming/playback tests, `packages/react/*` tests/typecheck, and `packages/flutter/networking` `flutter test` exit 0.
**Done when:** Verification passes and `.specs/state/completed/TASK-110.md` records evidence.
**Budget:** Active effort 4h (confidence: high) - max_iterations: 3 - escalate_if: OpenAPI contract shape must change beyond `CR-044`
**Review required:** yes   **Risk:** low

### TASK-111: Web & Admin Shaka Player Multi-DRM Integration (`CR-044`, `ADR-011`)
**Slice:** S-011   **Lane:** web-consumer   **Complexity:** M
**Governs:** CAP-007 - US-005 - NFR-A11Y-001 - NFR-I18N-001
**Objective:** Replace the raw HTML5 `<video>` playback in `applications/web/frontend/src/components/watch-player-client.tsx` (and Admin preview in `applications/web/admin`) with a headless **Shaka Player** (`shaka-player`, Apache 2.0) client component loaded via `next/dynamic(..., { ssr: false })`, supporting DASH + HLS, Widevine/PlayReady/FairPlay EME configuration from `PlaybackAuthorization.drm`, multi-audio/caption switching, WCAG 2.2 AA controls, `30 s` heartbeats, and `DR-005` error redaction.
**Depends on:** TASK-110
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/api_contracts.md`, `domain/nfr.md` (`NFR-A11Y-001`, `NFR-I18N-001`), `state/decisions_log.md` (`ADR-011`), `state/change_requests.md` (`CR-044`)
**Context pack:** `applications/web/frontend/src/components/watch-player-client.tsx`, `applications/web/frontend/src/lib/playback-capabilities.ts`, `applications/web/admin/src/app/content/[id]/page.tsx`.
**Scope boundary:**
  - INCLUDED: `applications/web/frontend/**`, `applications/web/admin/src/app/content/**`, `.specs/state/completed/TASK-111.md`
  - EXCLUDED: `applications/backend/**`, `applications/flutter/**`, `applications/tv/**`
**Tests first:** Vitest + React Testing Library tests for Shaka Player initialization/teardown, EME `drm.servers` & FairPlay certificate mapping, `DR-005` error sanitization, and `axe-core` zero critical violations on player controls.
**Verification target:** `pnpm --filter @tongdontv/web-consumer test && typecheck && lint && build` and `@tongdontv/admin` targeted tests/typecheck/build exit 0.
**Done when:** Verification passes and `.specs/state/completed/TASK-111.md` records evidence.
**Budget:** Active effort 6h (confidence: high) - max_iterations: 3 - escalate_if: Next.js 16 bundler rejects `shaka-player` AST without `transpilePackages`
**Review required:** yes   **Risk:** medium

### TASK-112: Flutter Desktop WebView2/WKWebView + Shaka Multi-DRM Engine (`CR-044`, `ADR-011`, `SPK-002B`)
**Slice:** S-011   **Lane:** flutter-desktop   **Complexity:** L
**Governs:** CAP-007 - US-005 - NFR-A11Y-002 - NFR-I18N-001
**Objective:** Implement `WebViewShakaPlaybackEngine` behind `PlaybackEngineAdapter` in `packages/flutter/playback` and wire it into `applications/flutter/desktop` using `webview_windows` (Windows WebView2 PlayReady `cenc` + Widevine) and macOS `WKWebView` (FairPlay), served from a secure loopback `http://127.0.0.1:<port>` origin per `SPK-002B`, with `_SILENCE_EXPERIMENTAL_COROUTINE_DEPRECATION_WARNINGS` in Windows `CMakeLists.txt` and `DR-005` redaction.
**Depends on:** TASK-110
**Required capabilities:** flutter, desktop, testing
**Execution mode:** ai_executable
**Spec refs:** `execution/spikes.md` (`SPK-002B`), `state/decisions_log.md` (`ADR-011`), `state/change_requests.md` (`CR-044`)
**Context pack:** `packages/flutter/playback/lib/src/playback_controller.dart`, `packages/flutter/playback/lib/src/video_player_widget.dart`, `applications/flutter/desktop/windows/CMakeLists.txt`.
**Scope boundary:**
  - INCLUDED: `packages/flutter/playback/**`, `applications/flutter/desktop/**`, `.specs/state/completed/TASK-112.md`
  - EXCLUDED: `applications/backend/**`, `applications/web/**`, `applications/flutter/mobile/**`, `applications/tv/**`
**Tests first:** Flutter unit/widget tests for JSâ€“Dart bridge message handling (load, play, pause, seek, heartbeat, caption/audio track switch, `DR-005` error redaction) and Windows debug build verification.
**Verification target:** `flutter test` in `packages/flutter/playback` and `applications/flutter/desktop`, plus `flutter build windows --debug` exit 0.
**Done when:** Verification passes and `.specs/state/completed/TASK-112.md` records evidence.
**Budget:** Active effort 8h (confidence: medium) - max_iterations: 3 - escalate_if: macOS `WKWebView` FairPlay verification requires a macOS build runner
**Review required:** yes   **Risk:** medium

### TASK-113: Flutter Mobile & Smart TV Multi-DRM Integration (`CR-044`, `ADR-011`)
**Slice:** S-011   **Lane:** mobile-and-tv   **Complexity:** L
**Governs:** CAP-007 - US-005 - NFR-A11Y-002 - NFR-I18N-001
**Objective:** Bind `better_player_plus` (or `video_player` + native DRM channel) behind `PlaybackEngineAdapter` for `applications/flutter/mobile` (Widevine Android / FairPlay iOS), wire `MediaItem.DrmConfiguration` into `applications/tv/android-tv` (`androidx.media3:media3-exoplayer`), and integrate Shaka Player EME (with native HLS fallback) into `applications/tv/webos` (`ADR-009`).
**Depends on:** TASK-110
**Required capabilities:** flutter, android, tv, testing
**Execution mode:** ai_executable
**Spec refs:** `state/decisions_log.md` (`ADR-009`, `ADR-011`), `state/change_requests.md` (`CR-044`)
**Context pack:** `packages/flutter/playback/lib/src/playback_controller.dart`, `applications/flutter/mobile/lib/src/mobile_app.dart`, `applications/tv/android-tv/app/src/main/kotlin/com/tongdontv/tv/MainActivity.kt`, `applications/tv/webos/webos-client.mjs`.
**Scope boundary:**
  - INCLUDED: `packages/flutter/playback/**`, `applications/flutter/mobile/**`, `applications/tv/android-tv/**`, `applications/tv/webos/**`, `.specs/state/completed/TASK-113.md`
  - EXCLUDED: `applications/backend/**`, `applications/web/**`, `applications/flutter/desktop/**`
**Tests first:** Flutter mobile adapter tests for Widevine/FairPlay DRM config mapping, Android TV unit tests for `MediaItem.DrmConfiguration` + `TvModelsAndPolicy`, and LG webOS unit tests (`webos-client.test.mjs`) for Shaka EME + native fallback.
**Verification target:** `flutter test` (`applications/flutter/mobile`), Android TV unit tests, and `node --test applications/tv/webos/webos-client.test.mjs` exit 0.
**Done when:** Verification passes and `.specs/state/completed/TASK-113.md` records evidence.
**Budget:** Active effort 8h (confidence: medium) - max_iterations: 3 - escalate_if: Hardware Widevine L1 or FairPlay device testing requires physical runners
**Review required:** yes   **Risk:** medium
**Review required:** yes   **Risk:** medium

### TASK-114: Admin Console spacing scale and layout polish (CR-045)
**Slice:** S-010   **Lane:** web-admin   **Complexity:** S
**Governs:** CAP-006 - US-004 - NFR-A11Y-001
**Objective:** Introduce Admin spacing tokens in pplications/web/admin/src/app/globals.css and fix cramped page padding, off-scale gaps, header/toolbar overflow, table scrolling, dock clearance, and tablet/phone stacking in the Admin Console only, preserving Crimson-Obsidian styling, the 3-level shell, selectors, and aria labels.
**Depends on:** TASK-104
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** contracts/design_system.md, contracts/ui_contracts.md, state/change_requests.md (CR-045)
**Context pack:** pplications/web/admin/src/app/globals.css, pplications/web/admin/src/app/audit/page.tsx, pplications/web/admin/src/app/jobs/page.tsx.
**Scope boundary:**
  - INCLUDED: pplications/web/admin/src/app/globals.css, pplications/web/admin/src/app/audit/page.tsx, pplications/web/admin/src/app/jobs/page.tsx, pplications/web/admin/tests/admin-cr045-spacing.test.ts, .specs/contracts/design_system.md, .specs/state/change_requests.md, .specs/execution/tasks.md, .specs/state/completed/TASK-114.md
  - EXCLUDED: pplications/backend/**, pplications/web/frontend/**, pplications/flutter/**, packages/**, 2e/**, infrastructure/**
**Tests first:** CSS token/padding/wrapping/scroll/breakpoint assertions in dmin-cr045-spacing.test.ts, seen failing before implementation.
**Verification target:** pnpm --filter @tongdontv/admin test && typecheck && lint && build exit 0.
**Done when:** Verification passes and .specs/state/completed/TASK-114.md records evidence.
**Budget:** Active effort 2h (confidence: high) - max_iterations: 3 - escalate_if: Existing tests assert old pixel values that encode the bad spacing

### TASK-115: Desktop Page Layout Sync â€” Widget Studio pages linked to Desktop pages, blank included (`CR-046`)
**Slice:** S-010   **Lane:** flutter-desktop + web-admin   **Complexity:** M
**Governs:** CAP-006 Â· US-008 Â· DR-002 Â· DR-006
**Objective:** Make Admin `App Experience > Widget Studio` the source of truth for Desktop page layouts. (1) Desktop (`applications/flutter/desktop/**`): resolve a page as **linked** when its `platform=desktop` bootstrap returns a published config (`page.id != null` / `status == "published"`, exact-`desktop` preferred over `all` by the backend resolver); linked pages render exactly the authored sections in order â€” including a published page with zero widgets, which renders a calm empty state (`desktop-linked-blank-page`) instead of the native template. Draft or missing pages keep the native template fallback so unlinked pages never regress. The existing `live_tv_guide` opt-in and built-in Live TV takeover for placeholder starters stay intact. (2) Admin (`applications/web/admin/src/lib/experience-helpers.ts` only): `DEFAULT_STARTER_PAGES` Movies/TV Shows/Videos platform `web` â†’ `all` so starter layouts published from App Experience match Desktop bootstrap; no Admin UI, endpoint, DTO, or schema changes.
**Depends on:** TASK-077, TASK-091, TASK-092, TASK-104, TASK-105
**Required capabilities:** flutter, frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-046`)
**Context pack:** `applications/flutter/desktop/lib/src/desktop_app.dart` (`_authoredSections`, `_resolveSections`, `_buildPageView` Live-TV takeover), `applications/flutter/desktop/lib/src/desktop_experience.dart` (fallback templates), `packages/flutter/networking/lib/src/models.dart` (`ExperiencePageDto.id/status`), `applications/web/admin/src/lib/experience-helpers.ts` (`DEFAULT_STARTER_PAGES`), backend resolver `getExperienceConfig` (exact platform beats `all`, published-only for bootstrap).
**Scope boundary:**
  - INCLUDED: `applications/flutter/desktop/**`, `applications/web/admin/src/lib/experience-helpers.ts`, `applications/web/admin/tests/**`, `.specs/state/change_requests.md`, `.specs/execution/tasks.md`, `.specs/state/completed/TASK-115.md`
  - EXCLUDED: `applications/backend/**`, `applications/web/frontend/**`, `applications/flutter/mobile/**`, `applications/tv/**`, `packages/**`, `e2e/**`, `infrastructure/**`
**Tests first:** Desktop widget tests â€” published-blank page (`id` set, `sections: []`) renders `desktop-linked-blank-page` and none of the template fallback section ids; published page with one authored rail renders exactly that rail; draft/missing bootstrap keeps the template fallback; Live TV starter placeholder behaviour unchanged. Admin test asserting every `DEFAULT_STARTER_PAGES` entry targets `all` or `desktop` (Desktop-visible). Keep the existing desktop suite green.
**Verification target:** `flutter analyze --fatal-infos lib test && flutter test` in `applications/flutter/desktop` and `pnpm --filter @tongdontv/admin test && typecheck && lint && build` exit 0 (pre-existing unrelated failures documented); `bash .specs/tools/specs.sh check` clean; `specs.sh scope TASK-115` OK.
**Done when:** Verification passes, a live check shows a published blank Desktop page rendering the linked empty state and appearing sections after publish, and `.specs/state/completed/TASK-115.md` records evidence.
**Budget:** Active effort 2h (confidence: high) Â· max_iterations: 3 Â· escalate_if: a linked-page signal needs a contract change, or the Live TV takeover regresses
**Review required:** no   **Risk:** low
**Review required:** yes   **Risk:** low

### TASK-116: Add `season_number` / `episode_number` migration and OpenAPI hierarchy contracts (`CR-047`)
**Slice:** S-010   **Lane:** backend-api   **Complexity:** S
**Governs:** CAP-003 Â· US-004
**Objective:** Add `season_number` and `episode_number` columns and parent-scoped indexes to `titles`, and update `packages/shared/api_contracts/openapi.json` with `seasonNumber`, `episodeNumber`, `GET /admin/titles/:id/hierarchy`, `includeSeasonsAndEpisodes` on metadata import, and `seasons` tree on `TitleDetail`.
**Depends on:** TASK-094
**Required capabilities:** backend, contracts
**Execution mode:** ai_executable
**Spec refs:** `contracts/database_schema.md`, `contracts/api_contracts.md`, `state/change_requests.md` (`CR-047`)
**Context pack:** `applications/backend/api/migrations/`, `packages/shared/api_contracts/openapi.json`
**Scope boundary:**
  - INCLUDED: `applications/backend/api/migrations/**`, `packages/shared/api_contracts/**`, `.specs/contracts/**`, `.specs/state/change_requests.md`, `.specs/execution/tasks.md`, `.specs/state/completed/TASK-116.md`
  - EXCLUDED: `applications/flutter/**`, `e2e/**`
**Tests first:** `openapi.test.ts` passes with the new operation and schema properties.
**Verification target:** `pnpm --filter @tongdontv/api-contracts test` (or `openapi.test.mjs`) passes.
**Done when:** Migration and OpenAPI contract updates pass validation.
**Budget:** Active effort 1h   **Review required:** no   **Risk:** low

### TASK-117: Implement backend TV hierarchy CRUD, recursive TMDb/OMDb import, and catalog tree (`CR-047`)
**Slice:** S-010   **Lane:** backend-api   **Complexity:** M
**Governs:** CAP-003 Â· US-004 Â· DR-005
**Objective:** Enforce `series -> season -> episode` parent rules in `content.service.ts`, add `GET /admin/titles/:id/hierarchy`, implement recursive season/episode fetching & creation in `MetadataImportClient` + `adminImportMetadataTitle`, support `parentSlug`/`seasonNumber`/`episodeNumber` in CSV import, and return nested `seasons` + `episodes` in `getCatalogTitle`.
**Depends on:** TASK-116
**Required capabilities:** backend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/api_contracts.md`, `state/change_requests.md` (`CR-047`)
**Context pack:** `applications/backend/services/content/`, `applications/backend/api/src/modules/content/`
**Scope boundary:**
  - INCLUDED: `applications/backend/services/content/**`, `applications/backend/api/src/modules/content/**`, `.specs/state/completed/TASK-117.md`
  - EXCLUDED: `applications/flutter/**`, `e2e/**`
**Tests first:** Vitest tests for recursive TMDb/OMDb TV import, parent-type validation, `adminGetTitleHierarchy`, and `getCatalogTitle` nested seasons/episodes.
**Verification target:** `pnpm --filter @tongdontv/services test && pnpm --filter @tongdontv/api test` exit 0.
**Done when:** All backend unit tests, typecheck, lint, and build pass.
**Budget:** Active effort 2h   **Review required:** no   **Risk:** medium

### TASK-118: Extend React shared models and API client for TV hierarchy (`CR-047`)
**Slice:** S-010   **Lane:** shared-react   **Complexity:** S
**Governs:** CAP-003 Â· US-004
**Objective:** Add `seasonNumber`, `episodeNumber`, `TitleHierarchyDto`, `TitleSeasonHierarchyDto`, `adminGetTitleHierarchy`, and `includeSeasonsAndEpisodes` to `@tongdontv/react-shared-models` and `@tongdontv/react-api-client`.
**Depends on:** TASK-117
**Required capabilities:** frontend, typescript
**Execution mode:** ai_executable
**Spec refs:** `contracts/api_contracts.md`, `state/change_requests.md` (`CR-047`)
**Context pack:** `packages/react/shared_models/**`, `packages/react/api_client/**`
**Scope boundary:**
  - INCLUDED: `packages/react/shared_models/**`, `packages/react/api_client/**`, `.specs/state/completed/TASK-118.md`
  - EXCLUDED: `applications/flutter/**`, `e2e/**`
**Tests first:** `client.test.ts` covers `adminGetTitleHierarchy` and `includeSeasonsAndEpisodes`.
**Verification target:** `pnpm --filter @tongdontv/react-shared-models build && pnpm --filter @tongdontv/react-api-client test` exit 0.
**Done when:** Shared models and API client build and pass tests.
**Budget:** Active effort 1h   **Review required:** no   **Risk:** low

### TASK-119: Build Admin TV Show, Season & Episode management UI and Import Wizard support (`CR-047`)
**Slice:** S-010   **Lane:** web-admin   **Complexity:** M
**Governs:** CAP-003 Â· US-004 Â· NFR-A11Y-001
**Objective:** Add `"Import all seasons & episodes"` toggle and counts to `ProviderImportWizard`, default `/content/tv` to `series` with season/episode badges, add a **Seasons & Episodes** management workspace to `/content/[id]` for `series` (inline add/edit/publish/delete Season & Episode), and replace raw `parentTitleId` UUID inputs with a parent selector.
**Depends on:** TASK-118
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-047`)
**Context pack:** `applications/web/admin/src/`
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`, `.specs/state/completed/TASK-119.md`
  - EXCLUDED: `applications/flutter/**`, `e2e/**`
**Tests first:** Admin Vitest tests covering import wizard season/episode toggle, `/content/tv` series-first view, and `/content/[id]` Season & Episode management UI.
**Verification target:** `pnpm --filter @tongdontv/admin test && typecheck && lint && build` exit 0.
**Done when:** Admin UI and unit tests pass.
**Budget:** Active effort 2h   **Review required:** no   **Risk:** medium

### TASK-120: Add Season selector and Episode list to Consumer Web `/title/[slug]` (`CR-047`)
**Slice:** S-010   **Lane:** web-frontend   **Complexity:** S
**Governs:** CAP-003 Â· US-005
**Objective:** Render Season tabs/selector and Episode list with `/watch/[episodeId]` links in `TitleDetailClient` when viewing a `series`.
**Depends on:** TASK-118
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-047`)
**Context pack:** `applications/web/frontend/src/components/title-detail-client.tsx`
**Scope boundary:**
  - INCLUDED: `applications/web/frontend/**`, `.specs/state/completed/TASK-120.md`
  - EXCLUDED: `applications/flutter/**`, `e2e/**`
**Tests first:** Consumer Web Vitest test verifying Season selector and Episode list rendering for a `series`.
**Verification target:** `pnpm --filter @tongdontv/frontend test && typecheck && lint && build` exit 0.
**Done when:** Consumer Web builds and passes tests.
**Budget:** Active effort 1h   **Review required:** no   **Risk:** low

### TASK-121: Enterprise Admin Console Login Redesign & Unauthenticated Redirect (`CR-048`)
**Slice:** S-010   **Lane:** web-admin   **Complexity:** M
**Governs:** CAP-001 Â· US-002 Â· NFR-A11Y-001 Â· NFR-SEC-001
**Objective:** Eliminate unauthenticated dashboard landing by redirecting unauthenticated/MFA-pending sessions from `AdminShell` to `/login?next=...`, and redesign `applications/web/admin/src/app/login/page.tsx` with an enterprise split-screen Crimson-Obsidian Studio layout, password visibility toggle, `Caps Lock` indicator, theme/appearance switcher, and safe `?next=` return routing.
**Depends on:** TASK-086
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/design_system.md`, `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-048`)
**Context pack:** `applications/web/admin/src/app/login/page.tsx`, `applications/web/admin/src/components/admin-shell.tsx`, `applications/web/admin/src/app/globals.css`
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`, `.specs/state/completed/TASK-121.md`
  - EXCLUDED: `applications/flutter/**`, `applications/backend/**`, `e2e/**`
**Tests first:** Admin Vitest + `axe-core` tests covering `AdminShell` unauthenticated redirect to `/login?next=...`, safe `?next=` post-login redirect, password visibility toggle, 6-box MFA OTP flow, and zero `axe-core` violations.
**Verification target:** `pnpm --filter @tongdontv/admin test && pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint` exit 0.
**Done when:** Admin Console tests, typecheck, and lint pass and `TASK-121.md` evidence is recorded.
**Budget:** Active effort 1.5h   **Review required:** no   **Risk:** low

### TASK-122: Separate Publishing Workflow Pages with Filter Mode, Search & Bulk Actions (`CR-049`)
**Slice:** S-010   **Lane:** web-admin   **Complexity:** M
**Governs:** CAP-003 Â· US-004 Â· US-005 Â· NFR-A11Y-001
**Objective:** Split `/content/publishing` into `/content/publishing/review`, `/content/publishing/approve`, and `/content/publishing/published` (with `/content/publishing` redirecting to `/content/publishing/review`), update `admin-navigation.ts` Level-3 hrefs, and add search, filter mode (stage, media type, maturity rating), and bulk transition actions (including bulk `publishAt` scheduling) via a shared `PublishingQueueScreen` component.
**Depends on:** TASK-086
**Required capabilities:** frontend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-049`)
**Context pack:** `applications/web/admin/src/app/content/publishing/page.tsx`, `applications/web/admin/src/lib/admin-navigation.ts`, `applications/web/admin/src/app/content/page.tsx`
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`, `.specs/contracts/ui_contracts.md`, `.specs/state/completed/TASK-122.md`
  - EXCLUDED: `applications/flutter/**`, `applications/backend/**`, `e2e/**`
**Tests first:** Admin Vitest + `axe-core` tests covering separated Review Queue, Approve & Schedule (with `publishAt`), and Published Catalog pages, search/filter mode, bulk transitions, navigation resolution, and zero `axe-core` violations.
**Verification target:** `pnpm --filter @tongdontv/admin test && pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint && pnpm --filter @tongdontv/admin build` exit 0.
**Done when:** Admin Console tests, typecheck, lint, and build pass and `TASK-122.md` evidence is recorded.
**Budget:** Active effort 1.5h   **Review required:** no   **Risk:** low

### TASK-123: Desktop App Auto-Hide Header on Scroll (`CR-050`)
**Slice:** S-010   **Lane:** flutter-desktop   **Complexity:** S
**Governs:** CAP-001 Â· CAP-006 Â· US-001 Â· NFR-A11Y-001
**Objective:** Smoothly hide the Desktop App top chrome (`DesktopHeader` + `DesktopAnnouncementBar`) to the top of the screen when the user scrolls down even slightly, and smoothly show it when scrolling back up toward the top or when at the top / switching pages.
**Depends on:** TASK-077
**Required capabilities:** flutter, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-050`)
**Context pack:** `applications/flutter/desktop/lib/src/desktop_app.dart`, `applications/flutter/desktop/lib/src/desktop_chrome.dart`, `applications/flutter/desktop/test/desktop_shell_test.dart`
**Scope boundary:**
  - INCLUDED: `applications/flutter/desktop/**`, `.specs/state/completed/TASK-123.md`
  - EXCLUDED: `applications/web/**`, `applications/backend/**`, `packages/**`
**Tests first:** Flutter Desktop widget tests verifying top chrome hides smoothly on slight downward scroll, shows smoothly on slight upward scroll, stays visible at `pixels <= 0`, and resets to visible on page navigation.
**Verification target:** `flutter analyze` and `flutter test` in `applications/flutter/desktop` exit 0.
**Done when:** Desktop analyze & tests pass and `TASK-123.md` evidence is recorded.
**Budget:** Active effort 0.5h   **Review required:** no   **Risk:** low


### TASK-124: Admin Console Design Schema Alignment, Unified Control Sizing & Overflow Fixes (`CR-051`)
**Slice:** S-010   **Lane:** web-admin   **Complexity:** M
**Governs:** CAP-006 Â· US-004 Â· NFR-A11Y-001
**Objective:** Align `applications/web/admin` CSS tokens, radii, button/input heights, and layout rules with `contracts/design_system.md` (`CR-023`/`CR-045`) and fix all toolbar, header, studio-pane, and tooltip overflows.
**Depends on:** TASK-114
**Required capabilities:** react, css, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/design_system.md`, `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-051`)
**Context pack:** `applications/web/admin/src/app/globals.css`, `applications/web/admin/src/components/admin-shell.tsx`, `applications/web/admin/tests/admin-cr045-spacing.test.ts`
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`, `.specs/state/completed/TASK-124.md`
  - EXCLUDED: `applications/flutter/**`, `applications/backend/**`, `packages/**`, `e2e/**`
**Tests first:** Admin Vitest tests (`admin-cr051-design-audit.test.ts` + `admin-cr045-spacing.test.ts`) verifying studio token/radius alignment, unified button/control heights, toolbar/header wrap behavior, viewport-locked studio dock clearance, and tooltip edge safety.
**Verification target:** `pnpm --filter @tongdontv/admin test -- tests/admin-cr051-design-audit.test.ts tests/admin-cr045-spacing.test.ts && pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint && pnpm --filter @tongdontv/admin build` exit 0.
**Done when:** Admin design-audit & spacing tests, typecheck, lint, and build pass and `TASK-124.md` evidence is recorded.
**Budget:** Active effort 1.5h   **Review required:** no   **Risk:** low

### TASK-125: Fix App Experience resolver so newer Admin `all`-platform pages are not shadowed by stale exact-platform rows (`CR-052`)
**Slice:** S-010   **Lane:** backend-api   **Complexity:** S
**Governs:** CAP-006 - US-008 - DR-002
**Objective:** Update `getExperienceConfig` in `applications/backend/api/src/modules/content/content.repository.ts` (in-memory + Postgres) to pick the freshest candidate between the requested platform and `all` by effective timestamp (`published_at ?? created_at`), keeping exact-platform preference only as a tie-break. Newer Admin Page Builder publishes under `all` then reach Desktop/Web/Admin Studio bootstrap instead of being shadowed by older platform-specific rows; explicit platform-specific publishes saved later still override `all`. No API/DTO/schema/Admin changes.
**Depends on:** TASK-105
**Required capabilities:** backend, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/api_contracts.md`, `state/change_requests.md` (`CR-052`)
**Context pack:** `applications/backend/api/src/modules/content/content.repository.ts` (`getExperienceConfig` in-memory + Postgres), `applications/backend/api/src/modules/content/content.service.ts` (`adminGetExperience`, `getExperienceBootstrap`), `applications/backend/api/src/modules/content/content.test.ts`
**Scope boundary:**
  - INCLUDED: `applications/backend/api/src/modules/content/**`, `.specs/state/change_requests.md`, `.specs/execution/tasks.md`, `.specs/state/completed/TASK-125.md`
  - EXCLUDED: `applications/web/**`, `applications/flutter/**`, `packages/**`, `applications/backend/api/migrations/**`, `e2e/**`
**Tests first:** Backend API tests publish an older exact-platform page then a newer `all` page for the same slug and assert bootstrap + admin GET return the newer `all` version/platform, and a newer exact-platform publish still overrides `all`; keep existing CR-017/CR-039 and integration tests green.
**Verification target:** `pnpm --filter @tongdontv/api test -- src/modules/content/content.test.ts`, `pnpm --filter @tongdontv/api typecheck`, and `pnpm --filter @tongdontv/api lint` exit 0; `specs.sh check` clean; `specs.sh scope TASK-125` OK.
**Done when:** Regression tests and API checks pass, `.specs/state/completed/TASK-125.md` records evidence, and live `platform=desktop&pageSlug=movies` returns the newer `all` page (or DB/query proof recorded).
**Budget:** Active effort 1h   **Review required:** no   **Risk:** low

### TASK-126: Implement Shared Flutter Disk Media Cache & `CachedMediaImage` (`CR-053`)
**Slice:** S-010   **Lane:** flutter-shared   **Complexity:** M
**Governs:** CAP-001 Â· CAP-006 Â· US-001
**Objective:** Implement a pure-Dart + Dio bounded LRU disk cache (`MediaCacheManager`, 250 MB default quota, SHA-256 keys, ETag/`If-None-Match` revalidation, offline fallback) in `packages/flutter/networking` and `CachedMediaImage` / `CachedMediaImageProvider` in `packages/flutter/design_system`.
**Depends on:** TASK-011
**Required capabilities:** flutter, testing
**Execution mode:** ai_executable
**Spec refs:** `state/change_requests.md` (`CR-053`), `implementation/frontend_guide.md`
**Context pack:** `packages/flutter/networking/pubspec.yaml`, `packages/flutter/networking/lib/tongdon_networking.dart`, `packages/flutter/design_system/pubspec.yaml`, `packages/flutter/design_system/lib/tongdon_design_system.dart`
**Scope boundary:**
  - INCLUDED: `packages/flutter/networking/**`, `packages/flutter/design_system/**`, `.specs/state/completed/TASK-126.md`
  - EXCLUDED: `applications/**`, `packages/react/**`, `packages/shared/**`
**Tests first:** Unit tests for `MediaCacheManager` (disk hit/miss, ETag 304 revalidation, offline stale fallback, LRU eviction above maxBytes, clear) and widget tests for `CachedMediaImage` placeholder/error fallback.
**Verification target:** `flutter analyze` and `flutter test` in `packages/flutter/networking` and `packages/flutter/design_system` exit 0.
**Done when:** All unit/widget tests and `flutter analyze` pass and `TASK-126.md` evidence is recorded.
**Budget:** Active effort 1.5h   **Review required:** no   **Risk:** low

### TASK-127: Integrate `CachedMediaImage` Across Flutter Mobile & Desktop (`CR-053`)
**Slice:** S-010   **Lane:** flutter-clients   **Complexity:** M
**Governs:** CAP-001 Â· CAP-006 Â· US-001
**Objective:** Replace `Image.network` and `NetworkImage` artwork calls (posters, backdrops, thumbnails, logos, avatars) in `applications/flutter/mobile` and `applications/flutter/desktop` with `CachedMediaImage` / `CachedMediaImageProvider`.
**Depends on:** TASK-019, TASK-077, TASK-126
**Required capabilities:** flutter, testing
**Execution mode:** ai_executable
**Spec refs:** `state/change_requests.md` (`CR-053`)
**Context pack:** `applications/flutter/mobile/lib/src/experience_renderer.dart`, `applications/flutter/desktop/lib/src/desktop_artwork.dart`, `applications/flutter/desktop/lib/src/desktop_renderer.dart`, `applications/flutter/desktop/lib/src/desktop_title_detail.dart`
**Scope boundary:**
  - INCLUDED: `applications/flutter/mobile/**`, `applications/flutter/desktop/**`, `.specs/state/completed/TASK-127.md`
  - EXCLUDED: `applications/web/**`, `applications/tv/**`, `applications/backend/**`, `packages/**`
**Tests first:** Update/add widget tests in `mobile` and `desktop` verifying artwork renders via `CachedMediaImage` and offline cached image fallback works cleanly.
**Verification target:** `flutter analyze` and `flutter test` in `applications/flutter/mobile` and `applications/flutter/desktop` exit 0.
**Done when:** Mobile and Desktop analyze & test suites pass and `TASK-127.md` evidence is recorded.
**Budget:** Active effort 1.5h   **Review required:** no   **Risk:** low

### TASK-128: Implement Web Service Worker Media Cache & React Integration (`CR-053`)
**Slice:** S-010   **Lane:** web-clients   **Complexity:** M
**Governs:** CAP-001 Â· CAP-006 Â· US-001
**Objective:** Add a Service Worker (`/media-cache-sw.js`) for Consumer Web (`applications/web/frontend`) and Admin Console (`applications/web/admin`) with bounded 500-entry `CacheStorage` LRU/FIFO eviction, stale-while-revalidate online, and offline fallback for media images; add SW registration and cache management utilities in `packages/react/design_system`.
**Depends on:** TASK-079, TASK-080, TASK-081
**Required capabilities:** react, testing
**Execution mode:** ai_executable
**Spec refs:** `state/change_requests.md` (`CR-053`), `implementation/frontend_guide.md`
**Context pack:** `packages/react/design_system/src/index.ts`, `applications/web/frontend/src/app/layout.tsx`, `applications/web/admin/src/app/layout.tsx`
**Scope boundary:**
  - INCLUDED: `packages/react/design_system/**`, `applications/web/frontend/**`, `applications/web/admin/**`, `.specs/state/completed/TASK-128.md`
  - EXCLUDED: `applications/flutter/**`, `applications/tv/**`, `applications/backend/**`
**Tests first:** Vitest unit tests for SW media request matching, bounded 500-entry eviction, stale-while-revalidate + offline fallback, and React registration/cache helper.
**Verification target:** `pnpm --filter @tongdontv/react-design-system test`, `pnpm --filter @tongdontv/web-consumer test`, `pnpm --filter @tongdontv/admin test`, plus `typecheck` and `lint` exit 0.
**Done when:** All React/Web unit tests, typecheck, and lint pass and `TASK-128.md` evidence is recorded.
**Budget:** Active effort 1.5h   **Review required:** no   **Risk:** low

### TASK-129: Implement Smart TV Offline Media Caching (`CR-053`)
**Slice:** S-010   **Lane:** tv-clients   **Complexity:** S
**Governs:** CAP-001 Â· CAP-006 Â· US-001
**Objective:** Add bounded 100 MB Coil disk cache configuration (`MediaImageCache.kt`) in `applications/tv/android-tv` and bounded 250-entry `MediaCache` helper in `applications/tv/webos/webos-client.mjs` with unit tests.
**Depends on:** TASK-028
**Required capabilities:** kotlin, javascript, testing
**Execution mode:** ai_executable
**Spec refs:** `state/change_requests.md` (`CR-053`)
**Context pack:** `applications/tv/android-tv/app/build.gradle.kts`, `applications/tv/android-tv/app/src/main/kotlin/com/tongdontv/tv/TvModelsAndPolicy.kt`, `applications/tv/webos/webos-client.mjs`, `applications/tv/webos/webos-client.test.mjs`
**Scope boundary:**
  - INCLUDED: `applications/tv/android-tv/**`, `applications/tv/webos/**`, `.specs/state/completed/TASK-129.md`
  - EXCLUDED: `applications/flutter/**`, `applications/web/**`, `applications/backend/**`, `packages/**`
**Tests first:** JUnit test in `TvAppHardeningTest.kt` verifying `MediaImageCache` disk quota/policy config, and Node test in `webos-client.test.mjs` verifying `MediaCache` bounded eviction and offline fallback.
**Verification target:** `node --test applications/tv/webos/webos-client.test.mjs` and Android TV Gradle test (if Gradle/JDK available, or syntax/unit check documented) exit 0.
**Done when:** TV tests pass and `TASK-129.md` evidence is recorded.
**Budget:** Active effort 1h   **Review required:** no   **Risk:** low

### TASK-130: Unique Identity Icons Across Admin Navigation & Widget Studio (`CR-055`)
**Slice:** S-010   **Lane:** web-admin   **Complexity:** S
**Governs:** CAP-006 Â· US-004 Â· NFR-A11Y-001
**Objective:** Ensure every Admin navigation item and Widget Studio widget type with a distinct identity label renders a unique, semantically accurate SVG icon.
**Depends on:** TASK-124
**Required capabilities:** react, svg, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-055`)
**Context pack:** `applications/web/admin/src/components/admin-icons.tsx`, `applications/web/admin/src/components/admin-shell.tsx`, `applications/web/admin/src/lib/admin-navigation.ts`, `applications/web/admin/src/app/experience/studio/page.tsx`
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`, `.specs/state/completed/TASK-130.md`
  - EXCLUDED: `applications/flutter/**`, `applications/backend/**`, `packages/**`, `e2e/**`
**Tests first:** `applications/web/admin/tests/admin-cr052-unique-icons.test.tsx` verifying unique `AdminIcon` SVG markup per `AdminIconName` and unique Level-2/Level-3 icon assignments.
**Verification target:** `pnpm --filter @tongdontv/admin test -- tests/admin-cr052-unique-icons.test.tsx && pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint && pnpm --filter @tongdontv/admin build` exit 0.
**Done when:** Icon uniqueness test, typecheck, lint, and build pass and `TASK-130.md` evidence is recorded.
**Budget:** Active effort 0.5h   **Review required:** no   **Risk:** low

### TASK-131: Media Data Preparation Panel (`CR-056`)
**Slice:** S-010   **Lane:** web-admin   **Complexity:** M
**Governs:** CAP-006 Â· US-004 Â· US-005
**Objective:** Add `/content/import-prep` under `Content â†’ Import` so editors can fetch Movies/TV Shows from TMDb/OMDb into a staging queue, bulk-assign categories, tags, genres, maturity ratings, and collections, validate readiness, and either export CSV/JSON or directly import as drafts.
**Depends on:** TASK-130
**Required capabilities:** react, typescript, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-056`)
**Context pack:** `applications/web/admin/src/lib/admin-navigation.ts`, `applications/web/admin/src/components/admin-icons.tsx`, `applications/web/admin/src/components/admin-shell.tsx`, `applications/web/admin/src/components/import/provider-import-wizard.tsx`, `applications/web/admin/src/components/import/csv-import.ts`
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`, `.specs/state/completed/TASK-131.md`
  - EXCLUDED: `applications/flutter/**`, `applications/backend/**`, `packages/**`, `e2e/**`
**Tests first:** `applications/web/admin/tests/admin-cr056-import-prep.test.tsx` verifying TMDb staging into the prep queue, bulk category/tag/collection assignment, duplicate-slug validation, CSV/JSON export formatting, and direct import submission.
**Verification target:** `pnpm --filter @tongdontv/admin test -- tests/admin-cr056-import-prep.test.tsx tests/admin-cr052-unique-icons.test.tsx && pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint && pnpm --filter @tongdontv/admin build` exit 0.
**Done when:** Prep panel tests, unique icon test, typecheck, lint, and build pass and `TASK-131.md` evidence is recorded.
**Budget:** Active effort 2h   **Review required:** no   **Risk:** low

### TASK-132: tinyMediaManager-Style Master-Detail Media Manager (`CR-057`, Phase A)
**Slice:** S-010   **Lane:** web-admin   **Complexity:** M
**Governs:** CAP-006 Â· US-004 Â· US-005
**Objective:** Add `/content/media-manager` under `Content` with Movies, TV Shows, and Movie Sets (Collections) tabs, `M / A / T / S / V` completeness indicators, missing-asset quick filters, bulk taxonomy assignment, and a right-pane tabbed inspector (`Details`, `Artwork`, `Media & Streams`, `Cast & Sets`).
**Depends on:** TASK-131
**Required capabilities:** react, typescript, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-057`)
**Context pack:** `applications/web/admin/src/lib/admin-navigation.ts`, `applications/web/admin/src/components/admin-icons.tsx`, `applications/web/admin/src/components/admin-shell.tsx`
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`, `.specs/state/completed/TASK-132.md`
  - EXCLUDED: `applications/flutter/**`, `applications/backend/**`, `packages/**`, `e2e/**`
**Tests first:** `applications/web/admin/tests/admin-cr057-media-manager.test.tsx` verifying `M/A/T/S/V` completeness calculation, missing-asset filtering, master-detail selection & inline update, and Movie Sets tab rendering.
**Verification target:** `pnpm --filter @tongdontv/admin test -- tests/admin-cr057-media-manager.test.tsx tests/admin-cr052-unique-icons.test.tsx && pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint && pnpm --filter @tongdontv/admin build` exit 0.
**Done when:** Media Manager tests, unique icon test, typecheck, lint, and build pass and `TASK-132.md` evidence is recorded.
**Budget:** Active effort 2h   **Review required:** no   **Risk:** low

### TASK-133: Remove Standalone Media Assets Manager (`CR-058`)
**Slice:** S-010   **Lane:** web-admin   **Complexity:** S
**Governs:** CAP-006 Â· US-004
**Objective:** Remove `/content/assets` (`Media Assets Manager`) page, navigation entries, and obsolete test assertions while preserving per-title `/content/[id]?section=assets`.
**Depends on:** TASK-132
**Required capabilities:** react, typescript, testing
**Execution mode:** ai_executable
**Spec refs:** `state/change_requests.md` (`CR-058`)
**Context pack:** `applications/web/admin/src/lib/admin-navigation.ts`, `applications/web/admin/src/components/admin-shell.tsx`
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`, `.specs/state/completed/TASK-133.md`
  - EXCLUDED: `applications/flutter/**`, `applications/backend/**`, `packages/**`, `e2e/**`
**Tests first:** Update `admin-cr032-navigation.test.ts` and `admin-ui-cleanup.test.tsx` to assert `/content/assets` is removed.
**Verification target:** `pnpm --filter @tongdontv/admin test -- tests/admin-cr032-navigation.test.ts tests/admin-ui-cleanup.test.tsx tests/admin-cr052-unique-icons.test.tsx && pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint && pnpm --filter @tongdontv/admin build` exit 0.
**Done when:** Tests, typecheck, lint, and build pass and `TASK-133.md` evidence is recorded.
**Budget:** Active effort 0.25h   **Review required:** no   **Risk:** low

### TASK-134: Media Manager Phase 1 â€” Movies v5 Core Suite (`CR-059`)
**Slice:** S-010   **Lane:** web-admin   **Complexity:** M
**Governs:** CAP-006 Â· US-004 Â· US-005
**Objective:** Upgrade `/content/media-manager` with tinyMediaManager v5 Movies toolbar, 5-tab live inspector + artwork lightbox, 6-tab Edit Movie modal, Extended Filter + saved presets, Bulk Edit modal, and Create/Bulk-Delete.
**Depends on:** TASK-133
**Required capabilities:** react, typescript, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-059`)
**Context pack:** `applications/web/admin/src/components/media-manager/media-manager-workbench.tsx`, `applications/web/admin/src/components/media-manager/media-manager-inspector.tsx`
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`, `.specs/state/completed/TASK-134.md`
  - EXCLUDED: `applications/flutter/**`, `applications/backend/**`, `packages/**`, `e2e/**`
**Tests first:** `applications/web/admin/tests/admin-cr059-movies-v5.test.tsx` verifying 5-tab inspector, Poster/Fanart lightbox, 6-tab Edit Movie modal save, Extended Filter + presets, and Bulk Edit.
**Verification target:** `pnpm --filter @tongdontv/admin test -- tests/admin-cr059-movies-v5.test.tsx tests/admin-cr057-media-manager.test.tsx && pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint` exit 0.
**Done when:** Tests, typecheck, and lint pass and `TASK-134.md` evidence is recorded.
**Budget:** Active effort 2h   **Review required:** no   **Risk:** low

### TASK-135: Media Manager Phase 2 â€” TV Hierarchy Tree & Movie Sets Tree (`CR-060`)
**Slice:** S-010   **Lane:** web-admin   **Complexity:** M
**Governs:** CAP-006 Â· US-004 Â· US-005
**Objective:** Add expandable `Series â†’ Season â†’ Episode` tree (with inline Season/Episode creation) and master-detail `Collection â†’ Member Movies` tree (with member add/remove/reorder) to `/content/media-manager`.
**Depends on:** TASK-134
**Required capabilities:** react, typescript, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-060`)
**Context pack:** `applications/web/admin/src/components/media-manager/media-manager-workbench.tsx`
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`, `.specs/state/completed/TASK-135.md`
  - EXCLUDED: `applications/flutter/**`, `applications/backend/**`, `packages/**`, `e2e/**`
**Tests first:** `applications/web/admin/tests/admin-cr060-phase2-trees.test.tsx` verifying Seriesâ†’Seasonâ†’Episode expansion & selection, inline Season creation, and Movie Sets member add/reorder/save.
**Verification target:** `pnpm --filter @tongdontv/admin test -- tests/admin-cr060-phase2-trees.test.tsx tests/admin-cr059-movies-v5.test.tsx tests/admin-cr057-media-manager.test.tsx && pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint` exit 0.
**Done when:** Tests, typecheck, and lint pass and `TASK-135.md` evidence is recorded.
**Budget:** Active effort 2h   **Review required:** no   **Risk:** low

### TASK-136: Media Manager Phase 3 â€” OTT Modules (`CR-061`)
**Slice:** S-010   **Lane:** web-admin   **Complexity:** M
**Governs:** CAP-006 Â· US-004 Â· US-005
**Objective:** Add `Live TV & EPG`, `Videos & Shorts`, `Persons`, and `Publishing` tabs + inspectors to `/content/media-manager`.
**Depends on:** TASK-135
**Required capabilities:** react, typescript, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-061`)
**Context pack:** `applications/web/admin/src/components/media-manager/media-manager-workbench.tsx`
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`, `.specs/state/completed/TASK-136.md`
  - EXCLUDED: `applications/flutter/**`, `applications/backend/**`, `packages/**`, `e2e/**`
**Tests first:** `applications/web/admin/tests/admin-cr061-phase3-ott.test.tsx` verifying Live TV EPG save, Videos & Shorts listing, Persons create/edit, and Publishing bulk transition.
**Verification target:** `pnpm --filter @tongdontv/admin test -- tests/admin-cr061-phase3-ott.test.tsx tests/admin-cr060-phase2-trees.test.tsx tests/admin-cr059-movies-v5.test.tsx tests/admin-cr057-media-manager.test.tsx && pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint` exit 0.
**Done when:** Tests, typecheck, and lint pass and `TASK-136.md` evidence is recorded.
**Budget:** Active effort 2h   **Review required:** no   **Risk:** low

### TASK-137: Media Manager Phase 4 â€” Search & Scrape Merge & Visual Image Chooser (`CR-062`)
**Slice:** S-010   **Lane:** web-admin   **Complexity:** M
**Governs:** CAP-006 Â· US-004 Â· US-005
**Objective:** Add tinyMediaManager v5 Search & Scrape merge modal (with field chips and `Do not overwrite existing data`) and Visual Image Chooser modal (`Poster` / `Fanart`) to `/content/media-manager`.
**Depends on:** TASK-136
**Required capabilities:** react, typescript, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-062`)
**Context pack:** `applications/web/admin/src/components/media-manager/media-manager-workbench.tsx`, `applications/web/admin/src/components/media-manager/media-manager-inspector.tsx`
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`, `.specs/state/completed/TASK-137.md`
  - EXCLUDED: `applications/flutter/**`, `applications/backend/**`, `packages/**`, `e2e/**`
**Tests first:** `applications/web/admin/tests/admin-cr062-phase4-scraper.test.tsx` verifying Search & Scrape non-overwrite merge and Visual Image Chooser URL selection & save.
**Verification target:** `pnpm --filter @tongdontv/admin test -- --testTimeout=15000 tests/admin-cr062-phase4-scraper.test.tsx tests/admin-cr061-phase3-ott.test.tsx tests/admin-cr060-phase2-trees.test.tsx tests/admin-cr059-movies-v5.test.tsx tests/admin-cr057-media-manager.test.tsx && pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint` exit 0.
**Done when:** Tests, typecheck, and lint pass and `TASK-137.md` evidence is recorded.
**Budget:** Active effort 1.5h   **Review required:** no   **Risk:** low

### TASK-138: Media Manager UI Polish (`CR-063`)
**Slice:** S-010   **Lane:** web-admin   **Complexity:** S
**Governs:** CAP-006 Â· US-004 Â· NFR-A11Y-001
**Objective:** Add dedicated `.mm-*` studio layout classes in `globals.css` and apply them across all `/content/media-manager` views and modals for a compact, spacious, modern look and feel.
**Depends on:** TASK-137
**Required capabilities:** css, react, typescript, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/design_system.md`, `state/change_requests.md` (`CR-063`)
**Context pack:** `applications/web/admin/src/app/globals.css`, `applications/web/admin/src/components/media-manager/media-manager-workbench.tsx`
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`, `.specs/state/completed/TASK-138.md`
  - EXCLUDED: `applications/flutter/**`, `applications/backend/**`, `packages/**`, `e2e/**`
**Tests first:** Existing Media Manager test suites (`CR-057`, `CR-059`â€“`CR-062`) continue to pass with zero regressions.
**Verification target:** `pnpm --filter @tongdontv/admin test -- --testTimeout=15000 tests/admin-cr062-phase4-scraper.test.tsx tests/admin-cr061-phase3-ott.test.tsx tests/admin-cr060-phase2-trees.test.tsx tests/admin-cr059-movies-v5.test.tsx tests/admin-cr057-media-manager.test.tsx && pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint` exit 0.
**Done when:** Tests, typecheck, and lint pass and `TASK-138.md` evidence is recorded.
**Budget:** Active effort 1h   **Review required:** no   **Risk:** low

### TASK-139: Person Page Review â€” Bug Fixes & UI Enhancements (`CR-064`)
**Slice:** S-010   **Lane:** web-admin   **Complexity:** S
**Governs:** CAP-006 Â· US-004 Â· NFR-A11Y-001
**Objective:** Fix debounced search, add pagination, move Quick View to a modal, add bulk status transitions, and apply `.mm-*` studio polish across `/content/persons` and `PersonsPanel`.
**Depends on:** TASK-138
**Required capabilities:** react, typescript, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-064`)
**Context pack:** `applications/web/admin/src/app/content/persons/page.tsx`, `applications/web/admin/src/components/media-manager/persons-panel.tsx`
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`, `.specs/state/completed/TASK-139.md`
  - EXCLUDED: `applications/flutter/**`, `applications/backend/**`, `packages/**`, `e2e/**`
**Tests first:** `admin-person-taxonomy.test.tsx` and `admin-cr061-phase3-ott.test.tsx` pass with zero regressions.
**Verification target:** `pnpm --filter @tongdontv/admin test -- --testTimeout=15000 tests/admin-person-taxonomy.test.tsx tests/admin-cr061-phase3-ott.test.tsx tests/admin-cr043-routing.test.tsx && pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint` exit 0.
**Done when:** Tests, typecheck, and lint pass and `TASK-139.md` evidence is recorded.
**Budget:** Active effort 1h   **Review required:** no   **Risk:** low

### TASK-140: Media Manager Feature Parity Pass (`CR-065`)
**Slice:** S-010   **Lane:** web-admin   **Complexity:** M
**Governs:** CAP-006 · US-004 · US-005
**Objective:** Bring Grid/List view, server pagination, editorial status badges, Person portrait cards + 1-click/bulk publish + sort/filters, Publishing readiness inspector, and inline Live TV channel creation into `/content/media-manager`.
**Depends on:** TASK-139
**Required capabilities:** react, typescript, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-065`)
**Context pack:** `applications/web/admin/src/components/media-manager/`
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`, `.specs/state/completed/TASK-140.md`
  - EXCLUDED: `applications/flutter/**`, `applications/backend/**`, `packages/**`, `e2e/**`
**Tests first:** Existing Media Manager test suites (`CR-057`, `CR-059`–`CR-062`) + new parity assertions pass with zero regressions.
**Verification target:** `pnpm --filter @tongdontv/admin test -- --testTimeout=15000 tests/admin-cr062-phase4-scraper.test.tsx tests/admin-cr061-phase3-ott.test.tsx tests/admin-cr060-phase2-trees.test.tsx tests/admin-cr059-movies-v5.test.tsx tests/admin-cr057-media-manager.test.tsx && pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint` exit 0.
**Done when:** Tests, typecheck, and lint pass and `TASK-140.md` evidence is recorded.
**Budget:** Active effort 1.5h   **Review required:** no   **Risk:** low

### TASK-141: Media Manager Phase 5 — Content Studio Sidebar Consolidation (`CR-066`)
**Slice:** S-010   **Lane:** web-admin   **Complexity:** S
**Governs:** CAP-006 · US-004 · NFR-A11Y-001
**Objective:** Consolidate `Content Studio` sidebar to `Media Manager` (7 Level-3 tabs) and `Import`, retiring duplicate Level-2 list entries while preserving detail/create/taxonomy routes.
**Depends on:** TASK-140
**Required capabilities:** react, typescript, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-066`)
**Context pack:** `applications/web/admin/src/lib/admin-navigation.ts`, `applications/web/admin/src/components/admin-shell.tsx`
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`, `.specs/state/completed/TASK-141.md`
  - EXCLUDED: `applications/flutter/**`, `applications/backend/**`, `packages/**`, `e2e/**`
**Tests first:** Update navigation tests (`admin-cr032-navigation.test.ts`, `admin-cr043-routing.test.tsx`, `admin-ui-cleanup.test.tsx`) and verify `admin-cr052-unique-icons.test.tsx`.
**Verification target:** `pnpm --filter @tongdontv/admin test -- --testTimeout=15000 tests/admin-cr032-navigation.test.ts tests/admin-cr043-routing.test.tsx tests/admin-cr052-unique-icons.test.tsx tests/admin-cr057-media-manager.test.tsx && pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint` exit 0.
**Done when:** Tests, typecheck, and lint pass and `TASK-141.md` evidence is recorded.
**Budget:** Active effort 0.5h   **Review required:** no   **Risk:** low

### TASK-142: Media Manager Full Columns & Collapsible Preview Pane (`CR-067`)
**Slice:** S-010   **Lane:** web-admin   **Complexity:** S
**Governs:** CAP-006 · US-004 · US-005
**Objective:** Add `Type`, `Maturity`, `Version`, `Status`, and `Action` columns to Media Manager, make the right Preview Detail Pane collapsible (opening on row/card click), and route `/content/[id]` Back links to `/content/media-manager?tab=...`.
**Depends on:** TASK-141
**Required capabilities:** react, typescript, testing
**Execution mode:** ai_executable
**Spec refs:** `contracts/ui_contracts.md`, `state/change_requests.md` (`CR-067`)
**Context pack:** `applications/web/admin/src/components/media-manager/media-manager-workbench.tsx`, `applications/web/admin/src/components/media-manager/media-manager-inspector.tsx`, `applications/web/admin/src/app/content/[id]/page.tsx`
**Scope boundary:**
  - INCLUDED: `applications/web/admin/**`, `.specs/state/completed/TASK-142.md`
  - EXCLUDED: `applications/flutter/**`, `applications/backend/**`, `packages/**`, `e2e/**`
**Tests first:** Update Media Manager tests for collapsible preview pane & new columns (`CR-057`, `CR-059`–`CR-062`).
**Verification target:** `pnpm --filter @tongdontv/admin test -- --testTimeout=15000 tests/admin-cr057-media-manager.test.tsx tests/admin-cr059-movies-v5.test.tsx tests/admin-cr060-phase2-trees.test.tsx tests/admin-cr061-phase3-ott.test.tsx tests/admin-cr062-phase4-scraper.test.tsx && pnpm --filter @tongdontv/admin typecheck && pnpm --filter @tongdontv/admin lint` exit 0.
**Done when:** Tests, typecheck, and lint pass and `TASK-142.md` evidence is recorded.
**Budget:** Active effort 1h   **Review required:** no   **Risk:** low







### TASK-140: Admin-Controlled Navigation Menu Icons Across API, Admin Builder & Flutter Desktop (`CR-065`)
**Slice:** S-010   **Lane:** fullstack   **Complexity:** M
**Governs:** CAP-006 Â· US-008 Â· NFR-A11Y-001
**Objective:** Add optional `icon` field to `ExperienceNavItem` across OpenAPI, backend Experience navigation schema/repository, React shared models, Admin `/experience/pages` Menu Builder (icon selector), Flutter networking DTO, and Flutter Desktop `desktopNavIconFor` (explicit icon first, improved slug/label fallback when Auto/null).
**Depends on:** TASK-077, TASK-070
**Required capabilities:** backend, frontend, flutter, testing
**Execution mode:** ai_executable
**Spec refs:** `state/change_requests.md` (`CR-065`)
**Context pack:** `packages/shared/api_contracts/openapi.json`, `applications/backend/api/src/modules/content/content.schema.ts`, `packages/react/shared_models/src/index.ts`, `applications/web/admin/src/app/experience/pages/page.tsx`, `packages/flutter/networking/lib/src/models.dart`, `applications/flutter/desktop/lib/src/desktop_chrome.dart`
**Scope boundary:**
  - INCLUDED: `packages/shared/api_contracts/openapi.json`, `applications/backend/api/src/modules/content/**`, `packages/react/shared_models/**`, `applications/web/admin/**`, `packages/flutter/networking/**`, `applications/flutter/desktop/**`, `.specs/state/completed/TASK-140.md`
  - EXCLUDED: `applications/web/consumer/**`, `applications/flutter/mobile/**`
**Tests first:** Backend schema/OpenAPI tests, Admin Menu Builder test for icon selection & save, Flutter networking DTO test, and Desktop widget/unit tests for explicit `icon` + improved Auto fallback.
**Verification target:** Backend tests, Admin tests/typecheck, Flutter networking tests, and Flutter Desktop analyze/tests exit 0.
**Done when:** All targeted suites pass and `TASK-140.md` evidence is recorded.
**Budget:** Active effort 1h   **Review required:** no   **Risk:** low

### TASK-141: Visual Material Icon Picker & Custom Icon URL Support (`CR-066`)
**Slice:** S-010   **Lane:** fullstack   **Complexity:** M
**Governs:** CAP-006 Â· US-008 Â· NFR-A11Y-001
**Objective:** Expand `ExperienceNavItem.icon` to 500 chars, build a searchable visual `NavIconPicker` (48 Material icons + Custom Icon URL + Auto) in Admin `/experience/pages`, and render both Material icon keys and `http(s)://` custom icon URLs in Flutter Desktop `desktopNavIconWidget`.
**Depends on:** TASK-140
**Required capabilities:** backend, frontend, flutter, testing
**Execution mode:** ai_executable
**Spec refs:** `state/change_requests.md` (`CR-066`)
**Context pack:** `packages/shared/api_contracts/openapi.json`, `applications/backend/api/src/modules/content/content.schema.ts`, `applications/web/admin/src/components/nav-icon-picker.tsx`, `applications/web/admin/src/app/experience/pages/page.tsx`, `applications/flutter/desktop/lib/src/desktop_chrome.dart`
**Scope boundary:**
  - INCLUDED: `packages/shared/api_contracts/openapi.json`, `applications/backend/api/src/modules/content/content.schema.ts`, `applications/web/admin/**`, `applications/flutter/desktop/**`, `.specs/state/completed/TASK-141.md`
  - EXCLUDED: `applications/web/consumer/**`, `applications/flutter/mobile/**`
**Tests first:** Admin `NavIconPicker` + Desktop `desktopNavIconWidget` / `_explicitNavIcon` tests.
**Verification target:** `@tongdontv/api` typecheck, `@tongdontv/admin` typecheck, and `applications/flutter/desktop` analyze + tests exit 0.
**Done when:** All targeted checks pass and `TASK-141.md` evidence is recorded.

### TASK-143: App Experience Layout Save, Export & Import (`CR-068`)
**Slice:** S-011   **Lane:** admin-experience   **Complexity:** M
**Governs:** CAP-003 · CAP-006 · US-004 · US-005
**Objective:** Implement pure-layout Save, Export, and Import for all App Experiences (page builder & widget layouts + headers & navigation menus, stripping content bindings and excluding themes/appearance) across backend API (`GET /api/v1/admin/experience/export`, `POST /api/v1/admin/experience/import`), OpenAPI, React SDK, and Admin UI (`/experience`, `/experience/studio`, `/experience/pages`).
**Depends on:** TASK-141
**Required capabilities:** typescript, fastify, react, nextjs, testing
**Execution mode:** ai_executable
**Spec refs:** `state/change_requests.md` (`CR-068`), `contracts/api_contracts.md`
**Scope boundary:**
  - INCLUDED: `packages/shared/api_contracts/openapi.json`, `applications/backend/api/src/db/openapi.test.ts`, `applications/backend/api/src/modules/content/**`, `packages/react/shared_models/**`, `packages/react/api_client/**`, `applications/web/admin/**`, `.specs/state/completed/TASK-143.md`
  - EXCLUDED: `applications/flutter/**`, `applications/web/frontend/**`
**Tests first:** Backend unit tests for layout export/import (merge & replace modes, content-binding stripping), OpenAPI contract test, React API client test, Admin Vitest UI tests for Export/Import actions.
**Verification target:** `pnpm --filter @tongdontv/api test && pnpm --filter @tongdontv/react-api-client test && pnpm --filter @tongdontv/web-admin test && pnpm --filter @tongdontv/api typecheck && pnpm --filter @tongdontv/web-admin typecheck` exit 0.
**Done when:** All targeted tests, typecheck, and lint pass and `TASK-143.md` evidence is recorded.
**Budget:** Active effort 1h   **Review required:** no   **Risk:** low

### TASK-133: Web Client Shell, Floating 3-Capsule Header, Experience Bootstrap, Section Map & Keyboard Shortcuts (`CR-058`)
**Slice:** S-011   **Lane:** web-consumer   **Complexity:** L
**Governs:** CAP-001 Â· CAP-006 Â· US-001 Â· NFR-A11Y-001
**Objective:** Clone the Desktop App shell, 3-capsule floating header (logo pill, screen-centered Admin-driven nav pill with Mega Menu, right actions pill), scroll auto-hide, announcement bar, popup deduplication, footer, `getExperienceBootstrap` routing (`/browse`, `/p/[slug]`, `dramas-<region>`), right-edge hover/pin Section Map rail with smooth scroll, keyboard shortcuts, and persisted Web session with 401 token refresh.
**Depends on:** TASK-087
**Required capabilities:** react, typescript, nextjs, testing
**Execution mode:** ai_executable
**Spec refs:** `state/change_requests.md` (`CR-058`)
**Context pack:** `applications/flutter/desktop/lib/src/desktop_app.dart`, `applications/flutter/desktop/lib/src/desktop_chrome.dart`, `applications/flutter/desktop/lib/src/desktop_experience.dart`, `applications/flutter/desktop/lib/src/desktop_section_map.dart`, `applications/web/frontend/src/components/consumer-nav.tsx`, `applications/web/frontend/src/stores/session-store.ts`
**Scope boundary:**
  - INCLUDED: `applications/web/frontend/**`, `.specs/state/completed/TASK-133.md`
  - EXCLUDED: `applications/flutter/**`, `applications/backend/**`, `applications/web/admin/**`
**Tests first:** Vitest unit/component tests for experience target parsing (`dramas-<region>`, `/p/`), Admin navigation filtering & fallback, 3-capsule header + Mega Menu, Section Map rail, and session persistence.
**Verification target:** `pnpm --filter @tongdontv/web-consumer test && pnpm --filter @tongdontv/web-consumer typecheck && pnpm --filter @tongdontv/web-consumer lint` exit 0.
**Done when:** Shell, floating header, bootstrap routing, Section Map, shortcuts, and session persistence pass tests, typecheck, and lint, and `TASK-133.md` evidence is recorded.
**Budget:** Active effort 2h   **Review required:** no   **Risk:** medium

### TASK-134: Web Client Artwork Hydration, Mock Artwork Fallbacks & Full SDUI Section Renderers (`CR-058`)
**Slice:** S-011   **Lane:** web-consumer   **Complexity:** L
**Governs:** CAP-001 Â· CAP-006 Â· US-001
**Objective:** Implement batched (6-at-a-time) title extras/artwork hydration, deterministic FNV-1a `.webp` mock artwork fallbacks in `public/mock/`, and all Desktop SDUI section renderers (`main_banner`/`hero_banner`, `simple_banner`/`promo_banner`, `vertical_thumbnail_banner`, `main_card_slider`/`hero_carousel`, `collection_rail`, `top_ten_slider`, `continue_watching`, `collection_grid`, `genre_tag_widget`/`category_filter_bar`, `persons_card_rail`, `tvshow_season`, `tvshow_tab`), neighbor-push hover cards, rank badges, and `"See More"` modal grid.
**Depends on:** TASK-133
**Required capabilities:** react, typescript, nextjs, testing
**Execution mode:** ai_executable
**Spec refs:** `state/change_requests.md` (`CR-058`)
**Context pack:** `applications/flutter/desktop/lib/src/desktop_renderer.dart`, `applications/flutter/desktop/lib/src/desktop_artwork.dart`, `applications/flutter/desktop/lib/src/desktop_mock_artwork.dart`, `applications/flutter/desktop/lib/src/desktop_title_extras.dart`, `applications/web/frontend/src/components/experience-renderer.tsx`
**Scope boundary:**
  - INCLUDED: `applications/web/frontend/**`, `.specs/state/completed/TASK-134.md`
  - EXCLUDED: `applications/flutter/**`, `applications/backend/**`, `applications/web/admin/**`
**Tests first:** Vitest tests for FNV-1a mock artwork selection, batched artwork/extras hydration, all SDUI section types, and `"See More"` modal rendering.
**Verification target:** `pnpm --filter @tongdontv/web-consumer test && pnpm --filter @tongdontv/web-consumer typecheck && pnpm --filter @tongdontv/web-consumer lint` exit 0.
**Done when:** All SDUI renderers and artwork helpers pass tests, typecheck, and lint, and `TASK-134.md` evidence is recorded.
**Budget:** Active effort 2.5h   **Review required:** no   **Risk:** medium

### TASK-135: Web Client Live TV & EPG Guide (`CR-058`)
**Slice:** S-011   **Lane:** web-consumer   **Complexity:** M
**Governs:** CAP-001 Â· CAP-006 Â· US-001
**Objective:** Add consumer `getLiveTvSchedule()` to `@tongdontv/react-api-client` (with DTOs in `@tongdontv/react-shared-models`) and build the Desktop Live TV & EPG Guide clone (`/live-tv` and `live_tv_guide` SDUI section) with hero preview, live progress bar, Next Programme, `Now on Live TV`/`Movies` tabs, channel filter, 4-hour EPG timeline (`-1h`/`+1h`), proportional cells, floating preview card, and 29-hour deterministic mock schedule fallback.
**Depends on:** TASK-134
**Required capabilities:** react, typescript, nextjs, testing
**Execution mode:** ai_executable
**Spec refs:** `state/change_requests.md` (`CR-058`)
**Context pack:** `applications/flutter/desktop/lib/src/desktop_live_tv.dart`, `packages/react/api_client/src/index.ts`, `packages/react/shared_models/src/index.ts`
**Scope boundary:**
  - INCLUDED: `packages/react/shared_models/**`, `packages/react/api_client/**`, `applications/web/frontend/**`, `.specs/state/completed/TASK-135.md`
  - EXCLUDED: `applications/flutter/**`, `applications/backend/**`, `applications/web/admin/**`
**Tests first:** Vitest tests for Live TV schedule mapping, 29h mock schedule, Now/Movies tab & channel filtering, 4h window shifting, and hero/floating preview updates.
**Verification target:** `pnpm --filter @tongdontv/react-api-client test && pnpm --filter @tongdontv/web-consumer test && pnpm --filter @tongdontv/web-consumer typecheck && pnpm --filter @tongdontv/web-consumer lint` exit 0.
**Done when:** Live TV EPG tests, typecheck, and lint pass and `TASK-135.md` evidence is recorded.
**Budget:** Active effort 2h   **Review required:** no   **Risk:** low

### TASK-136: Web Client Playlists, Queue & Add-to-Playlist Scope (`CR-058`)
**Slice:** S-011   **Lane:** web-consumer   **Complexity:** M
**Governs:** CAP-001 Â· CAP-006 Â· US-001
**Objective:** Build the Desktop Playlists clone (`/playlists` + `PlaylistProvider` + `AddToPlaylistDialog`) with `localStorage` persistence (schema v1 + seed playlists), grid view (search, filter, sort, create tile, 2Ã—2 collage cards, duration badge, favorites), and detail view (Play All, Shuffle, Add Movies dialog, Favorite, Clear, reorderable queue).
**Depends on:** TASK-134
**Required capabilities:** react, typescript, nextjs, testing
**Execution mode:** ai_executable
**Spec refs:** `state/change_requests.md` (`CR-058`)
**Context pack:** `applications/flutter/desktop/lib/src/desktop_playlists.dart`, `applications/flutter/desktop/lib/src/desktop_playlist_scope.dart`
**Scope boundary:**
  - INCLUDED: `applications/web/frontend/**`, `.specs/state/completed/TASK-136.md`
  - EXCLUDED: `applications/flutter/**`, `applications/backend/**`, `applications/web/admin/**`
**Tests first:** Vitest tests for playlist store (`localStorage` + seed playlists), search/filter/sort, detail queue reorder/remove/clear/shuffle, and Add-to-Playlist modal.
**Verification target:** `pnpm --filter @tongdontv/web-consumer test && pnpm --filter @tongdontv/web-consumer typecheck && pnpm --filter @tongdontv/web-consumer lint` exit 0.
**Done when:** Playlist tests, typecheck, and lint pass and `TASK-136.md` evidence is recorded.
**Budget:** Active effort 2h   **Review required:** no   **Risk:** low

### TASK-137: Web Client Title Detail, Accordion Inspector, Fact Strip & Inline Playback (`CR-058`)
**Slice:** S-011   **Lane:** web-consumer   **Complexity:** M
**Governs:** CAP-001 Â· CAP-005 Â· US-001 Â· US-002
**Objective:** Clone `DesktopTitleDetailPage` in `/title/[slug]` with full-bleed backdrop + scrims, metadata, synopsis toggle (`>150` chars), production credit line, IMDb/maturity badges, season selector, action bar (`Start Watching`, `Watch List`, `Favourite`, `Share`, `Add to Playlist`, `Download` notice), bottom fact strip, right accordion panel (`Overview`, `Episodes`, `Casts`, `Crew`, `Recommended Menu`, `Related Movies`, `Reviews`), `localStorage` resume store, and inline player + `/watch/[titleId]`.
**Depends on:** TASK-136
**Required capabilities:** react, typescript, nextjs, testing
**Execution mode:** ai_executable
**Spec refs:** `state/change_requests.md` (`CR-058`)
**Context pack:** `applications/flutter/desktop/lib/src/desktop_title_detail.dart`, `applications/web/frontend/src/components/title-detail-client.tsx`, `applications/web/frontend/src/components/watch-player-client.tsx`
**Scope boundary:**
  - INCLUDED: `applications/web/frontend/**`, `.specs/state/completed/TASK-137.md`
  - EXCLUDED: `applications/flutter/**`, `applications/backend/**`, `applications/web/admin/**`
**Tests first:** Vitest tests for Title Detail accordion tabs, season/episode switching, action bar (Watch List, Favorite, Share, Add to Playlist, Download notice), fact strip, and resume banner.
**Verification target:** `pnpm --filter @tongdontv/web-consumer test && pnpm --filter @tongdontv/web-consumer typecheck && pnpm --filter @tongdontv/web-consumer lint` exit 0.
**Done when:** Title Detail tests, typecheck, and lint pass and `TASK-137.md` evidence is recorded.
**Budget:** Active effort 2h   **Review required:** no   **Risk:** low

### TASK-138: Web Client Desktop Login Media Showcase, Search & Account/Plans (`CR-058`)
**Slice:** S-011   **Lane:** web-consumer   **Complexity:** M
**Governs:** CAP-001 Â· CAP-002 Â· CAP-004 Â· US-001 Â· US-002
**Objective:** Clone `DesktopLoginView` on `/auth/login` and `/auth/register` (full-bleed trailer backdrop switcher, 7s auto-advancing top trailer carousel, Now Playing block, right Sign In / Create Account accordion, preserving `/auth/recover` link), and align `/search`, `/account`, `/profiles`, and `/plans` with Desktop's Search and Account panels (profile switcher, device registration, codec matrix banner, subscription plans & entitlements).
**Depends on:** TASK-137
**Required capabilities:** react, typescript, nextjs, testing
**Execution mode:** ai_executable
**Spec refs:** `state/change_requests.md` (`CR-058`)
**Context pack:** `applications/flutter/desktop/lib/src/desktop_login.dart`, `applications/flutter/desktop/lib/src/desktop_app.dart`, `applications/web/frontend/src/app/auth/login/page.tsx`, `applications/web/frontend/src/app/account/page.tsx`, `applications/web/frontend/src/app/search/page.tsx`
**Scope boundary:**
  - INCLUDED: `applications/web/frontend/**`, `.specs/state/completed/TASK-138.md`
  - EXCLUDED: `applications/flutter/**`, `applications/backend/**`, `applications/web/admin/**`
**Tests first:** Vitest tests for Login media ranking & 7s carousel/accordion switching, Search grid & shortcut hint, and Account/Codec Matrix/Plans integration.
**Verification target:** `pnpm --filter @tongdontv/web-consumer test && pnpm --filter @tongdontv/web-consumer typecheck && pnpm --filter @tongdontv/web-consumer lint` exit 0.
**Done when:** Login, Search, and Account/Plans tests, typecheck, and lint pass and `TASK-138.md` evidence is recorded.
**Budget:** Active effort 1.5h   **Review required:** no   **Risk:** low

### TASK-139: Web Client Full Desktop Parity Verification & Live E2E Suite (`CR-058`)
**Slice:** S-011   **Lane:** web-consumer   **Complexity:** M
**Governs:** CAP-001 Â· CAP-002 Â· CAP-004 Â· CAP-005 Â· CAP-006
**Objective:** Run full build, lint, typecheck, Vitest suite, and Playwright E2E verification across the cloned Web Client (Login showcase, Floating 3-Capsule Header & Mega Menu, SDUI sections & See More, Section Map, Live TV EPG, Playlists, Title Detail & Inline Playback, Search, Account/Plans).
**Depends on:** TASK-135, TASK-138
**Required capabilities:** react, typescript, playwright, testing
**Execution mode:** ai_executable
**Spec refs:** `state/change_requests.md` (`CR-058`)
**Context pack:** `applications/web/frontend/tests/`, `applications/web/frontend/playwright.config.ts`
**Scope boundary:**
  - INCLUDED: `applications/web/frontend/**`, `.specs/state/completed/TASK-139.md`
  - EXCLUDED: `applications/flutter/**`, `applications/backend/**`, `applications/web/admin/**`
**Tests first:** Playwright E2E spec covering all cloned Desktop flows on Web Client.
**Verification target:** `pnpm --filter @tongdontv/web-consumer test && pnpm --filter @tongdontv/web-consumer typecheck && pnpm --filter @tongdontv/web-consumer lint && pnpm --filter @tongdontv/web-consumer build && pnpm --filter @tongdontv/web-consumer test:e2e` exit 0.
**Done when:** All unit tests, typecheck, lint, Next.js build, and Playwright E2E pass and `TASK-139.md` evidence is recorded.
**Budget:** Active effort 1.5h   **Review required:** no   **Risk:** low

### TASK-142: Extract Shared Flutter Client Core Package (`tongdon_client_core`) & Wire Mobile Headless Architecture (`CR-067`)
**Slice:** S-012   **Lane:** flutter-core   **Complexity:** L
**Governs:** CAP-001 · CAP-002 · CAP-004 · CAP-005 · CAP-006
**Objective:** Extract platform-agnostic Flutter client logic (artwork hydration & scope, catalog source, title extras/hierarchy, experience target parsing & nav/fallback resolution, resume store, playlist models/store/scope) from `applications/flutter/desktop` into `packages/flutter/client_core` (`tongdon_client_core`). Keep Desktop working via backward-compatible shims and wire `applications/flutter/mobile` onto the same architecture without redesigning Mobile UI.
**Depends on:** TASK-075, TASK-077
**Required capabilities:** flutter, dart, mobile, desktop, testing
**Execution mode:** ai_executable
**Spec refs:** `state/change_requests.md` (`CR-067`), `implementation/coding_standards.md`, `implementation/testing_strategy.md`
**Context pack:** `applications/flutter/desktop/lib/src/desktop_{artwork,catalog,title_extras,experience,hardening,playlists,playlist_scope,app}.dart`, `applications/flutter/mobile/lib/src/{mobile_app,experience_renderer}.dart`
**Scope boundary:**
  - INCLUDED: `packages/flutter/client_core/**`, `applications/flutter/desktop/**`, `applications/flutter/mobile/**`, `.specs/state/completed/TASK-142.md`
  - EXCLUDED: `applications/backend/**`, `applications/web/**`, `packages/shared/**`, `packages/react/**`
**Tests first:** Unit/widget tests in `packages/flutter/client_core/test/` covering target parsing, nav filtering, fallback sections, artwork/extras parsing, resume store, and playlist store/scope.
**Verification target:** `dart analyze --fatal-infos && flutter test` pass in `packages/flutter/client_core`, `applications/flutter/desktop`, and `applications/flutter/mobile`.
**Done when:** All three Flutter packages/apps analyze cleanly with zero infos and pass all tests, and `.specs/state/completed/TASK-142.md` evidence is written.
**Budget:** Active effort 3h · max_iterations: 3
**Review required:** no   **Risk:** medium
