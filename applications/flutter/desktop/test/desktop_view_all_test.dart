import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_desktop/src/desktop_renderer.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

TitleSummaryDto _title(String id, String title) => TitleSummaryDto(
      id: id,
      slug: 'slug-$id',
      type: 'movie',
      title: title,
      maturityRating: 'PG-13',
    );

Future<void> _pumpSection(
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

void main() {
  testWidgets('main_card_slider hides View all when showViewAll is not set',
      (tester) async {
    final section = ExperienceSectionDto(
      id: 's-mcs',
      type: 'main_card_slider',
      title: 'Featured Slider',
      items: [_title('t1', 'Title One'), _title('t2', 'Title Two')],
    );
    await _pumpSection(tester, section);

    expect(find.byKey(const ValueKey('desktop-view-all-s-mcs')), findsNothing);
  });

  testWidgets('main_card_slider View all navigates to viewAllHref when set',
      (tester) async {
    final ctas = <String>[];
    final section = ExperienceSectionDto(
      id: 's-mcs',
      type: 'main_card_slider',
      title: 'Featured Slider',
      showViewAll: true,
      viewAllHref: '/p/movies',
      items: [_title('t1', 'Title One'), _title('t2', 'Title Two')],
    );
    await _pumpSection(tester, section, onCtaSelected: ctas.add);

    final btn = find.byKey(const ValueKey('desktop-view-all-s-mcs'));
    expect(btn, findsOneWidget);
    expect(find.text('View all'), findsOneWidget);

    await tester.tap(btn);
    await tester.pumpAndSettle();
    expect(ctas, ['/p/movies']);
  });

  testWidgets(
      'top_ten_slider View all opens full grid dialog when no href is set',
      (tester) async {
    final selected = <TitleSummaryDto>[];
    final section = ExperienceSectionDto(
      id: 's-top10',
      type: 'top_ten_slider',
      title: 'Top 10 Movies',
      cardStyle: 'top_10_ranked',
      showRankNumbers: true,
      showViewAll: true,
      viewAllLabel: 'See all 10',
      maxItems: 1,
      items: [
        _title('t1', 'First Ranked'),
        _title('t2', 'Second Ranked'),
      ],
    );
    await _pumpSection(tester, section, onTitleSelected: selected.add);

    final btn = find.byKey(const ValueKey('desktop-view-all-s-top10'));
    expect(btn, findsOneWidget);
    expect(find.text('See all 10'), findsOneWidget);
    // Rail only shows 1 item due to maxItems: 1
    expect(find.text('Second Ranked'), findsNothing);

    await tester.tap(btn);
    await tester.pumpAndSettle();

    // Dialog shows all items uncapped
    expect(find.byKey(const ValueKey('desktop-view-all-dialog-s-top10')),
        findsOneWidget);
    expect(find.text('Second Ranked'), findsOneWidget);

    await tester.tap(
      find.byKey(const ValueKey('desktop-card-s-top10-view-all-t2')),
    );
    await tester.pumpAndSettle();
    expect(selected.single.id, 't2');
    expect(find.byKey(const ValueKey('desktop-view-all-dialog-s-top10')),
        findsNothing);
  });
}
