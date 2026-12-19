---
task: TASK-095
slice: S-011
title: Admin Navigation — Content Studio Per-Media Libraries & Import (CR-032)
session: xx-20261219-151605
branch: agent/xx-20261219-151605
completed_at: 2026-12-19
status: done
---

# TASK-095 Completion Evidence

## What was delivered

- `applications/web/admin/src/lib/admin-navigation.ts` — Content Studio level-2 entries are
  now Movies (`/content`), TV Shows (`/content/tv`), Live TV (`/content/live`),
  Videos (`/content/videos`), Shorts (`/content/shorts`), and Import (`/content/import`).
  The old "Content Library & Filters" entry is removed.
- `resolveActiveLevel2` now uses longest-prefix matching so nested routes
  (`/content/tv`, `/content/import`, `/content/[id]`) resolve to their library entry
  instead of falling through to the Movies root.

## Tests first (failing before implementation)

- `applications/web/admin/tests/admin-cr032-navigation.test.ts` — 3 tests: library entries
  present, "Content Library & Filters" absent, longest-prefix active resolution.

## Verification evidence

- `pnpm --filter @tongdontv/admin exec vitest run tests/admin-cr032-navigation.test.ts tests/admin-cr009-shell.test.tsx` — 5 passed (CR-009 shell test updated for the new entries, intent preserved).
- `pnpm --filter @tongdontv/admin typecheck && lint` — pass (includes a lint-fix commit renaming a `module` loop variable).

## Scope compliance

Changed only TASK-095 INCLUDED paths (`admin-navigation.ts` and Admin tests) plus
protocol/spec files. Manual scope check as in TASK-094.

## Assumptions & limitations

- Library pages themselves are delivered by TASK-096; the Import page by TASK-097.
  Until those merge, the new links resolve to the parameterized page (TASK-096) /
  the import wizards (TASK-097).
