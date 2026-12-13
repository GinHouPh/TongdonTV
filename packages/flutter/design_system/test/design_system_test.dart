import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';

void main() {
  test('TongdonDesignTokens and TongdonTheme expose CR-014 Editorial Crimson Dark tokens', () {
    expect(TongdonDesignTokens.ink, const Color(0xFF0C0C0C));
    expect(TongdonDesignTokens.surface, const Color(0xFF141414));
    expect(TongdonDesignTokens.box, const Color(0xFF2C2C2C));
    expect(TongdonDesignTokens.line, const Color(0xFF383838));
    expect(TongdonDesignTokens.muted, const Color(0xFF828282));
    expect(TongdonDesignTokens.body, const Color(0xFFD8D8D8));
    expect(TongdonDesignTokens.headline, const Color(0xFFFFFFFF));
    expect(TongdonDesignTokens.accent, const Color(0xFFD90429));
    expect(TongdonDesignTokens.onAccent, const Color(0xFFFFFFFF));
    expect(TongdonDesignTokens.infoBlue, const Color(0xFF56C2FF));
    expect(TongdonDesignTokens.successGreen, const Color(0xFF59D499));
    expect(TongdonDesignTokens.surfaceDarkCanvas, const Color(0xFF141414));
    expect(TongdonDesignTokens.actionPrimaryBg, const Color(0xFFD90429));
    expect(TongdonDesignTokens.actionPrimaryFg, const Color(0xFFFFFFFF));
    expect(TongdonDesignTokens.space8, 8.0);
    expect(TongdonDesignTokens.radiusBadges, 0.0);
    expect(TongdonDesignTokens.radiusCards, 0.0);
    expect(TongdonDesignTokens.radiusLargeCards, 0.0);

    final dark = TongdonTheme.dark();
    expect(dark.scaffoldBackgroundColor, TongdonDesignTokens.surface);
    expect(dark.colorScheme.primary, TongdonDesignTokens.accent);
    expect(dark.colorScheme.onPrimary, TongdonDesignTokens.onAccent);
    expect(dark.colorScheme.secondary, TongdonDesignTokens.box);
    expect(dark.colorScheme.surface, TongdonDesignTokens.ink);
  });

  testWidgets('TongdonMediaRail and CR-010 widgets render loading, empty, error, and populated states',
      (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: TongdonTheme.dark(),
        home: Scaffold(
          body: SingleChildScrollView(
            child: Column(
              children: [
                const TongdonKeyCard(
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      TongdonBadgeTag(label: 'v1.0.0'),
                    ],
                  ),
                ),
                TongdonMediaRail<String>(
                  title: 'Loading Rail',
                  state: RailViewState.loading,
                  items: const [],
                  itemBuilder: _buildDummy,
                ),
                TongdonMediaRail<String>(
                  title: 'Empty Rail',
                  state: RailViewState.empty,
                  items: const [],
                  itemBuilder: _buildDummy,
                ),
                TongdonMediaRail<String>(
                  title: 'Error Rail',
                  state: RailViewState.error,
                  items: const [],
                  errorMessage: 'Network failure',
                  itemBuilder: _buildDummy,
                ),
                TongdonMediaRail<String>(
                  title: 'Populated Rail',
                  state: RailViewState.populated,
                  items: const ['Night Sky'],
                  itemBuilder: _buildDummy,
                ),
              ],
            ),
          ),
        ),
      ),
    );

    expect(find.text('v1.0.0'), findsOneWidget);
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
    expect(find.text('No titles available.'), findsOneWidget);
    expect(find.text('Network failure'), findsOneWidget);
    expect(find.text('Night Sky'), findsOneWidget);
  });
}

Widget _buildDummy(BuildContext context, String item) {
  return TongdonTitleCard(
    title: item,
    subtitle: 'movie · PG-13',
  );
}
