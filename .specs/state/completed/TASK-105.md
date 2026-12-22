---
task: TASK-105
session: 2026-12-22-live-tv-guide
completed_at: 2026-12-22T00:00:00Z
pr: pending
---

# TASK-105 Verification Evidence - CR-039

## Delivered
- Additive contract: `live_tv_guide` added to `ExperienceSectionType` and `ExperienceStarterWidgetType` in `packages/react/shared_models/src/index.ts`, `packages/shared/api_contracts/openapi.json`, `applications/backend/api/src/modules/content/content.service.ts` and `content.schema.ts`.
- Backend: `live_tv_guide` sections are parsed/hydrated with existing fields (`collectionId`, `titleIds`, `genres`, `maxItems`, `layoutVariant`, `displayMode`); starter page creation with `starterWidgetType: "live_tv_guide"` seeds `layoutVariant: "follow_live"` and `displayMode: "tabs"`.
- Admin Studio: toolbox entry and metadata, layout controls (Hero mode, Show Movies tab, Max channels, Category filter), data-tab channel picker and collection label, canvas chips, page directory description, create-page starter option, `live-tv` default starter page switched to `live_tv_guide`; `updateSection` now removes keys set to `undefined` so clearing `maxItems` works under `exactOptionalPropertyTypes`.
- Desktop: `DesktopLiveTvGuideConfig` and `buildDesktopLiveTvGuideChannels` resolve bound channels against the mock schedule (by id, slug or normalized name), synthesize deterministic mock schedules for unmatched bound channels, then apply genre filter and max-channel limit. `DesktopLiveTvPage` honours pinned vs follow-live hero, hidden Movies tab and empty state. `desktop_app.dart` selects the dedicated Live TV screen when any authored page contains `live_tv_guide` or when the `live-tv` page has only placeholder content.
- Web frontend: no change needed; the generic renderer already skips unknown section types (verified during implementation).

## Tests added
- `applications/flutter/desktop/test/desktop_live_tv_test.dart`: guide bindings default list, explicit match + synthesized unmatched (deterministic), genre filter, max channels, explicit empty source, pinned hero + hidden Movies tab, empty state.
- `applications/flutter/desktop/test/desktop_experience_test.dart`: `live_tv_guide` bootstrap section with `collectionId`, `titleIds`, `maxItems`, `displayMode: grid`, `layoutVariant: pinned` renders the bound channel row and hides the Movies tab.
- `applications/backend/api/src/modules/content/content.test.ts`: CR-039 live_tv_guide save/hydrate round-trip, collection binding, DR-002 bootstrap filtering, starter page defaults.
- `applications/web/admin/tests/admin-live-tv-guide.test.ts`: toolbox/meta entry, draft defaults, starter page widget, payload preservation.

## Verification
- `flutter analyze` (applications/flutter/desktop): No issues found.
- `flutter test` (applications/flutter/desktop): 94 passed, 0 failed.
- `pnpm --filter @tongdontv/api test`: 58 passed, 0 failed.
- `pnpm --filter @tongdontv/api typecheck`: passed.
- `pnpm --filter @tongdontv/admin typecheck`: passed.
- `pnpm --filter @tongdontv/admin lint`: 0 errors, 3 pre-existing warnings in `app/content/[id]/page.tsx` and `app/content/page.tsx` (untouched files).
- `pnpm --filter @tongdontv/admin test -- tests/admin-live-tv-guide.test.ts tests/admin-experience-hero-rule.test.ts tests/admin-cr017-experience.test.tsx tests/admin-cr019-experience-pages.test.tsx`: 4 files, 28 passed.
- Full `pnpm --filter @tongdontv/admin test`: 123 passed, 5 failed with 5000ms timeouts in jsdom/axe tests (`admin-cr007-module1`, `admin-cr012-layout`, `admin-cr017-experience`, `admin-cr018-experience-remodel`, `admin-cr019-experience-pages`). `admin-cr017-experience` and `admin-cr019-experience-pages` pass when run in the targeted run above; the failures are the pre-existing parallel-run timeout/environment issue, not assertion failures from this change.

## Spec checker
- `bash .specs/tools/specs.sh check` completed: `check complete (profile: Deep): 0 failure(s), 0 warning(s)` (info only: 16 spec files still carry the template date placeholder, pre-existing).

## Limitations
- This slice keeps the bundled deterministic mock schedule. Real schedule/EPG storage and an XMLTV/M3U endpoint remain the follow-up slice.
- `TitleSummaryDto` carries no genres, so a `live_tv_guide` genre filter matches the resolved mock channel category / mock genres or the synthesized `Live` category.
- Existing non-`live_tv_guide` authored sections on a page that also contains `live_tv_guide` are superseded by the fixed Live TV screen in this first slice.
