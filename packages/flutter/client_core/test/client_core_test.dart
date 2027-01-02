import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_client_core/tongdon_client_core.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

TitleSummaryDto _title(String id, String type, {String? slug}) =>
    TitleSummaryDto(
      id: id,
      slug: slug ?? id,
      type: type,
      title: 'Title $id',
      maturityRating: 'PG-13',
      synopsis: 'Synopsis for $id',
    );

void main() {
  group('TongdonPageTarget', () {
    test('parses Admin paths, built-in slugs, queries, and URLs', () {
      expect(TongdonPageTarget.parse('').pageSlug, 'home');
      expect(TongdonPageTarget.parse('/p/home').pageSlug, 'home');
      expect(TongdonPageTarget.parse('mix').pageSlug, 'home');
      expect(TongdonPageTarget.parse('movies').pageSlug, 'movies');

      final korean = TongdonPageTarget.parse('/p/dramas?region=korean');
      expect(korean.pageSlug, 'dramas');
      expect(korean.region, 'korean');
      expect(korean.cacheKey, 'dramas?region=korean');

      final shorthand = TongdonPageTarget.parse('dramas-japanese');
      expect(shorthand.pageSlug, 'dramas');
      expect(shorthand.region, 'japanese');

      final full =
          TongdonPageTarget.parse('https://tongdon.tv/p/tv-shows?tab=top#hero');
      expect(full.pageSlug, 'tv-shows');
      expect(full.query['tab'], 'top');
    });
  });

  group('buildClientNavigation', () {
    test('filters by platform and active flag, sorts recursively', () {
      const nav = ExperienceNavigationDto(
        platform: 'all',
        version: 1,
        status: 'published',
        items: [
          ExperienceNavItemDto(
            id: 'b',
            label: 'Mobile Only',
            targetPageSlug: 'movies',
            platforms: ['mobile'],
            sortOrder: 2,
            isActive: true,
            children: [],
          ),
          ExperienceNavItemDto(
            id: 'a',
            label: 'All',
            targetPageSlug: 'home',
            platforms: ['all'],
            sortOrder: 1,
            isActive: true,
            icon: 'home',
            children: [],
          ),
          ExperienceNavItemDto(
            id: 'c',
            label: 'Desktop Only',
            targetPageSlug: 'live-tv',
            platforms: ['desktop'],
            sortOrder: 3,
            isActive: true,
            children: [],
          ),
          ExperienceNavItemDto(
            id: 'd',
            label: 'Hidden',
            targetPageSlug: 'shorts',
            platforms: ['all'],
            sortOrder: 0,
            isActive: false,
            children: [],
          ),
        ],
      );

      final mobileNav = buildClientNavigation(nav, platform: 'mobile');
      expect(mobileNav.map((e) => e.id).toList(), ['a', 'b']);
      expect(mobileNav.first.icon, 'home');

      final desktopNav = buildClientNavigation(nav, platform: 'desktop');
      expect(desktopNav.map((e) => e.id).toList(), ['a', 'c']);
    });

    test('falls back to defaultClientNavigation when empty', () {
      final nav = buildClientNavigation(null, platform: 'mobile');
      expect(nav, isNotEmpty);
      expect(nav.first.targetPageSlug, 'home');
      expect(nav.last.targetPageSlug, 'dramas');
      expect(nav.last.children, hasLength(tongdonDramaRegions.length));
    });
  });

  group('buildClientFallbackSections', () {
    test('produces platform-aware custom fallback copy', () {
      final sections = buildClientFallbackSections(
        target: const TongdonPageTarget(pageSlug: 'specials'),
        catalog: [_title('m1', 'movie')],
        platformLabel: 'mobile',
      );
      expect(sections.first.subheadline, contains('mobile'));
    });

    test('separates movies and series into native templates', () {
      final catalog = [
        _title('m1', 'movie'),
        _title('s1', 'series'),
        _title('e1', 'episode'),
      ];
      final movieSections = buildClientFallbackSections(
        target: const TongdonPageTarget(pageSlug: 'movies'),
        catalog: catalog,
      );
      expect(movieSections.first.type, 'main_banner');
      expect(movieSections.first.items.single.id, 'm1');

      final tvSections = buildClientFallbackSections(
        target: const TongdonPageTarget(pageSlug: 'tv-shows'),
        catalog: catalog,
      );
      expect(tvSections.any((s) => s.type == 'tvshow_tab'), isTrue);
      expect(tvSections.any((s) => s.type == 'tvshow_season'), isTrue);
    });
  });

  group('TongdonArtwork & TongdonTitleExtras', () {
    test('cleans URLs and reads top-level or metadata artwork', () {
      expect(TongdonArtwork.cleanUrl('ftp://bad/host.jpg'), isNull);
      expect(TongdonArtwork.cleanUrl('not-a-url'), isNull);
      expect(
        TongdonArtwork.cleanUrl('https://cdn.example.com/poster.jpg'),
        'https://cdn.example.com/poster.jpg',
      );

      final extras = TongdonTitleExtras.fromApiData({
        'tagline': 'Bold tagline',
        'genres': ['Action', 'Sci-Fi'],
        'rating': '8.4',
        'runtimeMinutes': 124,
        'metadata': {
          'posterUrl': 'https://cdn.example.com/p.jpg',
          'backdropUrl': 'https://cdn.example.com/b.jpg',
        },
        'castCrew': [
          {'name': 'Alice', 'role': 'Lead Actor'},
          {'name': 'Bob', 'role': 'Director'},
        ],
      });
      expect(extras.artwork.poster, 'https://cdn.example.com/p.jpg');
      expect(extras.artwork.backdrop, 'https://cdn.example.com/b.jpg');
      expect(extras.rating, 8.4);
      expect(extras.runtimeMinutes, 124);
      expect(extras.castMembers.map((m) => m.name).toList(), ['Alice']);
      expect(extras.crewMembers.map((m) => m.name).toList(), ['Bob']);
    });

    testWidgets('TongdonArtworkScope exposes hydrated values to descendants',
        (tester) async {
      final t = _title('slug-1', 'movie');
      String? poster;
      List<String> genres = const [];

      await tester.pumpWidget(
        TongdonArtworkScope(
          artworkBySlug: const {
            'slug-1': TongdonArtwork(
              posterUrl: 'https://cdn.example.com/poster.jpg',
            ),
          },
          genresBySlug: const {
            'slug-1': ['Drama'],
          },
          child: Builder(
            builder: (context) {
              poster = TongdonArtworkScope.posterFor(context, t);
              genres = TongdonArtworkScope.genresOf(context, t);
              return const SizedBox.shrink();
            },
          ),
        ),
      );

      expect(poster, 'https://cdn.example.com/poster.jpg');
      expect(genres, ['Drama']);
    });
  });

  group('Resume & Playlist stores', () {
    test('InMemoryClientResumeStore round-trips records', () async {
      final store = InMemoryClientResumeStore();
      const record = ClientResumeRecord(
        titleSlug: 'dune',
        positionSeconds: 120,
        durationSeconds: 3600,
        updatedAtIso: '2027-01-02T00:00:00Z',
      );
      await store.save(record);
      expect((await store.load('dune'))?.positionSeconds, 120);
      await store.clear('dune');
      expect(await store.load('dune'), isNull);
    });

    test('InMemoryClientPlaylistStore round-trips playlists and totals runtime',
        () async {
      final now = DateTime.utc(2027, 1, 2);
      final playlist = ClientPlaylist(
        id: 'pl-1',
        name: 'Weekend',
        kind: ClientPlaylistKind.custom,
        createdAt: now,
        updatedAt: now,
        items: [
          ClientPlaylistEntry(title: _title('m1', 'movie'), runtimeMinutes: 90),
          ClientPlaylistEntry(
              title: _title('m2', 'movie'), runtimeMinutes: 110),
        ],
      );
      expect(playlist.totalRuntimeMinutes, 200);
      expect(playlist.runtimeComplete, isTrue);

      final store = InMemoryClientPlaylistStore();
      await store.save([playlist]);
      final loaded = await store.load();
      expect(loaded, hasLength(1));
      expect(loaded.single.name, 'Weekend');
      expect(loaded.single.movieCount, 2);
    });
  });
}
