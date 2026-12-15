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
}
