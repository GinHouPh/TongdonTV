---
task: TASK-008
session: ag-20261212-180000
completed_at: 2026-12-12T18:05:00Z
pr: branch main
---

### Verification Evidence: TASK-008
- **Files created:**
  - `applications/backend/services/identity/index.ts`, `applications/backend/services/identity/crypto.ts`, `applications/backend/services/identity/totp.ts`, `applications/backend/services/identity/jwt.ts`, `applications/backend/services/identity/rbac.ts`, `applications/backend/services/identity/identity.test.ts`
  - `applications/backend/api/src/modules/identity/identity.schema.ts`, `applications/backend/api/src/modules/identity/identity.repository.ts`, `applications/backend/api/src/modules/identity/identity.service.ts`, `applications/backend/api/src/modules/identity/identity.controller.ts`, `applications/backend/api/src/modules/identity/identity.router.ts`, `applications/backend/api/src/modules/identity/identity.test.ts`, `applications/backend/api/src/modules/identity/identity.integration.test.ts`
- **Files modified (within scope):** none (greenfield identity module and service files; `CR-004` package wiring committed separately prior to implementation)
- **Files modified outside scope:** NONE (session/message/evidence files are implicit allowed paths)
- **Tests seen failing first:**
  - `applications/backend/services/identity/identity.test.ts` (`SERVICES_TEST=1`, missing `./index.js`, commit `e3efa7b`)
  - `applications/backend/api/src/modules/identity/identity.test.ts` (`API_TEST=1`, missing `@tongdontv/services/identity`, commit `e3efa7b`)
- **Commands run:**
  - `pnpm -r typecheck` → exited `0`
  - `pnpm -r lint` → exited `0`
  - `pnpm -r build` → exited `0`
  - `pnpm test` → exited `0` (`foundation.test.mjs`: `5 passed`; `design_tokens`: `4 passed`; `web-consumer`: `5 passed`; `services`: `7 passed`; `api`: `13 passed`)
  - `pnpm --filter @tongdontv/api test:integration` (against Docker `postgres:16-alpine` on `:15432` and `redis:7-alpine` on `:16379`) → exited `0` (`3 test files passed, 4 passed`)
- **Rules & invariants:**
  - `US-002` verified by `identity.test.ts` & `identity.integration.test.ts`: 15m EdDSA JWT access tokens, rotating refresh tokens with reuse-detection family revocation (`401`), profile CRUD scoped to `user_id`, device cap enforcement (`409 ERR_AUTH_DEVICE_LIMIT`).
  - `US-003` & `DR-004` verified by `identity.test.ts` & `identity.integration.test.ts`: mandatory RFC 6238 TOTP MFA (AES-256-GCM encrypted `mfa_factors`), RBAC `403 ERR_FORBIDDEN` + denied audit recording, append-only `audit_events` persistence (`REVOKE UPDATE, DELETE`).
  - `DR-005` verified by `identity.test.ts`: Argon2id password hashing, `redactAuditMetadata`, and masked (`••••`) provider configs.
- **Acceptance criteria:**
  - [x] Consumer registration, login, rotating refresh with family revocation, profiles, and device limits (`409`) verified (`US-002`).
  - [x] Admin mandatory TOTP MFA, RBAC `403` enforcement, masked provider settings, and append-only `AuditEvent` logging verified (`US-003`, `DR-004`, `DR-005`).
- **Demo (integration tasks only):** N/A (`S-001` demo runs in `TASK-010`)
- **Assumptions & limitations:** Ephemeral Ed25519 keypairs are generated automatically in `development`/`test` when `JWT_PRIVATE_KEY`/`JWT_PUBLIC_KEY` are unset; `staging`/`production` require explicit PEM keys.
- **Spec impact:** `CR-004` (local `@tongdontv/services` subpath wiring applied prior to `TASK-008` commits).
