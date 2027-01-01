import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';
import 'dart:ui' show PointerDeviceKind;

import 'package:dio/dio.dart';
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_desktop/src/desktop_app.dart';
import 'package:tongdon_desktop/src/desktop_catalog.dart';
import 'package:tongdon_desktop/src/desktop_title_extras.dart';
import 'package:tongdon_desktop/src/desktop_chrome.dart';
import 'package:tongdon_desktop/src/desktop_experience.dart';
import 'package:tongdon_desktop/src/desktop_renderer.dart';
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

  /// Simulates Windows maximizing/restoring the window on its own.
  void emitNativeMaximized(bool value) {
    maximized = value;
    _maximizedChanges.add(value);
  }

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

class _ExperienceStubAdapter implements HttpClientAdapter {
  _ExperienceStubAdapter({
    required this.bootstrapBuilder,
    this.continueWatching = const [],
    this.liveTvSchedule,
    this.failLiveTvSchedule = false,
  });

  final Map<String, dynamic> Function(String pageSlug) bootstrapBuilder;
  final List<Map<String, dynamic>> continueWatching;
  final Map<String, dynamic>? liveTvSchedule;
  final bool failLiveTvSchedule;
  final List<String> bootstrapPlatforms = [];
  final List<String> bootstrapPageSlugs = [];
  int liveTvScheduleRequests = 0;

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
    switch (options.path) {
      case '/api/v1/auth/login':
        return _json({
          'user': {
            'id': 'u-1',
            'email': 'desk@tongdontv.local',
            'status': 'active'
          },
          'mfaRequired': false,
          'tokens': {
            'accessToken': 'at-desk',
            'refreshToken': 'rt-desk',
            'expiresIn': 900
          },
        });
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
        });
      case '/api/v1/experience/bootstrap':
        bootstrapPlatforms.add(
          options.queryParameters['platform']?.toString() ?? '',
        );
        final pageSlug =
            options.queryParameters['pageSlug']?.toString() ?? 'home';
        bootstrapPageSlugs.add(pageSlug);
        return _json(bootstrapBuilder(pageSlug));
      case '/api/v1/me/continue-watching':
        return _json({'data': continueWatching});
      case '/api/v1/live-tv/schedule':
        liveTvScheduleRequests++;
        if (failLiveTvSchedule) {
          return _json({
            'error': {
              'code': 'ERR_INTERNAL',
              'message': 'Schedule unavailable',
              'correlationId': '00000000-0000-4000-8000-000000000001',
            },
          }, 500);
        }
        return _json(liveTvSchedule ?? {'data': <dynamic>[]});
      default:
        return _json({'data': []});
    }
  }
}

Future<void> _pumpAndSignIn(
  WidgetTester tester,
  HttpClientAdapter adapter, {
  DesktopWindowBridge? windowBridge,
  List<TitleSummaryDto> catalog = const [],
}) async {
  final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'))
    ..httpClientAdapter = adapter;
  final client = TongdonDioClient(dio: dio);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        tongdonClientProvider.overrideWithValue(client),
        desktopCatalogSourceProvider
            .overrideWithValue(StaticDesktopCatalogSource(catalog)),
        desktopTitleExtrasSourceProvider
            .overrideWithValue(const StaticDesktopTitleExtrasSource()),
        if (windowBridge != null)
          desktopWindowBridgeProvider.overrideWithValue(windowBridge),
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

Map<String, dynamic> _liveTvScheduleJson(DateTime now) {
  String iso(DateTime value) => value.toUtc().toIso8601String();
  final start = iso(now.subtract(const Duration(minutes: 20)));
  final end = iso(now.add(const Duration(hours: 1)));
  return {
    'data': [
      {
        'id': 'ch-news',
        'slug': 'tongdon-news',
        'name': 'Tongdon News',
        'channelNumber': '2',
        'streamUrl': 'https://stream.example/news.m3u8',
        'category': 'News',
        'genres': ['News'],
        'artworkUrl': null,
        'programmes': [
          {
            'id': 'np-1',
            'title': 'Live Bulletin',
            'description': 'Breaking news',
            'episode': 'Bulletin 9',
            'start': start,
            'end': end,
            'isMovie': false,
          },
        ],
      },
      {
        'id': 'ch-cinema',
        'slug': 'tongdon-cinema',
        'name': 'Tongdon Cinema',
        'channelNumber': '3',
        'streamUrl': 'https://stream.example/cinema.m3u8',
        'category': 'Movies',
        'genres': ['Movies'],
        'artworkUrl': null,
        'programmes': [
          {
            'id': 'cp-1',
            'title': 'Harbour Film',
            'description': 'Feature film',
            'episode': null,
            'start': start,
            'end': end,
            'isMovie': true,
          },
        ],
      },
    ],
    'window': {'from': start, 'to': end},
  };
}

void main() {
  group('Desktop experience configuration', () {
    test('parses Admin targets including page prefixes and drama regions', () {
      expect(DesktopPageTarget.parse('/p/home').pageSlug, 'home');
      expect(DesktopPageTarget.parse('mix').pageSlug, 'home');
      final dramas = DesktopPageTarget.parse('/p/dramas?region=korean');
      expect(dramas.pageSlug, 'dramas');
      expect(dramas.region, 'korean');
      final shortForm = DesktopPageTarget.parse('dramas-korean');
      expect(shortForm.pageSlug, 'dramas');
      expect(shortForm.region, 'korean');
      final absolute =
          DesktopPageTarget.parse('https://tongdontv.local/p/movies?row=2');
      expect(absolute.pageSlug, 'movies');
      expect(absolute.query['row'], '2');
      expect(DesktopPageTarget.parse('').pageSlug, 'home');
    });

    test('filters, sorts and nests Admin navigation for desktop', () {
      final navigation = ExperienceNavigationDto.fromJson({
        'id': 'nav-1',
        'platform': 'desktop',
        'status': 'published',
        'version': 1,
        'publishedAt': null,
        'items': [
          navItemJson(
            id: 'nav-mobile',
            label: 'Mobile Only',
            targetPageSlug: '/p/mobile',
            sortOrder: 0,
            platforms: ['mobile'],
          ),
          navItemJson(
            id: 'nav-movies',
            label: 'Movies',
            targetPageSlug: '/p/movies',
            sortOrder: 2,
          ),
          navItemJson(
            id: 'nav-home',
            label: 'Home Mix',
            targetPageSlug: '/p/home',
            sortOrder: 1,
            platforms: ['all'],
          ),
          navItemJson(
            id: 'nav-inactive',
            label: 'Inactive Item',
            targetPageSlug: '/p/inactive',
            sortOrder: 3,
            isActive: false,
          ),
          navItemJson(
            id: 'nav-dramas',
            label: 'Dramas',
            targetPageSlug: '/p/dramas',
            sortOrder: 4,
          ),
          navItemJson(
            id: 'nav-dramas-jp',
            parentId: 'nav-dramas',
            label: 'Japanese (JP)',
            targetPageSlug: '/p/dramas?region=japanese',
            sortOrder: 1,
          ),
          navItemJson(
            id: 'nav-dramas-kr',
            parentId: 'nav-dramas',
            label: 'Korean (KR)',
            targetPageSlug: '/p/dramas?region=korean',
            sortOrder: 0,
          ),
        ],
      });

      final entries = buildDesktopNavigation(navigation);
      expect(entries.map((entry) => entry.label).toList(),
          ['Home Mix', 'Movies', 'Dramas']);
      expect(
        entries.last.children.map((entry) => entry.label).toList(),
        ['Korean (KR)', 'Japanese (JP)'],
      );

      final fallback = buildDesktopNavigation(null);
      expect(
        fallback.map((entry) => entry.label).toList(),
        containsAll([
          'Mix',
          'Movies',
          'TV Shows',
          'Videos',
          'Shorts',
          'Live TV',
          'Genres',
          'Dramas'
        ]),
      );
      final dramas = fallback.firstWhere((entry) => entry.label == 'Dramas');
      expect(dramas.hasChildren, isTrue);
      expect(
        dramas.children.any((child) => child.label == 'Korean (KR)'),
        isTrue,
      );
    });

    test('filters enabled header actions, sorts them and parses theme accent',
        () {
      final header = ExperienceHeaderConfigDto.fromJson(
        defaultHeaderJson(
          logoText: 'Admin Studio Logo',
          actions: [
            {
              'id': 'act-account',
              'kind': 'account',
              'label': 'Account',
              'href': '/account',
              'enabled': true,
              'sortOrder': 3,
            },
            {
              'id': 'act-disabled',
              'kind': 'search',
              'label': 'Hidden',
              'href': '/hidden',
              'enabled': false,
              'sortOrder': 4,
            },
            {
              'id': 'act-search',
              'kind': 'search',
              'label': 'Search',
              'href': '/search',
              'enabled': true,
              'sortOrder': 1,
            },
            {
              'id': 'act-playlist',
              'kind': 'playlist',
              'label': 'Playlist',
              'href': '/profiles',
              'enabled': true,
              'sortOrder': 0,
            },
          ],
        ),
      );
      final actions = desktopHeaderActions(header);
      expect(actions.map((action) => action.kind).toList(),
          ['playlist', 'search', 'account']);
      expect(
        desktopHeaderActions(null).map((action) => action.kind).toList(),
        ['search', 'library', 'playlist', 'account'],
      );

      final appearance = ExperienceAppearanceDto.fromJson(
        Map<String, dynamic>.from(
          bootstrapJson(accentColor: '#00AAFF')['appearance'] as Map,
        ),
      );
      expect(desktopAccentColor(appearance), const Color(0xFF00AAFF));
      expect(desktopAccentColor(null), TongdonDesignTokens.accent);
    });

    test('native templates classify genres and regional dramas separately', () {
      final catalog = [
        TitleSummaryDto.fromJson(
            titleJson(id: 'm-1', slug: 'movie-one', title: 'Movie One')),
        TitleSummaryDto.fromJson(
          titleJson(
              id: 's-1',
              slug: 'series-one',
              title: 'Series One',
              type: 'series'),
        ),
        TitleSummaryDto.fromJson(
          titleJson(
              id: 'v-1', slug: 'video-one', title: 'Video One', type: 'video'),
        ),
        TitleSummaryDto.fromJson(
          titleJson(
              id: 'sh-1', slug: 'short-one', title: 'Short One', type: 'short'),
        ),
      ];

      for (final slug in [
        'home',
        'movies',
        'tv-shows',
        'videos',
        'shorts',
        'live-tv',
        'genres',
        'dramas',
        'custom-page',
      ]) {
        final sections = buildDesktopFallbackSections(
          target: DesktopPageTarget(pageSlug: slug),
          catalog: catalog,
        );
        expect(sections, isNotEmpty,
            reason: 'template for $slug should render sections');
      }

      final mix = buildDesktopFallbackSections(
        target: DesktopPageTarget.home,
        catalog: catalog,
      );
      expect(
        mix.map((section) => section.title).toList(),
        containsAll([
          'Mix',
          'Continue Watching',
          'Top 10 Movies',
          'Upcoming',
          'Trending Now'
        ]),
      );
      expect(
        mix.firstWhere((section) => section.id == 'fallback-top-ten').items,
        isNotEmpty,
      );

      final movies = buildDesktopFallbackSections(
        target: DesktopPageTarget(pageSlug: 'movies'),
        catalog: catalog,
      );
      expect(movies.firstWhere((s) => s.id == 'fallback-movies-all').items,
          hasLength(1));

      final tv = buildDesktopFallbackSections(
        target: DesktopPageTarget(pageSlug: 'tv-shows'),
        catalog: catalog,
      );
      expect(tv.any((section) => section.type == 'tvshow_tab'), isTrue);
      expect(tv.any((section) => section.type == 'tvshow_season'), isTrue);

      final shorts = buildDesktopFallbackSections(
        target: DesktopPageTarget(pageSlug: 'shorts'),
        catalog: catalog,
      );
      expect(shorts.firstWhere((s) => s.id == 'fallback-shorts-all').items,
          hasLength(1));

      final genres = buildDesktopFallbackSections(
        target: DesktopPageTarget(pageSlug: 'genres'),
        catalog: catalog,
        selectedGenre: 'Sci-Fi',
      );
      final genreChips = genres.expand((section) => section.genres).toList();
      expect(genreChips, containsAll(['Action', 'Comedy', 'Sci-Fi']));
      expect(genreChips, isNot(contains('Korean (KR)')));
      expect(
        genres.any((section) => section.title == 'Selected Genre: Sci-Fi'),
        isTrue,
      );

      final dramas = buildDesktopFallbackSections(
        target: const DesktopPageTarget(
            pageSlug: 'dramas', query: {'region': 'korean'}),
        catalog: catalog,
      );
      final dramaChips = dramas.expand((section) => section.genres).toList();
      expect(dramaChips, contains('Korean (KR)'));
      expect(dramaChips, isNot(contains('Action')));
      expect(dramas.any((section) => section.title.contains('Korean')), isTrue);
      expect(desktopPageKindFor('dramas'), DesktopPageKind.dramas);
      expect(desktopPageKindFor('genres'), DesktopPageKind.genres);

      final liveTv = buildDesktopFallbackSections(
        target: DesktopPageTarget(pageSlug: 'live-tv'),
        catalog: catalog,
      );
      final liveCategories = liveTv
          .firstWhere((section) => section.id == 'fallback-live-categories')
          .genres;
      expect(liveCategories, desktopLiveTvCategories);
    });
  });

  testWidgets(
      'renders all 12 Admin-authored section types, theme banner, footer and window controls',
      (tester) async {
    tester.view.physicalSize = const Size(1400, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final bridge = _FakeWindowBridge();
    final adapter = _ExperienceStubAdapter(
      continueWatching: [
        {
          'title': titleJson(
              id: 't-cw', slug: 'continue-title', title: 'Continue Title'),
          'positionSeconds': 30,
          'durationSeconds': 120,
        },
      ],
      bootstrapBuilder: (pageSlug) => bootstrapJson(
        pageSlug: pageSlug,
        accentColor: '#00AAFF',
        bannerText: 'Admin Banner Announcement',
        sections: [
          {
            'id': 's-hero',
            'type': 'main_banner',
            'title': 'Hero Section',
            'headline': 'Featured Headline',
            'subheadline': 'Hero subheadline',
            'ctaLabel': 'Watch Hero',
            'ctaHref': '/p/movies',
            'items': [
              titleJson(id: 't-hero', slug: 'hero-title', title: 'Hero Title')
            ],
          },
          {
            'id': 's-main-slider',
            'type': 'main_card_slider',
            'title': 'Main Card Slider',
            'items': [
              titleJson(
                  id: 't-slider', slug: 'slider-title', title: 'Slider Title')
            ],
          },
          {
            'id': 's-vertical',
            'type': 'vertical_thumbnail_banner',
            'title': 'Vertical Thumbnails',
            'items': [
              titleJson(
                  id: 't-vertical',
                  slug: 'vertical-title',
                  title: 'Vertical Title')
            ],
          },
          {
            'id': 's-promo',
            'type': 'simple_banner',
            'title': 'Promo Title',
            'headline': 'Promo Headline',
            'subheadline': 'Promo subheadline',
            'ctaLabel': 'Promo CTA',
            'ctaHref': '/p/home',
            'items': [],
          },
          {
            'id': 's-rail',
            'type': 'collection_rail',
            'title': 'Collection Rail',
            'items': [
              titleJson(id: 't-rail', slug: 'rail-title', title: 'Rail Title')
            ],
          },
          {
            'id': 's-grid',
            'type': 'collection_grid',
            'title': 'Collection Grid',
            'items': [
              titleJson(id: 't-grid', slug: 'grid-title', title: 'Grid Title')
            ],
          },
          {
            'id': 's-top',
            'type': 'top_ten_slider',
            'title': 'Top 10 Movies',
            'showRankNumbers': true,
            'items': [
              titleJson(id: 't-top', slug: 'top-title', title: 'Top Title')
            ],
          },
          {
            'id': 's-genres',
            'type': 'genre_tag_widget',
            'title': 'Genre Tags',
            'genres': ['Action', 'Drama'],
            'items': [],
          },
          {
            'id': 's-persons',
            'type': 'persons_card_rail',
            'title': 'Cast & Crew',
            'persons': [
              {'name': 'Ada Lovelace', 'role': 'Director'},
            ],
            'items': [],
          },
          {
            'id': 's-season',
            'type': 'tvshow_season',
            'title': 'Season Episodes',
            'items': [
              titleJson(
                id: 't-ep',
                slug: 'episode-one',
                title: 'Episode One',
                type: 'episode',
              ),
            ],
          },
          {
            'id': 's-tabs',
            'type': 'tvshow_tab',
            'title': 'Series Tabs',
            'items': [
              titleJson(
                id: 't-tab1',
                slug: 'tab-episode-1',
                title: 'Tab Episode 1',
                type: 'episode',
              ),
              titleJson(
                id: 't-tab2',
                slug: 'tab-episode-2',
                title: 'Tab Episode 2',
                type: 'episode',
              ),
            ],
          },
          {
            'id': 's-continue',
            'type': 'continue_watching',
            'title': 'Continue Watching',
            'items': [],
          },
        ],
      ),
    );

    await _pumpAndSignIn(tester, adapter, windowBridge: bridge);
    expect(adapter.bootstrapPlatforms, isNotEmpty);
    expect(
        adapter.bootstrapPlatforms.every((platform) => platform == 'desktop'),
        isTrue);

    // Theme announcement banner is dismissible.
    expect(find.text('Admin Banner Announcement'), findsOneWidget);
    await tester.tap(find.byKey(const Key('desktop-theme-banner-dismiss')));
    await tester.pumpAndSettle();
    expect(find.text('Admin Banner Announcement'), findsNothing);

    // Hero and promo banners. The hero showcases the bound title, not the
    // section's static headline.
    expect(find.byKey(const ValueKey('desktop-hero-s-hero')), findsOneWidget);
    expect(find.text('Hero Title'), findsWidgets);
    expect(find.text('Featured Headline'), findsNothing);
    expect(find.byKey(const ValueKey('desktop-cta-s-hero')), findsOneWidget);
    expect(find.byKey(const ValueKey('desktop-promo-s-promo')), findsOneWidget);
    expect(find.text('Promo Headline'), findsOneWidget);

    // Centered section titles without container chrome.
    for (final title in [
      'Main Card Slider',
      'Vertical Thumbnails',
      'Collection Rail',
      'Collection Grid',
      'Top 10 Movies',
      'Genre Tags',
      'Cast & Crew',
      'Season Episodes',
      'Series Tabs',
      'Continue Watching',
    ]) {
      final text = tester.widget<Text>(find.text(title));
      expect(text.textAlign, TextAlign.center,
          reason: '$title should be centered');
    }

    // Cards, ranked card, genre chips, persons, episodes, tabs and continue-watching.
    expect(find.byKey(const ValueKey('desktop-card-s-rail-t-rail')),
        findsOneWidget);
    expect(find.byKey(const ValueKey('desktop-card-s-grid-t-grid')),
        findsOneWidget);
    expect(find.byKey(const ValueKey('desktop-card-s-main-slider-t-slider')),
        findsOneWidget);
    expect(find.byKey(const ValueKey('desktop-vertical-banner-s-vertical')),
        findsOneWidget);
    expect(
        find.byKey(
            const ValueKey('desktop-vertical-thumb-s-vertical-t-vertical')),
        findsOneWidget);
    expect(
        find.byKey(const ValueKey('desktop-rank-s-top-t-top')), findsOneWidget);
    expect(
        find.byKey(const ValueKey('desktop-chip-s-genres-0')), findsOneWidget);
    expect(find.text('Ada Lovelace'), findsOneWidget);
    expect(find.byKey(const ValueKey('desktop-episode-s-season-t-ep')),
        findsOneWidget);
    expect(find.byKey(const ValueKey('desktop-tab-s-tabs-0')), findsOneWidget);
    expect(find.byKey(const ValueKey('desktop-card-s-continue-t-cw')),
        findsOneWidget);
    expect(find.text('30s / 120s'), findsOneWidget);

    // Media sections keep a start/end bleed: the horizontal rail viewport is
    // inset from both window edges so sliding cards never touch them.
    final railScroll = tester
        .getRect(find.byKey(const ValueKey('desktop-rail-scroll-s-rail')));
    expect(railScroll.left, closeTo(32, 1));
    expect(railScroll.right, closeTo(1400 - 32, 1));
    final railTitle = tester
        .getRect(find.byKey(const ValueKey('desktop-section-title-s-rail')));
    expect(railTitle.left, closeTo(32, 1));
    expect(railTitle.right, closeTo(1400 - 32, 1));

    // Footer from Admin appearance.
    expect(find.byKey(const Key('desktop-footer')), findsOneWidget);
    expect(find.text('Multi-screen OTT streaming platform.'), findsOneWidget);

    // Window controls route to the native bridge.
    await tester.tap(find.byKey(const Key('desktop-window-minimize')));
    await tester.pumpAndSettle();
    expect(bridge.minimizeCalls, 1);

    await tester.tap(find.byKey(const Key('desktop-window-maximize')));
    await tester.pumpAndSettle();
    expect(bridge.toggleMaximizeCalls, 1);
    expect(find.byTooltip('Restore'), findsOneWidget);

    // Native maximize/restore changes (Win+Up, snap, double-click caption)
    // keep the shell controls in sync.
    bridge.emitNativeMaximized(false);
    await tester.pumpAndSettle();
    expect(find.byTooltip('Maximize'), findsOneWidget);
    bridge.emitNativeMaximized(true);
    await tester.pumpAndSettle();
    expect(find.byTooltip('Restore'), findsOneWidget);

    // Shell frame is square (no rounded corners on the Windows shell).
    final shellFrame =
        tester.widget<Container>(find.byKey(const Key('desktop-shell-frame')));
    expect(shellFrame.decoration, isNull);

    // Dragging the header starts a native window drag.
    final headerTopLeft =
        tester.getTopLeft(find.byKey(const Key('desktop-header')));
    final drag = await tester.startGesture(headerTopLeft + const Offset(4, 30));
    await drag.moveBy(const Offset(40, 0));
    await tester.pump();
    await drag.up();
    await tester.pumpAndSettle();
    expect(bridge.dragCalls, 1);

    await tester.tap(find.byKey(const Key('desktop-window-close')));
    await tester.pumpAndSettle();
    expect(bridge.closeCalls, 1);
  });

  testWidgets(
      'sign-in screen shows floating window controls that route to the native bridge',
      (tester) async {
    tester.view.physicalSize = const Size(1280, 720);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final bridge = _FakeWindowBridge();
    final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'))
      ..httpClientAdapter = _ExperienceStubAdapter(
        bootstrapBuilder: (pageSlug) => bootstrapJson(pageSlug: pageSlug),
      );
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          tongdonClientProvider.overrideWithValue(TongdonDioClient(dio: dio)),
          desktopCatalogSourceProvider
              .overrideWithValue(const StaticDesktopCatalogSource([])),
          desktopTitleExtrasSourceProvider
              .overrideWithValue(const StaticDesktopTitleExtrasSource()),
          desktopWindowBridgeProvider.overrideWithValue(bridge),
        ],
        child: const TongdonDesktopApp(),
      ),
    );
    await tester.pumpAndSettle();

    // Still on the sign-in screen (no header capsule present there).
    expect(find.byKey(const Key('desktop-login-email')), findsOneWidget);
    expect(find.byKey(const Key('desktop-header')), findsNothing);

    // Floating controls pill sits in the top-right corner of the window with
    // the same height as the header capsules.
    final pill =
        tester.getRect(find.byKey(const Key('desktop-window-controls-pill')));
    expect(pill.top, lessThan(20));
    expect(pill.right, lessThanOrEqualTo(1280));
    expect(pill.right, greaterThan(1280 - 40));
    expect(pill.height, 48);
    // Borderless and background-free: only the control buttons are visible on
    // the sign-in screen (no capsule fill, outline or shadow).
    final pillContainer = tester.widget<Container>(find
        .descendant(
          of: find.byKey(const Key('desktop-window-controls-pill')),
          matching: find.byType(Container),
        )
        .first);
    expect(pillContainer.decoration, isNull);
    expect(find.byKey(const Key('desktop-window-minimize')), findsOneWidget);
    expect(find.byKey(const Key('desktop-window-maximize')), findsOneWidget);
    expect(find.byKey(const Key('desktop-window-close')), findsOneWidget);

    // Buttons route to the native window bridge and track maximized state.
    await tester.tap(find.byKey(const Key('desktop-window-minimize')));
    await tester.pumpAndSettle();
    expect(bridge.minimizeCalls, 1);

    await tester.tap(find.byKey(const Key('desktop-window-maximize')));
    await tester.pumpAndSettle();
    expect(bridge.toggleMaximizeCalls, 1);
    expect(find.byTooltip('Restore'), findsOneWidget);

    bridge.emitNativeMaximized(false);
    await tester.pumpAndSettle();
    expect(find.byTooltip('Maximize'), findsOneWidget);

    // Dragging the top bar moves the frameless window.
    final bar = await tester.startGesture(const Offset(120, 24));
    await bar.moveBy(const Offset(40, 0));
    await tester.pump();
    await bar.up();
    await tester.pumpAndSettle();
    expect(bridge.dragCalls, 1);

    await tester.tap(find.byKey(const Key('desktop-window-close')));
    await tester.pumpAndSettle();
    expect(bridge.closeCalls, 1);

    // The login form beneath the floating bar is still usable.
    await tester.enterText(
      find.byKey(const Key('desktop-login-email')),
      'desk@tongdontv.local',
    );
    expect(find.text('desk@tongdontv.local'), findsOneWidget);
  });

  testWidgets(
      'header renders Admin logo, filtered navigation with nested dramas and header actions',
      (tester) async {
    tester.view.physicalSize = const Size(1400, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final bridge = _FakeWindowBridge();
    final catalog = [
      TitleSummaryDto.fromJson(
          titleJson(id: 'cat-1', slug: 'cat-movie', title: 'Catalog Movie')),
      TitleSummaryDto.fromJson(titleJson(
          id: 'cat-2',
          slug: 'cat-series',
          title: 'Catalog Series',
          type: 'series')),
    ];
    final adapter = _ExperienceStubAdapter(
      bootstrapBuilder: (pageSlug) => bootstrapJson(
        pageSlug: pageSlug,
        published: false,
        navItems: [
          navItemJson(
            id: 'nav-mobile',
            label: 'Mobile Only',
            targetPageSlug: '/p/mobile',
            sortOrder: 0,
            platforms: ['mobile'],
          ),
          navItemJson(
            id: 'nav-movies',
            label: 'Movies',
            targetPageSlug: '/p/movies',
            sortOrder: 2,
          ),
          navItemJson(
            id: 'nav-home',
            label: 'Home Mix',
            targetPageSlug: '/p/home',
            sortOrder: 1,
            platforms: ['all'],
          ),
          navItemJson(
            id: 'nav-inactive',
            label: 'Inactive Item',
            targetPageSlug: '/p/inactive',
            sortOrder: 3,
            isActive: false,
          ),
          navItemJson(
            id: 'nav-dramas',
            label: 'Dramas',
            targetPageSlug: '/p/dramas',
            sortOrder: 4,
          ),
          navItemJson(
            id: 'nav-dramas-kr',
            parentId: 'nav-dramas',
            label: 'Korean (KR)',
            targetPageSlug: '/p/dramas?region=korean',
            sortOrder: 0,
          ),
          navItemJson(
            id: 'nav-dramas-jp',
            parentId: 'nav-dramas',
            label: 'Japanese (JP)',
            targetPageSlug: '/p/dramas?region=japanese',
            sortOrder: 1,
          ),
        ],
        header: defaultHeaderJson(
          logoText: 'Admin Studio Logo',
          actions: [
            {
              'id': 'act-account',
              'kind': 'account',
              'label': 'My Account',
              'href': '/account',
              'enabled': true,
              'sortOrder': 3,
            },
            {
              'id': 'act-disabled',
              'kind': 'search',
              'label': 'Hidden Action',
              'href': '/hidden',
              'enabled': false,
              'sortOrder': 4,
            },
            {
              'id': 'act-search',
              'kind': 'search',
              'label': 'Find Titles',
              'href': '/search',
              'enabled': true,
              'sortOrder': 1,
            },
            {
              'id': 'act-library',
              'kind': 'library',
              'label': 'My Library',
              'href': '/browse',
              'enabled': true,
              'sortOrder': 2,
            },
            {
              'id': 'act-playlist',
              'kind': 'playlist',
              'label': 'My Playlist',
              'href': '/profiles',
              'enabled': true,
              'sortOrder': 0,
            },
          ],
        ),
      ),
    );

    await _pumpAndSignIn(tester, adapter,
        windowBridge: bridge, catalog: catalog);
    expect(
        adapter.bootstrapPlatforms.every((platform) => platform == 'desktop'),
        isTrue);

    // Logo from Admin header data.
    expect(
      find.descendant(
        of: find.byKey(const Key('desktop-header-logo')),
        matching: find.text('Admin Studio Logo'),
      ),
      findsOneWidget,
    );

    // Header is three independent fully rounded capsules, about 20% shorter.
    final logoPill =
        tester.getRect(find.byKey(const Key('desktop-header-logo-pill')));
    final navPill =
        tester.getRect(find.byKey(const Key('desktop-header-nav-pill')));
    final actionsPill =
        tester.getRect(find.byKey(const Key('desktop-header-actions-pill')));
    expect(logoPill.right < navPill.left, isTrue);
    expect(navPill.right < actionsPill.left, isTrue);
    // All three capsules share the same height.
    expect(logoPill.height, navPill.height);
    expect(navPill.height, actionsPill.height);
    expect(logoPill.height, 48);
    for (final key in const [
      Key('desktop-header-logo-pill'),
      Key('desktop-header-nav-pill'),
      Key('desktop-header-actions-pill'),
    ]) {
      final decoration = tester
          .widget<Container>(find
              .descendant(
                of: find.byKey(key),
                matching: find.byType(Container),
              )
              .first)
          .decoration as BoxDecoration;
      expect(decoration.borderRadius, BorderRadius.circular(999));
      // Header capsule backgrounds are 90% transparent so page artwork shows
      // through behind the floating header.
      expect(decoration.color!.a, closeTo(0.10, 0.01));
    }
    // The items inside the capsules (logo, navigation labels) stay opaque.
    final logoLabel = tester.widget<Text>(
      find.descendant(
        of: find.byKey(const Key('desktop-header-logo')),
        matching: find.text('Admin Studio Logo'),
      ),
    );
    expect(logoLabel.style!.color!.a, 1.0);
    final navLabel = tester.widget<Text>(
      find.descendant(
        of: find.byKey(const ValueKey('desktop-nav-item-nav-home')),
        matching: find.text('Home Mix'),
      ),
    );
    expect(navLabel.style!.color!.a, greaterThanOrEqualTo(0.9));
    expect(
      tester.getSize(find.byKey(const Key('desktop-header'))).height,
      lessThan(60),
    );

    // No full-width header bar: the leading hero fills the screen behind the
    // floating header capsules (full viewport height and width).
    final heroRect = tester
        .getRect(find.byKey(const ValueKey('desktop-hero-fallback-mix-hero')));
    expect(heroRect.top, 0);
    expect(heroRect.width, 1400);
    expect(heroRect.height, 900);
    expect(logoPill.top, lessThan(heroRect.bottom));

    // Navigation filtering, sorting and nesting: active item shows icon +
    // label in a rounded box; inactive items are icon-only with tooltips.
    expect(find.text('Home Mix'), findsOneWidget);
    expect(find.text('Movies'), findsNothing);
    expect(find.text('Dramas'), findsNothing);
    expect(find.byTooltip('Movies'), findsOneWidget);
    expect(find.byTooltip('Dramas'), findsOneWidget);
    expect(find.text('Mobile Only'), findsNothing);
    expect(find.byTooltip('Mobile Only'), findsNothing);
    expect(find.text('Inactive Item'), findsNothing);
    expect(find.byTooltip('Inactive Item'), findsNothing);
    final homeDecoration = (tester
        .widget<Container>(find
            .descendant(
              of: find.byKey(const ValueKey('desktop-nav-item-nav-home')),
              matching: find.byType(Container),
            )
            .first)
        .decoration as BoxDecoration);
    expect(homeDecoration.borderRadius, BorderRadius.circular(999));
    expect(homeDecoration.color, isNot(Colors.transparent));

    // Hovering an inactive icon reveals a rounded box around it.
    final navMouse = await tester.createGesture(kind: PointerDeviceKind.mouse);
    await navMouse.addPointer(location: Offset.zero);
    addTearDown(navMouse.removePointer);
    await navMouse.moveTo(tester
        .getCenter(find.byKey(const ValueKey('desktop-nav-item-nav-movies'))));
    await tester.pump();
    final hoveredDecoration = (tester
        .widget<Container>(find
            .descendant(
              of: find.byKey(const ValueKey('desktop-nav-item-nav-movies')),
              matching: find.byType(Container),
            )
            .first)
        .decoration as BoxDecoration);
    expect(hoveredDecoration.shape, BoxShape.circle);
    expect(hoveredDecoration.color, isNot(Colors.transparent));
    await navMouse.moveTo(Offset.zero);
    await tester.pump();

    final homeX = tester
        .getTopLeft(find.byKey(const ValueKey('desktop-nav-item-nav-home')))
        .dx;
    final moviesX = tester
        .getTopLeft(find.byKey(const ValueKey('desktop-nav-item-nav-movies')))
        .dx;
    final dramasX = tester
        .getTopLeft(find.byKey(const ValueKey('desktop-nav-item-nav-dramas')))
        .dx;
    expect(homeX < moviesX && moviesX < dramasX, isTrue);

    // Fallback Mix template is rendered before any Admin page exists and is
    // populated from the published catalog.
    expect(find.text('Top 10 Movies'), findsOneWidget);
    expect(find.text('Upcoming'), findsOneWidget);
    expect(find.text('Continue Watching'), findsOneWidget);
    expect(find.text('Catalog Movie'), findsWidgets);
    expect(find.text('Catalog Series'), findsWidgets);

    // Header actions are enabled-filtered and sorted; disabled action is hidden.
    expect(find.byTooltip('Hidden Action'), findsNothing);
    final playlistX = tester.getTopLeft(find.byTooltip('My Playlist')).dx;
    final searchX = tester.getTopLeft(find.byTooltip('Find Titles')).dx;
    final libraryX = tester.getTopLeft(find.byTooltip('My Library')).dx;
    final accountX = tester.getTopLeft(find.byTooltip('My Account')).dx;
    expect(playlistX < searchX && searchX < libraryX && libraryX < accountX,
        isTrue);

    // Nested drama region opens a Mega Menu for the selected region.
    await tester.tap(find.byKey(const ValueKey('desktop-nav-item-nav-dramas')));
    await tester.pumpAndSettle();
    final megaMenu = tester.widget<Container>(
        find.byKey(const ValueKey('desktop-mega-menu-nav-dramas')));
    final megaDecoration = megaMenu.decoration as BoxDecoration;
    expect(megaDecoration.gradient, isNotNull);
    expect(megaDecoration.borderRadius, BorderRadius.circular(20));
    expect(find.text('Korean (KR)'), findsOneWidget);
    expect(find.text('Japanese (JP)'), findsOneWidget);
    expect(
      tester
          .getTopLeft(
              find.byKey(const ValueKey('desktop-nav-child-nav-dramas-kr')))
          .dy,
      tester
          .getTopLeft(
              find.byKey(const ValueKey('desktop-nav-child-nav-dramas-jp')))
          .dy,
    );

    // The Dramas mega menu is centred on the whole screen (not under its nav
    // item) and sits below the navigation item.
    final dramasNavRect = tester
        .getRect(find.byKey(const ValueKey('desktop-nav-item-nav-dramas')));
    final dramasMenuRect = tester
        .getRect(find.byKey(const ValueKey('desktop-mega-menu-nav-dramas')));
    final screenWidth = tester.getSize(find.byType(MaterialApp)).width;
    expect(
      (dramasMenuRect.center.dx - screenWidth / 2).abs(),
      lessThan(1.0),
    );
    // The navigation capsule is centred on the whole screen as well, so the
    // menu and the header share the same centre line.
    final navPillRect =
        tester.getRect(find.byKey(const Key('desktop-header-nav-pill')));
    expect(
      (navPillRect.center.dx - screenWidth / 2).abs(),
      lessThan(1.0),
      reason: 'navigation capsule should be screen-centred',
    );
    expect(
      (dramasMenuRect.center.dx - navPillRect.center.dx).abs(),
      lessThan(1.0),
      reason: 'mega menu centre should match the navigation capsule centre',
    );
    expect(
      (dramasMenuRect.center.dx - dramasNavRect.center.dx).abs(),
      greaterThan(1.0),
      reason: 'mega menu is screen-centred rather than under its nav item',
    );
    expect(dramasMenuRect.top, greaterThan(dramasNavRect.bottom));
    expect(dramasMenuRect.left, greaterThan(0));
    expect(dramasMenuRect.right, lessThan(screenWidth));

    // Cards stretch across the full panel width with even gaps.
    final krRect = tester
        .getRect(find.byKey(const ValueKey('desktop-nav-child-nav-dramas-kr')));
    final jpRect = tester
        .getRect(find.byKey(const ValueKey('desktop-nav-child-nav-dramas-jp')));
    // 1px panel border + 16px panel padding on each side.
    expect((krRect.left - dramasMenuRect.left - 17).abs(), lessThan(0.5));
    expect((dramasMenuRect.right - jpRect.right - 17).abs(), lessThan(0.5));
    expect((jpRect.left - krRect.right - 12).abs(), lessThan(0.5));
    expect(krRect.width, closeTo(jpRect.width, 0.01));
    await tester
        .tap(find.byKey(const ValueKey('desktop-nav-child-nav-dramas-kr')));
    await tester.pumpAndSettle();
    expect(adapter.bootstrapPageSlugs.last, 'dramas');
    expect(find.text('Drama Regions'), findsOneWidget);
    expect(find.textContaining('Korean Dramas'), findsWidgets);
    expect(find.byKey(const ValueKey('desktop-chip-fallback-dramas-regions-0')),
        findsOneWidget);

    // Search action opens search; library action requests the Admin browse page.
    await tester.tap(find.byKey(const ValueKey('desktop-action-search')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('desktop-search-input')), findsOneWidget);
    await tester.tap(find.byKey(const Key('desktop-nav-browse')));
    await tester.pumpAndSettle();
    expect(adapter.bootstrapPageSlugs.last, 'browse');
  });

  testWidgets(
      'card slider title bars show See More at the end and open every section title',
      (tester) async {
    tester.view.physicalSize = const Size(1200, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final selected = <String>[];
    final rail = ExperienceSectionDto.fromJson({
      'id': 's-movies',
      'type': 'collection_rail',
      'title': 'Movie Card Slider',
      'maxItems': 2,
      'items': [
        titleJson(id: 't-1', slug: 'rail-one', title: 'Rail One'),
        titleJson(id: 't-2', slug: 'rail-two', title: 'Rail Two'),
        titleJson(id: 't-3', slug: 'rail-three', title: 'Rail Three'),
        titleJson(id: 't-4', slug: 'rail-four', title: 'Rail Four'),
      ],
    });
    final topTen = ExperienceSectionDto.fromJson({
      'id': 's-top',
      'type': 'top_ten_slider',
      'title': 'Top 10 Slider',
      'showRankNumbers': true,
      'items': [
        titleJson(id: 't-5', slug: 'top-one', title: 'Top One'),
        titleJson(id: 't-6', slug: 'top-two', title: 'Top Two'),
      ],
    });
    final grid = ExperienceSectionDto.fromJson({
      'id': 's-grid',
      'type': 'collection_grid',
      'title': 'Movie Grid',
      'items': [titleJson(id: 't-7', slug: 'grid-one', title: 'Grid One')],
    });

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(
            child: DesktopExperienceRenderer(
              sections: [rail, topTen, grid],
              onTitleSelected: (item) => selected.add(item.slug),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    // See More is a text button at the end (right edge) of the title bar for
    // card sliders only.
    for (final section in [rail, topTen]) {
      final seeMore = find
          .byKey(ValueKey('desktop-section-see-more-${section.id}'));
      expect(seeMore, findsOneWidget);
      final seeMoreRect = tester.getRect(seeMore);
      final titleRect = tester.getRect(
          find.byKey(ValueKey('desktop-section-title-${section.id}')));
      expect(seeMoreRect.right, closeTo(titleRect.right, 1));
      expect((seeMoreRect.center.dy - titleRect.center.dy).abs(),
          lessThan(14));
    }
    expect(
        find.byKey(const ValueKey('desktop-section-see-more-s-grid')),
        findsNothing);

    // The rail itself stays capped at maxItems; See More reveals the rest.
    expect(find.byKey(const ValueKey('desktop-card-s-movies-t-1')),
        findsOneWidget);
    expect(find.byKey(const ValueKey('desktop-card-s-movies-t-3')),
        findsNothing);

    await tester
        .tap(find.byKey(const ValueKey('desktop-section-see-more-s-movies')));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('desktop-see-more-s-movies')),
        findsOneWidget);
    expect(
      tester
          .widget<Text>(find.byKey(const ValueKey('desktop-see-more-title-s-movies')))
          .data,
      'Movie Card Slider',
    );
    for (var i = 1; i <= 4; i++) {
      expect(
          find.byKey(ValueKey('desktop-card-s-movies-see-more-t-$i')),
          findsOneWidget);
    }

    // Choosing a card closes the listing and opens that title.
    await tester
        .tap(find.byKey(const ValueKey('desktop-card-s-movies-see-more-t-3')));
    await tester.pumpAndSettle();
    expect(selected, ['rail-three']);
    expect(find.byKey(const ValueKey('desktop-see-more-s-movies')),
        findsNothing);

    // Ranked sliders keep their rank numbers in the full listing.
    await tester
        .ensureVisible(find.byKey(const ValueKey('desktop-section-see-more-s-top')));
    await tester.tap(find.byKey(const ValueKey('desktop-section-see-more-s-top')));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('desktop-see-more-s-top')), findsOneWidget);
    expect(find.byKey(const ValueKey('desktop-rank-s-top-see-more-t-5')),
        findsOneWidget);
    expect(find.byKey(const ValueKey('desktop-rank-s-top-see-more-t-6')),
        findsOneWidget);
    await tester
        .tap(find.byKey(const ValueKey('desktop-see-more-close-s-top')));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('desktop-see-more-s-top')), findsNothing);
  });

  testWidgets(
      'desktop title cards hover-zoom and push neighbouring cards in a rail',
      (tester) async {
    final section = ExperienceSectionDto.fromJson({
      'id': 'rail-hover',
      'type': 'collection_rail',
      'title': 'Hover Rail',
      'items': [
        titleJson(id: 't-1', slug: 'hover-one', title: 'Hover One'),
        titleJson(id: 't-2', slug: 'hover-two', title: 'Hover Two'),
        titleJson(id: 't-3', slug: 'hover-three', title: 'Hover Three'),
      ],
    });

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SizedBox(
            width: 1000,
            height: 700,
            child: DesktopExperienceRenderer(
              sections: [section],
              onTitleSelected: (_) {},
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    final gesture = await tester.createGesture(kind: PointerDeviceKind.mouse);
    await gesture.addPointer(location: Offset.zero);
    addTearDown(gesture.removePointer);

    final secondCard =
        find.byKey(const ValueKey('desktop-card-rail-hover-t-2'));
    final center = tester.getCenter(secondCard);
    await gesture.moveTo(center);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 250));

    final zoom = tester.widget<AnimatedScale>(
      find.byKey(const ValueKey('desktop-zoom-rail-hover-t-2')),
    );
    expect(zoom.scale, closeTo(1.06, 0.001));

    final actions = tester.widget<AnimatedOpacity>(
      find.byKey(const ValueKey('desktop-card-actions-rail-hover-t-2')),
    );
    expect(actions.opacity, 1.0);
    expect(find.byKey(const ValueKey('desktop-card-play-rail-hover-t-2')),
        findsOneWidget);
    expect(find.byKey(const ValueKey('desktop-card-add-rail-hover-t-2')),
        findsOneWidget);

    final leftTransform = tester.widget<Transform>(
      find
          .descendant(
            of: find.byKey(const ValueKey('desktop-rail-slot-rail-hover-0')),
            matching: find.byType(Transform),
          )
          .first,
    );
    final rightTransform = tester.widget<Transform>(
      find
          .descendant(
            of: find.byKey(const ValueKey('desktop-rail-slot-rail-hover-2')),
            matching: find.byType(Transform),
          )
          .first,
    );
    expect(leftTransform.transform.getTranslation().x, closeTo(-9, 0.001));
    expect(rightTransform.transform.getTranslation().x, closeTo(9, 0.001));

    // Leaving the card restores the base scale and neighbour positions.
    await gesture.moveTo(const Offset(2, 2));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 250));
    final resetZoom = tester.widget<AnimatedScale>(
      find.byKey(const ValueKey('desktop-zoom-rail-hover-t-2')),
    );
    expect(resetZoom.scale, 1.0);
    final resetTransform = tester.widget<Transform>(
      find
          .descendant(
            of: find.byKey(const ValueKey('desktop-rail-slot-rail-hover-0')),
            matching: find.byType(Transform),
          )
          .first,
    );
    expect(resetTransform.transform.getTranslation().x, 0);
  });

  testWidgets(
      'Admin-published page layout renders verbatim; native templates only when unpublished',
      (tester) async {
    tester.view.physicalSize = const Size(1700, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final catalog = [
      TitleSummaryDto.fromJson(titleJson(
          id: 'cat-1',
          slug: 'cat-movie',
          title: 'Catalog Movie',
          synopsis: 'A catalog movie synopsis.')),
      TitleSummaryDto.fromJson(titleJson(
          id: 'cat-2',
          slug: 'cat-series',
          title: 'Catalog Series',
          type: 'series')),
    ];
    final adapter = _ExperienceStubAdapter(
      bootstrapBuilder: (pageSlug) {
        if (pageSlug == 'home') {
          return bootstrapJson(
            pageSlug: 'home',
            sections: [
              {
                'id': 'authored-hero',
                'type': 'main_banner',
                'title': 'Mix',
                'headline': 'Mix',
                'subheadline': 'Admin hero only',
                'ctaLabel': 'Watch Now',
                'ctaHref': '/p/movies',
                'items': [],
              },
            ],
          );
        }
        if (pageSlug == 'live-tv') {
          return bootstrapJson(
            pageSlug: 'live-tv',
            sections: [
              {
                'id': 'authored-live-banner',
                'type': 'main_banner',
                'title': 'Live TV',
                'headline': 'Live TV',
                'items': [],
              },
            ],
          );
        }
        return bootstrapJson(pageSlug: pageSlug, published: false);
      },
    );

    await _pumpAndSignIn(tester, adapter, catalog: catalog);

    // The published Mix/home layout is rendered exactly as authored: the
    // single placeholder hero stays and no template sections are appended,
    // even though the desktop catalog and continue-watching data are loaded.
    expect(find.byKey(const ValueKey('desktop-hero-authored-hero')),
        findsOneWidget);
    expect(find.text('Admin hero only'), findsOneWidget);
    expect(find.byKey(const ValueKey('desktop-cta-authored-hero')),
        findsOneWidget);
    final homeRenderer = tester.widget<DesktopExperienceRenderer>(
        find.byType(DesktopExperienceRenderer));
    expect(homeRenderer.sections.map((s) => s.id).toList(), ['authored-hero']);
    expect(find.text('Top 10 Movies'), findsNothing);
    expect(find.text('Upcoming'), findsNothing);
    expect(find.text('Trending Now'), findsNothing);
    expect(find.byKey(const ValueKey('desktop-card-fallback-top-ten-cat-1')),
        findsNothing);

    // Built-in Movies fallback template is populated from the catalog when no
    // Admin layout is published for that page/platform.
    await tester
        .tap(find.byKey(const ValueKey('desktop-nav-item-builtin-movies')));
    await tester.pumpAndSettle();
    expect(find.text('All Movies'), findsOneWidget);
    expect(find.byKey(const ValueKey('desktop-card-fallback-movies-all-cat-1')),
        findsOneWidget);

    // A placeholder-only Live TV layout (the default starter page binds no
    // content) does not hide the built-in Live TV schedule screen.
    await tester
        .tap(find.byKey(const ValueKey('desktop-nav-item-builtin-live-tv')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('desktop-live-tv-page')), findsOneWidget);
    expect(find.byKey(const ValueKey('desktop-hero-authored-live-banner')),
        findsNothing);
    expect(find.text('Live TV Categories'), findsNothing);
    expect(
        find.byKey(const ValueKey('desktop-chip-fallback-live-categories-0')),
        findsNothing);

    // Genres and Dramas remain separate classification templates.
    await tester
        .tap(find.byKey(const ValueKey('desktop-nav-item-builtin-genres')));
    await tester.pumpAndSettle();
    expect(find.text('Browse by Genre'), findsWidgets);
    expect(find.byKey(const ValueKey('desktop-chip-fallback-genres-tags-0')),
        findsOneWidget);

    // A page that leads with a promo banner still fits the screen: the banner
    // spans the full viewport behind the floating header.
    final genresBanner = tester.getRect(
        find.byKey(const ValueKey('desktop-promo-fallback-genres-banner')));
    expect(genresBanner.top, 0);
    expect(genresBanner.left, 0);
    expect(genresBanner.width, 1700);
    expect(genresBanner.height, 900);

    await tester
        .tap(find.byKey(const ValueKey('desktop-nav-item-builtin-videos')));
    await tester.pumpAndSettle();
    final videosBanner = tester.getRect(
        find.byKey(const ValueKey('desktop-promo-fallback-videos-banner')));
    expect(videosBanner.top, 0);
    expect(videosBanner.width, 1700);
    expect(videosBanner.height, 900);
    expect(find.byKey(const ValueKey('desktop-cta-fallback-videos-banner')),
        findsOneWidget);

    await tester
        .tap(find.byKey(const ValueKey('desktop-nav-item-builtin-genres')));
    await tester.pumpAndSettle();

    await tester
        .tap(find.byKey(const ValueKey('desktop-nav-item-builtin-dramas')));
    await tester.pumpAndSettle();
    await tester.tap(
        find.byKey(const ValueKey('desktop-nav-child-builtin-dramas-thai')));
    await tester.pumpAndSettle();
    expect(find.textContaining('Thai Dramas'), findsWidgets);
    expect(find.byKey(const ValueKey('desktop-chip-fallback-dramas-regions-0')),
        findsOneWidget);
  });

  testWidgets(
      'Mix/home renders Admin-authored sections in order without a forced Continue Watching rail',
      (tester) async {
    tester.view.physicalSize = const Size(1700, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final adapter = _ExperienceStubAdapter(
      continueWatching: [
        {
          'title':
              titleJson(id: 'cw-1', slug: 'in-progress', title: 'In Progress'),
          'positionSeconds': 120,
          'durationSeconds': 600,
        },
      ],
      bootstrapBuilder: (pageSlug) => bootstrapJson(
        pageSlug: pageSlug,
        sections: [
          {
            'id': 'home-hero',
            'type': 'main_banner',
            'title': 'Mix',
            'headline': 'Admin Mix Headline',
            'subheadline': 'Admin Mix Subheadline',
            'items': [
              titleJson(id: 'cat-1', slug: 'cat-movie', title: 'Catalog Movie')
            ],
          },
          {
            'id': 'home-rail',
            'type': 'collection_rail',
            'title': 'Admin Curated Rail',
            'cardStyle': 'portrait',
            'items': [
              titleJson(
                  id: 'cat-2',
                  slug: 'cat-series',
                  title: 'Catalog Series',
                  type: 'series'),
            ],
          },
        ],
      ),
    );

    await _pumpAndSignIn(tester, adapter);

    final renderer = tester.widget<DesktopExperienceRenderer>(
        find.byType(DesktopExperienceRenderer));
    expect(renderer.sections.map((s) => s.id).toList(),
        ['home-hero', 'home-rail']);
    // The hero shows the bound title; the section headline is only a
    // fallback when no title is bound.
    expect(find.text('Catalog Movie'), findsWidgets);
    expect(find.text('Admin Mix Headline'), findsNothing);
    expect(find.text('Admin Curated Rail'), findsOneWidget);
    expect(find.byKey(const ValueKey('desktop-card-home-rail-cat-2')),
        findsOneWidget);
    // Continue Watching data exists, but the Admin layout did not ask for it.
    expect(find.text('Continue Watching'), findsNothing);
    expect(
        find.byKey(const ValueKey('desktop-section-desktop-continue-watching')),
        findsNothing);
  });

  testWidgets(
      'Desktop header square Admin logo hides text and mega menu selects child',
      (tester) async {
    tester.view.physicalSize = const Size(1100, 600);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final headerJson = defaultHeaderJson(logoText: 'Mark Only');
    headerJson['logoShape'] = 'square';
    final header = ExperienceHeaderConfigDto.fromJson(headerJson);
    DesktopPageTarget? selected;
    final navigation = [
      const DesktopNavEntry(
        id: 'nav-movies',
        label: 'Movies',
        targetPageSlug: '/p/movies',
      ),
      const DesktopNavEntry(
        id: 'nav-dramas',
        label: 'Dramas',
        targetPageSlug: '/p/dramas',
        children: [
          DesktopNavEntry(
            id: 'nav-dramas-kr',
            label: 'Korean (KR)',
            targetPageSlug: '/p/dramas?region=korean',
          ),
        ],
      ),
    ];

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SizedBox(
            width: 1100,
            height: 200,
            child: DesktopHeader(
              header: header,
              navigation: navigation,
              activeTarget: DesktopPageTarget.parse('/p/movies'),
              accentColor: TongdonDesignTokens.accent,
              maximized: false,
              onHome: () {},
              onNavSelected: (entry) =>
                  selected = DesktopPageTarget.parse(entry.targetPageSlug),
              onActionSelected: (_) {},
              onMinimize: () {},
              onToggleMaximize: () {},
              onClose: () {},
              onDragStart: () {},
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    // Round mark only for Admin's square logo shape; rectangle shows text.
    expect(find.byKey(const Key('desktop-header-logo-mark')), findsOneWidget);
    expect(find.text('Mark Only'), findsNothing);
    expect(find.text('Movies'), findsOneWidget);
    expect(find.text('Dramas'), findsNothing);
    expect(find.byTooltip('Dramas'), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('desktop-nav-item-nav-dramas')));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('desktop-mega-menu-nav-dramas')),
        findsOneWidget);
    await tester
        .tap(find.byKey(const ValueKey('desktop-nav-child-nav-dramas-kr')));
    await tester.pumpAndSettle();
    expect(selected?.pageSlug, 'dramas');
    expect(selected?.region, 'korean');
  });

  testWidgets('Desktop mega menu supports solid and gradient styles',
      (tester) async {
    tester.view.physicalSize = const Size(1100, 600);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    const navigation = [
      DesktopNavEntry(
        id: 'nav-compact',
        label: 'More',
        targetPageSlug: '/p/more',
        children: [
          DesktopNavEntry(
            id: 'nav-about',
            label: 'About',
            targetPageSlug: '/p/about',
          ),
        ],
      ),
      DesktopNavEntry(
        id: 'nav-wide',
        label: 'Explore',
        targetPageSlug: '/p/explore',
        children: [
          DesktopNavEntry(
              id: 'nav-c1', label: 'Highlights', targetPageSlug: '/p/c1'),
          DesktopNavEntry(
              id: 'nav-c2', label: 'Collections', targetPageSlug: '/p/c2'),
          DesktopNavEntry(
              id: 'nav-c3', label: 'Trailers', targetPageSlug: '/p/c3'),
          DesktopNavEntry(
              id: 'nav-c4', label: 'Interviews', targetPageSlug: '/p/c4'),
          DesktopNavEntry(
              id: 'nav-c5', label: 'Clips', targetPageSlug: '/p/c5'),
        ],
      ),
    ];

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SizedBox(
            width: 1100,
            height: 200,
            child: DesktopHeader(
              header: null,
              navigation: navigation,
              activeTarget: DesktopPageTarget.home,
              accentColor: TongdonDesignTokens.accent,
              maximized: false,
              onHome: () {},
              onNavSelected: (_) {},
              onActionSelected: (_) {},
              onMinimize: () {},
              onToggleMaximize: () {},
              onClose: () {},
              onDragStart: () {},
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    await tester
        .tap(find.byKey(const ValueKey('desktop-nav-item-nav-compact')));
    await tester.pumpAndSettle();
    final solidMenu = (tester
        .widget<Container>(
            find.byKey(const ValueKey('desktop-mega-menu-nav-compact')))
        .decoration as BoxDecoration);
    expect(solidMenu.gradient, isNull);
    expect(solidMenu.color, isNotNull);
    expect(solidMenu.borderRadius, BorderRadius.circular(20));
    await tester
        .tap(find.byKey(const ValueKey('desktop-nav-item-nav-compact')));
    await tester.pumpAndSettle();

    await tester.tap(find.byKey(const ValueKey('desktop-nav-item-nav-wide')));
    await tester.pumpAndSettle();
    final gradientMenu = (tester
        .widget<Container>(
            find.byKey(const ValueKey('desktop-mega-menu-nav-wide')))
        .decoration as BoxDecoration);
    expect(gradientMenu.gradient, isNotNull);
    expect(gradientMenu.color, isNull);

    // Five cards lay out as 4 + 1 rows; cards fill the full panel width and
    // the extra row expands the panel downward.
    final menuRect = tester
        .getRect(find.byKey(const ValueKey('desktop-mega-menu-nav-wide')));
    final c1 =
        tester.getRect(find.byKey(const ValueKey('desktop-nav-child-nav-c1')));
    final c4 =
        tester.getRect(find.byKey(const ValueKey('desktop-nav-child-nav-c4')));
    final c5 =
        tester.getRect(find.byKey(const ValueKey('desktop-nav-child-nav-c5')));
    expect((c1.left - menuRect.left - 17).abs(), lessThan(0.5));
    expect((menuRect.right - c4.right - 17).abs(), lessThan(0.5));
    expect(c1.top, closeTo(c4.top, 0.01));
    expect(c1.width, closeTo(c4.width, 0.01));
    expect(c5.width, closeTo(menuRect.width - 34, 0.01));
    expect(c5.top, greaterThan(c1.bottom));
  });

  testWidgets(
      'built-in Live TV template renders the dedicated mock schedule screen',
      (tester) async {
    tester.view.physicalSize = const Size(1400, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    // No desktop layout is authored for any page: every page uses its
    // built-in template.
    final adapter = _ExperienceStubAdapter(
      bootstrapBuilder: (pageSlug) =>
          bootstrapJson(pageSlug: pageSlug, published: false),
    );
    await _pumpAndSignIn(tester, adapter);

    await tester
        .tap(find.byKey(const ValueKey('desktop-nav-item-builtin-live-tv')));
    await tester.pumpAndSettle();

    // The dedicated Live TV screen replaces the generic section renderer for
    // the built-in template only.
    expect(find.byKey(const Key('desktop-live-tv-page')), findsOneWidget);
    expect(find.byKey(const Key('desktop-live-hero')), findsOneWidget);
    expect(find.byKey(const Key('desktop-live-epg-grid')), findsOneWidget);
    expect(find.byKey(const ValueKey('desktop-hero-fallback-live-hero')),
        findsNothing);
    expect(find.byType(DesktopExperienceRenderer), findsNothing);

    // The floating header still overlays the hero at the top of the window.
    final header = tester.getRect(find.byKey(const Key('desktop-header')));
    final hero = tester.getRect(find.byKey(const Key('desktop-live-hero')));
    expect(hero.top, 0);
    expect(header.top, lessThan(hero.bottom));

    // Dispose the real-time ticker before the test ends.
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pumpAndSettle();
  });

  testWidgets(
      'published Live TV layout with bound content stays authoritative over the built-in screen',
      (tester) async {
    tester.view.physicalSize = const Size(1400, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final adapter = _ExperienceStubAdapter(
      bootstrapBuilder: (pageSlug) {
        if (pageSlug == 'live-tv') {
          return bootstrapJson(
            pageSlug: 'live-tv',
            sections: [
              {
                'id': 'authored-live-banner',
                'type': 'main_banner',
                'title': 'Live TV',
                'headline': 'Admin Live TV',
                'items': [
                  titleJson(id: 'live-1', slug: 'live-one', title: 'Live One'),
                ],
              },
            ],
          );
        }
        return bootstrapJson(pageSlug: pageSlug);
      },
    );
    await _pumpAndSignIn(tester, adapter);

    await tester
        .tap(find.byKey(const ValueKey('desktop-nav-item-builtin-live-tv')));
    await tester.pumpAndSettle();

    expect(find.byKey(const ValueKey('desktop-hero-authored-live-banner')),
        findsOneWidget);
    // The hero showcases the bound title, not the static section headline.
    expect(find.text('Live One'), findsWidgets);
    expect(find.text('Admin Live TV'), findsNothing);
    expect(find.byKey(const Key('desktop-live-tv-page')), findsNothing);
  });

  testWidgets(
      'live_tv_guide widget applies channel bindings, max channels and grid mode',
      (tester) async {
    tester.view.physicalSize = const Size(1400, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final adapter = _ExperienceStubAdapter(
      bootstrapBuilder: (pageSlug) {
        if (pageSlug == 'live-tv') {
          return bootstrapJson(
            pageSlug: 'live-tv',
            sections: [
              {
                'id': 'sec-live-guide',
                'type': 'live_tv_guide',
                'title': 'Live TV Guide',
                'collectionId': 'col-live',
                'titleIds': ['live-cinema', 'live-custom'],
                'layoutVariant': 'pinned',
                'displayMode': 'grid',
                'maxItems': 1,
                'genres': [],
                'items': [
                  titleJson(
                    id: 'live-cinema',
                    slug: 'tongdon-cinema',
                    title: 'Tongdon Cinema',
                    type: 'live_tv',
                  ),
                  titleJson(
                    id: 'live-custom',
                    slug: 'custom-sports',
                    title: 'Custom Sports',
                    type: 'live_tv',
                  ),
                ],
              },
            ],
          );
        }
        return bootstrapJson(pageSlug: pageSlug);
      },
    );
    await _pumpAndSignIn(tester, adapter);

    await tester
        .tap(find.byKey(const ValueKey('desktop-nav-item-builtin-live-tv')));
    await tester.pumpAndSettle();

    expect(find.byKey(const Key('desktop-live-tv-page')), findsOneWidget);
    // maxItems: 1 keeps only the first bound channel (matched to "cinema").
    expect(
        find.byKey(const ValueKey('desktop-live-row-cinema')), findsOneWidget);
    expect(find.byKey(const ValueKey('desktop-live-row-custom-sports')),
        findsNothing);
    expect(find.byKey(const ValueKey('desktop-live-row-one')), findsNothing);
    // displayMode: grid hides the Movies tab.
    expect(find.byKey(const ValueKey('desktop-live-tab-movies')), findsNothing);

    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pumpAndSettle();
  });

  testWidgets(
      'built-in Live TV template renders the published schedule when available',
      (tester) async {
    tester.view.physicalSize = const Size(1400, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final adapter = _ExperienceStubAdapter(
      bootstrapBuilder: (pageSlug) =>
          bootstrapJson(pageSlug: pageSlug, published: false),
      liveTvSchedule: _liveTvScheduleJson(DateTime.now()),
    );
    await _pumpAndSignIn(tester, adapter);

    await tester
        .tap(find.byKey(const ValueKey('desktop-nav-item-builtin-live-tv')));
    await tester.pumpAndSettle();

    expect(adapter.liveTvScheduleRequests, 1);
    expect(find.byKey(const Key('desktop-live-tv-page')), findsOneWidget);
    expect(
        find.byKey(const ValueKey('desktop-live-row-ch-news')), findsOneWidget);
    expect(find.byKey(const ValueKey('desktop-live-row-ch-cinema')),
        findsOneWidget);
    // Published schedule data replaces the bundled mock channels.
    expect(find.byKey(const ValueKey('desktop-live-row-one')), findsNothing);
    expect(
      tester
          .widget<Text>(find.byKey(const Key('desktop-live-hero-title')))
          .data,
      'Live Bulletin',
    );

    // Dispose the real-time ticker before the test ends.
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pumpAndSettle();
  });

  testWidgets('live_tv_guide bindings resolve against the published schedule',
      (tester) async {
    tester.view.physicalSize = const Size(1400, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final adapter = _ExperienceStubAdapter(
      bootstrapBuilder: (pageSlug) {
        if (pageSlug == 'live-tv') {
          return bootstrapJson(
            pageSlug: 'live-tv',
            sections: [
              {
                'id': 'sec-live-guide',
                'type': 'live_tv_guide',
                'title': 'Live TV Guide',
                'collectionId': 'col-live',
                'titleIds': ['live-news'],
                'layoutVariant': 'standard',
                'displayMode': 'grid',
                'maxItems': 4,
                'genres': [],
                'items': [
                  titleJson(
                    id: 'live-news',
                    slug: 'tongdon-news',
                    title: 'Tongdon News',
                    type: 'live_tv',
                  ),
                ],
              },
            ],
          );
        }
        return bootstrapJson(pageSlug: pageSlug);
      },
      liveTvSchedule: _liveTvScheduleJson(DateTime.now()),
    );
    await _pumpAndSignIn(tester, adapter);

    await tester
        .tap(find.byKey(const ValueKey('desktop-nav-item-builtin-live-tv')));
    await tester.pumpAndSettle();

    expect(find.byKey(const Key('desktop-live-tv-page')), findsOneWidget);
    // The explicit binding matches the published channel by id, slug or name.
    expect(
        find.byKey(const ValueKey('desktop-live-row-ch-news')), findsOneWidget);
    // Unbound published channels and mock channels stay hidden.
    expect(
        find.byKey(const ValueKey('desktop-live-row-ch-cinema')), findsNothing);
    expect(find.byKey(const ValueKey('desktop-live-row-one')), findsNothing);
    expect(find.byKey(const ValueKey('desktop-live-tab-movies')), findsNothing);

    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pumpAndSettle();
  });

  testWidgets(
      'Live TV falls back to the bundled mock schedule when the schedule fails',
      (tester) async {
    tester.view.physicalSize = const Size(1400, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final adapter = _ExperienceStubAdapter(
      bootstrapBuilder: (pageSlug) =>
          bootstrapJson(pageSlug: pageSlug, published: false),
      failLiveTvSchedule: true,
    );
    await _pumpAndSignIn(tester, adapter);

    await tester
        .tap(find.byKey(const ValueKey('desktop-nav-item-builtin-live-tv')));
    await tester.pumpAndSettle();

    expect(adapter.liveTvScheduleRequests, 1);
    expect(find.byKey(const Key('desktop-live-tv-page')), findsOneWidget);
    expect(find.byKey(const ValueKey('desktop-live-row-one')), findsOneWidget);

    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pumpAndSettle();
  });

  testWidgets(
      'CR-046: published-from-Widget-Studio pages link to Desktop even when blank',
      (tester) async {
    tester.view.physicalSize = const Size(1700, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final catalog = [
      TitleSummaryDto.fromJson(titleJson(
          id: 'cat-1',
          slug: 'cat-movie',
          title: 'Catalog Movie',
          synopsis: 'A catalog movie synopsis.')),
    ];
    // home: published but blank (zero widgets). movies: published with one
    // authored rail. tv-shows: draft (unpublished) -> native template.
    final adapter = _ExperienceStubAdapter(
      bootstrapBuilder: (pageSlug) {
        if (pageSlug == 'home') {
          return bootstrapJson(pageSlug: 'home', published: true);
        }
        if (pageSlug == 'movies') {
          return bootstrapJson(
            pageSlug: 'movies',
            sections: [
              {
                'id': 'authored-movie-rail',
                'type': 'collection_rail',
                'title': 'Admin Movie Rail',
                'items': [titleJson(id: 'cat-1', slug: 'cat-movie')],
              },
            ],
          );
        }
        if (pageSlug == 'tv-shows') {
          return bootstrapJson(pageSlug: 'tv-shows', published: false);
        }
        return bootstrapJson(pageSlug: pageSlug);
      },
    );
    await _pumpAndSignIn(tester, adapter, catalog: catalog);

    // Blank-but-published home links: the empty linked state renders and no
    // native template section (hero/top-ten/upcoming) leaks in.
    expect(find.byKey(const Key('desktop-linked-blank-page')), findsOneWidget);
    expect(find.byKey(const ValueKey('desktop-hero-fallback-mix-hero')),
        findsNothing);
    expect(find.text('Top 10 Movies'), findsNothing);

    // Published authored rail renders exactly as authored.
    await tester
        .tap(find.byKey(const ValueKey('desktop-nav-item-builtin-movies')));
    await tester.pumpAndSettle();
    expect(find.text('Admin Movie Rail'), findsOneWidget);
    expect(find.text('All Movies'), findsNothing);
    expect(find.byKey(const Key('desktop-linked-blank-page')), findsNothing);

    // Draft page keeps the native template fallback.
    await tester
        .tap(find.byKey(const ValueKey('desktop-nav-item-builtin-tv-shows')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('desktop-linked-blank-page')), findsNothing);
    expect(find.byKey(const ValueKey('desktop-hero-fallback-tv-hero')),
        findsOneWidget);
    expect(find.text('Trending Series'), findsOneWidget);

    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pumpAndSettle();
  });

  testWidgets(
      'published tv-shows page renders authored tvshow_tab season hierarchy and tvshow_season episodes',
      (tester) async {
    final adapter = _ExperienceStubAdapter(
      bootstrapBuilder: (pageSlug) {
        if (pageSlug == 'tv-shows') {
          return bootstrapJson(
            pageSlug: 'tv-shows',
            sections: [
              {
                'id': 'authored-tv-tabs',
                'type': 'tvshow_tab',
                'title': 'Admin Series Hub',
                'parentTitleId': 'series-1',
                'items': [
                  {
                    'id': 'season-1',
                    'slug': 'series-s1',
                    'type': 'season',
                    'parentTitleId': 'series-1',
                    'seasonNumber': 1,
                    'title': 'Season 1',
                    'maturityRating': 'pg13',
                  },
                  {
                    'id': 'season-2',
                    'slug': 'series-s2',
                    'type': 'season',
                    'parentTitleId': 'series-1',
                    'seasonNumber': 2,
                    'title': 'Season 2',
                    'maturityRating': 'pg13',
                  },
                  {
                    'id': 'ep-1',
                    'slug': 'series-s1e1',
                    'type': 'episode',
                    'parentTitleId': 'season-1',
                    'seasonNumber': 1,
                    'episodeNumber': 1,
                    'title': 'Pilot Episode',
                    'maturityRating': 'pg13',
                  },
                  {
                    'id': 'ep-2',
                    'slug': 'series-s2e1',
                    'type': 'episode',
                    'parentTitleId': 'season-2',
                    'seasonNumber': 2,
                    'episodeNumber': 1,
                    'title': 'Season Two Premiere',
                    'maturityRating': 'pg13',
                  },
                ],
              },
              {
                'id': 'authored-tv-seasons',
                'type': 'tvshow_season',
                'title': 'Admin Episodes List',
                'parentTitleId': 'series-1',
                'items': [
                  {
                    'id': 'ep-1',
                    'slug': 'series-s1e1',
                    'type': 'episode',
                    'parentTitleId': 'season-1',
                    'seasonNumber': 1,
                    'episodeNumber': 1,
                    'title': 'Pilot Episode',
                    'maturityRating': 'pg13',
                  },
                ],
              },
            ],
          );
        }
        return bootstrapJson(pageSlug: pageSlug);
      },
    );
    await _pumpAndSignIn(tester, adapter);

    await tester
        .tap(find.byKey(const ValueKey('desktop-nav-item-builtin-tv-shows')));
    await tester.pumpAndSettle();

    expect(find.text('Admin Series Hub'), findsOneWidget);
    expect(find.text('Admin Episodes List'), findsOneWidget);
    expect(find.byKey(const ValueKey('desktop-hero-fallback-tv-hero')),
        findsNothing);

    // Season 1 is active by default and displays its episode.
    expect(
        find.byKey(const ValueKey('desktop-tab-episode-authored-tv-tabs-ep-1')),
        findsOneWidget);
    expect(
        find.byKey(const ValueKey('desktop-tab-episode-authored-tv-tabs-ep-2')),
        findsNothing);

    // Switching to Season 2 tab swaps the episode list to Season 2's episode.
    await tester.tap(find.byKey(const ValueKey('desktop-tab-authored-tv-tabs-1')));
    await tester.pumpAndSettle();
    expect(
        find.byKey(const ValueKey('desktop-tab-episode-authored-tv-tabs-ep-2')),
        findsOneWidget);

    // tvshow_season renders S01 E01 and PG13 metadata with EPISODES (1) header.
    expect(find.text('S01 E01'), findsOneWidget);
    expect(find.text('PG13'), findsOneWidget);
    expect(find.text('EPISODES (1)'), findsOneWidget);

    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pumpAndSettle();
  });

  testWidgets(
      'tvshow_season renders featured show explorer strip, hero spotlight, season tabs, and episode carousel',
      (tester) async {
    final adapter = _ExperienceStubAdapter(
      bootstrapBuilder: (pageSlug) {
        if (pageSlug == 'tv-shows') {
          return bootstrapJson(
            pageSlug: 'tv-shows',
            sections: [
              {
                'id': 'featured-season-explorer',
                'type': 'tvshow_season',
                'title': 'Featured Show Explorer',
                'headline': 'TRENDING #1',
                'items': [
                  {
                    'id': 'show-1',
                    'slug': 'the-grid',
                    'type': 'series',
                    'title': 'The Grid',
                    'synopsis': 'A rogue architect discovers the flaw.',
                    'maturityRating': 'TV-MA',
                  },
                  {
                    'id': 'show-2',
                    'slug': 'neon-silence',
                    'type': 'series',
                    'title': 'Neon Silence',
                    'synopsis': 'Quiet city, loud secrets.',
                    'maturityRating': 'TV-14',
                  },
                  {
                    'id': 's1',
                    'slug': 'the-grid-s1',
                    'type': 'season',
                    'parentTitleId': 'show-1',
                    'seasonNumber': 1,
                    'title': 'Season 1',
                    'maturityRating': 'TV-MA',
                  },
                  {
                    'id': 's2',
                    'slug': 'the-grid-s2',
                    'type': 'season',
                    'parentTitleId': 'show-1',
                    'seasonNumber': 2,
                    'title': 'Season 2',
                    'maturityRating': 'TV-MA',
                  },
                  {
                    'id': 'ep-1',
                    'slug': 'the-grid-s1e1',
                    'type': 'episode',
                    'parentTitleId': 's1',
                    'seasonNumber': 1,
                    'episodeNumber': 1,
                    'title': 'The First Angle',
                    'maturityRating': '52m',
                  },
                  {
                    'id': 'ep-2',
                    'slug': 'the-grid-s2e1',
                    'type': 'episode',
                    'parentTitleId': 's2',
                    'seasonNumber': 2,
                    'episodeNumber': 1,
                    'title': 'Second Layer',
                    'maturityRating': '48m',
                  },
                ],
              },
            ],
          );
        }
        return bootstrapJson(pageSlug: pageSlug);
      },
    );
    await _pumpAndSignIn(tester, adapter);

    await tester
        .tap(find.byKey(const ValueKey('desktop-nav-item-builtin-tv-shows')));
    await tester.pumpAndSettle();

    // Top show strip & hero spotlight
    expect(find.text('Featured Show Explorer'), findsOneWidget);
    expect(
        find.byKey(const ValueKey(
            'desktop-season-show-featured-season-explorer-show-1')),
        findsOneWidget);
    expect(
        find.byKey(const ValueKey(
            'desktop-season-show-featured-season-explorer-show-2')),
        findsOneWidget);
    expect(find.text('TRENDING #1'), findsOneWidget);
    expect(find.text('THE GRID'), findsWidgets);
    expect(find.text('WATCH S1 E01'), findsOneWidget);

    // Season 1 is selected by default and shows EPISODES (1)
    expect(find.text('EPISODES (1)'), findsOneWidget);
    expect(find.text('S01 E01'), findsOneWidget);
    expect(find.text('The First Angle'), findsOneWidget);
    expect(find.text('Second Layer'), findsNothing);

    // Carousel navigation buttons exist
    expect(
        find.byKey(const ValueKey(
            'desktop-season-prev-featured-season-explorer')),
        findsOneWidget);
    expect(
        find.byKey(const ValueKey(
            'desktop-season-next-featured-season-explorer')),
        findsOneWidget);

    // Switching to Season 2 updates the episode strip
    final season2Tab = find.byKey(
        const ValueKey('desktop-season-tab-featured-season-explorer-1'));
    await tester.ensureVisible(season2Tab);
    await tester.pumpAndSettle();
    await tester.tap(season2Tab);
    await tester.pumpAndSettle();
    expect(find.text('S02 E01'), findsOneWidget);
    expect(find.text('Second Layer'), findsOneWidget);
    expect(find.text('The First Angle'), findsNothing);

    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pumpAndSettle();
  });

  test(
      'desktopNavIconFor prefers Admin-configured icon and improves Auto label fallback',
      () {
    // Explicit Admin icon overrides slug/label inference.
    final authored = buildDesktopNavigation(
      ExperienceNavigationDto.fromJson({
        'platform': 'desktop',
        'status': 'published',
        'version': 2,
        'items': [
          {
            'id': 'nav-1',
            'label': 'Spotlight',
            'targetPageSlug': 'home',
            'icon': 'trending',
            'sortOrder': 0,
            'isActive': true,
            'platforms': ['desktop'],
          },
          {
            'id': 'nav-2',
            'label': 'Anime Hub',
            'targetPageSlug': 'custom-anime',
            'icon': null,
            'sortOrder': 1,
            'isActive': true,
            'platforms': ['desktop'],
          },
          {
            'id': 'nav-3',
            'label': 'Featured Movies',
            'targetPageSlug': 'featured-films',
            'sortOrder': 2,
            'isActive': true,
            'platforms': ['desktop'],
          },
        ],
      }),
    );

    expect(authored, hasLength(3));
    expect(authored[0].icon, 'trending');
    expect(desktopNavIconFor(authored[0]), Icons.local_fire_department_rounded);
    expect(desktopNavIconFor(authored[1]), Icons.auto_awesome_rounded);
    expect(desktopNavIconFor(authored[2]), Icons.movie_creation_outlined);
    expect(
      desktopNavIconFor(const DesktopNavEntry(
        id: 'vip',
        label: 'VIP',
        targetPageSlug: 'vip',
        icon: 'crown',
      )),
      Icons.workspace_premium_rounded,
    );
    expect(
      desktopNavIconFor(const DesktopNavEntry(
        id: 'esports',
        label: 'Gaming',
        targetPageSlug: 'gaming',
        icon: 'gamepad',
      )),
      Icons.sports_esports_rounded,
    );
  });

  testWidgets('desktopNavIconWidget renders CachedMediaImage for https icon URL',
      (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: desktopNavIconWidget(
            const DesktopNavEntry(
              id: 'custom-url',
              label: 'Originals',
              targetPageSlug: 'originals',
              icon: 'https://cdn.example.com/icons/originals.png',
            ),
            size: 18,
            color: TongdonDesignTokens.headline,
          ),
        ),
      ),
    );
    expect(find.byType(CachedMediaImage), findsOneWidget);
  });
}
