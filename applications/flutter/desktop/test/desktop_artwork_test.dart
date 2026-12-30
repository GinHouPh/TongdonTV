import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_desktop/src/desktop_artwork.dart';
import 'package:tongdon_desktop/src/desktop_login.dart';
import 'package:tongdon_desktop/src/desktop_mock_artwork.dart';
import 'package:tongdon_desktop/src/desktop_playlists.dart';
import 'package:tongdon_desktop/src/desktop_renderer.dart';
import 'package:tongdon_desktop/src/desktop_title_detail.dart';
import 'package:tongdon_desktop/src/desktop_title_extras.dart';
import 'package:tongdon_networking/tongdon_networking.dart';
import 'package:tongdon_playback/tongdon_playback.dart';

TitleSummaryDto _title(String id, String name, {String type = 'movie'}) =>
    TitleSummaryDto(
      id: id,
      slug: 'slug-$id',
      type: type,
      title: name,
      maturityRating: 'PG-13',
    );

class _ArtworkAdapter implements HttpClientAdapter {
  _ArtworkAdapter();

  @override
  void close({bool force = false}) {}

  ResponseBody _json(Object body) => ResponseBody.fromString(
        jsonEncode(body),
        200,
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
    if (options.path == '/api/v1/catalog/titles') {
      return _json({
        'data': [
          {
            'id': 'm-1',
            'slug': 'spider-man-homecoming',
            'type': 'movie',
            'title': 'Spider-Man: Homecoming',
            'maturityRating': 'PG-13',
            'genres': ['Action'],
            'publishAt': '2026-01-02T00:00:00.000Z',
            'metadata': {'posterUrl': null, 'backdropUrl': null},
          },
        ],
      });
    }
    if (options.path == '/api/v1/catalog/titles/spider-man-homecoming') {
      return _json({
        'data': {
          'id': 'm-1',
          'slug': 'spider-man-homecoming',
          'type': 'movie',
          'title': 'Spider-Man: Homecoming',
          'maturityRating': 'PG-13',
          'genres': ['Action', 'Adventure'],
          'publishAt': '2026-01-02T00:00:00.000Z',
          'metadata': {
            'posterUrl': 'https://image.tmdb.org/t/p/w500/poster.jpg',
            'backdropUrl': 'https://image.tmdb.org/t/p/w1280/backdrop.jpg',
          },
        },
      });
    }
    if (options.path == '/api/v1/experience/bootstrap') {
      return _json({
        'page': {'sections': [], 'rails': []},
      });
    }
    return _json({'data': []});
  }
}

void main() {
  group('DesktopArtwork', () {
    test('parses metadata artwork, prefers top-level, rejects non-http URLs',
        () {
      final artwork = DesktopArtwork.fromApiData({
        'posterUrl': 'https://cdn.example.com/top-poster.jpg',
        'metadata': {
          'posterUrl': 'https://cdn.example.com/meta-poster.jpg',
          'backdropUrl': 'https://image.tmdb.org/t/p/w1280/backdrop.jpg',
          'thumbnailUrl': 'javascript:alert(1)',
        },
      });
      expect(artwork.posterUrl, 'https://cdn.example.com/top-poster.jpg');
      expect(
          artwork.backdropUrl, 'https://image.tmdb.org/t/p/w1280/backdrop.jpg');
      expect(artwork.thumbnailUrl, isNull);
      expect(artwork.poster, 'https://cdn.example.com/top-poster.jpg');
      expect(artwork.backdrop, 'https://image.tmdb.org/t/p/w1280/backdrop.jpg');

      final posterOnly = DesktopArtwork.fromApiData({
        'metadata': {'posterUrl': 'https://cdn.example.com/p.jpg'},
      });
      expect(posterOnly.backdrop, 'https://cdn.example.com/p.jpg');
      expect(posterOnly.still, 'https://cdn.example.com/p.jpg');

      expect(DesktopArtwork.fromApiData(const {}).isEmpty, isTrue);
      expect(DesktopArtwork.cleanUrl('not a url'), isNull);
      expect(DesktopArtwork.cleanUrl('ftp://example.com/a.jpg'), isNull);
      expect(DesktopArtwork.cleanUrl('https://example.com/a.jpg'),
          'https://example.com/a.jpg');
    });

    test('extras expose artwork and cast avatars from the detail payload', () {
      final extras = DesktopTitleExtras.fromApiData({
        'genres': ['Action'],
        'metadata': {
          'posterUrl': 'https://image.tmdb.org/t/p/w500/p.jpg',
          'backdropUrl': 'https://image.tmdb.org/t/p/w1280/b.jpg',
        },
        'castCrew': [
          {
            'name': 'Tom Holland',
            'role': 'Actor',
            'avatarUrl': 'https://image.tmdb.org/t/p/w185/tom.jpg',
          },
          {'name': 'Jon Watts', 'role': 'Director'},
        ],
      });
      expect(extras.posterUrl, 'https://image.tmdb.org/t/p/w500/p.jpg');
      expect(extras.backdropUrl, 'https://image.tmdb.org/t/p/w1280/b.jpg');
      expect(extras.artwork.posterUrl, 'https://image.tmdb.org/t/p/w500/p.jpg');
      expect(extras.cast.first.avatarUrl,
          'https://image.tmdb.org/t/p/w185/tom.jpg');
      expect(extras.cast.last.avatarUrl, isNull);
    });
  });

  group('DesktopArtworkScope rendering', () {
    testWidgets('title card uses real poster and backdrop before mock artwork',
        (tester) async {
      const poster = 'https://image.tmdb.org/t/p/w500/poster.jpg';
      const backdrop = 'https://image.tmdb.org/t/p/w1280/backdrop.jpg';
      const scope = DesktopArtworkScope(
        artworkBySlug: {
          'slug-t1': DesktopArtwork(
            posterUrl: poster,
            backdropUrl: backdrop,
          ),
        },
        child: SizedBox.shrink(),
      );
      final artwork = scope.artworkForSlug(' SLUG-T1 ');
      expect(artwork.poster, poster);
      expect(artwork.backdrop, backdrop);

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: DesktopArtworkScope(
              artworkBySlug: const {
                'slug-t1': DesktopArtwork(
                  posterUrl: poster,
                  backdropUrl: backdrop,
                ),
              },
              child: SizedBox(
                width: 160,
                child: DesktopTitleCard(
                  sectionId: 's',
                  item: _title('t1', 'Spider-Man'),
                  width: 160,
                  accentColor: TongdonDesignTokens.accent,
                ),
              ),
            ),
          ),
        ),
      );
      await tester.pump();
      final portrait = tester.widget<Image>(
        find.byKey(const ValueKey('desktop-artwork-movie-slug-t1')),
      );
      expect((portrait.image as NetworkImage).url, poster);

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: DesktopArtworkScope(
              artworkBySlug: const {
                'slug-t1': DesktopArtwork(
                  posterUrl: poster,
                  backdropUrl: backdrop,
                ),
              },
              child: SizedBox(
                width: 240,
                child: DesktopTitleCard(
                  sectionId: 's',
                  item: _title('t1', 'Spider-Man'),
                  width: 240,
                  landscape: true,
                  accentColor: TongdonDesignTokens.accent,
                ),
              ),
            ),
          ),
        ),
      );
      await tester.pump();
      final wide = tester.widget<Image>(
        find.byKey(const ValueKey('desktop-artwork-movie-slug-t1')),
      );
      expect((wide.image as NetworkImage).url, backdrop);
    });

    testWidgets('hero banner prefers item scope artwork then featured backdrop',
        (tester) async {
      const itemBackdrop = 'https://image.tmdb.org/t/p/w1280/item.jpg';
      const featuredBackdrop = 'https://image.tmdb.org/t/p/w1280/top.jpg';
      final section = ExperienceSectionDto(
        id: 's-hero',
        type: 'main_banner',
        title: 'Featured Hero',
        items: [_title('t1', 'Hero Title')],
      );
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(
              child: DesktopArtworkScope(
                artworkBySlug: const {
                  'slug-t1': DesktopArtwork(backdropUrl: itemBackdrop),
                },
                featured: const DesktopArtwork(
                  backdropUrl: featuredBackdrop,
                ),
                child: DesktopExperienceRenderer(sections: [section]),
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      final heroImage = tester.widget<Image>(
        find.byKey(const ValueKey('desktop-hero-artwork-s-hero')),
      );
      expect((heroImage.image as NetworkImage).url, itemBackdrop);

      // With no bound item artwork, the featured backdrop dresses the banner.
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(
              child: DesktopArtworkScope(
                artworkBySlug: const {},
                featured: const DesktopArtwork(
                  backdropUrl: featuredBackdrop,
                ),
                child: DesktopExperienceRenderer(
                  sections: [
                    ExperienceSectionDto(
                      id: 's-hero',
                      type: 'main_banner',
                      title: 'Mix',
                      items: const [],
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      final featured = tester.widget<Image>(
        find.byKey(const ValueKey('desktop-hero-artwork-s-hero')),
      );
      expect((featured.image as NetworkImage).url, featuredBackdrop);
    });

    testWidgets(
        'hero slider cards and subsequent slide backdrops use real artwork',
        (tester) async {
      const poster1 = 'https://image.tmdb.org/t/p/w500/p1.jpg';
      const poster2 = 'https://image.tmdb.org/t/p/w500/p2.jpg';
      const backdrop1 = 'https://image.tmdb.org/t/p/w1280/b1.jpg';
      const backdrop2 = 'https://image.tmdb.org/t/p/w1280/b2.jpg';
      final section = ExperienceSectionDto(
        id: 's-hero',
        type: 'main_banner',
        title: 'Featured Hero',
        items: [
          _title('t1', 'First Movie'),
          _title('t2', 'Second Movie'),
        ],
      );
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(
              child: DesktopArtworkScope(
                artworkBySlug: const {
                  'slug-t1': DesktopArtwork(
                    posterUrl: poster1,
                    backdropUrl: backdrop1,
                  ),
                  'slug-t2': DesktopArtwork(
                    posterUrl: poster2,
                    backdropUrl: backdrop2,
                  ),
                },
                child: DesktopExperienceRenderer(sections: [section]),
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      final card1 = tester.widget<Image>(
        find.byKey(const ValueKey('desktop-hero-slider-artwork-s-hero-t1')),
      );
      final card2 = tester.widget<Image>(
        find.byKey(const ValueKey('desktop-hero-slider-artwork-s-hero-t2')),
      );
      expect((card1.image as NetworkImage).url, poster1);
      expect((card2.image as NetworkImage).url, poster2);

      // Advance to the second slide and verify its backdrop uses real artwork.
      await tester.tap(find.byKey(const ValueKey('desktop-hero-next-s-hero')));
      await tester.pumpAndSettle();
      final slide2Backdrop = tester.widget<Image>(
        find.byKey(const ValueKey('desktop-hero-artwork-s-hero')),
      );
      expect((slide2Backdrop.image as NetworkImage).url, backdrop2);
    });

    testWidgets('title detail banner and cast use real artwork when available',
        (tester) async {
      const backdrop = 'https://image.tmdb.org/t/p/w1280/backdrop.jpg';
      const avatar = 'https://image.tmdb.org/t/p/w185/tom.jpg';
      tester.view.physicalSize = const Size(1280, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final controller = PlaybackController();
      addTearDown(controller.dispose);
      final title = TitleDetailDto(
        id: 't-1',
        slug: 'slug-t1',
        type: 'movie',
        title: 'Spider-Man: Homecoming',
        maturityRating: 'PG-13',
        synopsis: 'A young hero finds his footing.',
      );
      final extras = DesktopTitleExtras.fromApiData({
        'metadata': {'backdropUrl': backdrop},
        'castCrew': [
          {
            'name': 'Tom Holland',
            'role': 'Actor',
            'avatarUrl': avatar,
          },
        ],
      });
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: DesktopTitleDetailPage(
              title: title,
              extras: extras,
              accentColor: TongdonDesignTokens.accent,
              loadingFlow: false,
              flowError: null,
              playbackController: controller,
              onBack: () {},
              onWatch: () {},
              onStopPlayback: () {},
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      final banner = tester.widget<Image>(
        find.byKey(const Key('desktop-detail-banner-artwork')),
      );
      expect((banner.image as NetworkImage).url, backdrop);

      await tester.tap(find.byKey(const ValueKey('desktop-detail-tab-casts')));
      await tester.pumpAndSettle();
      final castImages = tester
          .widgetList<Image>(
            find.descendant(
              of: find.byKey(const Key('desktop-detail-cast-0')),
              matching: find.byType(Image),
            ),
          )
          .map((image) => (image.image as NetworkImage).url)
          .toList();
      expect(castImages, [avatar]);
    });

    testWidgets('playlist artwork cells use real title artwork before mock',
        (tester) async {
      const backdrop = 'https://image.tmdb.org/t/p/w1280/backdrop.jpg';
      final now = DateTime.utc(2026, 12, 21, 12);
      final playlist = DesktopPlaylist(
        id: 'pl-1',
        name: 'Watchlist',
        kind: DesktopPlaylistKind.custom,
        createdAt: now,
        updatedAt: now,
        items: [
          DesktopPlaylistEntry.fromTitle(
            _title('t1', 'Spider-Man'),
            DesktopTitleExtras.empty,
          ),
        ],
      );
      await tester.pumpWidget(
        MaterialApp(
          theme: TongdonTheme.dark(),
          home: Scaffold(
            body: DesktopArtworkScope(
              artworkBySlug: const {
                'slug-t1': DesktopArtwork(backdropUrl: backdrop),
              },
              child: DesktopPlaylistsPage(
                playlists: [playlist],
                catalog: [_title('t1', 'Spider-Man')],
                openPlaylistId: 'pl-1',
                accentColor: TongdonDesignTokens.accent,
                now: now,
                onOpenPlaylist: (_) {},
                onClosePlaylist: () {},
                onCreatePlaylist: (_) {},
                onRenamePlaylist: (_, __) {},
                onDeletePlaylist: (_) {},
                onToggleFavorite: (_) {},
                onOpenTitle: (_) {},
                onPlayAll: (_) {},
                onShuffle: (_) {},
                onAddMovies: (_, __) {},
                onRemoveItem: (_, __) {},
                onReorderItems: (_, __, ___) {},
                onClearPlaylist: (_) {},
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      final networkImages = tester
          .widgetList<Image>(find.byType(Image))
          .map((image) => image.image)
          .whereType<NetworkImage>()
          .map((image) => image.url)
          .toList();
      expect(networkImages, contains(backdrop));
      // Errors keep the bundled sample fallback rather than an empty box.
      expect(
        find.byWidgetPredicate(
          (w) =>
              w is Image &&
              w.image is AssetImage &&
              DesktopMockArtwork.stillFor(_title('t1', 'Spider-Man')) ==
                  (w.image as AssetImage).assetName,
        ),
        findsWidgets,
      );
    });

    testWidgets('without a scope the mock artwork fallback still renders',
        (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SizedBox(
              width: 160,
              child: DesktopTitleCard(
                sectionId: 's',
                item: _title('t1', 'Plain'),
                width: 160,
                accentColor: TongdonDesignTokens.accent,
              ),
            ),
          ),
        ),
      );
      await tester.pump();
      final image = tester.widget<Image>(
        find.byKey(const ValueKey('desktop-artwork-movie-slug-t1')),
      );
      expect(image.image, isA<AssetImage>());
    });
  });

  group('Login media artwork hydration', () {
    test('HTTP login source hydrates poster/backdrop from title detail',
        () async {
      final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'))
        ..httpClientAdapter = _ArtworkAdapter();
      final media =
          await DesktopHttpLoginMediaSource(dio: dio).fetchLoginMedia();
      expect(media, hasLength(1));
      expect(
          media.first.posterUrl, 'https://image.tmdb.org/t/p/w500/poster.jpg');
      expect(media.first.backdropUrl,
          'https://image.tmdb.org/t/p/w1280/backdrop.jpg');
    });
  });
}
