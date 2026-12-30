// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_desktop/src/desktop_mock_artwork.dart';
import 'package:tongdon_desktop/src/desktop_title_detail.dart';
import 'package:tongdon_desktop/src/desktop_title_extras.dart';
import 'package:tongdon_networking/tongdon_networking.dart';
import 'package:tongdon_playback/tongdon_playback.dart';

const _longSynopsis =
    'An orbital relay picks up an anomalous deep-space telemetry burst and '
    'the crew must decode it before the signal reaches Earth, uncovering a '
    'conspiracy that stretches across every relay station in the outer ring.';

TitleDetailDto _title({String type = 'movie', String? synopsis}) =>
    TitleDetailDto(
      id: 't-1',
      slug: 'horizon-signal',
      type: type,
      title: 'Horizon Signal',
      maturityRating: 'PG13',
      synopsis: synopsis ?? _longSynopsis,
    );

DesktopTitleExtras _extras() => DesktopTitleExtras.fromApiData({
      'tagline': 'Meet your doom.',
      'genres': ['Science Fiction', 'Action', 'Adventure'],
      'publishAt': '2026-12-16T10:00:00.000Z',
      'runtimeMinutes': 152,
      'viewCount': 284,
      'rating': 7.4,
      'spokenLanguages': ['English', 'French'],
      'productionCountries': ['United States'],
      'productionCompanies': ['Marvel Studios'],
      'castCrew': [
        {'name': 'Ada Lovelace', 'role': 'Actor'},
        {'name': 'Grace Hopper', 'role': 'Director'},
        {'name': 'Alan Turing', 'role': 'Writer'},
      ],
      'relatedTitleIds': ['t-2'],
    });

const _related = [
  TitleSummaryDto(
    id: 't-2',
    slug: 'neon-meridian',
    type: 'movie',
    title: 'Neon Meridian',
    maturityRating: 'PG13',
  ),
];

const _recommended = [
  TitleSummaryDto(
    id: 't-2',
    slug: 'neon-meridian',
    type: 'movie',
    title: 'Neon Meridian',
    maturityRating: 'PG13',
  ),
  TitleSummaryDto(
    id: 't-3',
    slug: 'solar-forge',
    type: 'series',
    title: 'Solar Forge',
    maturityRating: 'TV14',
  ),
];

void main() {
  test('detail helpers cover labels, tabs and formatting fallbacks', () {
    expect(desktopDetailTypeLabel('movie'), 'MOVIE');
    expect(desktopDetailTypeLabel('tv_show'), 'TV SHOW');
    expect(desktopDetailTypeLabel(''), 'VIDEO');
    expect(desktopFormatRuntime(152), '2hr 32min');
    expect(desktopFormatRuntime(120), '2hr');
    expect(desktopFormatRuntime(45), '45min');
    expect(desktopFormatRuntime(null), 'Not specified');
    expect(
        desktopFormatReleaseDate(DateTime(2026, 12, 16)), '16 December 2026');
    expect(desktopFormatReleaseDate(null), 'Not announced');
    expect(desktopJoinMetadata(const ['A', 'B']), 'A, B');
    expect(desktopJoinMetadata(const []), 'Not specified');
    expect(desktopFormatViews(284), '284 views');
    expect(desktopFormatViews(1200), '1.2K views');
    expect(desktopFormatViews(2500000), '2.5M views');

    // Movie/Video menu items.
    final movieTabs = desktopDetailTabsForType('movie');
    expect(movieTabs.map(desktopDetailTabLabel), [
      'Overview',
      'Casts',
      'Crew',
      'Recommended Menu',
      'Related Movies',
      'Reviews',
    ]);
    expect(movieTabs.contains(DesktopDetailTab.episodes), isFalse);
    expect(desktopIsTvLikeType('movie'), isFalse);
    expect(desktopIsTvLikeType('video'), isFalse);

    // TV shows keep the same schema plus Episodes (seasons are chosen inline
    // through the season picker, not a separate side-panel section).
    for (final type in const ['series', 'season', 'episode', 'tv_show']) {
      expect(desktopIsTvLikeType(type), isTrue);
      final tvTabs = desktopDetailTabsForType(type);
      expect(
          tvTabs.map(desktopDetailTabLabel),
          [
            'Overview',
            'Episodes',
            'Casts',
            'Crew',
            'Recommended Menu',
            'Related Movies',
            'Reviews',
          ],
          reason: '$type should include Episodes');
    }
  });

  test('extras parse catalog payload, split cast/crew and tolerate gaps', () {
    final extras = _extras();
    expect(extras.tagline, 'Meet your doom.');
    expect(extras.genres, ['Science Fiction', 'Action', 'Adventure']);
    expect(extras.runtimeMinutes, 152);
    expect(extras.viewCount, 284);
    expect(extras.rating, 7.4);
    expect(extras.spokenLanguages, ['English', 'French']);
    expect(extras.relatedTitleIds, ['t-2']);
    expect(extras.publishAt?.year, 2026);
    expect(extras.cast.map((c) => c.name),
        ['Ada Lovelace', 'Grace Hopper', 'Alan Turing']);
    expect(extras.castMembers.map((c) => c.name), ['Ada Lovelace']);
    expect(
        extras.crewMembers.map((c) => c.name), ['Grace Hopper', 'Alan Turing']);

    const empty = DesktopTitleExtras.empty;
    expect(empty.genres, isEmpty);
    expect(empty.publishAt, isNull);
    expect(empty.cast, isEmpty);
    expect(empty.castMembers, isEmpty);
    expect(empty.crewMembers, isEmpty);
    final partial = DesktopTitleExtras.fromApiData({
      'genres': ['Sci-Fi', '', 42],
      'runtimeMinutes': -5,
      'viewCount': 'not-a-number',
      'rating': 44,
      'publishAt': 'not-a-date',
      'castCrew': [
        {'role': 'Actor'},
        {'name': '  ', 'role': 'Actor'},
        {'name': 'Solo', 'role': ''},
        {'name': 'Keanu Reeves', 'role': 'Neo'},
        {'name': 'David Benioff', 'role': 'Creator'},
      ],
    });
    expect(partial.genres, ['Sci-Fi']);
    expect(partial.runtimeMinutes, isNull);
    expect(partial.viewCount, isNull);
    expect(partial.rating, isNull);
    expect(partial.publishAt, isNull);
    expect(partial.cast.map((c) => c.name),
        ['Solo', 'Keanu Reeves', 'David Benioff']);
    expect(partial.castMembers.map((c) => c.name), ['Solo', 'Keanu Reeves']);
    expect(partial.crewMembers.map((c) => c.name), ['David Benioff']);
    expect(partial.spokenLanguages, isEmpty);
  });

  testWidgets('wide detail page: full-width banner and transparent right panel',
      (tester) async {
    tester.view.physicalSize = const Size(1280, 800);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final controller = PlaybackController();
    addTearDown(controller.dispose);
    var watched = 0;
    var backed = 0;
    TitleSummaryDto? openedRelated;
    TitleSummaryDto? openedRecommended;

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          backgroundColor: const Color(0xFF0C0C0C),
          body: DesktopTitleDetailPage(
            title: _title(),
            extras: _extras(),
            accentColor: const Color(0xFFD90429),
            loadingFlow: false,
            flowError: null,
            savedResumeSeconds: 10,
            playbackController: controller,
            relatedTitles: _related,
            recommendedTitles: _recommended,
            onBack: () => backed++,
            onWatch: () => watched++,
            onStopPlayback: () {},
            onOpenRelated: (item) => openedRelated = item,
            onOpenRecommended: (item) => openedRecommended = item,
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    // Banner fills the whole viewport; the right panel covers ~30% of it.
    final bannerRect =
        tester.getRect(find.byKey(const Key('desktop-detail-artwork')));
    expect(bannerRect, const Rect.fromLTWH(0, 0, 1280, 800));
    final panelRect =
        tester.getRect(find.byKey(const Key('desktop-detail-panel')));
    expect(panelRect.width / 1280, closeTo(0.30, 0.02));
    expect(panelRect.right, closeTo(1280, 0.5));
    // The panel is transparent: it adds no Material/background of its own.
    expect(
      find.descendant(
        of: find.byKey(const Key('desktop-detail-panel')),
        matching: find.byType(Material),
      ),
      findsNothing,
    );
    // The mock title's bundled sample banner backs the full-bleed artwork.
    final bannerImage = tester.widget<Image>(
      find.byKey(const Key('desktop-detail-banner-artwork')),
    );
    expect(
      (bannerImage.image as AssetImage).assetName,
      'assets/mock/banner_horizon_signal.webp',
    );

    // Banner title block: light-weight title without ghost numbering,
    // small meta caption, credit rule, fact strip.
    expect(find.byKey(const Key('desktop-detail-number')), findsNothing);
    expect(find.byKey(const Key('desktop-detail-genres')), findsOneWidget);
    expect(
        find.textContaining('Science Fiction'), findsWidgets);
    expect(find.text('Horizon Signal'), findsOneWidget);
    expect(find.text('HORIZON SIGNAL'), findsNothing);
    expect(find.byKey(const Key('desktop-detail-synopsis')), findsOneWidget);
    expect(find.byKey(const Key('desktop-detail-read-more')), findsOneWidget);
    expect(find.text('Read More'), findsOneWidget);
    await tester.tap(find.byKey(const Key('desktop-detail-read-more')));
    await tester.pumpAndSettle();
    expect(find.text('Read Less'), findsOneWidget);
    expect(find.byKey(const Key('desktop-detail-credit')), findsOneWidget);
    expect(find.textContaining('Marvel Studios'), findsWidgets);
    expect(find.byKey(const Key('desktop-detail-fact-language')),
        findsOneWidget);
    expect(find.byKey(const Key('desktop-detail-fact-release')),
        findsOneWidget);
    expect(find.byKey(const Key('desktop-detail-fact-runtime')),
        findsOneWidget);
    expect(find.byKey(const Key('desktop-detail-fact-country')),
        findsOneWidget);
    expect(find.byKey(const Key('desktop-detail-fact-genre')), findsOneWidget);

    // Banner meta row: runtime, views, score + IMDb badge, maturity badge.
    // (Year and language now live in the fact strip below.)
    expect(find.byKey(const Key('desktop-detail-year')), findsNothing);
    expect(find.text('2hr 32mins'), findsWidgets);
    expect(find.text('284 views'), findsOneWidget);
    expect(find.text('7.4'), findsOneWidget);
    expect(find.byKey(const Key('desktop-detail-imdb')), findsOneWidget);
    expect(find.text('PG13'), findsOneWidget);

    // Banner action buttons.
    expect(find.byKey(const Key('desktop-watch-now')), findsOneWidget);
    expect(find.text('Start Watching'), findsOneWidget);
    expect(find.byKey(const Key('desktop-title-save')), findsOneWidget);
    expect(find.text('Watch List'), findsOneWidget);
    expect(find.byKey(const Key('desktop-title-favorite')), findsOneWidget);
    expect(find.byKey(const Key('desktop-title-share')), findsOneWidget);
    expect(find.byKey(const Key('desktop-title-add')), findsOneWidget);
    expect(find.byKey(const Key('desktop-title-download')), findsOneWidget);
    expect(find.byKey(const Key('desktop-title-back')), findsOneWidget);
    expect(find.byKey(const Key('desktop-resume-banner')), findsOneWidget);
    expect(find.textContaining('10s'), findsOneWidget);

    // Vertical, text-only section menu: movie items in order, no Episodes.
    final tabKeys = [
      'overview',
      'casts',
      'crew',
      'recommendedMenu',
      'relatedMovies',
      'reviews',
    ];
    double? previousY;
    for (final name in tabKeys) {
      final finder = find.byKey(ValueKey('desktop-detail-tab-$name'));
      expect(finder, findsOneWidget);
      final top = tester.getTopLeft(finder).dy;
      if (previousY != null) {
        expect(top, greaterThan(previousY),
            reason: '$name should be stacked below the previous menu item');
      }
      previousY = top;
    }
    expect(find.byKey(const ValueKey('desktop-detail-tab-episodes')),
        findsNothing);
    expect(find.text('Recommended Menu'), findsOneWidget);
    expect(find.text('Related Movies'), findsOneWidget);

    // Overview is open by default and shows tagline + metadata rows.
    expect(find.byKey(const Key('desktop-detail-tagline')), findsOneWidget);
    expect(find.text('"Meet your doom."'), findsOneWidget);
    expect(find.text('16 December 2026'), findsOneWidget);
    expect(find.text('Science Fiction, Action, Adventure'), findsOneWidget);
    expect(find.text('Marvel Studios'), findsOneWidget);
    expect(find.text('Ada Lovelace'), findsNothing);

    // Watch and back callbacks.
    await tester.tap(find.byKey(const Key('desktop-watch-now')));
    await tester.pump();
    expect(watched, 1);
    await tester.tap(find.byKey(const Key('desktop-title-back')));
    await tester.pump();
    expect(backed, 1);

    // Watch List toggles and shows inline notice.
    await tester.tap(find.byKey(const Key('desktop-title-save')));
    await tester.pumpAndSettle();
    expect(find.text('In Watch List'), findsOneWidget);
    expect(find.byKey(const Key('desktop-detail-notice')), findsOneWidget);

    // Favourite / add / download actions report status.
    await tester.tap(find.byKey(const Key('desktop-title-favorite')));
    await tester.pumpAndSettle();
    expect(find.byIcon(Icons.favorite_rounded), findsOneWidget);
    await tester.tap(find.byKey(const Key('desktop-title-add')));
    await tester.pumpAndSettle();
    expect(find.textContaining('added to your playlist'), findsOneWidget);
    await tester.tap(find.byKey(const Key('desktop-title-download')));
    await tester.pumpAndSettle();
    expect(find.textContaining('Downloads are not available'), findsOneWidget);
    await tester.tap(find.byKey(const Key('desktop-title-share')));
    await tester.pumpAndSettle();
    expect(find.textContaining('Share link'), findsOneWidget);

    // Clicking a vertical menu item slides open its content and collapses the
    // previous section.
    await tester.tap(find.byKey(const ValueKey('desktop-detail-tab-casts')));
    await tester.pump(const Duration(milliseconds: 100));
    // Mid-animation the new content is already built (slide/expand running).
    expect(find.text('Ada Lovelace'), findsOneWidget);
    await tester.pumpAndSettle();
    expect(find.text('Ada Lovelace'), findsOneWidget);
    expect(find.byKey(const Key('desktop-detail-tagline')), findsNothing);
    expect(find.byKey(const Key('desktop-detail-cast-0')), findsOneWidget);
    // Cast rows show the bundled sample portrait for the member.
    final castImage = tester
        .widgetList<Image>(
          find.descendant(
            of: find.byKey(const Key('desktop-detail-cast-0')),
            matching: find.byType(Image),
          ),
        )
        .map((image) => (image.image as AssetImage).assetName)
        .toList();
    expect(castImage, [DesktopMockArtwork.castPortraitFor('Ada Lovelace')]);

    await tester.tap(find.byKey(const ValueKey('desktop-detail-tab-crew')));
    await tester.pumpAndSettle();
    expect(find.text('Ada Lovelace'), findsNothing);
    expect(find.text('Grace Hopper'), findsOneWidget);
    expect(find.text('Director'), findsOneWidget);
    expect(find.text('Alan Turing'), findsOneWidget);

    await tester
        .tap(find.byKey(const ValueKey('desktop-detail-tab-recommendedMenu')));
    await tester.pumpAndSettle();
    expect(
        find.byKey(const Key('desktop-detail-recommended-0')), findsOneWidget);
    expect(find.text('Neon Meridian'), findsOneWidget);
    expect(find.text('Solar Forge'), findsOneWidget);
    await tester.tap(find.byKey(const Key('desktop-detail-recommended-0')));
    await tester.pump();
    expect(openedRecommended?.slug, 'neon-meridian');

    await tester
        .tap(find.byKey(const ValueKey('desktop-detail-tab-relatedMovies')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('desktop-detail-related-0')), findsOneWidget);
    await tester.tap(find.byKey(const Key('desktop-detail-related-0')));
    await tester.pump();
    expect(openedRelated?.slug, 'neon-meridian');

    await tester.tap(find.byKey(const ValueKey('desktop-detail-tab-reviews')));
    await tester.pumpAndSettle();
    expect(find.text('No reviews yet.'), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('desktop-detail-tab-overview')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('desktop-detail-tagline')), findsOneWidget);

    // Tapping an already-expanded section collapses it; tapping again expands it.
    await tester.tap(find.byKey(const ValueKey('desktop-detail-tab-overview')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('desktop-detail-tagline')), findsNothing);
    await tester.tap(find.byKey(const ValueKey('desktop-detail-tab-overview')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('desktop-detail-tagline')), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets(
      'TV show detail picks a season inline and swaps episodes on the same screen',
      (tester) async {
    tester.view.physicalSize = const Size(1280, 800);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final controller = PlaybackController();
    addTearDown(controller.dispose);
    TitleSummaryDto? openedEpisode;
    var backCount = 0;

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          backgroundColor: const Color(0xFF0C0C0C),
          body: DesktopTitleDetailPage(
            title: _title(type: 'series', synopsis: 'A short synopsis.'),
            extras: DesktopTitleExtras.fromApiData({
              'genres': ['Drama'],
            }),
            accentColor: const Color(0xFFD90429),
            loadingFlow: false,
            flowError: null,
            playbackController: controller,
            seasons: const [
              TitleSummaryDto(
                id: 't-3',
                slug: 'neon-meridian-s1',
                type: 'season',
                title: 'Season 1',
                maturityRating: 'TV14',
                synopsis: 'The blackout begins.',
              ),
              TitleSummaryDto(
                id: 't-5',
                slug: 'neon-meridian-s2',
                type: 'season',
                title: 'Season 2',
                maturityRating: 'TV14',
                synopsis: 'The conspiracy deepens.',
              ),
            ],
            episodesBySeason: const {
              't-3': [
                TitleSummaryDto(
                  id: 't-4',
                  slug: 'neon-meridian-s1-e1',
                  type: 'episode',
                  title: 'Episode 1: Ghost Relay',
                  maturityRating: 'TV14',
                ),
              ],
              't-5': [
                TitleSummaryDto(
                  id: 't-6',
                  slug: 'neon-meridian-s2-e1',
                  type: 'episode',
                  title: 'Episode 1: Blackout',
                  maturityRating: 'TV14',
                ),
              ],
            },
            onBack: () => backCount++,
            onWatch: () {},
            onStopPlayback: () {},
            onOpenEpisode: (item) => openedEpisode = item,
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    // Short synopsis has no Read More toggle.
    expect(find.byKey(const Key('desktop-detail-read-more')), findsNothing);
    expect(find.byKey(const Key('desktop-detail-year')), findsNothing);
    expect(find.byKey(const Key('desktop-detail-views')), findsNothing);
    expect(find.byKey(const Key('desktop-detail-score')), findsNothing);
    expect(find.byKey(const Key('desktop-detail-imdb')), findsNothing);

    // Season picker is a banner item showing the first season by default.
    final bannerSelector =
        find.byKey(const Key('desktop-detail-season-selector'));
    expect(bannerSelector, findsOneWidget);
    expect(
      find.descendant(of: bannerSelector, matching: find.text('Season 1')),
      findsOneWidget,
    );

    // Episodes sits below Overview; there is no separate Seasons tab.
    final overviewY = tester
        .getTopLeft(find.byKey(const ValueKey('desktop-detail-tab-overview')))
        .dy;
    final episodesY = tester
        .getTopLeft(find.byKey(const ValueKey('desktop-detail-tab-episodes')))
        .dy;
    final castsY = tester
        .getTopLeft(find.byKey(const ValueKey('desktop-detail-tab-casts')))
        .dy;
    expect(overviewY < episodesY && episodesY < castsY, isTrue);
    expect(
        find.byKey(const ValueKey('desktop-detail-tab-seasons')), findsNothing);

    // Episodes tab shows the chosen season's details inline.
    await tester.tap(find.byKey(const ValueKey('desktop-detail-tab-episodes')));
    await tester.pumpAndSettle();
    expect(
      find.byKey(const Key('desktop-detail-episodes-season-selector')),
      findsOneWidget,
    );
    expect(find.text('The blackout begins.'), findsOneWidget);
    expect(find.text('Episode 1: Ghost Relay'), findsOneWidget);
    expect(find.text('Episode 1: Blackout'), findsNothing);

    // Choosing another season swaps the details on the same screen without
    // navigating away.
    await tester
        .tap(find.byKey(const Key('desktop-detail-episodes-season-selector')));
    await tester.pumpAndSettle();
    await tester
        .tap(find.byKey(const ValueKey('desktop-detail-season-option-t-5')));
    await tester.pumpAndSettle();
    expect(find.text('The conspiracy deepens.'), findsOneWidget);
    expect(find.text('The blackout begins.'), findsNothing);
    expect(find.text('Episode 1: Blackout'), findsOneWidget);
    expect(find.text('Episode 1: Ghost Relay'), findsNothing);
    expect(backCount, 0);
    expect(openedEpisode, isNull);
    expect(
      find.descendant(of: bannerSelector, matching: find.text('Season 2')),
      findsOneWidget,
    );

    // The banner picker drives the same selection.
    await tester.tap(bannerSelector);
    await tester.pumpAndSettle();
    await tester
        .tap(find.byKey(const ValueKey('desktop-detail-season-option-t-3')));
    await tester.pumpAndSettle();
    expect(find.text('The blackout begins.'), findsOneWidget);
    expect(find.text('Episode 1: Ghost Relay'), findsOneWidget);
    expect(openedEpisode, isNull);

    // Episodes still open the episode page.
    await tester.tap(find.byKey(const Key('desktop-detail-episode-0')));
    await tester.pump();
    expect(openedEpisode?.slug, 'neon-meridian-s1-e1');
    expect(tester.takeException(), isNull);
  });

  testWidgets('season page preselects itself and lists its own episodes',
      (tester) async {
    tester.view.physicalSize = const Size(1280, 800);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final controller = PlaybackController();
    addTearDown(controller.dispose);

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          backgroundColor: const Color(0xFF0C0C0C),
          body: DesktopTitleDetailPage(
            title: TitleDetailDto(
              id: 't-5',
              slug: 'neon-meridian-s2',
              type: 'season',
              title: 'Season 2',
              maturityRating: 'TV14',
              synopsis: 'The conspiracy deepens.',
            ),
            extras: DesktopTitleExtras.empty,
            accentColor: const Color(0xFFD90429),
            loadingFlow: false,
            flowError: null,
            playbackController: controller,
            seasons: const [
              TitleSummaryDto(
                id: 't-3',
                slug: 'neon-meridian-s1',
                type: 'season',
                title: 'Season 1',
                maturityRating: 'TV14',
              ),
              TitleSummaryDto(
                id: 't-5',
                slug: 'neon-meridian-s2',
                type: 'season',
                title: 'Season 2',
                maturityRating: 'TV14',
              ),
            ],
            episodesBySeason: const {
              't-3': [
                TitleSummaryDto(
                  id: 't-4',
                  slug: 'neon-meridian-s1-e1',
                  type: 'episode',
                  title: 'Episode 1: Ghost Relay',
                  maturityRating: 'TV14',
                ),
              ],
              't-5': [
                TitleSummaryDto(
                  id: 't-6',
                  slug: 'neon-meridian-s2-e1',
                  type: 'episode',
                  title: 'Episode 1: Blackout',
                  maturityRating: 'TV14',
                ),
              ],
            },
            onBack: () {},
            onWatch: () {},
            onStopPlayback: () {},
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    final bannerSelector =
        find.byKey(const Key('desktop-detail-season-selector'));
    expect(
      find.descendant(of: bannerSelector, matching: find.text('Season 2')),
      findsOneWidget,
    );
    await tester.tap(find.byKey(const ValueKey('desktop-detail-tab-episodes')));
    await tester.pumpAndSettle();
    expect(find.text('Episode 1: Blackout'), findsOneWidget);
    expect(find.text('Episode 1: Ghost Relay'), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('narrow detail page stacks and shows honest fallbacks',
      (tester) async {
    tester.view.physicalSize = const Size(620, 700);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final controller = PlaybackController();
    addTearDown(controller.dispose);
    var watched = 0;

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          backgroundColor: const Color(0xFF0C0C0C),
          body: DesktopTitleDetailPage(
            title: _title(type: 'episode', synopsis: ''),
            extras: DesktopTitleExtras.empty,
            accentColor: const Color(0xFFD90429),
            loadingFlow: false,
            flowError: 'Geo-blocked in current region.',
            playbackController: controller,
            onBack: () {},
            onWatch: () => watched++,
            onStopPlayback: () {},
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.byKey(const Key('desktop-title-scroll')), findsOneWidget);
    expect(find.byKey(const Key('desktop-detail-artwork')), findsOneWidget);
    expect(find.byKey(const Key('desktop-detail-panel')), findsOneWidget);
    // Empty extras: no credit rule and no fact cells (only honest fallbacks).
    expect(find.byKey(const Key('desktop-detail-credit')), findsNothing);
    expect(find.byKey(const Key('desktop-detail-fact-language')), findsNothing);
    expect(find.byKey(const Key('desktop-detail-fact-release')), findsNothing);
    expect(find.text('Horizon Signal'), findsWidgets);
    expect(find.text('HORIZON SIGNAL'), findsNothing);
    expect(find.text('No synopsis available for this title.'), findsOneWidget);
    expect(find.text('Geo-blocked in current region.'), findsOneWidget);
    expect(
        find.byKey(const Key('desktop-detail-tab-episodes')), findsOneWidget);

    await tester.tap(find.byKey(const Key('desktop-watch-now')));
    await tester.pump();
    expect(watched, 1);

    // The stacked layout puts the panel below the banner, so bring each tab
    // into view before tapping it.
    Future<void> tapTab(String name) async {
      final finder = find.byKey(ValueKey('desktop-detail-tab-$name'));
      await tester.ensureVisible(finder);
      await tester.pumpAndSettle();
      await tester.tap(finder);
      await tester.pumpAndSettle();
    }

    await tapTab('episodes');
    expect(find.text('No episodes listed yet.'), findsOneWidget);

    await tapTab('casts');
    expect(find.text('No cast information yet.'), findsOneWidget);

    await tapTab('crew');
    expect(find.text('No crew information yet.'), findsOneWidget);

    await tapTab('recommendedMenu');
    expect(find.text('No recommendations yet.'), findsOneWidget);

    await tapTab('relatedMovies');
    expect(find.text('No related titles yet.'), findsOneWidget);

    await tapTab('reviews');
    expect(find.text('No reviews yet.'), findsOneWidget);

    // Overview fallbacks: missing release/runtime show Not specified/announced.
    await tapTab('overview');
    expect(find.text('Not announced'), findsOneWidget);
    // Runtime, genre, languages, countries and companies fall back.
    expect(find.text('Not specified'), findsNWidgets(5));
    expect(tester.takeException(), isNull);
  });
}
