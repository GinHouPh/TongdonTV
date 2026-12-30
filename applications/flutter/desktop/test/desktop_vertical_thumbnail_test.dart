// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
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

Future<void> _pumpBanner(
  WidgetTester tester,
  ExperienceSectionDto section, {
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
            sections: [section],
            onTitleSelected: onTitleSelected,
            onCtaSelected: onCtaSelected,
          ),
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

String _headline(WidgetTester tester, String sectionId) =>
    tester.widget<Text>(find.byKey(ValueKey('desktop-vertical-headline-$sectionId'))).data!;

void main() {
  testWidgets('shows first title backdrop copy, CTA override and More Info', (tester) async {
    final selected = <TitleSummaryDto>[];
    final ctas = <String>[];
    final section = ExperienceSectionDto(
      id: 's-vtb',
      type: 'vertical_thumbnail_banner',
      title: 'Vertical Thumbnails',
      headline: 'Featured Vertical',
      subheadline: 'Admin vertical subheadline',
      ctaLabel: 'Watch Featured',
      ctaHref: '/p/featured',
      items: [
        _title('t1', 'First Title', synopsis: 'First synopsis'),
        _title('t2', 'Second Title', type: 'series', maturityRating: 'TV-14', synopsis: 'Second synopsis'),
      ],
    );
    await _pumpBanner(tester, section, onTitleSelected: selected.add, onCtaSelected: ctas.add);

    expect(find.byKey(const ValueKey('desktop-vertical-banner-s-vtb')), findsOneWidget);
    expect(find.byKey(const ValueKey('desktop-vertical-thumb-s-vtb-t1')), findsOneWidget);
    expect(find.byKey(const ValueKey('desktop-vertical-thumb-s-vtb-t2')), findsOneWidget);
    expect(_headline(tester, 's-vtb'), 'Featured Vertical');
    expect(find.text('Admin vertical subheadline'), findsOneWidget);
    expect(find.text('PG-13'), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('desktop-vertical-cta-s-vtb')));
    await tester.pumpAndSettle();
    expect(ctas, ['/p/featured']);

    await tester.tap(find.byKey(const ValueKey('desktop-vertical-info-s-vtb')));
    await tester.pumpAndSettle();
    expect(selected.single.id, 't1');
  });

  testWidgets('thumb selection switches backdrop copy and actions to that title', (tester) async {
    final selected = <TitleSummaryDto>[];
    final section = ExperienceSectionDto(
      id: 's-vtb',
      type: 'vertical_thumbnail_banner',
      title: 'Vertical Thumbnails',
      items: [
        _title('t1', 'First Title', synopsis: 'First synopsis'),
        _title('t2', 'Second Title', type: 'series', maturityRating: 'TV-14', synopsis: 'Second synopsis'),
      ],
    );
    await _pumpBanner(tester, section, onTitleSelected: selected.add);

    await tester.tap(find.byKey(const ValueKey('desktop-vertical-thumb-s-vtb-t2')));
    await tester.pumpAndSettle();

    expect(_headline(tester, 's-vtb'), 'Second Title');
    expect(find.text('Second synopsis'), findsOneWidget);
    expect(find.text('TV-14'), findsOneWidget);
    expect(find.text('Watch Second Title'), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('desktop-vertical-info-s-vtb')));
    await tester.pumpAndSettle();
    expect(selected.single.id, 't2');
  });

  testWidgets('arrow-down on a focused thumb moves the active title', (tester) async {
    final section = ExperienceSectionDto(
      id: 's-vtb',
      type: 'vertical_thumbnail_banner',
      title: 'Vertical Thumbnails',
      items: [
        _title('t1', 'First Title'),
        _title('t2', 'Second Title'),
      ],
    );
    await _pumpBanner(tester, section);

    final context = tester.element(
        find.byKey(const ValueKey('desktop-vertical-thumb-s-vtb-t1')));
    final focusNode = Focus.of(context);
    focusNode.requestFocus();
    await tester.pumpAndSettle();
    await tester.sendKeyDownEvent(LogicalKeyboardKey.arrowDown);
    await tester.pumpAndSettle();
    await tester.sendKeyUpEvent(LogicalKeyboardKey.arrowDown);
    await tester.pumpAndSettle();

    expect(_headline(tester, 's-vtb'), 'Second Title');
  });

  testWidgets('maxItems caps the switcher rail', (tester) async {
    final section = ExperienceSectionDto(
      id: 's-vtb',
      type: 'vertical_thumbnail_banner',
      title: 'Vertical Thumbnails',
      maxItems: 2,
      items: [
        _title('t1', 'First Title'),
        _title('t2', 'Second Title'),
        _title('t3', 'Third Title'),
      ],
    );
    await _pumpBanner(tester, section);

    expect(find.byKey(const ValueKey('desktop-vertical-thumb-s-vtb-t1')), findsOneWidget);
    expect(find.byKey(const ValueKey('desktop-vertical-thumb-s-vtb-t2')), findsOneWidget);
    expect(find.byKey(const ValueKey('desktop-vertical-thumb-s-vtb-t3')), findsNothing);
  });

  testWidgets('empty section shows empty state without a banner', (tester) async {
    const section = ExperienceSectionDto(
      id: 's-vtb',
      type: 'vertical_thumbnail_banner',
      title: 'Vertical Thumbnails',
      items: [],
    );
    await _pumpBanner(tester, section);

    expect(find.text('No titles available yet.'), findsOneWidget);
    expect(find.byKey(const ValueKey('desktop-vertical-banner-s-vtb')), findsNothing);
  });

  testWidgets('up and down navigation buttons cycle cards, wrap, and scroll rail', (tester) async {
    final section = ExperienceSectionDto(
      id: 's-vtb',
      type: 'vertical_thumbnail_banner',
      title: 'Vertical Thumbnails',
      items: [
        _title('t1', 'First Title', synopsis: 'First synopsis'),
        _title('t2', 'Second Title', synopsis: 'Second synopsis'),
        _title('t3', 'Third Title', synopsis: 'Third synopsis'),
        _title('t4', 'Fourth Title', synopsis: 'Fourth synopsis'),
      ],
    );
    await _pumpBanner(tester, section);

    final prevBtn = find.byKey(const ValueKey('desktop-vertical-prev-s-vtb'));
    final nextBtn = find.byKey(const ValueKey('desktop-vertical-next-s-vtb'));
    expect(prevBtn, findsOneWidget);
    expect(nextBtn, findsOneWidget);

    // Smooth ease animation wrappers are wired on both the main banner and cards.
    expect(find.byType(AnimatedSwitcher), findsNWidgets(2));
    expect(find.byType(AnimatedScale), findsWidgets);

    // Navigate down -> Second Title
    await tester.tap(nextBtn);
    await tester.pumpAndSettle();
    expect(_headline(tester, 's-vtb'), 'Second Title');

    // Navigate down twice more -> Fourth Title (and rail scrolls)
    await tester.tap(nextBtn);
    await tester.pumpAndSettle();
    await tester.tap(nextBtn);
    await tester.pumpAndSettle();
    expect(_headline(tester, 's-vtb'), 'Fourth Title');

    final rail = tester.widget<ListView>(
      find.byKey(const ValueKey('desktop-vertical-rail-s-vtb')),
    );
    expect(rail.controller?.offset, greaterThan(0));

    // Navigate down from last wraps to First Title
    await tester.tap(nextBtn);
    await tester.pumpAndSettle();
    expect(_headline(tester, 's-vtb'), 'First Title');

    // Navigate up from first wraps to Fourth Title
    await tester.tap(prevBtn);
    await tester.pumpAndSettle();
    expect(_headline(tester, 's-vtb'), 'Fourth Title');
  });

  testWidgets('single-item section hides up and down navigation buttons', (tester) async {
    final section = ExperienceSectionDto(
      id: 's-vtb',
      type: 'vertical_thumbnail_banner',
      title: 'Vertical Thumbnails',
      items: [_title('t1', 'Only Title')],
    );
    await _pumpBanner(tester, section);

    expect(find.byKey(const ValueKey('desktop-vertical-prev-s-vtb')), findsNothing);
    expect(find.byKey(const ValueKey('desktop-vertical-next-s-vtb')), findsNothing);
  });
}
