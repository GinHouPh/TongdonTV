# Project and Environment Setup — Execution Plan

**Purpose:** Turn OTT-01 (Project Foundation & Architecture) and the environment/infrastructure prerequisites in OTT-03 and OTT-20 into implementable setup tasks. This is the shared foundation for the Backend Platform, Admin Panel, Client Mobile, Client Desktop, Client Web and Smart TV/Streaming Device plans.

**Source:** `docs/TONGDONTV_MASTER_PLAN.md`, sections 1–3 (especially OTT-01 and OTT-03), 9 and 11.

## 1. Setup outcomes

- One version-controlled monorepo that hosts the Flutter, React/Next.js, Node.js, TV proof/app and scoped Rust workspaces described in the master plan.
- Reproducible local development with PostgreSQL, Redis and required backend dependencies.
- Separate development, testing, staging and production configuration and deployment boundaries.
- Shared code quality, API contract, security, observability and CI/CD conventions from the first implementation.
- A documented setup path that lets a new engineer build and run the relevant application without relying on undocumented machine state.

## 2. Decisions required before implementation

Record decisions in `documentation/architecture/decisions/` before locking tooling:

- Monorepo orchestration and package managers for Node.js, Flutter/Dart and Rust.
- Git hosting and CI/CD provider (master plan allows GitLab CI/CD or GitHub Actions).
- Node.js framework/runtime version, API/service boundaries and background job/queue technology.
- Docker Compose versus another local dependency runner; container registry and deployment target.
- Secret manager, environment variable naming and ownership; no secrets committed to Git.
- PostgreSQL/Redis versions, migration tooling, backup retention and recovery objectives.
- Logging, error tracking, metrics, tracing and alerting providers.
- Media storage, FFmpeg worker execution, streaming provider/CDN/DRM integration boundaries.
- TV target frameworks/toolchains and Rust native service / offline-download boundaries (`native/rust/`).
- Open-source (MIT) vs. commercial/multi-tenant licensing alignment and third-party dependency license policy.
- Branch/release strategy, semantic versioning, artifact retention and approval gates.

Keep provider-specific choices configurable. The master plan defines the architecture and stack categories but does not select these concrete products.

## 3. Execution tasks

### Phase 0 — Repository and architecture baseline (OTT-01)

- [ ] Confirm repository owner, access groups, default branch protection and required review policy.
- [ ] Adopt the proposed repository layout, adjusting names only through a recorded architecture decision:

```text
applications/
  flutter/mobile/       # Android and iOS
  flutter/desktop/      # Windows, macOS and Linux
  tv/                   # TV targets; framework and per-OS workspaces decided after platform proofs
  web/frontend/         # Consumer web
  web/admin/            # Admin console
  backend/api/
  backend/services/
  backend/workers/
packages/
  flutter/{design_system,shared_models,networking,playback}/
  react/{design_system,shared_models,api_client}/
  shared/{api_contracts,design_tokens,documentation}/
native/rust/{media_services,download_manager,system_integration}/
infrastructure/{streaming,database,cache,deployment}/
documentation/{architecture,api,database,deployment}/
```

- [ ] Add top-level README with prerequisites, bootstrap steps, app run commands, architecture map and links to platform specs.
- [ ] Add contribution guide, code ownership, pull request template and issue/task templates.
- [ ] Document and enforce clean-room boundaries for `design-evidence/` (keep as non-executable visual/layout reference only; never promote third-party HTML, ad/analytics scripts, or brand assets into `applications/` or `packages/`).
- [ ] Add `.gitignore` rules for build products, IDE files, local configuration, credentials, generated secrets and media files.
- [ ] Add repository-level license, supported version policy and dependency update policy as approved by project owner.
- [ ] Define architecture decision record template and record monorepo, runtime, CI and deployment decisions.

**Exit gate:** Clean checkout contains the agreed structure and onboarding documentation; no credentials or local artifacts are tracked.

### Phase 1 — Toolchain and workspace bootstrapping (OTT-01)

- [ ] Pin and document supported Node.js, package manager, Flutter/Dart, Rust, Git and Docker versions.
- [ ] Add version files/toolchain checks (for example Node version file, Flutter guidance, Rust toolchain file) consistent with chosen managers.
- [ ] Initialize Node.js backend API, service and worker workspace with a minimal health endpoint and structured configuration loading.
- [ ] Initialize React/Next.js consumer and admin applications with shared package boundaries.
- [ ] Initialize Flutter mobile and desktop targets and shared packages; validate platform target setup on the selected build agents.
- [ ] Create isolated TV proof-of-concept workspaces/build targets for Samsung Tizen, LG webOS, Android TV/Google TV, Amazon Fire TV, Apple tvOS, Roku and Chromecast with Google TV; select implementation per target only after validating framework, playback, DRM, packaging and CI feasibility.
- [ ] Initialize Rust workspace only for scoped native services; define FFI/API boundary and avoid making app startup depend on unused native components.
- [ ] Configure workspace scripts for install, build, lint, format, type analysis and local run; provide root-level entry points.
- [ ] Add dependency lockfiles and enforce reproducible installs in CI.

**Exit gate:** Each workspace installs from a clean checkout and provides a minimal development build/start path on supported host platforms.

### Phase 2 — Local environment and shared services (OTT-01/03)

- [ ] Provide a local environment template with names, descriptions and safe sample values; validate required settings at startup.
- [ ] Provide local PostgreSQL and Redis provisioning using the selected container/dev tooling; include persistent local volumes and documented reset behavior.
- [ ] Add database connection configuration, migration framework, first baseline migration and local seed strategy using non-production sample data.
- [ ] Add Redis connectivity check and documented usage boundaries (cache, sessions or queues only after their design is approved).
- [ ] Add backend readiness/liveness endpoints that distinguish app health from dependency readiness.
- [ ] Add local email/SMS/payment/streaming provider stubs or sandbox configurations where feasible; prevent accidental production calls from local mode.
- [ ] Document FFmpeg installation/version checks for media workers and keep large media fixtures out of the repository.
- [ ] Provide one bootstrap command or short documented command sequence for starting dependencies, applying migrations and running the API.

**Exit gate:** A new developer can start the shared backend dependencies and API locally; missing or invalid configuration produces actionable errors.

### Phase 3 — Environment topology and configuration (OTT-01/03/20)

- [ ] Define isolated development, testing, staging and production environments, data boundaries and promotion rules.
- [ ] Maintain environment-specific configuration through deployment/secret management, never by committing `.env` files with credentials.
- [ ] Separate credentials, database instances, Redis instances, storage buckets, streaming provider accounts and payment modes by environment.
- [ ] Define configuration schema, validation, ownership, rotation and emergency revocation procedures.
- [ ] Set up safe non-production data and masking/anonymization rules; prohibit production personal/payment data in developer environments.
- [ ] Define database migration ordering, backward compatibility expectations, release coupling and rollback/forward-fix strategy.
- [ ] Document how application clients select API base URLs and how release builds prevent debug endpoints and secrets.
- [ ] Define feature flag ownership, defaults and emergency disable behavior for incomplete integrations.

**Exit gate:** Environment configuration is explicit, secret-backed and independently verifiable; no shared mutable production credentials are used in lower environments.

### Phase 4 — Code quality and engineering conventions (OTT-01/02/03)

- [ ] Agree formatting, linting, naming, error handling, logging and commit conventions by language/workspace.
- [ ] Configure automatic formatting/lint checks for TypeScript/JavaScript, Dart and Rust where applicable.
- [ ] Establish API versioning, request/response/error envelope, pagination/filter/sort, validation and deprecation conventions.
- [ ] Add OpenAPI source location, generation/validation workflow and ownership for contract changes.
- [ ] Define shared design token source and synchronization approach for React and Flutter packages.
- [ ] Add dependency/license/security scanning and automated update policy.
- [ ] Define baseline accessibility, localization-ready UI, privacy-safe analytics and logging requirements.
- [ ] Document pull request checklist, change review expectations and when database/API changes require coordinated client updates.

**Exit gate:** CI can reproduce the repository’s formatting, lint and contract checks; teams can identify the source of truth for API and design changes.

### Phase 5 — CI/CD and artifact foundation (OTT-01/20)

- [ ] Create CI pipelines for affected workspace detection, dependency install, format/lint, static analysis, build and artifact publication.
- [ ] Use lockfile-based deterministic installs, cache safely and avoid exposing secrets to untrusted pull request jobs.
- [ ] Build backend API, workers, web/admin apps and Flutter targets as separate artifacts with version and commit metadata.
- [ ] Add container build for backend/workers and pin base images; scan images and publish to a private registry.
- [ ] Add database migration validation and deploy ordering; never run destructive production migrations without explicit reviewed process.
- [ ] Deploy automatically to development/test as configured, promote the same immutable artifact to staging/production, and record approvals/audit trail.
- [ ] Add deployment health checks, smoke/rollback hooks and release notes/versioning process.
- [ ] Configure platform signing credentials through protected CI secret stores and restrict access to release jobs.

**Exit gate:** A reviewed change can build repeatably and deploy to a non-production environment with traceable artifacts and health status.

### Phase 6 — Observability, backup and operational readiness (OTT-01/03/20)

- [ ] Standardize structured logs with correlation/request IDs and redaction for tokens, credentials, payment data and personal data.
- [ ] Add application error reporting, service metrics and tracing appropriate to selected platform; define ownership and alert routes.
- [ ] Add health dashboards for API, database, Redis, workers, media processing and external provider connectivity.
- [ ] Define service-level indicators and initial latency/error/queue/backlog thresholds before production launch.
- [ ] Configure PostgreSQL backup, retention, encryption and restore procedure; test restore in a non-production environment.
- [ ] Define Redis persistence/rebuild policy according to actual data usage; do not assume Redis is the source of truth.
- [ ] Document incident response, on-call/escalation ownership, deployment rollback and credential compromise procedure.
- [ ] Track third-party provider limits, status signals, webhook failures and retry/dead-letter handling.

**Exit gate:** Operators can detect core service failure, trace a request across services and restore backed-up data using documented steps.

## 4. Suggested sequencing and dependencies

| Order | Work | Depends on | Deliverable |
|---|---|---|---|
| 0 | Repository structure and architecture decisions | Product/engineering owners | ADRs and monorepo skeleton |
| 1 | Toolchains and workspace shells | Order 0 | Reproducible app/service workspaces |
| 2 | Local services, config and migrations | Backend/runtime decisions | Local API + PostgreSQL + Redis |
| 3 | Quality gates and contracts | Workspace shells | CI lint/build/OpenAPI checks |
| 4 | Environment topology and secrets | Hosting/security decisions | Isolated dev/test/stage/prod config |
| 5 | CI/CD artifacts and non-prod deployment | Orders 1–4 | Traceable deployable baseline |
| 6 | Observability, backup and recovery | Deployable services | Operational readiness evidence |

Platform product work can begin as its relevant workspace skeleton and contracts become stable; production deployment depends on all critical gates above.

## 5. Definition of done

- All agreed applications, backend components and shared packages exist in the documented monorepo layout.
- A clean checkout can install dependencies, start local shared services, apply migrations and run the API using documented steps.
- Development, test, staging and production have documented isolation and secret handling.
- CI builds affected workspaces reproducibly and checks code quality and API contracts.
- Deployment artifacts are immutable, traceable and promotable with health checks and rollback path.
- Logs/metrics/errors are observable with sensitive data redacted; database backups and recovery are documented and demonstrated.
- Architecture decisions, setup commands, ownership and operational runbooks are current.

## 6. Risks and unresolved inputs

The master plan does not choose concrete framework/package/queue/hosting/secret/observability products, release strategy, team ownership, budgets, service level targets or regions. Resolve those before provisioning production. Confirm whether the current repository should be migrated to the proposed monorepo structure or the layout is aspirational; this plan documents the target and does not reorganize application source by itself.
