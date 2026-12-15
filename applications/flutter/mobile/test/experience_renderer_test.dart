// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_networking/tongdon_networking.dart';
import 'package:tongdon_mobile/src/experience_renderer.dart';

const _title = TitleSummaryDto(
  id: 'title-1',
  slug: 'orbit-zero',
  type: 'movie',
  title: 'Orbit Zero',
  maturityRating: 'PG-13',
  synopsis: 'A deep-space rescue mission.',
);

const _secondTitle = TitleSummaryDto(
  id: 'title-2',
  slug: 'orbit-two',
  type: 'episode',
  title: 'Orbit Two',
  maturityRating: 'PG',
);

ExperienceSectionDto _section(
  String id,
  String type, {
  String? title,
  List<TitleSummaryDto> items = const [_title],
  List<String> genres = const [],
  List<ExperienceSectionPersonDto> persons = const [],
  bool? showRankNumbers,
  String? headline,
  String? subheadline,
  String? ctaLabel,
  String? ctaHref,
  String? artworkUrl,
  String? displayMode,
}) =>
    ExperienceSectionDto(
      id: id,
      type: type,
      title: title ?? id,
      items: items,
      genres: genres,
      persons: persons,
      showRankNumbers: showRankNumbers,
      headline: headline,
      subheadline: subheadline,
      ctaLabel: ctaLabel,
      ctaHref: ctaHref,
      artworkUrl: artworkUrl,
      displayMode: displayMode,
    );

Widget _app(Widget child, {TextScaler? textScaler}) => MaterialApp(
      theme: ThemeData.dark(),
      home: MediaQuery(
        data: MediaQueryData(textScaler: textScaler ?? TextScaler.noScaling),
        child: Scaffold(body: SingleChildScrollView(child: child)),
      ),
    );

void main() {
  const widgetTypes = <String>[
    'main_banner',
    'main_card_slider',
    'vertical_thumbnail_banner',
    'simple_banner',
    'collection_rail',
    'collection_grid',
    'top_ten_slider',
    'genre_tag_widget',
    'persons_card_rail',
    'tvshow_season',
    'tvshow_tab',
    'continue_watching',
  ];

  for (final type in widgetTypes) {
    testWidgets('renders Admin widget type $type', (tester) async {
      final section = _section(
        'section-$type',
        type,
        title: 'Section $type',
        genres: const ['Drama', 'Adventure'],
        persons: const [
          ExperienceSectionPersonDto(name: 'Maya Lin', role: 'Director'),
        ],
        showRankNumbers: true,
        headline: 'Featured today',
        subheadline: 'Selected for you',
        ctaLabel: 'Explore',
        ctaHref: '/browse',
      );

      await tester.pumpWidget(
        _app(ExperiencePageRenderer(sections: [section])),
      );

      expect(find.text('Section $type'), findsOneWidget);
      expect(
        find.byKey(Key('experience-section-${section.id}')),
        findsOneWidget,
      );
      switch (type) {
        case 'main_banner':
          expect(find.text('Featured today'), findsOneWidget);
          expect(find.text('Selected for you'), findsOneWidget);
        case 'main_card_slider':
          expect(
              tester
                  .getSize(find.byKey(const Key('experience-title-title-1')))
                  .width,
              232);
        case 'vertical_thumbnail_banner':
          expect(
              tester
                  .getSize(find.byKey(const Key('experience-title-title-1')))
                  .width,
              132);
        case 'simple_banner':
          expect(find.byKey(const Key('experience-cta-section-simple_banner')),
              findsOneWidget);
        case 'collection_rail':
          expect(
              tester
                  .getSize(find.byKey(const Key('experience-title-title-1')))
                  .width,
              156);
        case 'collection_grid':
          expect(
              tester
                  .getSize(find.byKey(const Key('experience-title-title-1')))
                  .width,
              greaterThan(200));
        case 'top_ten_slider':
          expect(find.text('1'), findsOneWidget);
        case 'genre_tag_widget':
          expect(find.widgetWithText(ActionChip, 'Drama'), findsOneWidget);
        case 'persons_card_rail':
          expect(find.text('Director'), findsOneWidget);
        case 'tvshow_season':
          expect(find.byType(ListTile), findsOneWidget);
        case 'tvshow_tab':
          expect(find.byType(ChoiceChip), findsOneWidget);
        case 'continue_watching':
          expect(find.text('Continue watching Orbit Zero'), findsOneWidget);
      }
    });
  }

  testWidgets('preserves the Admin-authored section order', (tester) async {
    final sections = [
      _section('one', 'main_banner', title: 'First section'),
      _section('two', 'simple_banner', title: 'Second section'),
      _section('three', 'collection_rail', title: 'Third section'),
    ];

    await tester.pumpWidget(_app(ExperiencePageRenderer(sections: sections)));

    final first = tester.getTopLeft(find.text('First section')).dy;
    final second = tester.getTopLeft(find.text('Second section')).dy;
    final third = tester.getTopLeft(find.text('Third section')).dy;
    expect(first, lessThan(second));
    expect(second, lessThan(third));
  });

  testWidgets(
    'shows empty state for rails and safe fallback for unknown widgets',
    (tester) async {
      final sections = [
        _section(
          'empty-rail',
          'collection_rail',
          title: 'Empty rail',
          items: const [],
        ),
        _section('future-widget', 'future_widget', title: 'Future section'),
      ];

      await tester.pumpWidget(_app(ExperiencePageRenderer(sections: sections)));

      expect(find.text('No titles available.'), findsOneWidget);
      expect(find.text('Section unavailable'), findsOneWidget);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets('renders safely with large text and exposes accessible actions', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    var selectedSlug = '';

    await tester.pumpWidget(
      _app(
        ExperiencePageRenderer(
          sections: [
            _section('large-text', 'collection_rail', title: 'Featured'),
          ],
          onTitleSelected: (title) => selectedSlug = title.slug,
        ),
        textScaler: const TextScaler.linear(2),
      ),
    );

    expect(find.bySemanticsLabel('Open Orbit Zero'), findsOneWidget);
    await tester.tap(find.byKey(const Key('experience-title-title-1')));
    expect(selectedSlug, 'orbit-zero');
    expect(tester.takeException(), isNull);
    semantics.dispose();
  });

  testWidgets('banner actions return the Admin-authored destination', (
    tester,
  ) async {
    var destination = '';
    await tester.pumpWidget(
      _app(
        ExperiencePageRenderer(
          sections: [
            _section(
              'promo',
              'simple_banner',
              title: 'Promo',
              headline: 'Try premium',
              ctaLabel: 'See plans',
              ctaHref: '/plans',
              items: const [],
            ),
          ],
          onCtaSelected: (href) => destination = href,
        ),
      ),
    );

    await tester.tap(find.byKey(const Key('experience-cta-promo')));
    expect(destination, '/plans');
  });

  testWidgets('genre and person selections return their Admin bindings', (
    tester,
  ) async {
    String? selectedGenre;
    ExperienceSectionPersonDto? selectedPerson;
    const person = ExperienceSectionPersonDto(
      name: 'Maya Lin',
      role: 'Director',
    );

    await tester.pumpWidget(
      _app(
        ExperiencePageRenderer(
          sections: [
            _section('genres', 'genre_tag_widget', genres: const ['Drama']),
            _section('people', 'persons_card_rail', persons: const [person]),
          ],
          onGenreSelected: (value) => selectedGenre = value,
          onPersonSelected: (value) => selectedPerson = value,
        ),
      ),
    );

    await tester.tap(find.widgetWithText(ActionChip, 'Drama'));
    await tester.tap(find.text('Maya Lin'));
    expect(selectedGenre, 'Drama');
    expect(selectedPerson, person);
  });

  testWidgets('season rows and episode tabs select the chosen episode', (
    tester,
  ) async {
    final season = _section(
      'season',
      'tvshow_season',
      items: const [_title, _secondTitle],
    );
    final tabs = _section(
      'tabs',
      'tvshow_tab',
      items: const [_title, _secondTitle],
    );
    final selected = <String>[];

    await tester.pumpWidget(
      _app(
        ExperiencePageRenderer(
          sections: [season, tabs],
          onTitleSelected: (title) => selected.add(title.slug),
        ),
      ),
    );

    await tester.tap(find.text('Orbit Zero').first);
    await tester.ensureVisible(find.widgetWithText(ChoiceChip, 'Orbit Two'));
    await tester.tap(find.widgetWithText(ChoiceChip, 'Orbit Two'));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('experience-title-title-2')).last);
    expect(selected, ['orbit-zero', 'orbit-two']);
  });

  testWidgets('continue-watching action uses its dedicated callback', (
    tester,
  ) async {
    String? continuedSlug;
    await tester.pumpWidget(
      _app(
        ExperiencePageRenderer(
          sections: [
            _section('continue', 'continue_watching'),
          ],
          onTitleSelected: (_) => fail('should use continue callback'),
          onContinueWatching: (title) => continuedSlug = title.slug,
        ),
      ),
    );

    await tester.tap(find.byKey(const Key('experience-title-title-1')));
    expect(continuedSlug, 'orbit-zero');
  });

  testWidgets('people rail fits long names and roles at 2x text size', (
    tester,
  ) async {
    await tester.pumpWidget(
      _app(
        ExperiencePageRenderer(
          sections: [
            _section(
              'large-people',
              'persons_card_rail',
              persons: const [
                ExperienceSectionPersonDto(
                  name: 'Alexandra Longscreen Name',
                  role: 'Executive Producer and Series Director',
                ),
              ],
            ),
          ],
        ),
        textScaler: const TextScaler.linear(2),
      ),
    );

    expect(tester.takeException(), isNull);
  });
}
