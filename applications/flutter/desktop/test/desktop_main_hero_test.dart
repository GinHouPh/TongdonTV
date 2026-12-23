// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_desktop/src/desktop_renderer.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

TitleSummaryDto _title(
  String id,
  String title, {
  String type = 'movie',
  String maturityRating = 'PG-13',
  String? synopsis,
}) =>
    TitleSummaryDto(
      id: id,
      slug: 'slug-$id',
      type: type,
      title: title,
      maturityRating: maturityRating,
      synopsis: synopsis,
    );

Future<void> _pumpHero(
  WidgetTester tester,
  List<ExperienceSectionDto> sections, {
  ValueChanged<TitleSummaryDto>? onTitleSelected,
  ValueChanged<String>? onCtaSelected,
}) async {
  tester.view.physicalSize = const Size(1400, 900);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  await tester.pumpWidget(
    MaterialApp(
      home: Scaffold(
        body: SingleChildScrollView(
          child: DesktopExperienceRenderer(
            sections: sections,
            onTitleSelected: onTitleSelected,
            onCtaSelected: onCtaSelected,
          ),
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  group('Desktop Main Hero Banner', () {
    testWidgets(
        'first bound title drives copy with contextual Watch CTA and More Info',
        (tester) async {
      final selected = <TitleSummaryDto>[];
      final ctas = <String>[];
      final section = ExperienceSectionDto(
        id: 's-hero',
        type: 'main_banner',
        title: 'Featured Hero',
        items: [
          _title('t1', 'Hero Title', synopsis: 'Hero synopsis'),
          _title('t2', 'Second Title'),
        ],
      );
      await _pumpHero(tester, [section],
          onTitleSelected: selected.add, onCtaSelected: ctas.add);

      expect(find.byKey(const ValueKey('desktop-hero-s-hero')), findsOneWidget);
      // Headline + slider card label both show the active title.
      expect(find.text('Hero Title'), findsWidgets);
      expect(find.text('Hero synopsis'), findsOneWidget);
      expect(find.text('Movie'), findsOneWidget);
      expect(find.text('PG-13'), findsOneWidget);
      // Astral details: outlined index number beside the headline, no eyebrow.
      expect(find.byKey(const ValueKey('desktop-hero-number-s-hero')),
          findsOneWidget);
      expect(
          find.descendant(
              of: find.byKey(const ValueKey('desktop-hero-number-s-hero')),
              matching: find.byType(CustomPaint)),
          findsOneWidget);
      expect(find.text('FEATURED HERO'), findsNothing);
      // Reference actions only: Watch + More — no schedule/book strings.
      expect(find.textContaining('Session schedule'), findsNothing);
      expect(find.textContaining('book'), findsNothing);
      expect(find.text('Watch Hero Title'), findsOneWidget);
      expect(find.text('More Info'), findsOneWidget);

      await tester.tap(find.byKey(const ValueKey('desktop-cta-s-hero')));
      await tester.pumpAndSettle();
      expect(ctas, ['/watch/t1']);

      await tester.tap(find.byKey(const ValueKey('desktop-hero-info-s-hero')));
      await tester.pumpAndSettle();
      expect(selected.single.id, 't1');
    });

    testWidgets('Admin overrides win for headline, subheadline and CTA',
        (tester) async {
      final selected = <TitleSummaryDto>[];
      final ctas = <String>[];
      final section = ExperienceSectionDto(
        id: 's-hero',
        type: 'hero_banner',
        title: 'Featured Hero',
        headline: 'Admin Headline',
        subheadline: 'Admin subheadline',
        ctaLabel: 'Watch Now',
        ctaHref: '/p/movies',
        items: [_title('t1', 'Hero Title', synopsis: 'Hero synopsis')],
      );
      await _pumpHero(tester, [section],
          onTitleSelected: selected.add, onCtaSelected: ctas.add);

      expect(find.text('Admin Headline'), findsOneWidget);
      expect(find.text('Hero Title'), findsNothing);
      expect(find.text('Admin subheadline'), findsOneWidget);
      expect(find.text('Hero synopsis'), findsNothing);
      expect(find.text('Watch Now'), findsOneWidget);

      await tester.tap(find.byKey(const ValueKey('desktop-cta-s-hero')));
      await tester.pumpAndSettle();
      expect(ctas, ['/p/movies']);

      await tester.tap(find.byKey(const ValueKey('desktop-hero-info-s-hero')));
      await tester.pumpAndSettle();
      expect(selected.single.id, 't1');
    });

    testWidgets('leading hero fills the viewport; later hero is framed',
        (tester) async {
      final lead = ExperienceSectionDto(
        id: 's-lead',
        type: 'main_banner',
        title: 'Lead Hero',
        items: [_title('t1', 'Lead Title')],
      );
      final later = ExperienceSectionDto(
        id: 's-later',
        type: 'main_banner',
        title: 'Later Hero',
        items: [_title('t2', 'Later Title')],
      );
      await _pumpHero(tester, [lead, later]);

      final leadRect =
          tester.getRect(find.byKey(const ValueKey('desktop-hero-s-lead')));
      expect(leadRect.top, 0);
      expect(leadRect.width, 1400);
      expect(leadRect.height, 900);

      final laterRect =
          tester.getRect(find.byKey(const ValueKey('desktop-hero-s-later')));
      expect(laterRect.height, 450);
      expect(laterRect.width, 1400);
    });

    testWidgets('Admin artworkUrl wins over the mock banner', (tester) async {
      final section = ExperienceSectionDto(
        id: 's-hero',
        type: 'main_banner',
        title: 'Featured Hero',
        artworkUrl: 'https://example.com/hero.webp',
        items: [_title('t1', 'Hero Title')],
      );
      await _pumpHero(tester, [section]);

      final networkImage = find.descendant(
        of: find.byKey(const ValueKey('desktop-hero-s-hero')),
        matching: find
            .byWidgetPredicate((w) => w is Image && w.image is NetworkImage),
      );
      expect(networkImage, findsOneWidget);
    });

    testWidgets(
        'no bound items falls back to title-only copy without pills or actions',
        (tester) async {
      final section = ExperienceSectionDto(
        id: 's-hero',
        type: 'main_banner',
        title: 'Empty Hero',
        items: const [],
      );
      await _pumpHero(tester, [section],
          onTitleSelected: (_) {}, onCtaSelected: (_) {});

      expect(find.byKey(const ValueKey('desktop-hero-s-hero')), findsOneWidget);
      expect(find.text('Empty Hero'), findsWidgets);
      expect(find.byKey(const ValueKey('desktop-cta-s-hero')), findsNothing);
      expect(
          find.byKey(const ValueKey('desktop-hero-info-s-hero')), findsNothing);
      expect(find.text('Movie'), findsNothing);
      expect(find.byKey(const ValueKey('desktop-hero-slider-s-hero')),
          findsNothing);
      expect(find.byKey(const ValueKey('desktop-hero-number-s-hero')),
          findsNothing);
    });

    testWidgets(
        'genre line comes from section genres; slider switches active item',
        (tester) async {
      final selected = <TitleSummaryDto>[];
      final ctas = <String>[];
      final section = ExperienceSectionDto(
        id: 's-hero',
        type: 'main_banner',
        title: 'Featured Hero',
        genres: const ['Action', 'Adventure', 'Fantasy'],
        items: [
          _title('t1', 'First Title', synopsis: 'First synopsis'),
          _title('t2', 'Second Title',
              type: 'series',
              maturityRating: 'TV-14',
              synopsis: 'Second synopsis'),
          _title('t3', 'Third Title'),
        ],
      );
      await _pumpHero(tester, [section],
          onTitleSelected: selected.add, onCtaSelected: ctas.add);

      // Meta line: genre text + pills; number marker for the first item.
      expect(find.textContaining('Genre:'), findsOneWidget);
      expect(find.textContaining('Action'), findsOneWidget);
      expect(find.textContaining('Adventure'), findsOneWidget);
      expect(
          find.descendant(
              of: find.byKey(const ValueKey('desktop-hero-number-s-hero')),
              matching: find.byType(CustomPaint)),
          findsOneWidget);

      // Numbered slider cards + pagination exist; no schedule/book copy.
      expect(find.byKey(const ValueKey('desktop-hero-slider-s-hero')),
          findsOneWidget);
      expect(find.byKey(const ValueKey('desktop-hero-card-s-hero-t1')),
          findsOneWidget);
      expect(find.byKey(const ValueKey('desktop-hero-card-s-hero-t2')),
          findsOneWidget);
      expect(find.byKey(const ValueKey('desktop-hero-card-s-hero-t3')),
          findsOneWidget);
      expect(find.byKey(const ValueKey('desktop-hero-card-number-s-hero-t2')),
          findsOneWidget);
      expect(
          tester
              .widget<Text>(find
                  .byKey(const ValueKey('desktop-hero-card-number-s-hero-t2')))
              .data,
          '02');
      expect(find.byKey(const ValueKey('desktop-hero-prev-s-hero')),
          findsOneWidget);
      expect(find.byKey(const ValueKey('desktop-hero-next-s-hero')),
          findsOneWidget);
      expect(find.textContaining('Session schedule'), findsNothing);
      expect(find.textContaining('book a session'), findsNothing);
      expect(find.text('Tomorrow'), findsNothing);
      expect(find.text('Today'), findsNothing);

      // Card selection re-targets number, copy and actions.
      await tester
          .tap(find.byKey(const ValueKey('desktop-hero-card-s-hero-t2')));
      await tester.pumpAndSettle();
      expect(
          find.descendant(
              of: find.byKey(const ValueKey('desktop-hero-number-s-hero')),
              matching: find.byType(CustomPaint)),
          findsOneWidget);
      expect(find.text('Second Title'), findsWidgets);
      expect(find.text('Second synopsis'), findsOneWidget);
      expect(find.text('Watch Second Title'), findsOneWidget);

      await tester.tap(find.byKey(const ValueKey('desktop-hero-info-s-hero')));
      await tester.pumpAndSettle();
      expect(selected.single.id, 't2');

      // Next advances; past the last item wraps to the first.
      await tester.tap(find.byKey(const ValueKey('desktop-hero-next-s-hero')));
      await tester.pumpAndSettle();
      expect(find.text('Watch Third Title'), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey('desktop-hero-next-s-hero')));
      await tester.pumpAndSettle();
      expect(find.text('Watch First Title'), findsOneWidget);

      // Prev from the first item wraps to the last.
      await tester.tap(find.byKey(const ValueKey('desktop-hero-prev-s-hero')));
      await tester.pumpAndSettle();
      expect(find.text('Watch Third Title'), findsOneWidget);

      await tester.tap(find.byKey(const ValueKey('desktop-cta-s-hero')));
      await tester.pumpAndSettle();
      expect(ctas, ['/watch/t3']);
    });

    testWidgets('single-item hero hides slider and pagination', (tester) async {
      final section = ExperienceSectionDto(
        id: 's-hero',
        type: 'main_banner',
        title: 'Featured Hero',
        items: [_title('t1', 'Only Title')],
      );
      await _pumpHero(tester, [section],
          onTitleSelected: (_) {}, onCtaSelected: (_) {});

      expect(find.byKey(const ValueKey('desktop-hero-slider-s-hero')),
          findsNothing);
      expect(
          find.byKey(const ValueKey('desktop-hero-prev-s-hero')), findsNothing);
      expect(
          find.byKey(const ValueKey('desktop-hero-next-s-hero')), findsNothing);
      expect(
          find.descendant(
              of: find.byKey(const ValueKey('desktop-hero-number-s-hero')),
              matching: find.byType(CustomPaint)),
          findsOneWidget);
    });
  });
}
