import 'dart:convert';
import 'dart:io';
import 'dart:math';
import 'dart:ui' show PointerDeviceKind;

import 'package:dio/dio.dart';
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_desktop/src/desktop_app.dart';
import 'package:tongdon_desktop/src/desktop_catalog.dart';
import 'package:tongdon_desktop/src/desktop_hardening.dart';
import 'package:tongdon_desktop/src/desktop_playlists.dart';
import 'package:tongdon_desktop/src/desktop_title_extras.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

import 'desktop_test_fixtures.dart';

final _now = DateTime.utc(2026, 12, 21, 12);

TitleSummaryDto _title(
  String slug,
  String name, {
  String type = 'movie',
  String maturity = 'PG-13',
}) {
  return TitleSummaryDto(
    id: 'id-$slug',
    slug: slug,
    type: type,
    title: name,
    maturityRating: maturity,
  );
}

DesktopTitleExtras _extras({
  List<String> genres = const [],
  int? year,
  int? runtime,
  double? rating,
}) {
  return DesktopTitleExtras(
    genres: genres,
    publishAt: year == null ? null : DateTime.utc(year, 6, 1),
    runtimeMinutes: runtime,
    rating: rating,
  );
}

DesktopPlaylistEntry _entry(
  String slug,
  String name, {
  int? runtime,
  int? year,
  List<String> genres = const [],
  String maturity = 'PG-13',
}) {
  return DesktopPlaylistEntry(
    title: _title(slug, name, maturity: maturity),
    runtimeMinutes: runtime,
    year: year,
    genres: genres,
  );
}

DesktopPlaylist _playlist({
  required String id,
  required String name,
  DesktopPlaylistKind kind = DesktopPlaylistKind.custom,
  List<DesktopPlaylistEntry> items = const [],
  bool favorite = false,
  String description = '',
  Duration age = const Duration(days: 2),
}) {
  final updatedAt = _now.subtract(age);
  return DesktopPlaylist(
    id: id,
    name: name,
    kind: kind,
    description: description,
    items: items,
    favorite: favorite,
    createdAt: updatedAt.subtract(const Duration(days: 7)),
    updatedAt: updatedAt,
  );
}

class _PageHarness {
  final List<String> openedPlaylists = [];
  int closedCount = 0;
  final List<DesktopPlaylistDraft> created = [];
  final List<String> renameIds = [];
  final List<DesktopPlaylistDraft> renameDrafts = [];
  final List<String> deleted = [];
  final List<String> favoritesToggled = [];
  final List<String> openedTitles = [];
  final List<String> played = [];
  final List<String> shuffled = [];
  final List<String> addedIds = [];
  final List<List<String>> addedSlugs = [];
  final List<String> removed = [];
  final List<String> reordered = [];
  final List<String> cleared = [];
}

Future<_PageHarness> _pumpPage(
  WidgetTester tester, {
  required List<DesktopPlaylist> playlists,
  List<TitleSummaryDto> catalog = const [],
  String? openId,
  bool loading = false,
  _PageHarness? harness,
  Size size = const Size(1280, 720),
  double textScale = 1.0,
}) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  final h = harness ?? _PageHarness();
  await tester.pumpWidget(
    MaterialApp(
      theme: TongdonTheme.dark(),
      home: MediaQuery(
        data: MediaQueryData(
          size: size,
          textScaler: TextScaler.linear(textScale),
        ),
        child: Scaffold(
          backgroundColor: TongdonDesignTokens.ink,
          body: DesktopPlaylistsPage(
            playlists: playlists,
            catalog: catalog,
            openPlaylistId: openId,
            accentColor: TongdonDesignTokens.accent,
            now: _now,
            loading: loading,
            onOpenPlaylist: h.openedPlaylists.add,
            onClosePlaylist: () => h.closedCount++,
            onCreatePlaylist: h.created.add,
            onRenamePlaylist: (id, draft) {
              h.renameIds.add(id);
              h.renameDrafts.add(draft);
            },
            onDeletePlaylist: h.deleted.add,
            onToggleFavorite: h.favoritesToggled.add,
            onOpenTitle: h.openedTitles.add,
            onPlayAll: (playlist) => h.played.add(playlist.id),
            onShuffle: (playlist) => h.shuffled.add(playlist.id),
            onAddMovies: (id, slugs) {
              h.addedIds.add(id);
              h.addedSlugs.add(slugs);
            },
            onRemoveItem: (id, slug) => h.removed.add('$id:$slug'),
            onReorderItems: (id, oldIndex, newIndex) =>
                h.reordered.add('$id:$oldIndex>$newIndex'),
            onClearPlaylist: h.cleared.add,
          ),
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
  return h;
}

List<DesktopPlaylist> _sampleGridPlaylists() {
  return [
    _playlist(
      id: 'sci-fi',
      name: 'Sci-Fi Marathon',
      description: 'Futuristic classics in viewing order.',
      items: [
        _entry('orbit', 'Orbit Zero',
            runtime: 130, year: 2023, genres: ['Sci-Fi', 'Adventure']),
        _entry('neon', 'Neon Meridian',
            runtime: 180, year: 2022, genres: ['Sci-Fi']),
      ],
    ),
    _playlist(
      id: 'action',
      name: 'Weekend Action',
      kind: DesktopPlaylistKind.smart,
      items: [
        _entry('forge', 'Solar Forge',
            runtime: 100, year: 2024, genres: ['Action']),
      ],
      age: const Duration(days: 5),
    ),
    _playlist(
        id: 'empty',
        name: 'Alpha Draft',
        favorite: true,
        age: const Duration(days: 1)),
  ];
}

class _MapExtrasSource implements DesktopTitleExtrasSource {
  const _MapExtrasSource(this.bySlug);

  final Map<String, DesktopTitleExtras> bySlug;

  @override
  Future<DesktopTitleExtras> fetchExtras(String slug) async =>
      bySlug[slug] ?? DesktopTitleExtras.empty;
}

class _PlaylistShellAdapter implements HttpClientAdapter {
  final List<String> requestedPaths = [];

  @override
  void close({bool force = false}) {}

  ResponseBody _json(Object body, int status) => ResponseBody.fromString(
        jsonEncode(body),
        status,
        headers: {
          Headers.contentTypeHeader: [Headers.jsonContentType],
        },
      );

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requestedPaths.add(options.path);
    switch (options.path) {
      case '/api/v1/auth/login':
        return _json({
          'user': {
            'id': 'u-1',
            'email': 'desk@tongdontv.local',
            'status': 'active',
          },
          'mfaRequired': false,
          'tokens': {
            'accessToken': 'at-d',
            'refreshToken': 'rt-d',
            'expiresIn': 900,
          },
        }, 200);
      case '/api/v1/profiles':
        return _json({
          'data': [
            {
              'id': 'p-1',
              'displayName': 'Desktop Main',
              'maturityRating': 'adult',
              'isKids': false,
              'preferredLocale': 'en',
            },
          ],
        }, 200);
      case '/api/v1/devices':
        return _json({
          'data': [
            {
              'id': 'dev-1',
              'fingerprint': 'desktop-win-1',
              'platform': 'windows',
              'displayName': 'Workstation',
              'lastSeenAt': '2026-12-12T18:00:00Z',
            },
          ],
        }, 200);
      case '/api/v1/experience/bootstrap':
        final pageSlug =
            options.queryParameters['pageSlug']?.toString() ?? 'home';
        return _json(
          bootstrapJson(
            pageSlug: pageSlug,
            sections: [
              {
                'id': 'r-1',
                'type': 'collection_rail',
                'title': 'Desktop Picks',
                'items': [
                  titleJson(slug: 'orbit-zero', title: 'Orbit Zero'),
                ],
              },
            ],
          ),
          200,
        );
      case '/api/v1/me/continue-watching':
      case '/api/v1/plans':
      case '/api/v1/me/entitlements':
        return _json({'data': []}, 200);
      case '/api/v1/catalog/titles/orbit-zero':
        return _json({
          'data': {
            'id': 't-orbit',
            'slug': 'orbit-zero',
            'type': 'movie',
            'title': 'Orbit Zero',
            'synopsis': 'A test flight beyond the belt.',
            'maturityRating': 'PG-13',
            'editorialStatus': 'published',
            'territoryAvailable': true,
          },
        }, 200);
      case '/api/v1/playback/authorize':
        return _json({
          'sessionId': 'sess-desk-1',
          'protocol': 'hls',
          'streamUrl':
              'http://localhost:8888/packaged/t-1/master.m3u8?token=secret',
          'expiresAt': '2026-12-12T19:00:00Z',
          'heartbeatIntervalSec': 30,
          'captions': [],
        }, 200);
      default:
        if (options.path.startsWith('/api/v1/catalog/titles/')) {
          final slug = options.path.split('/').last;
          return _json({
            'data': {
              'id': 't-$slug',
              'slug': slug,
              'type': 'movie',
              'title': slug
                  .split('-')
                  .map((w) => w[0].toUpperCase() + w.substring(1))
                  .join(' '),
              'maturityRating': 'PG-13',
              'editorialStatus': 'published',
              'territoryAvailable': true,
            },
          }, 200);
        }
        return _json({'data': []}, 200);
    }
  }
}

void main() {
  group('playlist formatting', () {
    test('duration, counts and relative update labels', () {
      expect(desktopFormatPlaylistDuration(null), '');
      expect(desktopFormatPlaylistDuration(0), '');
      expect(desktopFormatPlaylistDuration(45), '45m');
      expect(desktopFormatPlaylistDuration(60), '1h');
      expect(desktopFormatPlaylistDuration(130), '2h 10m');
      expect(desktopFormatPlaylistDuration(700), '11h 40m');

      expect(desktopFormatMovieCount(0), '0 Movies');
      expect(desktopFormatMovieCount(1), '1 Movie');
      expect(desktopFormatMovieCount(5), '5 Movies');

      expect(
        desktopFormatPlaylistUpdated(
          _now.subtract(const Duration(seconds: 20)),
          now: _now,
        ),
        'Updated just now',
      );
      expect(
        desktopFormatPlaylistUpdated(
          _now.subtract(const Duration(minutes: 12)),
          now: _now,
        ),
        'Updated 12m ago',
      );
      expect(
        desktopFormatPlaylistUpdated(
          _now.subtract(const Duration(hours: 5)),
          now: _now,
        ),
        'Updated 5h ago',
      );
      expect(
        desktopFormatPlaylistUpdated(
          _now.subtract(const Duration(days: 2)),
          now: _now,
        ),
        'Updated 2d ago',
      );
      expect(
        desktopFormatPlaylistUpdated(
          _now.subtract(const Duration(days: 14)),
          now: _now,
        ),
        'Updated 2w ago',
      );
      expect(
        desktopFormatPlaylistUpdated(
          _now.subtract(const Duration(days: 400)),
          now: _now,
        ),
        'Updated 1y ago',
      );
      expect(
        desktopFormatPlaylistUpdated(
          _now.add(const Duration(hours: 3)),
          now: _now,
        ),
        'Updated just now',
      );
    });

    test('card subtitle, detail meta and item meta degrade honestly', () {
      final custom = _playlist(
        id: 'p1',
        name: 'Sci-Fi Marathon',
        items: [
          _entry('a', 'A', runtime: 700),
          _entry('b', 'B', runtime: 100),
        ],
      );
      expect(
        desktopPlaylistCardSubtitle(custom, now: _now),
        '2 Movies • Updated 2d ago',
      );
      expect(
        desktopPlaylistDetailMeta(custom, now: _now),
        '2 Movies • 13h 20m • Updated 2d ago',
      );

      final smart = _playlist(
        id: 'p2',
        name: 'Smart',
        kind: DesktopPlaylistKind.smart,
        items: [_entry('a', 'A')],
      );
      expect(
        desktopPlaylistCardSubtitle(smart, now: _now),
        '1 Movie • Smart Playlist',
      );
      expect(
        desktopPlaylistDetailMeta(smart, now: _now),
        '1 Movie • Updated 2d ago',
      );
      expect(smart.totalRuntimeMinutes, isNull);

      final rich = _entry(
        'rich',
        'Rich',
        year: 2023,
        genres: ['Sci-Fi', 'Adventure'],
      );
      expect(
        desktopFormatPlaylistItemMeta(rich),
        '2023 • Sci-Fi, Adventure • PG-13',
      );
      expect(
        desktopFormatPlaylistItemMeta(_entry('bare', 'Bare')),
        'PG-13',
      );
      expect(
        desktopFormatPlaylistItemMeta(
          DesktopPlaylistEntry(title: _title('x', 'X', maturity: '')),
        ),
        'Movie',
      );
      expect(
        desktopFormatPlaylistItemMeta(
          DesktopPlaylistEntry(
            title: _title('s', 'Series', type: 'series', maturity: ''),
          ),
        ),
        'Series',
      );
    });

    test('shuffle returns a permutation and always changes leading item', () {
      final entries = [
        _entry('a', 'A'),
        _entry('b', 'B'),
        _entry('c', 'C'),
      ];
      final shuffled =
          shuffleDesktopPlaylistEntries(entries, random: Random(7));
      expect(shuffled.map((e) => e.slug).toSet(), {'a', 'b', 'c'});
      expect(entries.map((e) => e.slug).toList(), ['a', 'b', 'c']);
      expect(shuffleDesktopPlaylistEntries(const []), isEmpty);
    });
  });

  group('seed playlists', () {
    test('genre-rich catalog builds curated and smart templates', () {
      final catalog = [
        _title('dune', 'Dune'),
        _title('blade', 'Blade Runner'),
        _title('arrival', 'Arrival'),
        _title('heat', 'Heat'),
        _title('die-hard', 'Die Hard'),
        _title('clueless', 'Clueless'),
        _title('wayne', 'Wayne World'),
        _title('classic', 'Old Drama'),
        _title('ep-1', 'Episode One', type: 'episode'),
        _title('season-1', 'Season One', type: 'season'),
      ];
      final extras = {
        'dune':
            _extras(genres: ['Sci-Fi'], year: 2021, runtime: 155, rating: 8.1),
        'blade': _extras(
            genres: ['Sci-Fi', 'Thriller'],
            year: 1982,
            runtime: 117,
            rating: 8.2),
        'arrival': _extras(
            genres: ['Sci-Fi', 'Drama'], year: 2016, runtime: 116, rating: 7.9),
        'heat': _extras(
            genres: ['Action', 'Crime', 'Thriller'],
            year: 1995,
            runtime: 170,
            rating: 8.3),
        'die-hard': _extras(
            genres: ['Action', 'Thriller'],
            year: 1988,
            runtime: 132,
            rating: 8.2),
        'clueless': _extras(
            genres: ['Comedy', 'Romance'],
            year: 1995,
            runtime: 97,
            rating: 6.9),
        'wayne':
            _extras(genres: ['Comedy'], year: 1992, runtime: 95, rating: 6.4),
        'classic':
            _extras(genres: ['Drama'], year: 1985, runtime: 120, rating: 8.0),
      };
      final seeds = buildDesktopSeedPlaylists(catalog, extras, now: _now);
      final byId = {for (final p in seeds) p.id: p};

      expect(byId.containsKey('seed-sci-fi-marathon'), isTrue);
      expect(byId.containsKey('seed-space-and-cosmos'), isTrue);
      expect(byId.containsKey('seed-weekend-action'), isTrue);
      expect(byId.containsKey('seed-late-night-thrillers'), isTrue);
      expect(byId.containsKey('seed-90s-comedies'), isTrue);
      expect(byId.containsKey('seed-chronological-saga'), isTrue);
      expect(byId.containsKey('seed-studio-classics'), isTrue);

      final sciFi = byId['seed-sci-fi-marathon']!;
      expect(sciFi.kind, DesktopPlaylistKind.custom);
      expect(sciFi.items.map((e) => e.slug).toList(), [
        'blade',
        'arrival',
        'dune',
      ]);
      expect(sciFi.totalRuntimeMinutes, 117 + 116 + 155);
      expect(sciFi.runtimeComplete, isTrue);
      expect(sciFi.updatedAt.isBefore(_now), isTrue);

      final cosmos = byId['seed-space-and-cosmos']!;
      expect(cosmos.kind, DesktopPlaylistKind.smart);

      final comedies = byId['seed-90s-comedies']!;
      expect(comedies.kind, DesktopPlaylistKind.smart);
      expect(comedies.items.map((e) => e.slug).toList(), [
        'wayne',
        'clueless',
      ]);

      // Episodes and seasons are never seeded into playlists.
      for (final playlist in seeds) {
        expect(
          playlist.items.map((e) => e.slug),
          isNot(anyOf(contains('ep-1'), contains('season-1'))),
        );
      }
    });

    test('metadata-less catalog falls back to honest catalog slices', () {
      final catalog = [
        for (var i = 1; i <= 6; i++) _title('t$i', 'Title $i'),
      ];
      final seeds = buildDesktopSeedPlaylists(catalog, const {}, now: _now);
      expect(seeds, isNotEmpty);
      final ids = seeds.map((p) => p.id).toList();
      expect(ids, contains('seed-watch-later'));
      expect(ids, contains('seed-top-picks'));
      expect(seeds.any((p) => p.kind == DesktopPlaylistKind.smart), isTrue);
      expect(seeds.any((p) => p.kind == DesktopPlaylistKind.custom), isTrue);
      final catalogSlugs = {for (final t in catalog) t.slug};
      for (final playlist in seeds) {
        expect(playlist.items, isNotEmpty);
        for (final item in playlist.items) {
          expect(catalogSlugs.contains(item.slug), isTrue);
        }
        expect(playlist.totalRuntimeMinutes, isNull);
      }
    });

    test('single title and empty catalogs degrade gracefully', () {
      final single = buildDesktopSeedPlaylists(
        [_title('only', 'Only Movie')],
        const {},
        now: _now,
      );
      expect(single, hasLength(1));
      expect(single.first.id, 'seed-watch-later');
      expect(single.first.items.single.slug, 'only');

      expect(buildDesktopSeedPlaylists(const [], const {}, now: _now), isEmpty);
    });
  });

  group('playlist store', () {
    test('in-memory and file stores round-trip all fields', () async {
      final playlist = _playlist(
        id: 'custom-1',
        name: 'My Queue',
        description: 'Saved locally',
        favorite: true,
        items: [
          _entry(
            'orbit',
            'Orbit Zero',
            runtime: 130,
            year: 2023,
            genres: ['Sci-Fi', 'Adventure'],
          ),
          _entry('plain', 'Plain'),
        ],
        age: const Duration(hours: 3),
      );

      final memory = InMemoryDesktopPlaylistStore();
      await memory.save([playlist]);
      final memoryLoaded = await memory.load();
      expect(memoryLoaded, hasLength(1));
      expect(memoryLoaded.first.name, 'My Queue');
      expect(memoryLoaded.first.favorite, isTrue);
      expect(memoryLoaded.first.items, hasLength(2));
      expect(memoryLoaded.first.items.first.runtimeMinutes, 130);
      expect(memoryLoaded.first.items.first.year, 2023);
      expect(memoryLoaded.first.items.first.genres, ['Sci-Fi', 'Adventure']);
      expect(
        memoryLoaded.first.updatedAt.toUtc(),
        playlist.updatedAt.toUtc(),
      );

      final dir = await Directory.systemTemp.createTemp('tongdon_pl_test');
      addTearDown(() async {
        if (dir.existsSync()) await dir.delete(recursive: true);
      });
      final file = File('${dir.path}${Platform.pathSeparator}playlists.json');
      final store = FileDesktopPlaylistStore(storageFile: file);
      expect(await store.load(), isEmpty);
      await store.save([playlist]);
      final loaded = await store.load();
      expect(loaded, hasLength(1));
      expect(loaded.first.id, 'custom-1');
      expect(loaded.first.kind, DesktopPlaylistKind.custom);
      expect(loaded.first.items.first.title.title, 'Orbit Zero');
      expect(loaded.first.items.first.title.synopsis, isNull);
      expect(loaded.first.items.last.runtimeMinutes, isNull);
    });

    test('file store tolerates corrupt or partially invalid files', () async {
      final dir = await Directory.systemTemp.createTemp('tongdon_pl_bad');
      addTearDown(() async {
        if (dir.existsSync()) await dir.delete(recursive: true);
      });
      final file = File('${dir.path}${Platform.pathSeparator}playlists.json');
      await file.writeAsString('not-json');
      final store = FileDesktopPlaylistStore(storageFile: file);
      expect(await store.load(), isEmpty);

      await file.writeAsString(jsonEncode({
        'version': 1,
        'playlists': [
          {
            'id': 'ok',
            'name': 'Good',
            'kind': 'smart',
            'updatedAt': '2026-12-19T12:00:00Z',
            'items': [
              {
                'title': {
                  'id': 'a',
                  'slug': 'a',
                  'type': 'movie',
                  'title': 'Alpha',
                  'maturityRating': 'pg13',
                },
              },
              'broken-item',
            ],
          },
          {'id': '', 'name': 'No id'},
          'nope',
        ],
      }));
      final loaded = await store.load();
      expect(loaded, hasLength(1));
      expect(loaded.first.id, 'ok');
      expect(loaded.first.kind, DesktopPlaylistKind.smart);
      expect(loaded.first.items, hasLength(1));
      expect(loaded.first.favorite, isFalse);
      expect(loaded.first.description, '');
    });
  });

  group('playlists page grid', () {
    testWidgets('renders header controls, create tile and playlist cards',
        (tester) async {
      final playlists = _sampleGridPlaylists();
      await _pumpPage(
        tester,
        playlists: playlists,
        catalog: [
          _title('orbit', 'Orbit Zero'),
          _title('neon', 'Neon Meridian'),
          _title('forge', 'Solar Forge'),
        ],
      );

      expect(find.text('My Playlists'), findsOneWidget);
      expect(
        find.descendant(
          of: find.byKey(const Key('desktop-playlist-count')),
          matching: find.text('3'),
        ),
        findsOneWidget,
      );
      expect(find.text('Search playlists...'), findsOneWidget);
      expect(find.text('Sort: Recently Updated'), findsOneWidget);
      expect(find.byKey(const Key('desktop-playlist-create')), findsOneWidget);
      expect(find.text('Create Playlist'), findsOneWidget);

      for (final label in [
        'All Playlists',
        'Custom',
        'Smart Lists',
        'Favorites',
      ]) {
        expect(find.text(label), findsOneWidget);
      }

      // Create tile comes first and every playlist has a card.
      final createTile = find.byKey(const Key('desktop-playlist-create-tile'));
      final firstCard = find.byKey(const Key('desktop-playlist-card-sci-fi'));
      expect(createTile, findsOneWidget);
      expect(firstCard, findsOneWidget);
      expect(
        tester.getTopLeft(createTile).dx < tester.getTopLeft(firstCard).dx,
        isTrue,
      );
      expect(find.text('Create New Playlist'), findsOneWidget);
      expect(
        find.text('Combine movies into a custom queue'),
        findsOneWidget,
      );

      expect(
          find.byKey(const Key('desktop-playlist-card-empty')), findsOneWidget);
      expect(find.text('Sci-Fi Marathon'), findsOneWidget);
      expect(find.text('2 Movies • Updated 2d ago'), findsOneWidget);
      expect(find.text('1 Movie • Smart Playlist'), findsOneWidget);
      expect(find.text('0 Movies • Updated 1d ago'), findsOneWidget);

      // Duration badge: 130 + 180 = 310 minutes -> "5h 10m".
      final badge = find.byKey(const Key('desktop-playlist-duration-sci-fi'));
      expect(badge, findsOneWidget);
      expect(find.descendant(of: badge, matching: find.text('5h 10m')),
          findsOneWidget);
      // Empty playlist has no duration badge.
      expect(
        find.byKey(const Key('desktop-playlist-duration-empty')),
        findsNothing,
      );
      expect(find.byTooltip('Favorite playlist'), findsOneWidget);
    });

    testWidgets('search, filter chips and sorting narrow the grid',
        (tester) async {
      await _pumpPage(tester, playlists: _sampleGridPlaylists());

      // Search hides non-matching cards and the create tile.
      await tester.enterText(
        find.byKey(const Key('desktop-playlist-search')),
        'sci',
      );
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('desktop-playlist-card-sci-fi')),
          findsOneWidget);
      expect(
        find.byKey(const Key('desktop-playlist-card-action')),
        findsNothing,
      );
      expect(
        find.byKey(const Key('desktop-playlist-create-tile')),
        findsNothing,
      );

      await tester.enterText(
        find.byKey(const Key('desktop-playlist-search')),
        'nothing-matches',
      );
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('desktop-playlist-empty')), findsOneWidget);
      expect(find.textContaining('No playlists match'), findsOneWidget);

      await tester.enterText(
        find.byKey(const Key('desktop-playlist-search')),
        '',
      );
      await tester.pumpAndSettle();

      // Custom filter.
      await tester.tap(find.byKey(const Key('desktop-playlist-filter-custom')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('desktop-playlist-card-sci-fi')),
          findsOneWidget);
      expect(
          find.byKey(const Key('desktop-playlist-card-empty')), findsOneWidget);
      expect(
        find.byKey(const Key('desktop-playlist-card-action')),
        findsNothing,
      );
      expect(
        find.byKey(const Key('desktop-playlist-create-tile')),
        findsNothing,
      );

      // Smart filter.
      await tester.tap(find.byKey(const Key('desktop-playlist-filter-smart')));
      await tester.pumpAndSettle();
      expect(
        find.byKey(const Key('desktop-playlist-card-action')),
        findsOneWidget,
      );
      expect(
          find.byKey(const Key('desktop-playlist-card-sci-fi')), findsNothing);

      // Favorites filter.
      await tester.tap(
        find.byKey(const Key('desktop-playlist-filter-favorites')),
      );
      await tester.pumpAndSettle();
      expect(
          find.byKey(const Key('desktop-playlist-card-empty')), findsOneWidget);
      expect(
          find.byKey(const Key('desktop-playlist-card-action')), findsNothing);

      // Back to all and sort by name.
      await tester.tap(find.byKey(const Key('desktop-playlist-filter-all')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('desktop-playlist-sort')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('desktop-playlist-sort-nameAsc')));
      await tester.pumpAndSettle();
      final alphaX = tester
          .getTopLeft(find.byKey(const Key('desktop-playlist-card-empty')))
          .dx;
      final sciX = tester
          .getTopLeft(find.byKey(const Key('desktop-playlist-card-sci-fi')))
          .dx;
      expect(alphaX < sciX, isTrue);

      // Most movies puts the 2-movie playlist first.
      await tester.tap(find.byKey(const Key('desktop-playlist-sort')));
      await tester.pumpAndSettle();
      await tester.tap(
        find.byKey(const Key('desktop-playlist-sort-mostMovies')),
      );
      await tester.pumpAndSettle();
      expect(find.text('Sort: Most Movies'), findsOneWidget);
      final sciSorted = tester
          .getTopLeft(find.byKey(const Key('desktop-playlist-card-sci-fi')));
      final emptySorted = tester
          .getTopLeft(find.byKey(const Key('desktop-playlist-card-empty')));
      final sciBeforeEmpty = sciSorted.dy < emptySorted.dy ||
          (sciSorted.dy == emptySorted.dy && sciSorted.dx < emptySorted.dx);
      expect(sciBeforeEmpty, isTrue);
    });

    testWidgets('create, card open and kebab menu actions', (tester) async {
      final harness =
          await _pumpPage(tester, playlists: _sampleGridPlaylists());

      // Top create button opens dialog; save is disabled until a name exists.
      await tester.tap(find.byKey(const Key('desktop-playlist-create')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('desktop-playlist-editor-dialog')),
          findsOneWidget);
      await tester.tap(find.byKey(const Key('desktop-playlist-dialog-save')));
      await tester.pumpAndSettle();
      expect(harness.created, isEmpty);

      await tester.enterText(
        find.byKey(const Key('desktop-playlist-name-field')),
        'Road Trip',
      );
      await tester.enterText(
        find.byKey(const Key('desktop-playlist-description-field')),
        'Snacks and sequels',
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('desktop-playlist-dialog-save')));
      await tester.pumpAndSettle();
      expect(harness.created, hasLength(1));
      expect(harness.created.single.name, 'Road Trip');
      expect(harness.created.single.description, 'Snacks and sequels');

      // Create tile opens the same dialog; cancel does nothing.
      await tester.tap(find.byKey(const Key('desktop-playlist-create-tile')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('desktop-playlist-dialog-cancel')));
      await tester.pumpAndSettle();
      expect(harness.created, hasLength(1));

      // Card tap opens playlist.
      await tester.tap(find.byKey(const Key('desktop-playlist-card-sci-fi')));
      await tester.pumpAndSettle();
      expect(harness.openedPlaylists, ['sci-fi']);

      // Favorite menu action.
      await tester.tap(find.byKey(const Key('desktop-playlist-menu-action')));
      await tester.pumpAndSettle();
      await tester.tap(
        find.byKey(const Key('desktop-playlist-menu-favorite-action')),
      );
      await tester.pumpAndSettle();
      expect(harness.favoritesToggled, ['action']);

      // Rename dialog prefilled and saved.
      await tester.tap(find.byKey(const Key('desktop-playlist-menu-action')));
      await tester.pumpAndSettle();
      await tester.tap(
        find.byKey(const Key('desktop-playlist-menu-rename-action')),
      );
      await tester.pumpAndSettle();
      expect(find.text('Rename Playlist'), findsOneWidget);
      await tester.enterText(
        find.byKey(const Key('desktop-playlist-name-field')),
        'Action Weekend',
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('desktop-playlist-dialog-save')));
      await tester.pumpAndSettle();
      expect(harness.renameIds, ['action']);
      expect(harness.renameDrafts.single.name, 'Action Weekend');

      // Delete requires confirmation.
      await tester.tap(find.byKey(const Key('desktop-playlist-menu-action')));
      await tester.pumpAndSettle();
      await tester.tap(
        find.byKey(const Key('desktop-playlist-menu-delete-action')),
      );
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('desktop-playlist-delete-dialog')),
          findsOneWidget);
      await tester.tap(find.byKey(const Key('desktop-playlist-delete-cancel')));
      await tester.pumpAndSettle();
      expect(harness.deleted, isEmpty);

      await tester.tap(find.byKey(const Key('desktop-playlist-menu-action')));
      await tester.pumpAndSettle();
      await tester.tap(
        find.byKey(const Key('desktop-playlist-menu-delete-action')),
      );
      await tester.pumpAndSettle();
      await tester
          .tap(find.byKey(const Key('desktop-playlist-delete-confirm')));
      await tester.pumpAndSettle();
      expect(harness.deleted, ['action']);
    });

    testWidgets('grid and detail survive narrow viewport at 1.5x text scale',
        (tester) async {
      await _pumpPage(
        tester,
        playlists: _sampleGridPlaylists(),
        size: const Size(520, 480),
        textScale: 1.5,
      );
      expect(find.text('My Playlists'), findsOneWidget);
      expect(find.byKey(const Key('desktop-playlist-search')), findsOneWidget);
      expect(tester.takeException(), isNull);

      final detailItems = _sampleGridPlaylists().first;
      await _pumpPage(
        tester,
        playlists: [detailItems],
        openId: detailItems.id,
        size: const Size(520, 480),
        textScale: 1.5,
      );
      expect(find.byKey(const Key('desktop-playlist-detail')), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  });

  group('open playlist detail', () {
    DesktopPlaylist detailPlaylist() {
      return _playlist(
        id: 'sci-fi',
        name: 'Sci-Fi Marathon',
        description: 'Mind-bending futuristic classics in viewing order.',
        items: [
          _entry('orbit', 'Orbit Zero',
              runtime: 130, year: 2023, genres: ['Sci-Fi', 'Adventure']),
          _entry('neon', 'Neon Meridian',
              runtime: 180, year: 2022, genres: ['Cyberpunk', 'Thriller']),
          _entry('forge', 'Solar Forge',
              runtime: 100, year: 2024, genres: ['Action', 'Sci-Fi']),
        ],
        age: const Duration(days: 2),
      );
    }

    testWidgets('renders hero, meta, actions and queue rows', (tester) async {
      final playlist = detailPlaylist();
      await _pumpPage(tester, playlists: [playlist], openId: playlist.id);

      expect(find.byKey(const Key('desktop-playlist-detail')), findsOneWidget);
      expect(find.byKey(const Key('desktop-playlist-scroll')), findsNothing);
      expect(find.text('CURATED PLAYLIST'), findsOneWidget);
      expect(
          find.byKey(const Key('desktop-playlist-hero-art')), findsOneWidget);
      expect(
          find.byKey(const Key('desktop-playlist-hero-play')), findsOneWidget);
      expect(find.byKey(const Key('desktop-playlist-title')), findsOneWidget);
      expect(find.text('Sci-Fi Marathon'), findsOneWidget);
      expect(
        find.text('Mind-bending futuristic classics in viewing order.'),
        findsOneWidget,
      );
      expect(
        find.text('3 Movies • 6h 50m • Updated 2d ago'),
        findsOneWidget,
      );
      expect(
          find.byKey(const Key('desktop-playlist-play-all')), findsOneWidget);
      expect(find.text('Play All'), findsOneWidget);
      expect(find.byKey(const Key('desktop-playlist-shuffle')), findsOneWidget);
      expect(
          find.byKey(const Key('desktop-playlist-add-movies')), findsOneWidget);
      expect(find.text('Add Movies'), findsOneWidget);

      expect(find.text('Up Next in Queue'), findsOneWidget);
      expect(find.text('3 items'), findsOneWidget);
      expect(find.byKey(const Key('desktop-playlist-clear')), findsOneWidget);
      expect(find.byKey(const Key('desktop-playlist-reorder')), findsOneWidget);

      for (var i = 0; i < 3; i++) {
        expect(find.byKey(Key('desktop-playlist-row-$i')), findsOneWidget);
      }
      expect(find.text('Orbit Zero'), findsOneWidget);
      expect(find.text('Neon Meridian'), findsOneWidget);
      expect(find.text('Solar Forge'), findsOneWidget);
      expect(find.text('2023 • Sci-Fi, Adventure • PG-13'), findsOneWidget);
      expect(find.text('2022 • Cyberpunk, Thriller • PG-13'), findsOneWidget);
      expect(
        find.descendant(
          of: find.byKey(const Key('desktop-playlist-row-duration-0')),
          matching: find.text('2h 10m'),
        ),
        findsOneWidget,
      );
      expect(
        find.descendant(
          of: find.byKey(const Key('desktop-playlist-row-duration-1')),
          matching: find.text('3h'),
        ),
        findsOneWidget,
      );

      // Back button returns to grid.
      await tester.tap(find.byKey(const Key('desktop-playlist-back')));
      await tester.pumpAndSettle();
    });

    testWidgets('play, shuffle, row actions, favorite, rename and delete',
        (tester) async {
      final playlist = detailPlaylist();
      final harness = await _pumpPage(
        tester,
        playlists: [playlist],
        openId: playlist.id,
      );

      await tester.tap(find.byKey(const Key('desktop-playlist-play-all')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('desktop-playlist-hero-play')));
      await tester.pumpAndSettle();
      expect(harness.played, ['sci-fi', 'sci-fi']);

      await tester.tap(find.byKey(const Key('desktop-playlist-shuffle')));
      await tester.pumpAndSettle();
      expect(harness.shuffled, ['sci-fi']);

      await tester.tap(find.byKey(const Key('desktop-playlist-favorite')));
      await tester.pumpAndSettle();
      expect(harness.favoritesToggled, ['sci-fi']);

      // Row tap opens title detail.
      await tester.tap(find.byKey(const Key('desktop-playlist-row-1')));
      await tester.pumpAndSettle();
      expect(harness.openedTitles, ['neon']);

      // Row kebab menu: Play and Remove.
      await tester.tap(find.byKey(const Key('desktop-playlist-row-menu-2')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('desktop-playlist-row-play-2')));
      await tester.pumpAndSettle();
      expect(harness.openedTitles, ['neon', 'forge']);

      await tester.tap(find.byKey(const Key('desktop-playlist-row-menu-0')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('desktop-playlist-row-remove-0')));
      await tester.pumpAndSettle();
      expect(harness.removed, ['sci-fi:orbit']);

      // Back callback and detail menu rename/delete.
      await tester.tap(find.byKey(const Key('desktop-playlist-back')));
      await tester.pumpAndSettle();
      expect(harness.closedCount, 1);

      await tester.tap(find.byKey(const Key('desktop-playlist-detail-menu')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('desktop-playlist-detail-rename')));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const Key('desktop-playlist-name-field')),
        'Marathon v2',
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('desktop-playlist-dialog-save')));
      await tester.pumpAndSettle();
      expect(harness.renameDrafts.single.name, 'Marathon v2');
      expect(harness.renameDrafts.single.description,
          'Mind-bending futuristic classics in viewing order.');

      await tester.tap(find.byKey(const Key('desktop-playlist-detail-menu')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('desktop-playlist-detail-delete')));
      await tester.pumpAndSettle();
      await tester
          .tap(find.byKey(const Key('desktop-playlist-delete-confirm')));
      await tester.pumpAndSettle();
      expect(harness.deleted, ['sci-fi']);
    });

    testWidgets(
        'add movies dialog filters, disables existing and returns picks',
        (tester) async {
      final playlist = detailPlaylist();
      final harness = await _pumpPage(
        tester,
        playlists: [playlist],
        openId: playlist.id,
        catalog: [
          _title('orbit', 'Orbit Zero'),
          _title('neon', 'Neon Meridian'),
          _title('forge', 'Solar Forge'),
          _title('dune', 'Dune'),
          _title('arrival', 'Arrival'),
          _title('ep-1', 'Episode One', type: 'episode'),
        ],
      );

      await tester.tap(find.byKey(const Key('desktop-playlist-add-movies')));
      await tester.pumpAndSettle();
      expect(
          find.byKey(const Key('desktop-playlist-add-dialog')), findsOneWidget);
      // Episode titles are excluded from the picker.
      expect(
        find.byKey(const Key('desktop-playlist-add-option-ep-1')),
        findsNothing,
      );
      expect(find.text('Already in playlist'), findsNWidgets(3));

      // Tapping an existing item does nothing; confirm stays disabled.
      await tester.tap(
        find.byKey(const Key('desktop-playlist-add-option-orbit')),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('desktop-playlist-add-confirm')));
      await tester.pumpAndSettle();
      expect(harness.addedSlugs, isEmpty);

      // Search narrows the list.
      await tester.enterText(
        find.byKey(const Key('desktop-playlist-add-search')),
        'dune',
      );
      await tester.pumpAndSettle();
      expect(
        find.byKey(const Key('desktop-playlist-add-option-dune')),
        findsOneWidget,
      );
      expect(
        find.byKey(const Key('desktop-playlist-add-option-arrival')),
        findsNothing,
      );

      await tester.tap(
        find.byKey(const Key('desktop-playlist-add-option-dune')),
      );
      await tester.pumpAndSettle();
      expect(find.text('Add 1 Movie'), findsOneWidget);

      await tester.enterText(
        find.byKey(const Key('desktop-playlist-add-search')),
        '',
      );
      await tester.pumpAndSettle();
      await tester.tap(
        find.byKey(const Key('desktop-playlist-add-option-arrival')),
      );
      await tester.pumpAndSettle();
      expect(find.text('Add 2 Movies'), findsOneWidget);

      await tester.tap(find.byKey(const Key('desktop-playlist-add-confirm')));
      await tester.pumpAndSettle();
      expect(harness.addedIds, ['sci-fi']);
      expect(harness.addedSlugs.single, ['dune', 'arrival']);
    });

    testWidgets('clear requires confirmation and reorder updates the queue',
        (tester) async {
      final playlist = detailPlaylist();
      final harness = await _pumpPage(
        tester,
        playlists: [playlist],
        openId: playlist.id,
      );

      await tester.tap(find.byKey(const Key('desktop-playlist-clear')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('desktop-playlist-clear-dialog')),
          findsOneWidget);
      await tester.tap(find.byKey(const Key('desktop-playlist-clear-cancel')));
      await tester.pumpAndSettle();
      expect(harness.cleared, isEmpty);

      await tester.tap(find.byKey(const Key('desktop-playlist-clear')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('desktop-playlist-clear-confirm')));
      await tester.pumpAndSettle();
      expect(harness.cleared, ['sci-fi']);

      // Toggle reorder mode; button label flips to Done.
      expect(find.text('Reorder'), findsOneWidget);
      await tester.tap(find.byKey(const Key('desktop-playlist-reorder')));
      await tester.pumpAndSettle();
      expect(find.text('Done'), findsOneWidget);
      expect(find.byKey(const Key('desktop-playlist-drag-0')), findsOneWidget);

      await tester.drag(
        find.byKey(const Key('desktop-playlist-drag-0')),
        const Offset(0, 110),
      );
      await tester.pumpAndSettle();
      expect(harness.reordered, isNotEmpty);
      expect(harness.reordered.first, startsWith('sci-fi:0>'));
    });

    testWidgets('empty and smart playlists show honest states', (tester) async {
      final emptySmart = _playlist(
        id: 'smart-empty',
        name: 'Smart Picks',
        kind: DesktopPlaylistKind.smart,
        description: '',
        items: const [],
      );
      final harness = await _pumpPage(
        tester,
        playlists: [emptySmart],
        openId: emptySmart.id,
        catalog: [_title('orbit', 'Orbit Zero')],
      );

      expect(find.text('SMART PLAYLIST'), findsOneWidget);
      expect(
        find.text(
            'Auto-curated from the catalog and refreshed as titles change.'),
        findsOneWidget,
      );
      expect(find.textContaining('0 Movies'), findsOneWidget);
      expect(find.byKey(const Key('desktop-playlist-queue-empty')),
          findsOneWidget);
      expect(find.text('This queue is empty'), findsOneWidget);

      // Play All / hero play are inert without items.
      await tester.tap(find.byKey(const Key('desktop-playlist-play-all')));
      await tester.tap(find.byKey(const Key('desktop-playlist-hero-play')));
      await tester.pumpAndSettle();
      expect(harness.played, isEmpty);

      // Empty-state Add Movies opens the picker and adds a title.
      await tester.tap(find.byKey(const Key('desktop-playlist-empty-add')));
      await tester.pumpAndSettle();
      await tester.tap(
        find.byKey(const Key('desktop-playlist-add-option-orbit')),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('desktop-playlist-add-confirm')));
      await tester.pumpAndSettle();
      expect(harness.addedSlugs.single, ['orbit']);
    });

    testWidgets('degraded metadata omits unknown runtime and genres',
        (tester) async {
      final bare = _playlist(
        id: 'bare',
        name: 'Bare List',
        items: [
          DesktopPlaylistEntry(
            title: _title('unknown', 'Unknown Film', maturity: 'pg13'),
          ),
        ],
        age: const Duration(days: 3),
      );
      await _pumpPage(tester, playlists: [bare], openId: bare.id);

      expect(find.text('1 Movie • Updated 3d ago'), findsOneWidget);
      expect(
        find.byKey(const Key('desktop-playlist-row-duration-0')),
        findsNothing,
      );
      expect(find.text('PG13'), findsOneWidget);
      expect(find.textContaining('Not specified'), findsNothing);
    });
  });

  group('add to playlist picker', () {
    testWidgets('picker returns existing, new or cancelled selection',
        (tester) async {
      final title = _title('orbit', 'Orbit Zero');
      final playlists = [
        _playlist(
          id: 'sci-fi',
          name: 'Sci-Fi Marathon',
          items: [_entry('orbit', 'Orbit Zero')],
        ),
        _playlist(id: 'action', name: 'Weekend Action'),
      ];
      DesktopPlaylistPick? result;
      await tester.pumpWidget(
        MaterialApp(
          theme: TongdonTheme.dark(),
          home: Scaffold(
            body: Builder(
              builder: (context) => Center(
                child: TextButton(
                  key: const Key('open-picker'),
                  onPressed: () async {
                    result = await showDesktopAddToPlaylistDialog(
                      context,
                      playlists: playlists,
                      title: title,
                      accentColor: TongdonDesignTokens.accent,
                    );
                  },
                  child: const Text('Open'),
                ),
              ),
            ),
          ),
        ),
      );

      // Existing playlist that already contains the title is marked.
      await tester.tap(find.byKey(const Key('open-picker')));
      await tester.pumpAndSettle();
      expect(
        find.byKey(const Key('desktop-add-to-playlist-dialog')),
        findsOneWidget,
      );
      expect(find.text('Add to Playlist'), findsOneWidget);
      expect(find.textContaining('(Already added)'), findsOneWidget);
      await tester.tap(
        find.byKey(const ValueKey('desktop-add-to-playlist-option-action')),
      );
      await tester.pumpAndSettle();
      expect(result?.playlistId, 'action');
      expect(result?.draft, isNull);

      // New playlist path opens the editor and returns the draft.
      result = null;
      await tester.tap(find.byKey(const Key('open-picker')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('desktop-add-to-playlist-new')));
      await tester.pumpAndSettle();
      expect(
        find.byKey(const Key('desktop-playlist-editor-dialog')),
        findsOneWidget,
      );
      await tester.enterText(
        find.byKey(const Key('desktop-playlist-name-field')),
        'Weekend Queue',
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('desktop-playlist-dialog-save')));
      await tester.pumpAndSettle();
      expect(result?.playlistId, isNull);
      expect(result?.draft?.name, 'Weekend Queue');

      // Cancel dismisses without a pick.
      result = null;
      await tester.tap(find.byKey(const Key('open-picker')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('desktop-add-to-playlist-cancel')));
      await tester.pumpAndSettle();
      expect(result, isNull);
    });
  });

  group('playlist shell integration', () {
    Future<void> pumpSignedInShell(
      WidgetTester tester, {
      required _PlaylistShellAdapter adapter,
      required InMemoryDesktopPlaylistStore store,
      required List<TitleSummaryDto> catalog,
      required DesktopTitleExtrasSource extras,
    }) async {
      final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'));
      dio.httpClientAdapter = adapter;
      final client = TongdonDioClient(dio: dio);
      tester.view.physicalSize = const Size(1280, 720);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            tongdonClientProvider.overrideWithValue(client),
            desktopCatalogSourceProvider
                .overrideWithValue(StaticDesktopCatalogSource(catalog)),
            desktopTitleExtrasSourceProvider.overrideWithValue(extras),
            desktopPlaylistStoreProvider.overrideWithValue(store),
            desktopResumeStoreProvider
                .overrideWithValue(InMemoryDesktopResumeStore()),
          ],
          child: const TongdonDesktopApp(),
        ),
      );
      await tester.enterText(
        find.byKey(const Key('desktop-login-email')),
        'desk@tongdontv.local',
      );
      await tester.enterText(
        find.byKey(const Key('desktop-login-password')),
        'VeryStrongPassword!123',
      );
      await tester.tap(find.byKey(const Key('desktop-login-submit')));
      await tester.pumpAndSettle();
    }

    List<TitleSummaryDto> shellCatalog() => [
          _title('orbit-zero', 'Orbit Zero'),
          _title('neon-meridian', 'Neon Meridian'),
          _title('solar-forge', 'Solar Forge'),
        ];

    DesktopTitleExtrasSource shellExtras() => _MapExtrasSource({
          'neon-meridian': _extras(
            genres: ['Sci-Fi', 'Thriller'],
            year: 2022,
            runtime: 165,
            rating: 8.4,
          ),
          'solar-forge': _extras(
            genres: ['Sci-Fi', 'Action'],
            year: 2024,
            runtime: 140,
            rating: 7.8,
          ),
        });

    testWidgets(
        'title card add action saves the title and opens playlist detail',
        (tester) async {
      final store = InMemoryDesktopPlaylistStore();
      await pumpSignedInShell(
        tester,
        adapter: _PlaylistShellAdapter(),
        store: store,
        catalog: shellCatalog(),
        extras: shellExtras(),
      );

      final card = find.byKey(const ValueKey('desktop-card-r-1-t-1'));
      expect(card, findsOneWidget);
      final gesture = await tester.createGesture(kind: PointerDeviceKind.mouse);
      await gesture.addPointer(location: Offset.zero);
      addTearDown(gesture.removePointer);
      await gesture.moveTo(tester.getCenter(card));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 250));

      await tester.tap(
        find.byKey(const ValueKey('desktop-card-add-r-1-t-1')),
      );
      await tester.pumpAndSettle();
      expect(
        find.byKey(const Key('desktop-add-to-playlist-dialog')),
        findsOneWidget,
      );

      // Orbit Zero is not yet part of the sci-fi seed playlist.
      expect(
        find.descendant(
          of: find.byKey(
            const ValueKey(
              'desktop-add-to-playlist-option-seed-sci-fi-marathon',
            ),
          ),
          matching: find.textContaining('(Already added)'),
        ),
        findsNothing,
      );
      await tester.tap(
        find.byKey(
          const ValueKey('desktop-add-to-playlist-option-seed-sci-fi-marathon'),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byKey(const Key('desktop-playlist-detail')), findsOneWidget);
      expect(find.text('Sci-Fi Marathon'), findsWidgets);
      expect(find.text('Orbit Zero'), findsOneWidget);
      final saved = await store.load();
      final sciFi = saved.firstWhere((p) => p.id == 'seed-sci-fi-marathon');
      expect(sciFi.items.any((item) => item.slug == 'orbit-zero'), isTrue);
    });

    testWidgets(
        'title detail add action creates a playlist and opens its detail',
        (tester) async {
      final store = InMemoryDesktopPlaylistStore();
      await pumpSignedInShell(
        tester,
        adapter: _PlaylistShellAdapter(),
        store: store,
        catalog: shellCatalog(),
        extras: shellExtras(),
      );

      await tester.tap(find.byKey(const ValueKey('desktop-card-r-1-t-1')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('desktop-title-add')), findsOneWidget);

      await tester.tap(find.byKey(const Key('desktop-title-add')));
      await tester.pumpAndSettle();
      expect(
        find.byKey(const Key('desktop-add-to-playlist-dialog')),
        findsOneWidget,
      );
      await tester.tap(find.byKey(const Key('desktop-add-to-playlist-new')));
      await tester.pumpAndSettle();
      expect(
        find.byKey(const Key('desktop-playlist-editor-dialog')),
        findsOneWidget,
      );
      await tester.enterText(
        find.byKey(const Key('desktop-playlist-name-field')),
        'Favorites',
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('desktop-playlist-dialog-save')));
      await tester.pumpAndSettle();

      expect(find.byKey(const Key('desktop-playlist-detail')), findsOneWidget);
      expect(find.text('Favorites'), findsWidgets);
      expect(find.text('Orbit Zero'), findsOneWidget);
      final saved = await store.load();
      final favorites = saved.firstWhere((p) => p.name == 'Favorites');
      expect(favorites.items.single.slug, 'orbit-zero');
    });

    testWidgets(
        'header action seeds local playlists, create/add/play flow works',
        (tester) async {
      final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'));
      final adapter = _PlaylistShellAdapter();
      dio.httpClientAdapter = adapter;
      final client = TongdonDioClient(dio: dio);
      final store = InMemoryDesktopPlaylistStore();
      final catalog = [
        _title('orbit-zero', 'Orbit Zero'),
        _title('neon-meridian', 'Neon Meridian'),
        _title('solar-forge', 'Solar Forge'),
      ];
      final extras = _MapExtrasSource({
        'neon-meridian': _extras(
          genres: ['Sci-Fi', 'Thriller'],
          year: 2022,
          runtime: 165,
          rating: 8.4,
        ),
        'solar-forge': _extras(
          genres: ['Sci-Fi', 'Action'],
          year: 2024,
          runtime: 140,
          rating: 7.8,
        ),
      });

      tester.view.physicalSize = const Size(1280, 720);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            tongdonClientProvider.overrideWithValue(client),
            desktopCatalogSourceProvider
                .overrideWithValue(StaticDesktopCatalogSource(catalog)),
            desktopTitleExtrasSourceProvider.overrideWithValue(extras),
            desktopPlaylistStoreProvider.overrideWithValue(store),
            desktopResumeStoreProvider
                .overrideWithValue(InMemoryDesktopResumeStore()),
          ],
          child: const TongdonDesktopApp(),
        ),
      );

      await tester.enterText(
        find.byKey(const Key('desktop-login-email')),
        'desk@tongdontv.local',
      );
      await tester.enterText(
        find.byKey(const Key('desktop-login-password')),
        'VeryStrongPassword!123',
      );
      await tester.tap(find.byKey(const Key('desktop-login-submit')));
      await tester.pumpAndSettle();

      // Playlist header action opens the My Playlists screen with seeds.
      await tester.tap(find.byKey(const Key('desktop-nav-plans')));
      await tester.pumpAndSettle();
      expect(find.text('My Playlists'), findsOneWidget);
      expect(find.text('Orbit Zero'), findsNothing);
      final seeded = await store.load();
      expect(seeded, isNotEmpty);
      // Two matching sci-fi titles produce curated + smart genre lists.
      expect(
        seeded.any((p) => p.id == 'seed-sci-fi-marathon'),
        isTrue,
      );
      expect(
        seeded.any((p) => p.id == 'seed-space-and-cosmos'),
        isTrue,
      );
      expect(
        find.byKey(const Key('desktop-playlist-card-seed-sci-fi-marathon')),
        findsOneWidget,
      );
      // Sci-Fi Marathon sorted chronologically: Neon Meridian (2022) first.
      final sciFi = seeded.firstWhere((p) => p.id == 'seed-sci-fi-marathon');
      expect(sciFi.items.first.slug, 'neon-meridian');
      expect(sciFi.totalRuntimeMinutes, 305);

      // Open the seeded playlist and verify detail content.
      await tester.tap(
        find.byKey(const Key('desktop-playlist-card-seed-sci-fi-marathon')),
      );
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('desktop-playlist-detail')), findsOneWidget);
      expect(find.text('Sci-Fi Marathon'), findsOneWidget);
      expect(find.text('CURATED PLAYLIST'), findsOneWidget);
      expect(find.text('2 Movies • 5h 5m • Updated 2d ago'), findsOneWidget);
      expect(find.text('Neon Meridian'), findsOneWidget);

      // Escape returns to the grid, then closes the panel.
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(find.text('My Playlists'), findsOneWidget);
      expect(find.byKey(const Key('desktop-playlist-detail')), findsNothing);

      // Create a new empty playlist -> opens its detail.
      await tester.tap(find.byKey(const Key('desktop-playlist-create')));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const Key('desktop-playlist-name-field')),
        'Road Trip',
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('desktop-playlist-dialog-save')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('desktop-playlist-detail')), findsOneWidget);
      expect(find.text('Road Trip'), findsOneWidget);
      expect(find.byKey(const Key('desktop-playlist-queue-empty')),
          findsOneWidget);

      // Add a movie from the catalog.
      await tester.tap(find.byKey(const Key('desktop-playlist-empty-add')));
      await tester.pumpAndSettle();
      await tester.tap(
        find.byKey(const Key('desktop-playlist-add-option-neon-meridian')),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('desktop-playlist-add-confirm')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('desktop-playlist-row-0')), findsOneWidget);
      expect(find.text('Neon Meridian'), findsOneWidget);
      expect(
        find.text('2h 45m'),
        findsOneWidget,
      ); // 165 minutes in the duration pill

      var saved = await store.load();
      var roadTrip = saved.firstWhere((p) => p.name == 'Road Trip');
      expect(roadTrip.items.single.slug, 'neon-meridian');
      expect(roadTrip.items.single.runtimeMinutes, 165);
      expect(roadTrip.items.single.year, 2022);

      // Favorite toggle persists.
      await tester.tap(find.byKey(const Key('desktop-playlist-favorite')));
      await tester.pumpAndSettle();
      saved = await store.load();
      roadTrip = saved.firstWhere((p) => p.name == 'Road Trip');
      expect(roadTrip.favorite, isTrue);

      // Play All starts playback of the first queued title.
      await tester.tap(find.byKey(const Key('desktop-playlist-play-all')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('desktop-watch-now')), findsOneWidget);
      expect(find.textContaining('Playing (hls)'), findsOneWidget);

      // Keyboard shortcut Ctrl+5 returns to the playlist grid.
      await tester.sendKeyDownEvent(LogicalKeyboardKey.controlLeft);
      await tester.sendKeyEvent(LogicalKeyboardKey.digit5);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.controlLeft);
      await tester.pumpAndSettle();
      expect(find.text('My Playlists'), findsOneWidget);
      expect(find.text('Road Trip'), findsOneWidget);
    });

    testWidgets('signed-in shell hydrates real title artwork into cards',
        (tester) async {
      const poster = 'https://image.tmdb.org/t/p/w500/orbit.jpg';
      const backdrop = 'https://image.tmdb.org/t/p/w1280/orbit-wide.jpg';
      await pumpSignedInShell(
        tester,
        adapter: _PlaylistShellAdapter(),
        store: InMemoryDesktopPlaylistStore(),
        catalog: shellCatalog(),
        extras: _MapExtrasSource({
          'orbit-zero': const DesktopTitleExtras(
            posterUrl: poster,
            backdropUrl: backdrop,
          ),
        }),
      );
      final artwork = tester.widget<Image>(
        find.byKey(const ValueKey('desktop-artwork-movie-orbit-zero')),
      );
      expect((artwork.image as NetworkImage).url, poster);
    });
  });
}
