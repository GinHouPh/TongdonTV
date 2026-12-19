// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_desktop/src/desktop_live_tv.dart';

final DateTime _now = DateTime(2026, 12, 18, 15, 37);

Future<void> _pumpPage(
  WidgetTester tester, {
  DateTime? now,
  Size size = const Size(1400, 900),
  void Function(DesktopLiveChannel, DesktopLiveProgramme)? onPlay,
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

    testWidgets('renders without overflow on compact widths', (tester) async {
      await _pumpPage(tester, size: const Size(760, 800));

      expect(find.byKey(const Key('desktop-live-hero-title')), findsOneWidget);
      expect(find.text('Next Programme'), findsNothing);
      expect(find.byKey(const Key('desktop-live-epg-grid')), findsOneWidget);
      expect(find.byKey(const Key('desktop-live-preview')), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  });
}
