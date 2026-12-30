// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_desktop/src/desktop_artwork.dart';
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
  Map<String, List<String>> genresBySlug = const {},
  Map<String, String> synopsisBySlug = const {},
}) async {
  tester.view.physicalSize = const Size(1400, 900);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  await tester.pumpWidget(
    MaterialApp(
      home: Scaffold(
        body: SingleChildScrollView(
          child: DesktopArtworkScope(
            artworkBySlug: const {},
            genresBySlug: genresBySlug,
            synopsisBySlug: synopsisBySlug,
            child: DesktopExperienceRenderer(
              sections: sections,
              onTitleSelected: onTitleSelected,
              onCtaSelected: onCtaSelected,
            ),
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

    testWidgets(
        'active title drives headline and description; Admin CTA still wins',
        (tester) async {
      final selected = <TitleSummaryDto>[];
      final ctas = <String>[];
      final section = ExperienceSectionDto(
        id: 's-hero',
        type: 'hero_banner',
        title: 'Mix',
        headline: 'Mix',
        subheadline: 'Primary multi-format OTT storefront',
        ctaLabel: 'Watch Now',
        ctaHref: '/p/movies',
        items: [_title('t1', 'Hero Title', synopsis: 'Hero synopsis')],
      );
      await _pumpHero(tester, [section],
          onTitleSelected: selected.add, onCtaSelected: ctas.add);

      // The hero showcases the bound title, not the static section copy
      // (owner report: "Mix is still statics, it should be the movie title").
      expect(find.text('Hero Title'), findsWidgets);
      expect(find.text('Mix'), findsNothing);
      expect(find.text('Hero synopsis'), findsOneWidget);
      expect(find.text('Primary multi-format OTT storefront'), findsNothing);
      // Authored CTA overrides still win for the action itself.
      expect(find.text('Watch Now'), findsOneWidget);

      await tester.tap(find.byKey(const ValueKey('desktop-cta-s-hero')));
      await tester.pumpAndSettle();
      expect(ctas, ['/p/movies']);

      await tester.tap(find.byKey(const ValueKey('desktop-hero-info-s-hero')));
      await tester.pumpAndSettle();
      expect(selected.single.id, 't1');
    });

    testWidgets('section copy is the fallback when the title has no synopsis',
        (tester) async {
      final section = ExperienceSectionDto(
        id: 's-hero',
        type: 'main_banner',
        title: 'Mix',
        headline: 'Mix',
        subheadline: 'Section fallback copy',
        items: [_title('t1', 'Bare Title')],
      );
      await _pumpHero(tester, [section]);

      expect(find.text('Bare Title'), findsWidgets);
      expect(find.text('Mix'), findsNothing);
      expect(find.text('Section fallback copy'), findsOneWidget);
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
            .byWidgetPredicate(
                (w) => w is Image && w.image is CachedMediaImageProvider),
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

    testWidgets(
        'hydrated title genres and synopsis win over section copy',
        (tester) async {
      final section = ExperienceSectionDto(
        id: 's-hero',
        type: 'main_banner',
        title: 'Mix',
        headline: 'Mix',
        subheadline: 'Primary multi-format OTT storefront',
        genres: const ['Action', 'Adventure', 'Science Fiction'],
        items: [
          _title('t1', 'Spider-Man 2',
              synopsis: 'Peter Parker identity crisis synopsis'),
          _title('t2', 'Across the Spider-Verse',
              synopsis: 'Miles Morales multiverse synopsis'),
        ],
      );
      await _pumpHero(
        tester,
        [section],
        genresBySlug: const {
          'slug-t1': ['Action', 'Superhero'],
          'slug-t2': ['Animation', 'Adventure'],
        },
        synopsisBySlug: const {
          'slug-t1': 'Hydrated Spider-Man 2 synopsis',
          'slug-t2': 'Hydrated Spider-Verse synopsis',
        },
      );

      expect(find.text('Spider-Man 2'), findsWidgets);
      expect(find.text('Mix'), findsNothing);
      expect(find.text('Hydrated Spider-Man 2 synopsis'), findsOneWidget);
      expect(find.text('Primary multi-format OTT storefront'), findsNothing);
      expect(find.textContaining('Genre:'), findsOneWidget);
      expect(find.textContaining('Superhero'), findsOneWidget);
      expect(find.textContaining('Science Fiction'), findsNothing);

      // Switching the active card re-targets genres + description too.
      await tester
          .tap(find.byKey(const ValueKey('desktop-hero-card-s-hero-t2')));
      await tester.pumpAndSettle();
      expect(find.text('Hydrated Spider-Verse synopsis'), findsOneWidget);
      expect(find.textContaining('Animation'), findsOneWidget);
      expect(find.textContaining('Superhero'), findsNothing);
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

    testWidgets(
        'wires layoutVariant (split_card, vertical_switcher), genre+tag merge, and persons maxItems',
        (tester) async {
      final splitHero = ExperienceSectionDto(
        id: 's-split',
        type: 'main_banner',
        title: 'Split Hero',
        layoutVariant: 'split_card',
        items: [_title('t1', 'Split Title')],
      );
      final genreTag = ExperienceSectionDto(
        id: 's-gt',
        type: 'genre_tag_widget',
        title: 'Browse',
        genres: const ['Action'],
        tags: const ['Trending'],
        items: const [],
      );
      final persons = ExperienceSectionDto(
        id: 's-persons',
        type: 'persons_card_rail',
        title: 'Cast',
        maxItems: 1,
        persons: const [
          ExperienceSectionPersonDto(name: 'Person One', role: 'Director'),
          ExperienceSectionPersonDto(name: 'Person Two', role: 'Actor'),
        ],
        items: const [],
      );
      await _pumpHero(tester, [splitHero, genreTag, persons]);

      expect(find.byKey(const ValueKey('desktop-card-s-split-split-t1')),
          findsOneWidget);
      expect(find.text('Action'), findsOneWidget);
      expect(find.text('Trending'), findsOneWidget);
      expect(find.text('Person One'), findsOneWidget);
      expect(find.text('Person Two'), findsNothing);
    });
  });
}
