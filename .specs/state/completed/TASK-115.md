---
task: TASK-115
session: xx-20261223-210837
completed_at: 2026-12-23T21:10:00Z
pr: https://github.com/GinHouPh/TongdonTV/compare/main...agent/xx-20261223-210837
---

### Verification Evidence: TASK-115
- **Files created:** `applications/web/admin/tests/admin-cr046-desktop-sync.test.ts`.
- **Files modified (within scope):** `applications/flutter/desktop/lib/src/desktop_app.dart`, `applications/flutter/desktop/lib/src/desktop_experience.dart`, `applications/flutter/desktop/test/desktop_experience_test.dart`, `applications/flutter/desktop/test/desktop_test_fixtures.dart`, `applications/web/admin/src/lib/experience-helpers.ts`.
- **Files modified outside scope:** NONE for application code. `bash .specs/tools/specs.sh check` -> `0 failure(s), 0 warning(s)`, exit 0. `specs.sh scope TASK-115` wrapper failed on Windows git-path detection (`error: not a git repository` when invoked via bash from the worktree), so the scope boundary was verified manually against `changes` since `main` (a04332c tree): only `applications/flutter/desktop/**`, `applications/web/admin/src/lib/experience-helpers.ts`, `applications/web/admin/tests/**`, `.specs/` (CR-046, TASK-115, this evidence), coordination session/message files. Regenerated Flutter plugin files under `linux/macos/windows` are reverted, not committed.
- **What changed:**
  - Desktop: new `desktopPageIsLinked(bootstrap)` helper (page linked when DTO `page.id` present, fallback `status == "published"` — no new contract field). `_resolveSections` returns authored sections (possibly empty) when linked, else the native template. Linked-blank empty state rendered with keys `desktop-linked-blank-page`, `desktop-linked-blank-title`, `desktop-linked-blank-message` (page display name + "linked from Admin App Experience … waiting for its first widget"). Live TV built-in takeover gated with `!(linked && authored.isEmpty)` so a blank published `live-tv` page shows the linked-blank state instead of the built-in guide; explicit `live_tv_guide` opt-in unchanged.
  - Admin: `DEFAULT_STARTER_PAGES` Movies/TV Shows/Videos changed `platform: "web"` → `"all"` so `platform=desktop` bootstrap returns them (backend resolver already prefers exact platform over `all`).
- **Tests seen failing first:** CR-046 widget test (`published-from-Widget-Studio pages link to Desktop even when blank`) failed before the `_resolveSections` change — published blank fell back to the template instead of the linked-blank state. Fixing the semantics surfaced five pre-existing tests that assumed blank pages fall back to templates; those were corrected to mark their fixtures `published: false` (they test the unlinked template path).
- **Commands run:**
  - `flutter test --plain-name "CR-046"` in `applications/flutter/desktop` -> passed.
  - `flutter test` in `applications/flutter/desktop` -> 113 passed, 0 failed.
  - `dart analyze --fatal-infos lib test` -> `No issues found!`
  - `flutter build windows --debug` -> `√ Built build\windows\x64\runner\Debug\tongdon_desktop.exe`.
  - `pnpm --filter @tongdontv/admin test -- tests/admin-cr046-desktop-sync.test.ts tests/admin-live-tv-guide.test.ts` -> 6 passed.
  - Full Admin suite: 27 test files fail on Vite transform errors, 48 tests pass — confirmed **pre-existing** by stashing this change and rerunning a failing suite on the untouched tree (still fails). Admin `typecheck` fails pre-existing in `packages/react/design_system` (`Cannot find module '@tongdontv/design-tokens'`); Admin `build` fails pre-existing (webpack module-not-found). None of the failures are in TASK-115 files.
  - `bash .specs/tools/specs.sh check` -> `0 failure(s), 0 warning(s)`, exit 0.
- **Live verification (against running local stack):**
  - `GET http://127.0.0.1:4000/health/live` -> 200; Admin `http://127.0.0.1:3101` -> 200.
  - `GET /api/v1/experience/bootstrap?platform=desktop&pageSlug=shorts` -> `page.id=3014b81b-…, status=published, platform=all, sections=[]` — the exact published-blank shape the Desktop link signal keys on. Live DB (`tongdontv-postgres`): `home|all|published|1`, `live-tv|all|published|1`, `shorts|all|published|0`, `movies|web|published|1`, `tv-shows|web|published|1` — Movies/TV Shows are web-only until re-seeded/republished under the new `all` starters.
  - Desktop debug binary launched against the live API with a freshly registered local viewer (`POST /api/v1/auth/register` -> `status=active`). The app rendered the signed-in Mix home shell (hero banner + rails) — confirmed via window capture (1280x720, `TongdonTV Desktop`). Navigating to Shorts by synthetic mouse/keyboard capture was not reliably achievable in this environment (Flutter/DirectX surface ignores PrintWindow and injected clicks did not land on the nav icons), so the visual Shorts blank-state screenshot is **not claimed**; the linked-blank rendering is instead proven by the passing CR-046 widget test asserting `desktop-linked-blank-page` appears for a published blank page and that unlinked pages still show the template.
- **Honesty note:** Two unrelated `dart format` lines in `desktop_app.dart` (register error, `needsLiveSchedule`) were reformatted in the diff — harmless, no behavior change.
