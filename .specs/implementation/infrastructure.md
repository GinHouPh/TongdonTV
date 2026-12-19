---
tier: 4
role: infrastructure-and-deployment
depends-on: architecture/system_design.md · architecture/security_model.md · domain/nfr.md
feeds-into: execution/tasks.md · operations/runbook.md · README.md
owner: AI-generated · human-reviewed
updated: 2026-12-12
---

# Infrastructure

> AI instruction: The **Project commands** table below is the single place where build, test, lint and run commands are defined. Concrete `pnpm`, Docker, and `drizzle-kit` commands are locked here per `ADR-007` and `ADR-008` before `baseline/v1`.

---

## Project commands (single source of truth)

| Purpose | Command | Notes |
|---|---|---|
| Install dependencies | `pnpm install --frozen-lockfile` | Deterministic lockfile install (`Node 22 LTS`, `pnpm 9+`, `Flutter 3.24+`, `Rust stable`) |
| Build (all workspaces) | `pnpm -r build` | Compiles shared packages, Fastify API/workers, Next.js Web/Admin |
| Lint / format check | `pnpm -r lint` | ESLint/Prettier (+ `dart analyze` and `cargo clippy` in CI/client tasks) |
| Type / static analysis | `pnpm -r typecheck` | `tsc --noEmit` across all TypeScript packages |
| Unit tests | `pnpm -r test` | Vitest unit suites across backend & web (+ `flutter test` for Flutter) |
| Integration tests | `pnpm --filter @tongdontv/api test:integration` | Requires Docker PostgreSQL (`16`) + Redis (`7`) + MinIO/MediaMTX |
| End-to-end tests | `pnpm --filter @tongdontv/e2e test` | Playwright E2E across Web/Admin + API playback/webhook flows |
| Dependency / vulnerability scan | `pnpm audit --prod --audit-level=high` | Lockfile audit + MIT license compatibility check |
| Secret & clean-room scan | `pnpm run scan:secrets && pnpm run scan:cleanroom` | Fails on leaked keys/tokens or `design-evidence/` code/script imports (`DR-005`, `DR-006`) |
| Run locally | `docker compose up -d && pnpm -r --parallel dev` | Starts PostgreSQL, Redis, MinIO, MediaMTX, Mailhog, API, Workers, Web, Admin |
| Migrate (up / down) | `pnpm --filter @tongdontv/api db:migrate` / `pnpm --filter @tongdontv/api db:rollback` | `drizzle-kit migrate` / controlled down script (`ADR-008`) |

---

## Environment variable schema

| Variable | Required | Scope | Example / Format | Notes |
|---|---|---|---|---|
| `NODE_ENV` | yes | API / Workers / Web | `development` \| `test` \| `staging` \| `production` | Controls cookie `Secure` flag & log format |
| `PORT` | yes | API | `4000` | Fastify HTTP listen port |
| `DATABASE_URL` | yes | API / Workers | `postgresql://user:pass@localhost:5432/tongdontv` | Never logged (`DR-005`) |
| `REDIS_URL` | yes | API / Workers | `redis://localhost:6379` | BullMQ queues, cache, playback concurrency leases |
| `JWT_PRIVATE_KEY` / `JWT_PUBLIC_KEY` | yes | API | PEM (`EdDSA` / `RS256`) | Dual-key `kid` rotation supported |
| `APP_ENCRYPTION_KEY` | yes | API | 32-byte base64 key | AES-256-GCM key for MFA secrets & provider configs |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` | yes | API / Workers | MinIO local / S3 staging | Object storage for raw uploads & HLS/DASH assets |
| `STREAMING_PROVIDER`, `MEDIAMTX_BASE_URL`, `STREAM_SIGNING_SECRET` | yes | API | `mediamtx` / `http://localhost:8888` | Adapter config behind `StreamingProviderAdapter` |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | yes | API | `sk_test_...`, `whsec_...` | Sandbox test keys in dev/staging (`DR-003`) |
| `GEOIP_MODE`, `GEOIP_DB_PATH` | yes | API | `header` \| `mmdb` | Server-side territory lookup (`DR-001`) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM` | yes | API / Workers | `localhost`, `1025`, `noreply@tongdontv.local` | Mailhog stub in local dev; SMTP/provider adapter in staging |
| `CORS_ORIGINS` | yes | API | `http://localhost:3000,http://localhost:3001` | Explicit allowed origins for Consumer Web & Admin |
| `TMDB_API_KEY` | no | API | TMDb v3 API key | Metadata import (CR-031); env takes precedence, else encrypted provider-config store row `metadata_tmdb` (`apiKey`); never logged or returned (`DR-005`) |
| `OMDB_API_KEY` | no | API | OMDb API key | Metadata import (CR-031); env takes precedence, else encrypted provider-config store row `metadata_omdb` (`apiKey`); never logged or returned (`DR-005`) |

---

## Cloud provider and services

**Provider:** Adapter-isolated Docker local/sandbox stack for M0–M1 (`ADR-007`); production cloud vendor selected before `BASE-05` staging deploy.

| Service | Used for | Tier / Notes |
|---|---|---|
| API & Workers Compute | Node.js Fastify API + separate BullMQ/FFmpeg worker pool | Production / Staging |
| PostgreSQL 16 | Primary relational store across OTT domains | Managed HA + WAL PITR (`<= 15 min` RPO) |
| Redis 7 | Ephemeral cache, BullMQ queues, rate limits, playback concurrency leases | Managed HA |
| Object Storage (S3/MinIO) | Source assets, encoded HLS/DASH packages, artwork, captions | Private bucket + CDN origin |
| Streaming Origin / CDN / DRM | MediaMTX / Nginx in M1; cloud CDN + Widevine/FairPlay/PlayReady adapters in M2 | Adapter-isolated (`R-002`, `ADR-007`) |
| CI/CD | GitHub Actions (`.github/workflows/specs-check.yml`, `ci.yml`, `security.yml`) | Locked at Gate G2 (`ADR-007`) |

---

## CI/CD gates (`TASK-002`)

1. **PR checks (blocking):** `specs.sh check --strict`, `pnpm install --frozen-lockfile`, `pnpm -r lint`, `pnpm -r typecheck`, `pnpm -r build`, unit + Postgres/Redis integration suites, secret scan, license allowlist check, and `design-evidence/` isolation check (`DR-006`).
2. **Main / staging deploy:** Immutable container image build tagged by Git SHA, migration dry-run, staging rollout, health verification (`GET /health/ready`), and Playwright smoke tests.

## Release and rollback

- **Promotion flow:** `agent/*` PR → reviewed & merged to `main` → immutable container image deployed to `staging` → smoke + E2E pass → human-approved Gate G4 production rollout (`operations/release_plan.md`).
- **Rollback:** Re-point load balancer / deployment to previous immutable image SHA (`<= 10 min`); database migrations must remain backward-compatible (`expand/contract`) so rollback does not require destructive down-migrations.

## Observability

- **Logs:** Structured JSON via Pino with correlation IDs (`x-request-id`) and strict redaction rules (`DR-005` — strips `authorization`, `cookie`, `password`, `token`, `secret`, signed `streamUrl`).
- **Metrics & Tracing:** `GET /metrics` (internal network only, Prometheus format: HTTP latency p95, `5xx` rate, `playback_authorize` allow/deny counts, BullMQ FFmpeg queue depth/failures, Redis fallback count) + OpenTelemetry request spans.
- **Alerts:** Wired to `operations/runbook.md` §Alerts (`5xx > 1%`, `/health/ready` down, FFmpeg dead-letter queue > 0, webhook signature failures spike).

## Backup and recovery

- **PostgreSQL:** Continuous WAL archiving (PITR, `RPO <= 15 min`) + automated daily encrypted logical snapshots (`pg_dump`), retained 30 days.
- **Media Assets:** Object storage versioning + cross-zone replication in production (`RTO <= 1 hour`).
- **Rehearsal:** Automated non-production restore rehearsal script validated before MVP/M4 sign-off (`operations/runbook.md`).

---

## Environments

| Name | Purpose | Branch / Trigger | Secrets Policy |
|---|---|---|---|
| `development` | Local engineer/agent dev + local stubs | Feature/claim worktrees | `.env.example` only; never commit `.env` |
| `testing` | Automated CI & integration runs | PRs / CI | Ephemeral containers, synthetic test fixtures |
| `staging` | Pre-production verification, provider sandboxes | `main` | Isolated staging credentials & sandbox gateways |
| `production` | Live OTT service | Tagged/approved release | Secret manager with rotation; zero dev/staging overlap |
