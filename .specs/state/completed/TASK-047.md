---
task: TASK-047
session: ag-20261213-235200
completed_at: 2026-12-13T18:26:00Z
pr: branch agent/ag-20261213-235200
---

### Verification Evidence: TASK-047
- **Files modified (within scope):**
  - `applications/backend/api/src/modules/identity/identity.service.ts`
  - `applications/backend/api/src/modules/identity/identity.router.ts`
  - `applications/backend/api/src/modules/identity/identity.repository.ts`
  - `applications/backend/api/src/modules/identity/identity.test.ts`
  - `applications/backend/api/src/modules/identity/identity.integration.test.ts`
- **Files modified outside scope:** NONE (`specs.sh scope TASK-047` clean; session/message/evidence files are implicit allowed paths)
- **Tests seen failing first (commit `76acc38`):**
  - `pnpm --filter @tongdontv/api test -- identity.test.ts` → `1 failed | 3 passed (4)`: `CR-013: issues Admin access tokens directly with mfaRequired=false by default while preserving RBAC 403` failed because `/api/v1/auth/login` still returned `mfaRequired: true`.
- **Commands run (after final edit):**
  - `pnpm --filter "@tongdontv/api..." build` → exited `0`
  - `pnpm --filter @tongdontv/api typecheck` → `tsc -p src/core/tsconfig.typecheck.json --noEmit` exited `0`
  - `pnpm --filter @tongdontv/api lint` → `eslint --config src/core/eslint.config.mjs src` exited `0`
  - `pnpm --filter @tongdontv/api test` → `Test Files 8 passed (8), Tests 21 passed (21)`
  - `pnpm run scan:secrets && pnpm run scan:cleanroom` → `0 findings`, `0 DR-006 violations`
- **Rules & invariants:**
  - `ADMIN_MFA_REQUIRED=false` (default per `CR-013` temporary suspension) issues access/refresh tokens directly on `/api/v1/auth/login` with `mfaRequired: false` and permits Admin RBAC routes while strictly enforcing RBAC roles (`ERR_FORBIDDEN` for non-admin/insufficient roles) and append-only audit logging (`DR-004`).
  - Full TOTP MFA challenge + `verifyMfa` + `mfaVerified` enforcement remains preserved and tested via `mfaRequired: true` / `ADMIN_MFA_REQUIRED=true`.
- **Acceptance criteria (`CAP-002`, `US-003`, `NFR-SEC-003`, `DR-004`):**
  - [x] `IdentityServiceOptions.mfaRequired` wired from `ADMIN_MFA_REQUIRED === "true"` (default `false`).
  - [x] Password-only Admin `/api/v1/auth/login` succeeds by default; RBAC `403` and audit events remain enforced.
- **Demo (integration tasks only):** N/A
- **Assumptions & limitations:** Postgres/Redis integration suite runs against live Docker in `TASK-049`; unit suite exercises both default `mfaRequired=false` and explicit `mfaRequired=true`.
- **Spec impact:** `CR-013` (already approved on `main`)
