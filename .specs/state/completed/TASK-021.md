---
task: TASK-021
session: ag-20261212-180000
completed_at: 2026-12-12T18:54:00Z
pr: branch main
---

### Verification Evidence: TASK-021
- **Files created:**
  - `infrastructure/backup/backup-restore.mjs`
  - `infrastructure/observability/{prometheus.yml,alerts.yml,validate-alerts.mjs}`
- **Files modified (within scope):**
  - `infrastructure/backup/backup-restore.test.mjs`, `infrastructure/observability/alerts.test.mjs` (committed first in `d2d9c12`)
- **Files modified outside scope:** NONE (session/message/evidence files are implicit allowed paths)
- **Tests seen failing first:**
  - `infrastructure/backup/backup-restore.test.mjs` & `infrastructure/observability/alerts.test.mjs` (`0 pass, 2 fail`, commit `d2d9c12`)
- **Commands run:**
  - `node --test infrastructure/backup/backup-restore.test.mjs infrastructure/observability/alerts.test.mjs` → `2 passed, 0 failed`
  - `node infrastructure/backup/backup-restore.mjs` → exited `0` (`dumpBytes: 39179`, `rtoSeconds: 2.835`, verified 100% row-count parity across `users`, `titles`, `subscriptions`, `payment_transactions`, `entitlements`, `audit_events`, `logsContainSecrets: false`)
- **Rules & invariants:**
  - `CAP-011` & `DR-005`: Rehearsal backup/restore executes cleanly against Docker PostgreSQL 16 (`tongdontv-postgres`), verifying `RTO <= 1 h` (`2.835 s` local baseline) and zero secret leakage in output logs.
  - Observability baseline configures Prometheus scrape `/metrics` + all 6 runbook alert rules (`API_READINESS_DOWN`, `API_HIGH_5XX`, `PLAYBACK_AUTH_LATENCY_HIGH`, `WEBHOOK_VERIFICATION_SPIKE`, `FFMPEG_DLQ_NONZERO`, `REDIS_CONCURRENCY_FALLBACK`).
- **Acceptance criteria (`CAP-011`, `US-001`, `DR-005`):**
  - [x] PostgreSQL backup & non-production restore rehearsal script and Prometheus/alert rules config validated locally.
- **Demo (integration tasks only):**
  - Executed `backup-restore.mjs` live against `tongdontv-postgres` Docker container with full baseline migration + seed rows restored into isolated target DB and verified.
- **Assumptions & limitations:**
  - Continuous WAL archiving (`RPO <= 15 min`) uses managed PostgreSQL PITR configuration in staging/production while `backup-restore.mjs` validates `pg_dump`/`psql` snapshot portability & schema parity.
- **Spec impact:** none
