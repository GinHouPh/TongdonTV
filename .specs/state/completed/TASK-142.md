---
task: TASK-142
cr: CR-067
session: ag-20270102-125500
status: partial_desktop_preexisting_failures
completed_at: 2027-01-02T07:30:00Z
---

# TASK-142 Completion Evidence: Shared Flutter Client Core (`tongdon_client_core`) & Mobile Headless Architecture

## Summary
- Created `packages/flutter/client_core` (`tongdon_client_core`) containing platform-agnostic client logic extracted from `applications/flutter/desktop`:
  - `lib/src/artwork.dart` (`TongdonArtwork`, `TongdonArtworkScope`)
  - `lib/src/catalog.dart` (`TongdonCatalogSource`, `TongdonHttpCatalogSource`, `StaticTongdonCatalogSource`, `tongdonCatalogSourceProvider`)
  - `lib/src/title_extras.dart` (`TongdonCastMember`, `TongdonTitleExtras`, `TongdonTitleExtrasSource`, `TongdonTitleHierarchySource`, HTTP/Static implementations, `tongdonTitleExtrasSourceProvider`)
  - `lib/src/experience.dart` (`TongdonNavEntry`, `TongdonPageKind`, `DramaRegion`, genres/regions/live categories, `TongdonPageTarget`, `buildClientNavigation`, `clientPageIsLinked`, `clientLogoShowsText`, `clientHeaderActions`, `clientAccentColor`, `clientSectionsFromRails`, `buildClientFallbackSections`)
  - `lib/src/resume_store.dart` (`ClientResumeRecord`, `ClientResumeStore`, `InMemoryClientResumeStore`, `FileClientResumeStore`, `clientResumeStoreProvider`)
  - `lib/src/playlist_store.dart` & `lib/src/playlist_scope.dart` (`ClientPlaylistKind`, `ClientPlaylistEntry`, `ClientPlaylist`, `ClientPlaylistSort`, `ClientPlaylistFilter`, `ClientPlaylistDraft`, `ClientPlaylistStore`, `InMemoryClientPlaylistStore`, `FileClientPlaylistStore`, `clientPlaylistStoreProvider`, `ClientPlaylistScope`)
- Converted Desktop files (`desktop_artwork.dart`, `desktop_catalog.dart`, `desktop_title_extras.dart`, `desktop_playlist_scope.dart`, `desktop_experience.dart`) to backward-compatible `typedef` / forwarding shims over `tongdon_client_core`.
- Wired `applications/flutter/mobile` onto `tongdon_client_core` without redesigning Mobile UI:
  - `mobile_app.dart`: `TongdonPageTarget.parse()`, `_pageRequestSeq` race-condition guard, `_bootstrapCache`, non-blocking catalog & artwork hydration, `ClientResumeStore` non-blocking persistence on heartbeat/stop, `ClientPlaylistStore` + `ClientPlaylistScope`, `TongdonArtworkScope`, `_shownPopupIds` / `_maybeShowPopup()`.
  - `experience_renderer.dart`: added SDUI widget aliases (`hero_banner`, `promo_banner`, `hero_carousel`, `category_filter_bar`, `live_tv_guide`) and `TongdonArtworkScope` fallback artwork lookup.
  - Preserved all Mobile hardening (lifecycle observer, audio focus, deep-link auth guard, flavors, store receipts).

## Verification
| Target | `dart analyze --fatal-infos` | `flutter test` |
|---|---|---|
| `packages/flutter/client_core` | PASS (0 issues) | PASS (9/9) |
| `applications/flutter/mobile` | PASS (0 issues) | PASS (37/37) |
| `applications/flutter/desktop` | PASS (0 issues) | 131/135 passed (4 pre-existing widget test failures in `desktop_artwork_test.dart`, `desktop_main_hero_test.dart`, and `desktop_view_all_test.dart`, which were not modified) |

## Notes & Follow-Ups
- `DesktopResumeStore` and `DesktopPlaylistStore` in `desktop_hardening.dart` / `desktop_playlists.dart` were left in place to preserve Desktop-specific temp filenames and UI widgets; Mobile uses `clientResumeStoreProvider` / `clientPlaylistStoreProvider` directly.
- When starting Mobile UI work, plug in durable app-support directory storage for `FileClientResumeStore` / `FileClientPlaylistStore` on Android/iOS instead of `Directory.systemTemp`.
- The 4 failing Desktop widget tests should be investigated in a separate Desktop maintenance task.
