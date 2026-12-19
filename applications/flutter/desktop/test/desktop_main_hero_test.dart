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
      expect(find.text('Hero Title'), findsOneWidget);
      expect(find.text('Hero synopsis'), findsOneWidget);
      expect(find.text('Movie'), findsOneWidget);
      expect(find.text('PG-13'), findsOneWidget);
      expect(find.text('FEATURED HERO'), findsOneWidget);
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
        matching: find.byWidgetPredicate(
            (w) => w is Image && w.image is NetworkImage),
      );
      expect(networkImage, findsOneWidget);
    });

    testWidgets('no bound items falls back to title-only copy without pills or actions',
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
      expect(find.byKey(const ValueKey('desktop-hero-info-s-hero')),
          findsNothing);
      expect(find.text('Movie'), findsNothing);
    });
  });
}
