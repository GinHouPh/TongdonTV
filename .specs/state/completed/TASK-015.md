---
task: TASK-015
session: ag-20261212-180000
completed_at: 2026-12-12T18:33:00Z
pr: branch main
---

### Verification Evidence: TASK-015
- **Files created:**
  - `applications/backend/services/commerce/{index.ts,payment_adapter.ts}`
  - `applications/backend/api/src/modules/commerce/{commerce.schema.ts,commerce.repository.ts,commerce.service.ts,commerce.controller.ts,commerce.router.ts,commerce.integration.test.ts}`
- **Files modified (within scope):**
  - `applications/backend/services/commerce/commerce.test.ts`, `applications/backend/api/src/modules/commerce/commerce.test.ts` (tests committed first in `b398292`)
- **Files modified outside scope:** NONE (session/message/evidence files are implicit allowed paths)
- **Tests seen failing first:**
  - `applications/backend/services/commerce/commerce.test.ts`, `applications/backend/api/src/modules/commerce/commerce.test.ts` (commit `b398292`)
- **Commands run:**
  - `pnpm -r typecheck` → exited `0` across all 10 workspace packages
  - `pnpm -r lint` → exited `0` across all workspace packages
  - `pnpm -r build` → exited `0` across all workspace packages
  - `pnpm --filter @tongdontv/services --filter @tongdontv/api test` → `services` `4 files / 15 tests passed`, `api` unit `5 files / 15 tests passed`
  - `pnpm --filter @tongdontv/api test:integration` (against Docker PG16 `:15432` & Redis7 `:16379`) → `5 files passed / 6 tests passed`
- **Rules & invariants:**
  - `DR-003`: Encapsulated raw-body JSON parser verifies exact `Stripe-Signature` HMAC-SHA256 bytes and replay window (`401` on invalid/expired), while PostgreSQL `UNIQUE(provider, provider_event_id)` (`ON CONFLICT DO NOTHING`) ensures duplicate webhook deliveries return `idempotentDuplicate: true` without double-crediting transactions, invoices, or entitlements.
  - `WF-003`: `POST /api/v1/checkout/session` never grants entitlements directly; entitlements activate exclusively via verified payment webhooks.
  - `DR-004`: `POST /api/v1/admin/refunds` enforces `finance_operator` / `super_admin` RBAC (`403` otherwise), validates refundable remaining amount, and inserts append-only `audit_events`.
- **Acceptance criteria (`CAP-005`, `CAP-011`, `US-007`, `DR-003`, `DR-004`, `DR-005`):**
  - [x] Plans listing, sandbox Stripe checkout, signature-verified webhook reconciliation, subscription lifecycle, entitlement ledger, and audited refunds verified cleanly on unit + PostgreSQL integration suites.
- **Demo (integration tasks only):**
  - Verified in `commerce.integration.test.ts`: plan lookup -> duplicate signed `checkout.session.completed` webhook -> single `payment_transactions` + `subscriptions` + `invoices` + `entitlements` row -> `finance_operator` refund (`201`) + `audit_events` row (`finance.refund.create`).
- **Assumptions & limitations:**
  - Uses sandbox `SandboxStripeAdapter`; live Stripe key wiring occurs via environment secrets during release/staging deployment.
- **Spec impact:** none
