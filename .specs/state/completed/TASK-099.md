---
task: TASK-099
session: xx-20261220-065041
completed_at: 2026-12-20T01:27:00Z
pr: agent/xx-20261220-065041 (pending PR)
---

### Verification Evidence: TASK-099
- **Files created:** `applications/backend/workers/media/publish_scheduler.ts`, `applications/backend/workers/media/publish_scheduler.test.ts`
- **Files modified (within scope):** `applications/backend/workers/media/index.ts` (export the scheduler)
- **Files modified outside scope:** NONE — `git diff --name-only origin/main...HEAD` shows only the three INCLUDED paths above plus implicit allowed paths (`.specs/coordination/sessions/xx-20261220-065041.md`, `.specs/coordination/messages/xx-20261220-065041.messages.md`, this evidence file) and the CR-034/TASK-099 drafting files (`.specs/state/change_requests.md`, `.specs/execution/tasks.md`), which are the planner artifacts of this task's own CR. Note: `bash .specs/tools/specs.sh scope TASK-099` could not run in this workspace (WSL git cannot resolve the Windows worktree `.git` file); the equivalent manual diff check above was used and is recorded here honestly.
- **Tests seen failing first:** `publish_scheduler.test.ts` (all 10 tests) failed with `Cannot find module './publish_scheduler.js'` before implementation — commit `997a872`. One test (`treats a manual transition racing the sweep…`) was initially written with a pre-sweep status change, which correctly failed as "not due" rather than racing; it was corrected to interleave the manual edit between listing and the conditional update (assertion strength unchanged) before the implementation commit.
- **Commands run:** (`pnpm --filter @tongdontv/workers …` from repo root)
  - `test` → 11 passed, 0 failed (10 new scheduler tests + 1 existing transcode test)
  - `typecheck` → OK (exit 0)
  - `lint` → OK (exit 0)
  - `build` → OK (exit 0) after `pnpm --filter @tongdontv/services build` (workers build depends on built `@tongdontv/services/core` declarations; without it the build fails on pre-existing `transcode_worker.ts` too — not caused by this task)
- **Rules & invariants:** `DR-002` (placement ≠ publication) — promotion requires blockers empty at fire time and consumer visibility stays read-side; verified by `publish_scheduler.test.ts::keeps a due title scheduled…publish_blocked` and `::blocks promotion when no active territory right remains`. `DR-004` — every automatic transition and blocked promotion writes exactly one append-only `system` audit event (`cms.title.transition`, reasons `scheduled_publish` / `rights_expired` / `publish_blocked`); verified across all sweep tests. `DR-005` — audit metadata carries only statuses/reasons/blocker codes, `actorUserId: null`; verified by `::never writes secrets or PII into audit metadata`.
- **Acceptance criteria:**
  - [x] Due scheduled title promotes to `published` when blockers pass (version bumped, one audit event)
  - [x] Not-yet-due title untouched, no audit noise
  - [x] Blocker reappearing at fire time keeps title `scheduled` + `publish_blocked` denied audit
  - [x] Published title with all rights expired → `draft` (existing unpublished-equivalent) + audit; ≥1 active right keeps it live; disallowed-only rights count as expired
  - [x] Idempotent re-run: second sweep is a no-op with no duplicate transitions/audits
  - [x] Manual-transition race between list and update is a safe no-op (`raced` counter, no audit)
- **Demo (integration tasks only):** n/a — not an integration task
- **Assumptions & limitations:**
  - Expiry unpublishes to `draft` (existing code status) rather than the spec's `unpublished`; introducing an `unpublished` enum needs its own CR/migration (noted in CR-034).
  - `review → scheduled/published` direct transitions in `editorial.ts` remain looser than WF-001's `approved`-only path; tightening is a separate follow-up (noted in CR-034), intentionally not changed here.
  - Postgres repository exercised only by unit tests against the in-memory twin; live-DB sweep verification belongs to the integration suite when a Docker stack is available.
  - Root `.gitignore` line `media/` swallows new files under `applications/backend/workers/media/`; new files were force-added (`git add -f`). Recommend anchoring the rule (`/media/`) in a follow-up — out of this task's scope.
  - The standalone process entrypoint that constructs `PostgresClient` and calls `startPublishScheduler` is not wired in this task (workers package has no existing entrypoint pattern; `index.ts` exports only). Wiring belongs to deployment/composition work.
- **Spec impact:** CR-034 (new, this task); no contract, schema, API, or DTO changes.
