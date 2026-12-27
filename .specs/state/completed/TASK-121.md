---
task: TASK-121
session: antigravity-cr048
completed_at: 2026-12-28T00:31:00+05:30
---

### Verification Evidence: TASK-121

- **Files created:** `applications/web/admin/tests/admin-cr048-login.test.tsx`, `.specs/state/completed/TASK-121.md`
- **Files modified (within scope):** `applications/web/admin/src/components/admin-shell.tsx`, `applications/web/admin/src/app/login/page.tsx`, `applications/web/admin/src/app/globals.css`, `applications/web/admin/tests/admin-cr007-module1.test.tsx`, `applications/web/admin/tests/admin-cr007-module14.test.tsx`, `.specs/state/change_requests.md`, `.specs/execution/tasks.md`
- **Tests run after final edit:**
  - `pnpm --filter @tongdontv/admin exec vitest run tests/admin-cr048-login.test.tsx tests/admin-auth-rbac.test.tsx tests/admin-cr024-root-redirect.test.tsx tests/admin-ui-cleanup.test.tsx` → 4 test files passed, 18/18 tests passed (including `axe-core` 0 violations)
  - `pnpm --filter @tongdontv/admin typecheck` → exit 0
  - `pnpm --filter @tongdontv/admin lint` → exit 0 (0 errors; 3 pre-existing warnings in untouched `content/` files)
  - `pnpm --filter @tongdontv/admin exec vitest run --maxWorkers=2 --testTimeout=15000` → 32/38 files passed (175/182 tests passed); 6 unrelated pre-existing/WIP test files failed (`admin-bulk-actions`, `admin-content-new-title`, `admin-cr017-experience`, `admin-cr032-import-wizards`, `admin-live-tv-schedule`, `admin-tv-hierarchy`).
- **Acceptance criteria:**
  - [x] Unauthenticated or MFA-pending visits to `AdminShell` routes redirect automatically to `/login?next=<encodedPath>` without rendering dashboard chrome or `"Administrator sign-in required."` banner
  - [x] `/login` renders an enterprise split-screen Crimson-Obsidian Studio layout with security posture overview, `ThemeSwatchPicker` appearance switcher, step indicator, password show/hide toggle, `Caps Lock` detection, and 6-box MFA OTP flow
  - [x] Safe `?next=` return routing validates internal paths and rejects external/protocol-relative URLs
