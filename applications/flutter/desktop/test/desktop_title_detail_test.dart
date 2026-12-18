// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_desktop/src/desktop_title_detail.dart';
import 'package:tongdon_desktop/src/desktop_title_extras.dart';
import 'package:tongdon_networking/tongdon_networking.dart';
import 'package:tongdon_playback/tongdon_playback.dart';

TitleDetailDto _title({String type = 'movie'}) => TitleDetailDto(
      id: 't-1',
      slug: 'horizon-signal',
      type: type,
      title: 'Horizon Signal',
      maturityRating: 'PG13',
      synopsis: 'An orbital relay picks up an anomalous telemetry burst.',
    );

DesktopTitleExtras _extras() => DesktopTitleExtras.fromApiData({
      'tagline': 'Meet your doom.',
      'genres': ['Science Fiction', 'Action', 'Adventure'],
      'publishAt': '2026-12-16T10:00:00.000Z',
      'runtimeMinutes': 152,
      'spokenLanguages': ['English'],
      'productionCountries': ['United States'],
      'productionCompanies': ['Marvel Studios'],
      'castCrew': [
        {'name': 'Ada Lovelace', 'role': 'Actor'},
        {'name': 'Grace Hopper', 'role': 'Director'},
      ],
      'relatedTitleIds': ['t-2'],
    });

void main() {
  test('detail formatting helpers cover values and fallbacks', () {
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
  });

  test('extras parse catalog payload and tolerate missing fields', () {
    final extras = _extras();
    expect(extras.tagline, 'Meet your doom.');
    expect(extras.genres, ['Science Fiction', 'Action', 'Adventure']);
    expect(extras.runtimeMinutes, 152);
    expect(extras.cast.map((c) => c.name), ['Ada Lovelace', 'Grace Hopper']);
    expect(extras.cast.first.role, 'Actor');
    expect(extras.relatedTitleIds, ['t-2']);
    expect(extras.publishAt?.year, 2026);

    const empty = DesktopTitleExtras.empty;
    expect(empty.genres, isEmpty);
    expect(empty.publishAt, isNull);
    expect(empty.cast, isEmpty);
    final partial = DesktopTitleExtras.fromApiData({
      'genres': ['Sci-Fi', '', 42],
      'runtimeMinutes': -5,
      'publishAt': 'not-a-date',
      'castCrew': [
        {'role': 'Actor'},
        {'name': '  ', 'role': 'Actor'},
        {'name': 'Solo', 'role': ''},
      ],
    });
    expect(partial.genres, ['Sci-Fi']);
    expect(partial.runtimeMinutes, isNull);
    expect(partial.publishAt, isNull);
    expect(partial.cast.map((c) => c.name), ['Solo']);
    expect(partial.spokenLanguages, isEmpty);
  });

  testWidgets('wide detail page renders mockup layout and switches tabs',
      (tester) async {
    tester.view.physicalSize = const Size(1280, 800);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final controller = PlaybackController();
    addTearDown(controller.dispose);
    var watched = 0;
    var backed = 0;
    TitleSummaryDto? opened;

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
            relatedTitles: const [
              TitleSummaryDto(
                id: 't-2',
                slug: 'neon-meridian',
                type: 'movie',
                title: 'Neon Meridian',
                maturityRating: 'PG13',
              ),
            ],
            onBack: () => backed++,
            onWatch: () => watched++,
            onStopPlayback: () {},
            onOpenRelated: (item) => opened = item,
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    // Left artwork plate with rating badge, title, type tag and actions.
    expect(find.byKey(const Key('desktop-detail-artwork')), findsOneWidget);
    expect(find.byKey(const Key('desktop-detail-rating')), findsOneWidget);
    expect(find.text('PG13'), findsOneWidget);
    expect(find.byKey(const Key('desktop-detail-title')), findsOneWidget);
    expect(find.text('Horizon Signal'), findsOneWidget);
    expect(find.text('MOVIE'), findsOneWidget);
    expect(find.byKey(const Key('desktop-watch-now')), findsOneWidget);
    expect(find.byKey(const Key('desktop-title-trailer')), findsOneWidget);
    expect(find.byKey(const Key('desktop-title-save')), findsOneWidget);
    expect(find.byKey(const Key('desktop-title-share')), findsOneWidget);
    expect(find.byKey(const Key('desktop-title-back')), findsOneWidget);

    // Artwork takes 80% of the content width, the side panel 20%.
    final artworkRect =
        tester.getRect(find.byKey(const Key('desktop-detail-artwork')));
    final panelRect =
        tester.getRect(find.byKey(const Key('desktop-detail-panel')));
    expect(artworkRect.right < panelRect.left, isTrue);
    expect(
      artworkRect.width / (artworkRect.width + panelRect.width),
      closeTo(0.8, 0.01),
    );
    expect(
      panelRect.width / (artworkRect.width + panelRect.width),
      closeTo(0.2, 0.01),
    );

    // Right panel: tabs, tagline, synopsis, metadata rows, resume banner.
    expect(find.byKey(const Key('desktop-detail-panel')), findsOneWidget);
    expect(find.text('Overview'), findsOneWidget);
    expect(find.text('Casts'), findsOneWidget);
    expect(find.text('Reviews'), findsOneWidget);
    expect(find.text('Related'), findsOneWidget);
    expect(find.byKey(const Key('desktop-detail-tagline')), findsOneWidget);
    expect(find.text('"Meet your doom."'), findsOneWidget);
    expect(find.text('An orbital relay picks up an anomalous telemetry burst.'),
        findsOneWidget);
    expect(find.text('16 December 2026'), findsOneWidget);
    expect(find.text('2hr 32min'), findsOneWidget);
    expect(find.text('Science Fiction, Action, Adventure'), findsOneWidget);
    expect(find.text('English'), findsOneWidget);
    expect(find.text('United States'), findsOneWidget);
    expect(find.text('Marvel Studios'), findsOneWidget);
    expect(find.byKey(const Key('desktop-resume-banner')), findsOneWidget);
    expect(find.textContaining('10s'), findsOneWidget);

    // Watch and back callbacks.
    await tester.tap(find.byKey(const Key('desktop-watch-now')));
    await tester.pump();
    expect(watched, 1);
    await tester.tap(find.byKey(const Key('desktop-title-back')));
    await tester.pump();
    expect(backed, 1);

    // Save toggles state, trailer/share surface inline notices.
    await tester.tap(find.byKey(const Key('desktop-title-save')));
    await tester.pump();
    expect(find.byIcon(Icons.bookmark_rounded), findsOneWidget);
    expect(find.byKey(const Key('desktop-detail-notice')), findsOneWidget);

    await tester.tap(find.byKey(const Key('desktop-title-trailer')));
    await tester.pump();
    expect(find.textContaining('Trailer is not available'), findsOneWidget);

    await tester.tap(find.byKey(const Key('desktop-title-share')));
    await tester.pumpAndSettle();
    expect(
      find.textContaining(RegExp('share', caseSensitive: false)),
      findsWidgets,
    );

    // Casts tab lists cast credits.
    await tester.tap(find.byKey(const ValueKey('desktop-detail-tab-casts')));
    await tester.pumpAndSettle();
    expect(find.text('Ada Lovelace'), findsOneWidget);
    expect(find.text('Grace Hopper'), findsOneWidget);
    expect(find.text('Director'), findsOneWidget);

    // Reviews tab shows an honest empty state.
    await tester.tap(find.byKey(const ValueKey('desktop-detail-tab-reviews')));
    await tester.pumpAndSettle();
    expect(find.text('No reviews yet.'), findsOneWidget);

    // Related tab lists related titles and opens them.
    await tester.tap(find.byKey(const ValueKey('desktop-detail-tab-related')));
    await tester.pumpAndSettle();
    expect(find.text('Neon Meridian'), findsOneWidget);
    await tester.tap(find.text('Neon Meridian'));
    await tester.pump();
    expect(opened?.slug, 'neon-meridian');

    // Back to overview.
    await tester.tap(find.byKey(const ValueKey('desktop-detail-tab-overview')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('desktop-detail-synopsis')), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('narrow detail page stacks and shows fallbacks without overflow',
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
            title: _title(type: 'episode'),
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
    expect(find.text('EPISODE'), findsOneWidget);
    expect(find.text('Not announced'), findsOneWidget);
    expect(find.text('Not specified'), findsNWidgets(5));
    expect(find.text('Geo-blocked in current region.'), findsOneWidget);

    await tester.tap(find.byKey(const Key('desktop-watch-now')));
    await tester.pump();
    expect(watched, 1);

    await tester.tap(find.byKey(const ValueKey('desktop-detail-tab-casts')));
    await tester.pumpAndSettle();
    expect(find.text('No cast information yet.'), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('desktop-detail-tab-related')));
    await tester.pumpAndSettle();
    expect(find.text('No related titles yet.'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
