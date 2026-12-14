---
task: TASK-025
session: ag-20261214-091800
completed_at: 2026-12-14T03:57:30Z
pr: branch agent/ag-20261214-091800
---

### Verification Evidence: TASK-025
- **Files modified (within scope):**
  - `applications/web/frontend/next.config.ts`
  - `applications/web/frontend/src/lib/seo.ts`
  - `applications/web/frontend/src/lib/cross-tab-auth.ts`
  - `applications/web/frontend/src/lib/playback-capabilities.ts`
  - `applications/web/frontend/src/app/layout.tsx`
  - `applications/web/frontend/src/app/robots.ts`
  - `applications/web/frontend/src/app/title/[slug]/page.tsx`
  - `applications/web/frontend/src/app/watch/[titleId]/page.tsx`
  - `applications/web/frontend/src/app/account/layout.tsx`
  - `applications/web/frontend/src/app/profiles/layout.tsx`
  - `applications/web/frontend/src/app/auth/login/layout.tsx`
  - `applications/web/frontend/src/app/auth/register/layout.tsx`
  - `applications/web/frontend/src/app/auth/recover/layout.tsx`
  - `applications/web/frontend/src/stores/session-store.ts`
  - `applications/web/frontend/src/components/providers.tsx`
  - `applications/web/frontend/src/components/consumer-nav.tsx`
  - `applications/web/frontend/src/components/watch-player-client.tsx`
  - `applications/web/frontend/tests/m2-hardening.test.tsx`
  - `applications/web/frontend/tests/m2-hardening.spec.ts`
- **Files modified outside scope:** NONE (`specs.sh scope TASK-025` -> `scope OK`)
- **Tests seen failing first (commit `0711358`):**
  - `pnpm --filter @tongdontv/web-consumer test -- tests/m2-hardening.test.tsx` -> failed resolving `@/app/robots`, CSP/`no-store` headers, private-route `noindex`, cross-tab sign-out invalidation, codec/EME capability probe, signed URL token redaction, and `<video>` retry recovery.
- **Commands run (after final edit):**
  - `pnpm --filter "@tongdontv/web-consumer..." build` -> exited `0` (includes `/robots.txt`, `/title/[slug]`, `/watch/[titleId]`, `/account`, `/profiles`, `/auth/*`)
  - `pnpm --filter @tongdontv/web-consumer typecheck` -> `tsc -p tsconfig.typecheck.json --noEmit` exited `0`
  - `pnpm --filter @tongdontv/web-consumer lint` -> `eslint .` exited `0`
  - `pnpm --filter @tongdontv/web-consumer test` -> `Test Files 4 passed (4), Tests 15 passed (15)` (`0` `axe-core` violations)
  - `pnpm --filter @tongdontv/web-consumer test:e2e` -> `5 passed (12.9s)` (verifying live HTTP CSP/security/`no-store` headers, `noindex`, canonical URLs, multi-tab cross-tab sign-out, and stream retry recovery)
  - `pnpm scan:secrets && pnpm scan:cleanroom` -> `0 findings`, `0 DR-006 violations`
  - `specs.sh scope TASK-025` -> `scope OK`
- **Acceptance criteria (`CAP-006`, `US-001`, `US-002`, `US-006`, `US-008`, `DR-005`, `DR-006`, `NFR-A11Y-001`):**
  - [x] CSP (`default-src 'self'; object-src 'none'; frame-ancestors 'none'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and private-route `Cache-Control: no-store` headers configured in `next.config.ts`.
  - [x] Public canonical/OpenGraph metadata on `/` and `/title/[slug]`; `robots.ts` disallow + `noindex, nofollow, nocache` on `/account`, `/profiles`, `/watch/*`, and `/auth/*`.
  - [x] Cross-tab sign-out synchronization via `BroadcastChannel` + non-secret `StorageEvent` clearing Zustand session & TanStack Query cache across tabs (`DR-005`: tokens never written to `localStorage`).
  - [x] Playback capability detection (`detectPlaybackCapabilities`), query-token error redaction (`sanitizePlaybackErrorMessage`), and `Retry Playback` stream re-authorization recovery on `<video>` errors or stopped state.
- **Spec impact:** None (implements approved `TASK-025` `PLAT-WEB` contract)
