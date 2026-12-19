// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show rootBundle;
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_desktop/src/desktop_mock_artwork.dart';
import 'package:tongdon_desktop/src/desktop_renderer.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

const _horizon = TitleSummaryDto(
  id: 't-1',
  slug: 'horizon-signal',
  type: 'movie',
  title: 'Horizon Signal',
  maturityRating: 'PG13',
);

const _neon = TitleSummaryDto(
  id: 't-2',
  slug: 'neon-meridian',
  type: 'series',
  title: 'Neon Meridian',
  maturityRating: 'TV14',
);

const _season = TitleSummaryDto(
  id: 't-3',
  slug: 'neon-meridian-s1',
  type: 'season',
  title: 'Neon Meridian: Season 1',
  maturityRating: 'TV14',
);

const _episode = TitleSummaryDto(
  id: 't-4',
  slug: 'neon-meridian-s1-e1',
  type: 'episode',
  title: 'Episode 1: Ghost Relay',
  maturityRating: 'TV14',
);

const _unknown = TitleSummaryDto(
  id: 't-9',
  slug: 'solar-forge',
  type: 'movie',
  title: 'Solar Forge',
  maturityRating: 'PG13',
);

void main() {
  test('known mock titles use their hand-picked sample artwork', () {
    expect(DesktopMockArtwork.bannerFor(_horizon),
        'assets/mock/banner_horizon_signal.webp');
    expect(DesktopMockArtwork.posterFor(_horizon),
        'assets/mock/poster_horizon_signal.webp');
    expect(DesktopMockArtwork.stillFor(_horizon),
        'assets/mock/banner_horizon_signal.webp');
    expect(DesktopMockArtwork.listThumbFor(_horizon),
        'assets/mock/poster_horizon_signal.webp');

    expect(DesktopMockArtwork.bannerFor(_neon),
        'assets/mock/banner_neon_meridian.webp');
    expect(DesktopMockArtwork.posterFor(_neon),
        'assets/mock/poster_neon_meridian.webp');

    // Seasons and episodes inherit their parent series artwork via the slug
    // prefix; the mock episode has its own still.
    expect(DesktopMockArtwork.bannerFor(_season),
        'assets/mock/banner_neon_meridian.webp');
    expect(DesktopMockArtwork.posterFor(_season),
        'assets/mock/poster_neon_meridian.webp');
    expect(DesktopMockArtwork.stillFor(_season),
        'assets/mock/banner_neon_meridian.webp');
    expect(DesktopMockArtwork.bannerFor(_episode),
        'assets/mock/banner_neon_meridian.webp');
    expect(DesktopMockArtwork.posterFor(_episode),
        'assets/mock/poster_neon_meridian.webp');
    expect(DesktopMockArtwork.stillFor(_episode),
        'assets/mock/still_ghost_relay.webp');
    expect(DesktopMockArtwork.listThumbFor(_episode),
        'assets/mock/still_ghost_relay.webp');
    expect(DesktopMockArtwork.listThumbFor(_season),
        'assets/mock/poster_neon_meridian.webp');

    // Title text still matches when the slug is not the known one.
    const titled = TitleSummaryDto(
      id: 't-5',
      slug: 'another-slug',
      type: 'series',
      title: 'Neon Meridian: Season 1',
      maturityRating: 'TV14',
    );
    expect(DesktopMockArtwork.posterFor(titled),
        'assets/mock/poster_neon_meridian.webp');
    expect(DesktopMockArtwork.bannerFor(titled),
        'assets/mock/banner_neon_meridian.webp');
  });

  test('unknown titles get deterministic bundled sample artwork', () {
    final banner = DesktopMockArtwork.bannerFor(_unknown);
    final poster = DesktopMockArtwork.posterFor(_unknown);
    final still = DesktopMockArtwork.stillFor(_unknown);
    expect(banner, isNotNull);
    expect(poster, isNotNull);
    expect(still, isNotNull);
    expect(banner, startsWith('assets/mock/banner_'));
    expect(poster, startsWith('assets/mock/poster_'));
    expect(still, startsWith('assets/mock/'));
    // Stable across calls (same title always gets the same sample).
    expect(DesktopMockArtwork.bannerFor(_unknown), banner);
    expect(DesktopMockArtwork.posterFor(_unknown), poster);

    expect(DesktopMockArtwork.bannerFor(null), isNull);
    expect(DesktopMockArtwork.posterFor(null), isNull);
    expect(DesktopMockArtwork.stillFor(null), isNull);
    const blank = TitleSummaryDto(
      id: '',
      slug: '',
      type: 'movie',
      title: '',
      maturityRating: 'PG',
    );
    expect(DesktopMockArtwork.bannerFor(blank), isNull);
    expect(DesktopMockArtwork.posterFor(blank), isNull);
  });

  test('page banners follow the page keywords and fall back to the items', () {
    ExperienceSectionDto section(String id, String title, {String? headline}) =>
        ExperienceSectionDto(
          id: id,
          type: 'main_banner',
          title: title,
          headline: headline,
          items: const [],
        );

    expect(DesktopMockArtwork.bannerForSection(section('sec-hero', 'Mix')),
        'assets/mock/banner_mix.webp');
    expect(
        DesktopMockArtwork.bannerForSection(
            section('fallback-movies-hero', 'Movies')),
        'assets/mock/banner_movies.webp');
    expect(
        DesktopMockArtwork.bannerForSection(
            section('fallback-tv-hero', 'TV Shows')),
        'assets/mock/banner_tv_shows.webp');
    expect(
        DesktopMockArtwork.bannerForSection(
            section('fallback-videos-banner', 'Videos')),
        'assets/mock/banner_videos.webp');
    expect(
        DesktopMockArtwork.bannerForSection(
            section('fallback-shorts-banner', 'Shorts')),
        'assets/mock/banner_shorts.webp');
    expect(
        DesktopMockArtwork.bannerForSection(
            section('fallback-genres-banner', 'Genres')),
        'assets/mock/banner_genres.webp');
    expect(
        DesktopMockArtwork.bannerForSection(
            section('fallback-live-hero', 'Live TV')),
        'assets/mock/banner_live_tv.webp');
    expect(
        DesktopMockArtwork.bannerForSection(
            section('fallback-dramas-banner', 'Dramas')),
        'assets/mock/banner_dramas.webp');

    // No keyword match falls back to the first title's banner.
    final withItems = ExperienceSectionDto(
      id: 'collection-rail-1',
      type: 'collection_rail',
      title: 'Top Picks',
      items: const [_horizon],
    );
    expect(DesktopMockArtwork.bannerForSection(withItems),
        'assets/mock/banner_horizon_signal.webp');
  });

  test('cast portraits are bundled samples, deterministic and blank-safe', () {
    final first = DesktopMockArtwork.castPortraitFor('Ada Lovelace');
    expect(first, isNotNull);
    expect(first, startsWith('assets/mock/cast_'));
    expect(DesktopMockArtwork.castPortraitFor('Ada Lovelace'), first);
    expect(DesktopMockArtwork.castPortraitFor('   '), isNull);
    expect(DesktopMockArtwork.castPortraitFor(''), isNull);
  });

  testWidgets('every sample artwork is present in the asset bundle',
      (tester) async {
    final assets = DesktopMockArtwork.allAssets;
    expect(assets, isNotEmpty);
    expect(assets.toSet().length, assets.length);
    for (final asset in assets) {
      expect(asset, startsWith('assets/mock/'));
      final data = await rootBundle.load(asset);
      expect(data.lengthInBytes, greaterThan(0), reason: '$asset is empty');
    }
  });

  testWidgets('title cards render the bundled sample artwork', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          backgroundColor: Color(0xFF0C0C0C),
          body: Row(
            children: [
              DesktopTitleCard(
                sectionId: 'test',
                item: _horizon,
                width: 160,
                accentColor: Color(0xFFD90429),
              ),
              DesktopTitleCard(
                sectionId: 'test',
                item: _horizon,
                width: 240,
                landscape: true,
                accentColor: Color(0xFFD90429),
              ),
            ],
          ),
        ),
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));

    final images = tester
        .widgetList<Image>(
          find.descendant(
            of: find.byType(DesktopTitleCard),
            matching: find.byType(Image),
          ),
        )
        .map((image) => (image.image as AssetImage).assetName)
        .toList();
    expect(images, [
      'assets/mock/poster_horizon_signal.webp',
      'assets/mock/banner_horizon_signal.webp',
    ]);
  });
}
