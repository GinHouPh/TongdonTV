// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_desktop/src/desktop_live_tv.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

final DateTime _now = DateTime(2026, 12, 18, 15, 37);

Future<void> _pumpPage(
  WidgetTester tester, {
  DateTime? now,
  Size size = const Size(1400, 900),
  void Function(DesktopLiveChannel, DesktopLiveProgramme)? onPlay,
  DesktopLiveTvGuideConfig guide = const DesktopLiveTvGuideConfig(),
  List<DesktopLiveChannel>? channels,
}) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  await tester.pumpWidget(
    MaterialApp(
      debugShowCheckedModeBanner: false,
      home: Scaffold(
        backgroundColor: const Color(0xFF101116),
        body: SingleChildScrollView(
          child: DesktopLiveTvPage(
            now: now ?? _now,
            onPlayProgramme: onPlay,
            guide: guide,
            channels: channels,
          ),
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

String? _textOf(WidgetTester tester, Key key) {
  return tester.widget<Text>(find.byKey(key)).data;
}

void main() {
  group('Desktop Live TV mock schedule', () {
    test('is deterministic and gives every channel one contiguous live slot',
        () {
      final first = buildDesktopLiveTvSchedule(now: _now);
      final second = buildDesktopLiveTvSchedule(now: _now);

      expect(first.map((c) => c.id).toList(),
          ['one', 'cinema', 'stories', 'news', 'kids']);
      expect(second.length, first.length);
      for (var c = 0; c < first.length; c++) {
        final channel = first[c];
        final twin = second[c];
        expect(channel.name, twin.name);
        expect(channel.programmes.length, twin.programmes.length);

        final live = channel.programmes
            .where((programme) => programme.isLiveAt(_now))
            .toList();
        expect(live.length, 1,
            reason: '${channel.id} should have exactly one live slot');
        expect(channel.programmeAt(_now)!.id, live.single.id);
        expect(live.single.artworkAsset, isNotNull);
        expect(live.single.progressAt(_now), greaterThan(0));
        expect(live.single.progressAt(_now), lessThan(1));

        for (var i = 0; i < channel.programmes.length; i++) {
          final programme = channel.programmes[i];
          expect(programme.title, twin.programmes[i].title);
          expect(programme.end.isAfter(programme.start), isTrue);
          expect(programme.progressAt(_now), inInclusiveRange(0, 1));
          if (i > 0) {
            expect(programme.start, channel.programmes[i - 1].end);
          }
        }
      }

      final cinema = first[1];
      expect(cinema.programmes.every((programme) => programme.isMovie), isTrue);
      expect(cinema.programmes.first.episode, isNull);

      expect(desktopLiveFormatClock(DateTime(2026, 12, 18, 9, 5)), '09:05');
      expect(desktopLiveFormatHour(DateTime(2026, 12, 18, 9, 30)), '09:00');
      expect(
          desktopLiveFormatDate(DateTime(2026, 12, 18)), 'Friday, 18 December');
    });
  });

  group('Desktop Live TV guide bindings', () {
    test('default config keeps all bundled mock channels', () {
      final channels = buildDesktopLiveTvGuideChannels(
        now: _now,
        config: const DesktopLiveTvGuideConfig(),
      );
      expect(channels.map((c) => c.id).toList(),
          ['one', 'cinema', 'stories', 'news', 'kids']);
    });

    test('explicit bindings match mock channels and synthesize the rest', () {
      const guide = DesktopLiveTvGuideConfig(
        hasChannelSource: true,
        channels: [
          DesktopLiveChannelRef(id: 't-cinema', name: 'Tongdon Cinema'),
          DesktopLiveChannelRef(id: 't-custom', name: 'Custom Sports'),
        ],
      );
      final channels =
          buildDesktopLiveTvGuideChannels(now: _now, config: guide);
      expect(channels.map((c) => c.id).toList(), ['cinema', 't-custom']);
      expect(channels.first.name, 'Tongdon Cinema');
      expect(channels.first.category, 'Movies');

      final custom = channels[1];
      expect(custom.name, 'Custom Sports');
      expect(custom.category, 'Live');
      expect(custom.monogram, 'CS');
      expect(custom.logoLabel, 'Custom Sports');
      expect(custom.programmes, isNotEmpty);
      expect(
        custom.programmes.where((programme) => programme.isLiveAt(_now)),
        hasLength(1),
      );

      final again = buildDesktopLiveTvGuideChannels(now: _now, config: guide);
      expect(
        again.last.programmes.map((p) => p.title).toList(),
        custom.programmes.map((p) => p.title).toList(),
      );
    });

    test('genre filter and max channels narrow the resolved list', () {
      const byGenre = DesktopLiveTvGuideConfig(genres: ['news']);
      expect(
        buildDesktopLiveTvGuideChannels(now: _now, config: byGenre)
            .map((c) => c.id)
            .toList(),
        ['news'],
      );

      const limited = DesktopLiveTvGuideConfig(maxChannels: 2);
      expect(
        buildDesktopLiveTvGuideChannels(now: _now, config: limited)
            .map((c) => c.id)
            .toList(),
        ['one', 'cinema'],
      );
    });

    test('explicit source with no resolved channels yields an empty list', () {
      const guide = DesktopLiveTvGuideConfig(hasChannelSource: true);
      expect(
        buildDesktopLiveTvGuideChannels(now: _now, config: guide),
        isEmpty,
      );
    });
  });

  group('DesktopLiveTvPage', () {
    testWidgets('hero shows live programme, progress marker and next programme',
        (tester) async {
      final channels = buildDesktopLiveTvSchedule(now: _now);
      final first = channels.first;
      final live = first.programmeAt(_now)!;
      final next = first.programmes[first.programmes.indexOf(live) + 1];

      await _pumpPage(tester);

      expect(find.byKey(const Key('desktop-live-tv-page')), findsOneWidget);
      expect(find.byKey(const Key('desktop-live-hero')), findsOneWidget);
      expect(_textOf(tester, const Key('desktop-live-hero-title')), live.title);
      expect(
        _textOf(tester, const Key('desktop-live-hero-eyebrow')),
        'Friday, 18 December \u00b7 ${live.episode}',
      );
      expect(find.byKey(const Key('desktop-live-progress')), findsOneWidget);
      expect(find.byKey(const ValueKey('desktop-live-progress-elapsed')),
          findsOneWidget);
      expect(find.byKey(const ValueKey('desktop-live-progress-marker')),
          findsOneWidget);
      expect(find.text('Next Programme'), findsOneWidget);
      expect(_textOf(tester, const Key('desktop-live-next-title')), next.title);

      expect(find.text('Now on Live TV'), findsOneWidget);
      expect(find.text('Movies'), findsOneWidget);

      // Timeline header starts at the current hour and spans four hours.
      expect(_textOf(tester, const ValueKey('desktop-live-time-0')), '15:00');
      expect(_textOf(tester, const ValueKey('desktop-live-time-4')), '19:00');
      expect(
          find.byKey(const Key('desktop-live-window-marker')), findsOneWidget);

      // One row per channel and the live programme carries the LIVE badge.
      expect(find.byKey(const Key('desktop-live-epg-grid')), findsOneWidget);
      for (final channel in channels) {
        expect(find.byKey(ValueKey('desktop-live-row-${channel.id}')),
            findsOneWidget);
      }
      expect(find.text('LIVE'), findsWidgets);
      expect(find.text('REPLAY'), findsWidgets);

      // Floating preview overlays the grid with the selected programme.
      expect(find.byKey(const Key('desktop-live-preview')), findsOneWidget);
      expect(find.text('LIVE \u00b7 ${live.title}'), findsWidgets);
      expect(tester.takeException(), isNull);
    });

    testWidgets('tapping a cell updates the hero and play reports the choice',
        (tester) async {
      final channels = buildDesktopLiveTvSchedule(now: _now);
      final cinema = channels[1];
      final cinemaLive = cinema.programmeAt(_now)!;
      final played = <String>[];

      await _pumpPage(
        tester,
        onPlay: (channel, programme) =>
            played.add('${channel.id}:${programme.id}'),
      );

      final cell = find
          .byKey(ValueKey('desktop-live-cell-${cinema.id}-${cinemaLive.id}'));
      expect(cell, findsOneWidget);
      await tester.ensureVisible(cell);
      await tester.pumpAndSettle();
      await tester.tap(cell);
      await tester.pumpAndSettle();

      expect(_textOf(tester, const Key('desktop-live-hero-title')),
          cinemaLive.title);
      expect(_textOf(tester, const Key('desktop-live-hero-eyebrow')),
          'Friday, 18 December');
      expect(find.text('LIVE \u00b7 ${cinemaLive.title}'), findsOneWidget);

      final play = find
          .byKey(ValueKey('desktop-live-play-${cinema.id}-${cinemaLive.id}'));
      await tester.ensureVisible(play);
      await tester.pumpAndSettle();
      await tester.tap(play);
      await tester.pumpAndSettle();
      expect(played, ['${cinema.id}:${cinemaLive.id}']);
    });

    testWidgets('Movies tab and channel filter narrow the visible rows',
        (tester) async {
      final channels = buildDesktopLiveTvSchedule(now: _now);
      final cinemaLive = channels[1].programmeAt(_now)!;
      final newsLive = channels[3].programmeAt(_now)!;

      await _pumpPage(tester);

      expect(
          find.byKey(const ValueKey('desktop-live-row-one')), findsOneWidget);
      expect(
          find.byKey(const ValueKey('desktop-live-row-news')), findsOneWidget);

      await tester.tap(find.byKey(const ValueKey('desktop-live-tab-movies')));
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('desktop-live-row-cinema')),
          findsOneWidget);
      expect(find.byKey(const ValueKey('desktop-live-row-news')), findsNothing);
      expect(find.byKey(const ValueKey('desktop-live-row-kids')), findsNothing);
      expect(_textOf(tester, const Key('desktop-live-hero-title')),
          cinemaLive.title);

      await tester.tap(find.byKey(const ValueKey('desktop-live-tab-now')));
      await tester.pumpAndSettle();
      expect(
          find.byKey(const ValueKey('desktop-live-row-one')), findsOneWidget);

      await tester.tap(find.byKey(const Key('desktop-live-channel-filter')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('desktop-live-filter-news')));
      await tester.pumpAndSettle();

      expect(
          find.byKey(const ValueKey('desktop-live-row-news')), findsOneWidget);
      expect(find.byKey(const ValueKey('desktop-live-row-one')), findsNothing);
      expect(_textOf(tester, const Key('desktop-live-hero-title')),
          newsLive.title);
      expect(find.text('All channels'), findsNothing);

      // With News selected, the Movies tab has no rows and shows a message.
      await tester.tap(find.byKey(const ValueKey('desktop-live-tab-movies')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('desktop-live-empty')), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('timeline paging shifts the hour labels', (tester) async {
      await _pumpPage(tester);

      expect(_textOf(tester, const ValueKey('desktop-live-time-0')), '15:00');
      await tester.tap(find.byKey(const Key('desktop-live-window-next')));
      await tester.pumpAndSettle();
      expect(_textOf(tester, const ValueKey('desktop-live-time-0')), '16:00');
      expect(_textOf(tester, const ValueKey('desktop-live-time-4')), '20:00');

      await tester.tap(find.byKey(const Key('desktop-live-window-prev')));
      await tester.pumpAndSettle();
      expect(_textOf(tester, const ValueKey('desktop-live-time-0')), '15:00');
      expect(_textOf(tester, const ValueKey('desktop-live-time-4')), '19:00');
    });

    testWidgets('pinned hero keeps the first channel and hides Movies tab',
        (tester) async {
      final channels = buildDesktopLiveTvSchedule(now: _now);
      final firstLive = channels.first.programmeAt(_now)!;
      final cinemaLive = channels[1].programmeAt(_now)!;

      await _pumpPage(
        tester,
        guide: const DesktopLiveTvGuideConfig(
          pinHeroToFirstChannel: true,
          showMoviesTab: false,
        ),
      );

      expect(
          find.byKey(const ValueKey('desktop-live-tab-movies')), findsNothing);
      expect(find.text('Movies'), findsNothing);
      expect(_textOf(tester, const Key('desktop-live-hero-title')),
          firstLive.title);

      final cell =
          find.byKey(ValueKey('desktop-live-cell-cinema-${cinemaLive.id}'));
      await tester.ensureVisible(cell);
      await tester.pumpAndSettle();
      await tester.tap(cell);
      await tester.pumpAndSettle();

      // Selection changes, but the pinned hero stays on channel one.
      expect(_textOf(tester, const Key('desktop-live-hero-title')),
          firstLive.title);
      expect(tester.takeException(), isNull);
    });

    testWidgets('explicit source with no channels shows the empty state',
        (tester) async {
      await _pumpPage(
        tester,
        guide: const DesktopLiveTvGuideConfig(hasChannelSource: true),
      );

      expect(find.byKey(const Key('desktop-live-empty')), findsOneWidget);
      expect(find.byKey(const Key('desktop-live-hero')), findsNothing);
      expect(find.byKey(const Key('desktop-live-epg-grid')), findsNothing);
      expect(tester.takeException(), isNull);
    });

    testWidgets('renders without overflow on compact widths', (tester) async {
      await _pumpPage(tester, size: const Size(760, 800));

      expect(find.byKey(const Key('desktop-live-hero-title')), findsOneWidget);
      expect(find.text('Next Programme'), findsNothing);
      expect(find.byKey(const Key('desktop-live-epg-grid')), findsOneWidget);
      expect(find.byKey(const Key('desktop-live-preview')), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('renders a fetched schedule override instead of the mock',
        (tester) async {
      final fetched = desktopLiveChannelsFromSchedule(const [
        LiveTvChannelDto(
          id: 'ch-news',
          slug: 'tongdon-news',
          name: 'Tongdon News',
          category: 'News',
          genres: ['News'],
          programmes: [
            LiveTvProgrammeDto(
              id: 'np-1',
              title: 'Morning Briefing',
              description: 'Headlines',
              episode: 'Bulletin 1',
              start: '2026-12-18T14:00:00',
              end: '2026-12-18T16:00:00',
              isMovie: false,
            ),
            LiveTvProgrammeDto(
              id: 'np-2',
              title: 'Midday Report',
              description: 'Analysis',
              episode: 'Bulletin 2',
              start: '2026-12-18T16:00:00',
              end: '2026-12-18T17:00:00',
              isMovie: false,
            ),
          ],
        ),
      ]);

      await _pumpPage(tester, channels: fetched);

      expect(find.byKey(const ValueKey('desktop-live-row-ch-news')),
          findsOneWidget);
      expect(
          find.byKey(const ValueKey('desktop-live-row-one')), findsNothing);
      expect(_textOf(tester, const Key('desktop-live-hero-title')),
          'Morning Briefing');
      expect(find.byKey(const ValueKey('desktop-live-cell-ch-news-np-1')),
          findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  });

  group('Desktop Live TV fetched schedule mapping', () {
    test('maps backend channels, sorted programmes and bundled artwork', () {
      final channels = desktopLiveChannelsFromSchedule(const [
        LiveTvChannelDto(
          id: 'ch-news',
          slug: 'tongdon-news',
          name: 'Tongdon News',
          channelNumber: '2',
          streamUrl: 'https://stream.example/news.m3u8',
          category: 'News',
          genres: ['News', 'Politics'],
          artworkUrl: 'https://img.example/news.jpg',
          programmes: [
            LiveTvProgrammeDto(
              id: 'p-2',
              title: 'Late Bulletin',
              description: 'Evening news',
              episode: 'Bulletin 2',
              start: '2026-12-18T16:00:00.000Z',
              end: '2026-12-18T17:00:00.000Z',
              isMovie: false,
            ),
            LiveTvProgrammeDto(
              id: 'p-1',
              title: 'Lunchtime Film',
              description: '',
              episode: 'Extras',
              start: '2026-12-18T14:00:00.000Z',
              end: '2026-12-18T15:30:00.000Z',
              isMovie: true,
            ),
          ],
        ),
        LiveTvChannelDto(
          id: 'ch-empty',
          slug: 'empty-channel',
          name: 'Empty Channel',
          category: 'Live',
          genres: [],
          programmes: [],
        ),
        LiveTvChannelDto(
          id: 'ch-broken',
          slug: 'broken-range',
          name: 'Broken Range',
          category: 'Movies',
          genres: [],
          programmes: [
            LiveTvProgrammeDto(
              id: 'bad',
              title: 'Zero Length',
              description: '',
              start: '2026-12-18T16:00:00.000Z',
              end: '2026-12-18T16:00:00.000Z',
              isMovie: false,
            ),
          ],
        ),
      ]);

      // Channels without a valid programme are skipped.
      expect(channels, hasLength(1));
      final news = channels.single;
      expect(news.id, 'ch-news');
      expect(news.slug, 'tongdon-news');
      expect(news.name, 'Tongdon News');
      expect(news.logoLabel, 'Tongdon News');
      expect(news.monogram, 'TN');
      expect(news.category, 'News');
      expect(news.genres, ['News', 'Politics']);
      expect(news.heroArtwork, 'assets/mock/banner_tv_shows.webp');

      // Programmes are ordered by start time.
      expect(news.programmes.map((p) => p.id).toList(), ['p-1', 'p-2']);
      final film = news.programmes.first;
      expect(film.channelId, 'ch-news');
      expect(film.title, 'Lunchtime Film');
      expect(film.description, '');
      expect(film.isMovie, isTrue);
      expect(film.episode, isNull);
      expect(film.start, DateTime.utc(2026, 12, 18, 14).toLocal());
      expect(film.end, DateTime.utc(2026, 12, 18, 15, 30).toLocal());
      expect(film.artworkAsset, startsWith('assets/mock/'));

      final bulletin = news.programmes.last;
      expect(bulletin.episode, 'Bulletin 2');
      expect(bulletin.isMovie, isFalse);
      expect(bulletin.artworkAsset, startsWith('assets/mock/'));
      expect(bulletin.artworkAsset, isNot(film.artworkAsset));
    });

    test('hero artwork follows the channel category with a Live TV fallback',
        () {
      expect(desktopLiveHeroArtworkForCategory('Movies'),
          'assets/mock/banner_movies.webp');
      expect(desktopLiveHeroArtworkForCategory('Drama'),
          'assets/mock/banner_dramas.webp');
      expect(desktopLiveHeroArtworkForCategory('Stories'),
          'assets/mock/banner_dramas.webp');
      expect(desktopLiveHeroArtworkForCategory('News'),
          'assets/mock/banner_tv_shows.webp');
      expect(desktopLiveHeroArtworkForCategory('TV Shows'),
          'assets/mock/banner_tv_shows.webp');
      expect(desktopLiveHeroArtworkForCategory('Kids'),
          'assets/mock/banner_mix.webp');
      expect(desktopLiveHeroArtworkForCategory('Family'),
          'assets/mock/banner_mix.webp');
      expect(desktopLiveHeroArtworkForCategory('Entertainment'),
          'assets/mock/banner_live_tv.webp');
      expect(desktopLiveHeroArtworkForCategory(''),
          'assets/mock/banner_live_tv.webp');
    });

    List<DesktopLiveChannel> fetchedChannels() =>
        desktopLiveChannelsFromSchedule(const [
          LiveTvChannelDto(
            id: 'ch-news',
            slug: 'tongdon-news',
            name: 'Tongdon News',
            category: 'News',
            genres: ['News'],
            programmes: [
              LiveTvProgrammeDto(
                id: 'np-1',
                title: 'Morning Briefing',
                description: '',
                start: '2026-12-18T14:00:00',
                end: '2026-12-18T16:00:00',
                isMovie: false,
              ),
            ],
          ),
          LiveTvChannelDto(
            id: 'ch-cinema',
            slug: 'tongdon-cinema',
            name: 'Tongdon Cinema',
            category: 'Movies',
            genres: ['Movies', 'Drama'],
            programmes: [
              LiveTvProgrammeDto(
                id: 'cp-1',
                title: 'Harbour Film',
                description: '',
                start: '2026-12-18T14:00:00',
                end: '2026-12-18T16:00:00',
                isMovie: true,
              ),
            ],
          ),
        ]);

    test('fetched channels replace the mock list and respect filters', () {
      final available = fetchedChannels();

      final all = buildDesktopLiveTvGuideChannels(
        now: _now,
        config: const DesktopLiveTvGuideConfig(),
        available: available,
      );
      expect(all.map((c) => c.id).toList(), ['ch-news', 'ch-cinema']);

      final newsOnly = buildDesktopLiveTvGuideChannels(
        now: _now,
        config: const DesktopLiveTvGuideConfig(genres: ['news']),
        available: available,
      );
      expect(newsOnly.map((c) => c.id).toList(), ['ch-news']);

      final limited = buildDesktopLiveTvGuideChannels(
        now: _now,
        config: const DesktopLiveTvGuideConfig(maxChannels: 1),
        available: available,
      );
      expect(limited.map((c) => c.id).toList(), ['ch-news']);
    });

    test('bindings match fetched channels by slug, id or name and skip misses',
        () {
      final available = fetchedChannels();

      final resolved = buildDesktopLiveTvGuideChannels(
        now: _now,
        config: const DesktopLiveTvGuideConfig(
          hasChannelSource: true,
          channels: [
            DesktopLiveChannelRef(
              id: '',
              name: 'Renamed News',
              slug: 'tongdon-news',
            ),
            DesktopLiveChannelRef(id: 'ch-cinema', name: ''),
            DesktopLiveChannelRef(id: 'missing-id', name: 'Missing Channel'),
          ],
        ),
        available: available,
      );

      // The unmatched explicit binding is skipped for fetched schedule data.
      expect(resolved.map((c) => c.id).toList(), ['ch-news', 'ch-cinema']);
      expect(resolved.first.name, 'Renamed News');
      expect(resolved.first.slug, 'tongdon-news');
      expect(resolved.first.logoLabel, 'Renamed News');
      expect(resolved.first.monogram, 'RN');
      expect(resolved.first.heroArtwork, 'assets/mock/banner_tv_shows.webp');
      expect(resolved.last.name, 'Tongdon Cinema');
      expect(resolved.last.slug, 'tongdon-cinema');
      expect(resolved.last.heroArtwork, 'assets/mock/banner_movies.webp');
    });
  });
}
