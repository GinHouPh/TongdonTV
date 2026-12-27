import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_desktop/src/desktop_app.dart';
import 'package:tongdon_desktop/src/desktop_catalog.dart';
import 'package:tongdon_desktop/src/desktop_hardening.dart';
import 'package:tongdon_desktop/src/desktop_login.dart';
import 'package:tongdon_desktop/src/desktop_title_extras.dart';
import 'package:tongdon_desktop/src/desktop_window.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

import 'desktop_test_fixtures.dart';

class _FakeWindowBridge implements DesktopWindowBridge {
  int minimizeCalls = 0;
  int toggleMaximizeCalls = 0;
  int closeCalls = 0;
  int dragCalls = 0;
  bool maximized = false;
  final StreamController<bool> _maximizedChanges =
      StreamController<bool>.broadcast();

  @override
  Stream<bool> get maximizedChanges => _maximizedChanges.stream;

  @override
  Future<void> minimize() async {
    minimizeCalls++;
  }

  @override
  Future<void> toggleMaximize() async {
    toggleMaximizeCalls++;
    maximized = !maximized;
  }

  @override
  Future<void> close() async {
    closeCalls++;
  }

  @override
  Future<void> startDrag() async {
    dragCalls++;
  }

  @override
  Future<bool?> isMaximized() async => maximized;
}

class _IdleAdapter implements HttpClientAdapter {
  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    return ResponseBody.fromString(
      jsonEncode({'data': []}),
      200,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }
}

Map<String, dynamic> _authUser(String email) => {
      'id': 'u-new',
      'email': email,
      'status': 'active',
    };

Map<String, dynamic> _authTokens() => {
      'accessToken': 'at-new',
      'refreshToken': 'rt-new',
      'expiresIn': 900,
    };

class _RegisterAdapter implements HttpClientAdapter {
  final List<String> paths = [];
  Map<String, dynamic>? registerBody;

  ResponseBody _json(Object body, [int status = 200]) {
    return ResponseBody.fromString(
      jsonEncode(body),
      status,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    paths.add(options.path);
    final data = options.data;
    if (options.path == '/api/v1/auth/register') {
      registerBody = data is Map
          ? Map<String, dynamic>.from(data)
          : <String, dynamic>{};
      final email = registerBody?['email']?.toString() ?? '';
      return _json(
        {'user': _authUser(email), 'tokens': _authTokens()},
        201,
      );
    }
    if (options.path == '/api/v1/auth/login') {
      final email = data is Map ? data['email']?.toString() ?? '' : '';
      return _json({
        'user': _authUser(email),
        'mfaRequired': false,
        'tokens': _authTokens(),
      });
    }
    if (options.path == '/api/v1/profiles') {
      return _json({
        'data': [
          {
            'id': 'p-1',
            'displayName': 'New Viewer',
            'maturityRating': 'adult',
            'isKids': false,
            'preferredLocale': 'en',
          },
        ],
      });
    }
    if (options.path == '/api/v1/experience/bootstrap') {
      final pageSlug =
          options.queryParameters['pageSlug']?.toString() ?? 'home';
      return _json(bootstrapJson(pageSlug: pageSlug));
    }
    return _json({'data': []});
  }
}

class _CountingLoginSource implements DesktopLoginMediaSource {
  _CountingLoginSource(this.media);

  final List<DesktopLoginMedia> media;
  int calls = 0;

  @override
  Future<List<DesktopLoginMedia>> fetchLoginMedia() async {
    calls++;
    return media;
  }
}

DesktopLoginMedia _media({
  required String id,
  required String slug,
  required String title,
  String type = 'movie',
  List<String> tags = const [],
  String? backdropUrl,
  String? posterUrl,
}) {
  return DesktopLoginMedia(
    title: TitleSummaryDto(
      id: id,
      slug: slug,
      type: type,
      title: title,
      maturityRating: 'PG-13',
    ),
    tags: tags,
    backdropUrl: backdropUrl,
    posterUrl: posterUrl,
  );
}

Map<String, dynamic> _titlePayload({
  required String id,
  required String slug,
  required String title,
  String type = 'movie',
  String? parentTitleId,
  List<String> genres = const [],
  List<String> tags = const [],
  String? publishAt,
  String? backdropUrl,
  String? posterUrl,
  String? artworkUrl,
}) {
  return {
    'id': id,
    'slug': slug,
    'type': type,
    'title': title,
    'maturityRating': 'PG-13',
    if (parentTitleId != null) 'parentTitleId': parentTitleId,
    'genres': genres,
    'tags': tags,
    if (publishAt != null) 'publishAt': publishAt,
    if (artworkUrl != null) 'artworkUrl': artworkUrl,
    'metadata': {
      if (backdropUrl != null) 'backdropUrl': backdropUrl,
      if (posterUrl != null) 'posterUrl': posterUrl,
    },
  };
}

Future<void> _pumpLogin(
  WidgetTester tester, {
  required List<DesktopLoginMedia> media,
  Size size = const Size(1280, 720),
  TextScaler textScaler = TextScaler.noScaling,
  DesktopWindowBridge? windowBridge,
  DesktopLoginMediaSource? loginSource,
  HttpClientAdapter? adapter,
}) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);

  final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'))
    ..httpClientAdapter = adapter ?? _IdleAdapter();
  final client = TongdonDioClient(dio: dio);
  await tester.pumpWidget(
    MediaQuery(
      data: MediaQueryData(textScaler: textScaler),
      child: ProviderScope(
        overrides: [
          tongdonClientProvider.overrideWithValue(client),
          desktopCatalogSourceProvider
              .overrideWithValue(const StaticDesktopCatalogSource([])),
          desktopTitleExtrasSourceProvider
              .overrideWithValue(const StaticDesktopTitleExtrasSource()),
          desktopLoginMediaSourceProvider.overrideWithValue(
              loginSource ?? StaticDesktopLoginMediaSource(media)),
          if (windowBridge != null)
            desktopWindowBridgeProvider.overrideWithValue(windowBridge),
        ],
        child: const TongdonDesktopApp(),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

double _progressValue(WidgetTester tester) {
  final box = tester.widget<FractionallySizedBox>(find.descendant(
    of: find.byKey(const Key('desktop-login-trailer-progress')),
    matching: find.byType(FractionallySizedBox),
  ));
  return box.widthFactor ?? 0;
}

bool _isSelected(WidgetTester tester, String slug) {
  return find
      .descendant(
        of: find.byKey(ValueKey('desktop-login-card-$slug')),
        matching: find.byKey(const Key('desktop-login-trailer-progress')),
      )
      .evaluate()
      .isNotEmpty;
}

class _CatalogMediaAdapter implements HttpClientAdapter {
  _CatalogMediaAdapter({
    required this.catalogItems,
    this.bootstrapBody,
    this.fail = false,
  });

  final List<Map<String, dynamic>> catalogItems;
  final Map<String, dynamic>? bootstrapBody;
  final bool fail;
  final List<String> paths = [];
  final List<Map<String, dynamic>> queries = [];

  @override
  void close({bool force = false}) {}

  ResponseBody _json(Object body, [int status = 200]) {
    return ResponseBody.fromString(
      jsonEncode(body),
      status,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    paths.add(options.path);
    queries.add(Map<String, dynamic>.from(options.queryParameters));
    if (fail) return _json({'error': 'unavailable'}, 503);
    if (options.path == '/api/v1/catalog/titles') {
      return _json({
        'data': catalogItems,
        'pagination': {'total': catalogItems.length, 'page': 1, 'limit': 50},
      });
    }
    if (options.path == '/api/v1/experience/bootstrap') {
      return _json(bootstrapBody ??
          {
            'page': {'sections': [], 'rails': []}
          });
    }
    return _json({'data': []});
  }
}

void main() {
  group('Login media auto-loader', () {
    test(
        'ranks Admin tags/categories, featured and newest titles and folds trailers',
        () {
      final catalog = [
        _titlePayload(
          id: 'movie-a',
          slug: 'action-one',
          title: 'Action One',
          genres: ['Action'],
          publishAt: '2026-01-05T00:00:00Z',
        ),
        _titlePayload(
          id: 'movie-b',
          slug: 'new-release',
          title: 'New Release',
          tags: ['new releases'],
          publishAt: '2026-02-01T00:00:00Z',
          backdropUrl: 'https://cdn.example.com/backdrop-b.jpg',
          posterUrl: 'https://cdn.example.com/poster-b.jpg',
        ),
        _titlePayload(
          id: 'movie-c',
          slug: 'newest-drama',
          title: 'Newest Drama',
          genres: ['Comedy'],
          publishAt: '2026-12-01T00:00:00Z',
        ),
        _titlePayload(
          id: 'movie-d',
          slug: 'mid-year',
          title: 'Mid Year',
          publishAt: '2026-11-01T00:00:00Z',
        ),
        _titlePayload(
          id: 'trailer-a',
          slug: 'action-one-trailer',
          title: 'Action One Trailer',
          type: 'trailer',
          parentTitleId: 'movie-a',
          genres: ['Action'],
          publishAt: '2026-12-10T00:00:00Z',
        ),
        _titlePayload(
          id: 'orphan-trailer',
          slug: 'orphan-trailer',
          title: 'Orphan Trailer',
          type: 'trailer',
          artworkUrl: 'https://cdn.example.com/orphan.jpg',
        ),
        _titlePayload(
          id: 'live-1',
          slug: 'news-live',
          title: 'News Live',
          type: 'live_tv',
          genres: ['Action'],
        ),
        _titlePayload(
          id: 'ep-1',
          slug: 'show-s1-e1',
          title: 'Show S1 E1',
          type: 'episode',
          parentTitleId: 'movie-c',
          genres: ['Action'],
        ),
      ];
      final bootstrapPage = {
        'sections': [
          {
            'id': 'sec-slider',
            'type': 'main_card_slider',
            'title': 'Slider',
            'tags': ['New Releases'],
            'titleIds': ['movie-b'],
            'items': [],
          },
          {
            'id': 'sec-genres',
            'type': 'genre_tag_widget',
            'title': 'Categories',
            'genres': ['Action'],
            'titleIds': [],
            'items': [],
          },
          {
            'id': 'sec-items',
            'type': 'main_card_slider',
            'title': 'Section items',
            'titleIds': ['from-section'],
            'items': [
              _titlePayload(
                id: 'from-section',
                slug: 'section-only',
                title: 'Section Only',
                posterUrl: 'https://cdn.example.com/section.jpg',
              ),
            ],
          },
        ],
        'rails': [],
      };

      final result = buildLoginMedia(
        catalog: catalog,
        bootstrapPage: bootstrapPage,
      );

      expect(
        result.map((m) => m.title.id).toList(),
        [
          'movie-b',
          'movie-a',
          'from-section',
          'movie-c',
          'movie-d',
          'orphan-trailer',
        ],
      );
      final b = result.first;
      expect(b.matchedTags, ['New Releases']);
      expect(b.featured, isTrue);
      expect(b.backdropUrl, 'https://cdn.example.com/backdrop-b.jpg');
      expect(b.posterUrl, 'https://cdn.example.com/poster-b.jpg');
      expect(b.displayTags, ['New Releases']);
      final a = result[1];
      expect(a.matchedTags, ['Action']);
      expect(a.displayTags, ['Action']);
      // Trailer folded into parent; live/episode excluded; orphan kept.
      expect(result.any((m) => m.title.id == 'trailer-a'), isFalse);
      expect(result.any((m) => m.title.id == 'live-1'), isFalse);
      expect(result.any((m) => m.title.id == 'ep-1'), isFalse);
      final sectionOnly = result[2];
      expect(sectionOnly.featured, isTrue);
      expect(sectionOnly.backdropUrl, 'https://cdn.example.com/section.jpg');
    });

    test(
        'falls back to newest catalog titles without bootstrap and caps the list',
        () {
      final catalog = [
        for (var i = 0; i < 15; i++)
          _titlePayload(
            id: 'm-$i',
            slug: 'movie-$i',
            title: 'Movie $i',
            publishAt:
                '2026-${(i % 9 + 1).toString().padLeft(2, '0')}-01T00:00:00Z',
          ),
        _titlePayload(
          id: 'undated',
          slug: 'undated',
          title: 'Undated',
        ),
      ];

      final result = buildLoginMedia(catalog: catalog);

      expect(result, hasLength(DesktopLoginMedia.maxItems));
      expect(result.any((m) => m.title.id == 'undated'), isFalse);
      expect(result.first.publishAt, isNotNull);
      for (var i = 1; i < result.length; i++) {
        final prev = result[i - 1].publishAt!;
        final curr = result[i].publishAt!;
        expect(prev.isBefore(curr), isFalse);
      }
    });

    test('buildLoginMedia tolerates malformed payloads', () {
      final result = buildLoginMedia(
        catalog: [
          {'id': 'missing-slug', 'title': 'No slug'},
          {'id': 42, 'slug': 'x', 'title': 'Bad id'},
          _titlePayload(id: 'ok', slug: 'ok', title: 'OK'),
        ],
        bootstrapPage: {
          'sections': [
            {'id': 'bad', 'tags': 'not-a-list', 'titleIds': null, 'items': 7},
            'not-a-map',
          ],
          'rails': 'nope',
        },
      );
      expect(result.map((m) => m.title.id).toList(), ['ok']);
    });

    test(
        'HTTP source requests public catalog + desktop bootstrap and degrades on failure',
        () async {
      final adapter = _CatalogMediaAdapter(
        catalogItems: [
          _titlePayload(
            id: 'm-1',
            slug: 'orbit-zero',
            title: 'Orbit Zero',
            genres: ['Sci-Fi'],
          ),
        ],
        bootstrapBody: {
          'page': {
            'sections': [
              {
                'id': 'slider',
                'type': 'main_card_slider',
                'title': 'Slider',
                'tags': ['Sci-Fi'],
                'titleIds': ['m-1'],
                'items': [],
              },
            ],
            'rails': [],
          },
        },
      );
      final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'))
        ..httpClientAdapter = adapter;
      final source = DesktopHttpLoginMediaSource(dio: dio);

      final media = await source.fetchLoginMedia();

      expect(media, hasLength(1));
      expect(media.first.title.slug, 'orbit-zero');
      expect(media.first.matchedTags, ['Sci-Fi']);
      expect(adapter.paths, contains('/api/v1/catalog/titles'));
      expect(adapter.paths, contains('/api/v1/experience/bootstrap'));
      final bootstrapQuery = adapter
          .queries[adapter.paths.indexOf('/api/v1/experience/bootstrap')];
      expect(bootstrapQuery['platform'], 'desktop');
      expect(bootstrapQuery['pageSlug'], 'home');

      final failingDio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'))
        ..httpClientAdapter = _CatalogMediaAdapter(
          catalogItems: const [],
          fail: true,
        );
      final failed =
          await DesktopHttpLoginMediaSource(dio: failingDio).fetchLoginMedia();
      expect(failed, isEmpty);
    });
  });

  group('Login screen redesign', () {
    testWidgets(
        'auto-loads media at run, shows carousel and right pane, selects instantly and auto-advances one by one',
        (tester) async {
      final source = _CountingLoginSource([
        _media(
          id: 'm-1',
          slug: 'orbit-zero',
          title: 'Orbit Zero',
          tags: ['Action'],
        ),
        _media(
          id: 'm-2',
          slug: 'neon-harbor',
          title: 'Neon Harbor',
          type: 'series',
          tags: ['Drama'],
        ),
        _media(
          id: 'm-3',
          slug: 'lunar-drift',
          title: 'Lunar Drift',
          type: 'short',
        ),
      ]);
      await _pumpLogin(tester, media: const [], loginSource: source);

      // Loaded automatically when the app started, without any interaction.
      expect(source.calls, 1);
      expect(find.byKey(const Key('desktop-login-carousel')), findsOneWidget);
      expect(find.byKey(const ValueKey('desktop-login-card-orbit-zero')),
          findsOneWidget);
      expect(find.byKey(const ValueKey('desktop-login-card-neon-harbor')),
          findsOneWidget);
      expect(find.byKey(const ValueKey('desktop-login-card-lunar-drift')),
          findsOneWidget);
      expect(find.byKey(const Key('desktop-login-background')), findsOneWidget);

      // Full-window trailer background behind everything.
      expect(
        tester.getRect(find.byKey(const Key('desktop-login-background'))),
        const Rect.fromLTWH(0, 0, 1280, 720),
      );

      // Simple transparent pane on the right, like the detail page panel.
      final pane = tester.getRect(find.byKey(const Key('desktop-login-pane')));
      expect(pane.right, 1280);
      expect(pane.width, closeTo(384, 1));
      expect(pane.top, 0);
      final emailRect =
          tester.getRect(find.byKey(const Key('desktop-login-email')));
      expect(emailRect.left, greaterThan(pane.left));
      expect(emailRect.right, lessThanOrEqualTo(pane.right));

      // Carousel runs across the full width of the stage, inset by a small
      // start/end bleed so cards never touch the window edges.
      final carousel =
          tester.getRect(find.byKey(const Key('desktop-login-carousel')));
      expect(carousel.top, lessThan(120));
      expect(carousel.left, closeTo(32, 1));
      expect(carousel.right, closeTo(1280 - 32, 1));
      expect(carousel.right, greaterThan(pane.left));

      // First title is selected and playing its trailer.
      expect(_isSelected(tester, 'orbit-zero'), isTrue);
      expect(find.byKey(const Key('desktop-login-trailer-progress')),
          findsOneWidget);
      expect(find.text('ORBIT ZERO'), findsOneWidget);
      expect(find.text('TRAILER PREVIEW'), findsOneWidget);
      final startProgress = _progressValue(tester);
      await tester.pump(const Duration(seconds: 1));
      await tester.pump();
      expect(_progressValue(tester), greaterThan(startProgress + 0.1));

      // Selecting an unselected card switches the background and restarts
      // its trailer immediately.
      await tester
          .tap(find.byKey(const ValueKey('desktop-login-card-neon-harbor')));
      await tester.pumpAndSettle();
      expect(_isSelected(tester, 'orbit-zero'), isFalse);
      expect(_isSelected(tester, 'neon-harbor'), isTrue);
      expect(find.byKey(const ValueKey('desktop-login-stage-neon-harbor')),
          findsOneWidget);
      expect(find.text('NEON HARBOR'), findsOneWidget);
      expect(find.text('ORBIT ZERO'), findsNothing);
      final restarted = _progressValue(tester);
      expect(restarted, lessThan(0.25));

      // Idle: the unselected titles play one by one to the next card.
      await tester.pump(const Duration(seconds: 7));
      await tester.pump(const Duration(milliseconds: 600));
      await tester.pumpAndSettle();
      expect(_isSelected(tester, 'lunar-drift'), isTrue);
      expect(find.text('LUNAR DRIFT'), findsOneWidget);
      expect(tester.getRect(find.byKey(const Key('desktop-login-background'))),
          const Rect.fromLTWH(0, 0, 1280, 720));

      // Wraps around to the first card after the last one finishes.
      await tester.pump(const Duration(seconds: 7));
      await tester.pump(const Duration(milliseconds: 600));
      await tester.pumpAndSettle();
      expect(_isSelected(tester, 'orbit-zero'), isTrue);
      expect(find.text('ORBIT ZERO'), findsOneWidget);

      // Dispose the tree so the carousel timer is cancelled cleanly.
      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pump();
    });

    testWidgets('carousel keeps the selected card revealed while advancing',
        (tester) async {
      final media = [
        for (var i = 0; i < 8; i++)
          _media(id: 'm-$i', slug: 'title-$i', title: 'Title $i'),
      ];
      await _pumpLogin(tester, media: media);

      final carousel =
          tester.getRect(find.byKey(const Key('desktop-login-carousel')));
      // Card 3 starts fully visible inside the carousel viewport.
      final card3 = tester
          .getRect(find.byKey(const ValueKey('desktop-login-card-title-3')));
      expect(card3.left, greaterThanOrEqualTo(carousel.left));
      expect(card3.right, lessThanOrEqualTo(carousel.right));
      await tester
          .tap(find.byKey(const ValueKey('desktop-login-card-title-3')));
      await tester.pumpAndSettle();
      expect(_isSelected(tester, 'title-3'), isTrue);
      final cardAfter = tester
          .getRect(find.byKey(const ValueKey('desktop-login-card-title-3')));
      expect(cardAfter.left, greaterThanOrEqualTo(carousel.left - 1));
      expect(cardAfter.right, lessThanOrEqualTo(carousel.right + 1));

      // Auto-advance selects the next title and scrolls it into view.
      await tester.pump(const Duration(seconds: 7));
      await tester.pump(const Duration(milliseconds: 600));
      await tester.pumpAndSettle();
      expect(_isSelected(tester, 'title-4'), isTrue);
      final card4 = tester
          .getRect(find.byKey(const ValueKey('desktop-login-card-title-4')));
      final carousel2 =
          tester.getRect(find.byKey(const Key('desktop-login-carousel')));
      expect(card4.left, greaterThanOrEqualTo(carousel2.left - 1));
      expect(card4.right, lessThanOrEqualTo(carousel2.right + 1));

      // Advancing past the visible run scrolls by whole cards only, so the
      // leading card stays flush with the rail's start inset (no mid-card
      // slice at the left edge) while the selected card is fully revealed.
      for (var i = 5; i <= 7; i++) {
        await tester.pump(const Duration(seconds: 7));
        await tester.pump(const Duration(milliseconds: 600));
        await tester.pumpAndSettle();
        expect(_isSelected(tester, 'title-$i'), isTrue);
        final carousel3 =
            tester.getRect(find.byKey(const Key('desktop-login-carousel')));
        final selectedCard = tester.getRect(
            find.byKey(ValueKey('desktop-login-card-title-$i')));
        expect(selectedCard.left, greaterThanOrEqualTo(carousel3.left - 1));
        expect(selectedCard.right, lessThanOrEqualTo(carousel3.right + 1));
        final scrollController = tester
            .widget<SingleChildScrollView>(
                find.byKey(const Key('desktop-login-carousel')))
            .controller!;
        const pitch = 168 + 14;
        final pages = scrollController.offset / pitch;
        expect((pages - pages.round()).abs(), lessThan(0.01),
            reason: 'carousel rests on a whole-card boundary');
        final leadingIndex =
            (scrollController.offset / pitch).round();
        final leadingCard = tester.getRect(find.byKey(
            ValueKey('desktop-login-card-title-$leadingIndex')));
        expect(leadingCard.left, closeTo(carousel3.left, 1),
            reason: 'leading card is flush with the start inset');
      }

      // Dragging the rail by a partial card snaps it back to a card boundary.
      await tester.drag(
        find.byKey(const Key('desktop-login-carousel')),
        const Offset(70, 0),
      );
      await tester.pumpAndSettle();
      final scrollController = tester
          .widget<SingleChildScrollView>(
              find.byKey(const Key('desktop-login-carousel')))
          .controller!;
      const pitch = 168 + 14;
      final snappedPages = scrollController.offset / pitch;
      expect((snappedPages - snappedPages.round()).abs(), lessThan(0.01));

      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pump();
    });

    testWidgets(
        'compact and 1.5x text-scale login pane stays reachable with carousel hidden',
        (tester) async {
      await _pumpLogin(
        tester,
        media: [
          _media(id: 'm-1', slug: 'orbit-zero', title: 'Orbit Zero'),
        ],
        size: const Size(520, 480),
        textScaler: const TextScaler.linear(1.5),
      );
      expect(tester.takeException(), isNull);
      expect(find.byKey(const Key('desktop-login-carousel')), findsNothing);
      expect(find.byKey(const Key('desktop-login-pane')), findsOneWidget);
      expect(find.byKey(const Key('desktop-login-email')), findsOneWidget);
      expect(find.byKey(const Key('desktop-login-password')), findsOneWidget);
      expect(find.byKey(const Key('desktop-login-submit')).hitTestable(),
          findsOneWidget);
      final submitRect =
          tester.getRect(find.byKey(const Key('desktop-login-submit')));
      expect(submitRect.bottom, lessThanOrEqualTo(480));
      expect(submitRect.right, lessThanOrEqualTo(520));
      // Window controls still float in the top-right corner, borderless.
      final pill =
          tester.getRect(find.byKey(const Key('desktop-window-controls-pill')));
      expect(pill.top, lessThan(20));
      expect(pill.right, lessThanOrEqualTo(520));

      await tester.enterText(
          find.byKey(const Key('desktop-login-email')), 'viewer@example.com');
      expect(find.text('viewer@example.com'), findsOneWidget);

      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pump();
    });

    testWidgets(
        'detail-style pane switches between sign in and create account and registers then signs in',
        (tester) async {
      final adapter = _RegisterAdapter();
      await _pumpLogin(tester, media: const [], adapter: adapter);

      // The transparent pane shows text-only section labels; sign in is the
      // default active section and create account hides its fields.
      expect(find.byKey(const Key('desktop-login-tab-signin')), findsOneWidget);
      expect(
          find.byKey(const Key('desktop-login-tab-register')), findsOneWidget);
      expect(find.byKey(const Key('desktop-login-display-name')), findsNothing);
      expect(find.byKey(const Key('desktop-login-email')), findsOneWidget);
      expect(find.byKey(const Key('desktop-login-password')), findsOneWidget);
      expect(find.byKey(const Key('desktop-login-brand')), findsOneWidget);

      // Switch to the create-account section; the form expands beneath it.
      await tester.tap(find.byKey(const Key('desktop-login-tab-register')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('desktop-login-display-name')),
          findsOneWidget);
      expect(
          find.byKey(const Key('desktop-login-register-submit')), findsOneWidget);
      expect(find.byKey(const Key('desktop-login-submit')), findsNothing);

      // Missing fields surface an error without calling the network.
      await tester
          .tap(find.byKey(const Key('desktop-login-register-submit')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('desktop-login-register-error')),
          findsOneWidget);
      expect(adapter.registerBody, isNull);

      await tester.enterText(
          find.byKey(const Key('desktop-login-display-name')), 'New Viewer');
      await tester.enterText(
          find.byKey(const Key('desktop-login-email')), 'new@example.com');
      await tester.enterText(find.byKey(const Key('desktop-login-password')),
          'VeryStrongPassword!123');
      await tester.tap(find.byKey(const Key('desktop-login-register-submit')));
      await tester.pumpAndSettle();

      expect(adapter.registerBody, {
        'email': 'new@example.com',
        'password': 'VeryStrongPassword!123',
        'displayName': 'New Viewer',
      });
      expect(adapter.paths, contains('/api/v1/auth/register'));
      expect(adapter.paths, contains('/api/v1/auth/login'));
      // Registration signs the viewer in through the normal session flow.
      expect(find.byKey(const Key('desktop-header')), findsOneWidget);
    });

    testWidgets('live remote artwork takes precedence over bundled sample art',
        (tester) async {
      await _pumpLogin(
        tester,
        media: [
          _media(
            id: 'm-1',
            slug: 'orbit-zero',
            title: 'Orbit Zero',
            backdropUrl: 'https://cdn.example.com/orbit-backdrop.jpg',
          ),
        ],
      );
      expect(find.byKey(const Key('desktop-login-background-remote')),
          findsOneWidget);
      expect(find.byKey(const Key('desktop-login-background-asset')),
          findsNothing);

      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pump();

      await _pumpLogin(
        tester,
        media: [
          _media(
            id: 'm-2',
            slug: 'horizon-signal',
            title: 'Horizon Signal',
          ),
        ],
      );
      expect(find.byKey(const Key('desktop-login-background-remote')),
          findsNothing);
      expect(find.byKey(const Key('desktop-login-background-asset')),
          findsOneWidget);
      expect(find.byKey(const Key('desktop-login-email')), findsOneWidget);
      expect(find.byKey(const Key('desktop-login-submit')), findsOneWidget);

      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pump();
    });

    testWidgets('empty media list keeps the default backdrop and sign-in form',
        (tester) async {
      await _pumpLogin(tester, media: const []);
      expect(find.byKey(const Key('desktop-login-carousel')), findsNothing);
      expect(find.byKey(const Key('desktop-login-background')), findsOneWidget);
      expect(find.byKey(const Key('desktop-login-email')), findsOneWidget);
      expect(find.byKey(const Key('desktop-login-password')), findsOneWidget);
      expect(find.byKey(const Key('desktop-login-submit')).hitTestable(),
          findsOneWidget);
      // No carousel timer exists when there is no media.
      await tester.pump(const Duration(seconds: 8));
      expect(tester.takeException(), isNull);
    });
  });

  group('DesktopLoginView timer hygiene', () {
    testWidgets('disposing while playing leaves no timers behind',
        (tester) async {
      final bridge = _FakeWindowBridge();
      await _pumpLogin(
        tester,
        media: [
          _media(id: 'm-1', slug: 'orbit-zero', title: 'Orbit Zero'),
          _media(id: 'm-2', slug: 'neon-harbor', title: 'Neon Harbor'),
        ],
        windowBridge: bridge,
      );
      expect(_isSelected(tester, 'orbit-zero'), isTrue);
      // Close button still routes to the native bridge.
      await tester.tap(find.byKey(const Key('desktop-window-close')));
      await tester.pump();
      expect(bridge.closeCalls, 1);

      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pump();
      expect(tester.takeException(), isNull);
    });

    testWidgets(
        'sign-in email and password inputs do not swallow a, c, k, or space keys',
        (tester) async {
      final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'))
        ..httpClientAdapter = _IdleAdapter();
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            tongdonClientProvider.overrideWithValue(TongdonDioClient(dio: dio)),
            desktopCatalogSourceProvider
                .overrideWithValue(const StaticDesktopCatalogSource([])),
            desktopTitleExtrasSourceProvider
                .overrideWithValue(const StaticDesktopTitleExtrasSource()),
            desktopResumeStoreProvider
                .overrideWithValue(InMemoryDesktopResumeStore()),
            desktopWindowBridgeProvider.overrideWithValue(_FakeWindowBridge()),
          ],
          child: const TongdonDesktopApp(),
        ),
      );
      await tester.pumpAndSettle();

      await tester.tap(find.byKey(const Key('desktop-login-email')));
      await tester.pump();
      expect(await tester.sendKeyEvent(LogicalKeyboardKey.keyA), isFalse);
      expect(await tester.sendKeyEvent(LogicalKeyboardKey.keyC), isFalse);
      expect(await tester.sendKeyEvent(LogicalKeyboardKey.keyK), isFalse);

      await tester.tap(find.byKey(const Key('desktop-login-password')));
      await tester.pump();
      expect(await tester.sendKeyEvent(LogicalKeyboardKey.keyA), isFalse);
      expect(await tester.sendKeyEvent(LogicalKeyboardKey.keyC), isFalse);
      expect(await tester.sendKeyEvent(LogicalKeyboardKey.keyK), isFalse);
      expect(await tester.sendKeyEvent(LogicalKeyboardKey.space), isFalse);
    });
  });
}
