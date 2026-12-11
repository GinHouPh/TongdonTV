---
tier: ops
role: operations-runbook
depends-on: implementation/infrastructure.md · architecture/security_model.md · domain/nfr.md
feeds-into: operations/release_plan.md · operations/handoff.md
owner: AI-drafted · human-reviewed
updated: 2026-12-12
---

# Operations runbook

> AI instruction: Every procedure below follows `implementation/infrastructure.md` commands so an operator who did not build the system can execute it under incident pressure. Rehearse backup/restore and rollback before Gate G4 release.

---

## Service overview

| Component | Where it runs | Health check | Owner | Dashboards |
|---|---|---|---|---|
| Centralized Fastify API | Container pool (`applications/backend/api`) | `GET /health/live`, `GET /health/ready` | Backend / Platform | API Latency, `5xx`, Playback Auth |
| FFmpeg Media Workers | Worker pool (`applications/backend/workers`) | BullMQ queue heartbeat + `/metrics` | Backend / Media | Queue depth, Transcode failures |
| Consumer Web & Admin Console | Next.js SSR instances (`applications/web/*`) | `GET /` (SSR HTTP `200`) + backend `GET /health/ready` | Web / Admin | Web Vitals (LCP), SSR errors |
| PostgreSQL 16 & Redis 7 | Managed DB / Cache (Docker local) | `pg_isready`, `redis-cli ping` | Infrastructure | Connections, Replication lag, Memory |
| Streaming Origin (MediaMTX / CDN) | Edge/Origin adapter | Origin probe + signed URL smoke | Backend / Infra | TTFF, Origin `5xx` |

---

## Routine procedures

### Deploy
- **Trigger:** PR merged to `main` (staging) or Gate G4 approved release tag (production).
- **Prerequisites:** `pnpm -r build`, `pnpm -r test`, and CI security/specs checks green.
- **Steps:**
  1. Run backward-compatible DB migrations: `pnpm --filter @tongdontv/api db:migrate`.
  2. Roll out new immutable container SHA to `api`, `workers`, `web-consumer`, and `web-admin`.
  3. Verify `GET /health/ready` returns `200` (`postgres: "up", redis: "up"`).
  4. Run post-deploy smoke test (`pnpm --filter @tongdontv/e2e test`).
- **Rollback trigger:** `5xx > 1%` for `5 min`, `/health/ready` fails > `2 min`, or payment/playback auth error spike.

### Rollback
- **Trigger:** Smoke failure or post-deploy alert threshold breached.
- **Steps:**
  1. Re-pin container orchestrator to the previous known-good image SHA (`<= 10 min`).
  2. Confirm `GET /health/ready` returns `200` across all replicas.
  3. Because migrations follow expand/contract rules, avoid destructive down-migrations during emergency rollback; only run `pnpm --filter @tongdontv/api db:rollback` if a non-production/isolated migration must be reverted.

### Backup and restore
- **Schedule:** Continuous PostgreSQL WAL archiving (`RPO <= 15 min`) + daily encrypted `pg_dump` snapshot retained 30 days.
- **Restore rehearsal steps (`RTO <= 1 hour`):**
  1. Provision clean target PostgreSQL instance and restore latest snapshot + WAL replay to target timestamp.
  2. Verify row counts on `users`, `titles`, `subscriptions`, `payment_transactions`, `entitlements`, and `audit_events`.
  3. Point staging API (`DATABASE_URL`) to restored DB and run `GET /health/ready` + `pnpm --filter @tongdontv/api test:integration`.
  4. Record rehearsal timestamp and measured RTO in `state/learning_log.md`.

### Rotate secrets and certificates
- **Inventory & Schedule:** JWT signing keys (`90 days` via JWKS `kid` overlap), DB/Redis credentials (`90 days`), `APP_ENCRYPTION_KEY` (annual envelope wrap), provider webhook/CDN keys (`<= 180 days`).
- **Steps:** Add new key version → deploy/reload API → verify token/webhook acceptance → retire old key version after grace window (`15 min` access TTL / `24 h` webhook cache).

### Dependency and security updates
- **Cadence:** Weekly automated dependency audit (`pnpm audit --prod --audit-level=high`) + Dependabot/PR review; critical CVEs patched within `24 h`.

---

## Incidents

### Severity levels

| Severity | Definition | Response target | Who is paged |
|---|---|---|---|
| SEV1 | Complete service outage, auth/DRM bypass, or payment/data loss risk | `<= 15 min` | On-call Platform + Backend Lead + Project Owner |
| SEV2 | Major feature impaired (FFmpeg ingest stalled, checkout webhooks delayed, single client down) | `<= 30 min` | On-call Platform + Owning Lane Lead |
| SEV3 | Minor degradation (elevated latency within SLO, non-critical UI issue) | Next business day | Owning Lane Engineer |

### Incident response steps
1. Acknowledge and assign an incident lead.
2. Stabilize (rollback, disable affected provider adapter, or scale replicas) before investigating.
3. Communicate status to affected users and stakeholders.
4. Preserve redacted logs, correlation IDs, and timelines (`DR-005`).
5. Resolve and verify `GET /health/ready` and playback/webhook smoke checks.
6. Complete post-incident review within `48 h`; record lessons in `state/learning_log.md` and follow-up defects in `state/known_issues.md`.

### Security incident (suspected breach)
Contain (revoke compromised sessions/tokens/keys) → preserve `AuditEvent` & redacted logs → assess PII/data exposure → notify per `domain/nfr.md` §Compliance → rotate affected secrets → post-incident review.

---

## Common problems (troubleshooting)

| Symptom | Likely cause | Fix | Verify |
|---|---|---|---|
| `GET /health/ready` returns `503` | PostgreSQL or Redis unreachable/overloaded | Inspect DB/Redis status, restart or scale pool, check `DATABASE_URL`/`REDIS_URL` | `GET /health/ready` returns `200` |
| Paying viewers get `ERR_PLAYBACK_CONCURRENCY_EXCEEDED` | Stale playback sessions or Redis restart | Confirm Redis lease TTL (`90 s`) & DB `playback_sessions` fallback (`ARCH-20`) | `POST /api/v1/playback/authorize` returns `200` |
| Payment succeeded in Stripe but user lacks access | Webhook signature mismatch or dead-letter queue backlog | Verify `STRIPE_WEBHOOK_SECRET` and replay dead-letter webhook idempotently (`DR-003`) | `payment_transactions` & `entitlements` updated |
| Media stuck in `processing_pending` | FFmpeg worker crashed or storage key inaccessible | Check worker logs, verify MinIO/S3 bucket access, retry BullMQ job | Asset reaches `ready` & Title reaches `review` |

---

## Alerts

| Alert | Condition | Action |
|---|---|---|
| `API_READINESS_DOWN` | `GET /health/ready != 200` for `2 min` | Page SEV1; inspect Postgres/Redis connectivity & recent deploy |
| `API_HIGH_5XX` | `5xx` rate `> 1%` for `5 min` | Roll back latest deploy if post-release; inspect error correlation IDs |
| `PLAYBACK_AUTH_LATENCY_HIGH` | `POST /api/v1/playback/authorize` p95 `> 300 ms` for `10 min` | Check Redis/Postgres query latency and GeoIP lookup |
| `WEBHOOK_VERIFICATION_SPIKE` | Signature failures `> 10 / 5 min` | Check webhook secret rotation (`STRIPE_WEBHOOK_SECRET`) or abusive traffic |
| `FFMPEG_DLQ_NONZERO` | Any failed job moved to dead-letter queue | Inspect worker codec/input logs; alert Content Editor if corrupt source |
