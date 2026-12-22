---
task: TASK-107
session: 2026-12-22-live-tv-guide
completed_at: 2026-12-22T00:00:00Z
pr: pending
---

# TASK-107 Verification Evidence - CR-041

## Delivered
- Shared models (additive) in `packages/react/shared_models/src/index.ts`: `LiveTvProgrammeDto`, `LiveTvProgrammeInputDto`, `LiveTvChannelScheduleDto`, `LiveTvScheduleReplaceRequestDto`, mirroring the CR-040 admin schedule response and replace payload.
- React API client in `packages/react/api_client/src/index.ts`: `adminGetLiveTvSchedule(channelId)` (`GET /api/v1/admin/live-tv/schedule?channelId=`) and `adminReplaceLiveTvSchedule(input)` (`PUT /api/v1/admin/live-tv/schedule`).
- Admin route `applications/web/admin/src/app/content/live/schedule/page.tsx` ("Live TV Schedule & EPG"):
  - Loads Live TV channels through `adminListTitles({ type: "live_tv" })` (paginated, 100 per page), defaults to the first channel or `?channel=<id>` when valid, and keeps the URL in sync when switching channels.
  - Shows channel metadata summary and an "Edit channel" link to `/content/<id>`.
  - Editable programme rows: title, start/end (`datetime-local`, saved as ISO), episode, movie flag, description; Add programme (defaults to the next hour after the last end) and Remove.
  - Client-side validation: required title, field length limits, valid start/end, end after start, max 500 programmes.
  - Save via replace with success/error toasts; Reload discards local edits and refetches.
  - Loading skeletons, empty-schedule state, channels/schedule error states with retry, and a no-channels state linking to `/content/new?library=live`.
  - `useSearchParams` isolated behind a `<Suspense>` boundary for static prerendering.
- Entry points:
  - `applications/web/admin/src/lib/admin-navigation.ts`: Live TV level-3 entry `cnt-live-schedule` ("Schedule & EPG", `/content/live/schedule`).
  - `applications/web/admin/src/app/content/page.tsx`: "Live TV schedule" toolbar icon link shown only for the Live TV library.
  - `applications/web/admin/src/app/content/[id]/page.tsx`: "Open schedule" link to `/content/live/schedule?channel=<id>` for `live_tv` titles.
- Contracts: `.specs/contracts/ui_contracts.md` route list/Purpose updated for `/content/live/schedule` (`updated: 2026-12-22`). No API contract, backend, schema or desktop changes.

## Tests added
- `packages/react/api_client/src/client.test.ts`: admin schedule GET query encoding and PUT replace payload/response.
- `applications/web/admin/tests/admin-live-tv-schedule.test.tsx`: channel loading and default selection; schedule load; edit/add/remove rows; PUT replace payload with ISO timestamps; success toast; axe-core 0 violations; missing-title and end-before-start client validation plus server error toast; empty-channels state; `?channel=` selection, channel switching with URL update and schedule-load error/retry; 500-programme cap disables adding.
- `applications/web/admin/tests/admin-cr032-navigation.test.ts`: `cnt-live-schedule` entry under Live TV and active level-2 resolution for `/content/live/schedule`.

## Verification
- Tests were added alongside the implementation in an uncommitted working tree; they were not observed failing on a parent commit first.
- `pnpm --filter @tongdontv/react-shared-models build`: passed.
- `pnpm --filter @tongdontv/react-api-client test`: 9 passed, 0 failed.
- `pnpm --filter @tongdontv/react-api-client build && typecheck`: passed.
- `pnpm --filter @tongdontv/admin exec vitest run tests/admin-live-tv-schedule.test.tsx tests/admin-cr032-navigation.test.ts tests/admin-cr032-libraries.test.tsx`: 3 files, 15 passed, 0 failed.
- Related regression tests `tests/admin-cr016-content-edit.test.tsx tests/admin-cr009-shell.test.tsx`: 2 files, 5 passed.
- `pnpm --filter @tongdontv/admin typecheck`: passed.
- `pnpm --filter @tongdontv/admin lint`: 0 errors, 3 pre-existing warnings (`ASSET_KINDS` and `handleUploadAsset` unused in `content/[id]/page.tsx`; `<img>` warning in `content/page.tsx`).
- `pnpm --filter @tongdontv/admin build`: passed; `/content/live/schedule` is present in the route output.
- `bash .specs/tools/specs.sh check`: `check complete (profile: Deep): 0 failure(s), 0 warning(s)` (info only: 16 spec files still carry the template date placeholder, pre-existing).

## Rules & invariants
- Admin UI only over existing CR-040 admin endpoints; no consumer/public endpoint behavior changed.
- Scope kept to TASK-107 INCLUDED files plus the new evidence file; unrelated WIP (`globals.css`, `admin-ui-cleanup.test.tsx`, `TASK-104.md`, TASK-105/106 deliverables) left untouched.
- No weakened or deleted tests.

## Limitations
- No live browser run against the Admin server; behavior is covered by jsdom Vitest tests with mocked `fetch` and axe-core.
- The Admin server on `127.0.0.1:3101` was built but not restarted during this task, so the new route is not confirmed from the running process.
- The 500-programme cap is verified through the disabled "Add programme" action when 500 rows are loaded; the over-limit server/client validation branch is defensive and not triggered through the UI.

## Spec impact
- `CR-041` (approved) - `TASK-107`.
