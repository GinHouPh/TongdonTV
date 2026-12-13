import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';

void main() {
  test('TongdonDesignTokens and TongdonTheme expose CR-010 Midnight Cockpit tokens', () {
    expect(TongdonDesignTokens.voidBlack, const Color(0xFF040506));
    expect(TongdonDesignTokens.ink, const Color(0xFF07080A));
    expect(TongdonDesignTokens.obsidian, const Color(0xFF111214));
    expect(TongdonDesignTokens.graphite, const Color(0xFF1B1C1E));
    expect(TongdonDesignTokens.edgeBorder, const Color(0xFF363739));
    expect(TongdonDesignTokens.mist, const Color(0xFFE6E6E6));
    expect(TongdonDesignTokens.iron, const Color(0xFF454647));
    expect(TongdonDesignTokens.coralPulse, const Color(0xFFFF6363));
    expect(TongdonDesignTokens.emberHush, const Color(0xFF452324));
    expect(TongdonDesignTokens.infoBlue, const Color(0xFF56C2FF));
    expect(TongdonDesignTokens.successGreen, const Color(0xFF59D499));
    expect(TongdonDesignTokens.surfaceDarkCanvas, const Color(0xFF040506));
    expect(TongdonDesignTokens.actionPrimaryBg, const Color(0xFFE6E6E6));
    expect(TongdonDesignTokens.actionPrimaryFg, const Color(0xFF454647));
    expect(TongdonDesignTokens.space8, 8.0);
    expect(TongdonDesignTokens.radiusBadges, 6.0);
    expect(TongdonDesignTokens.radiusCards, 16.0);
    expect(TongdonDesignTokens.radiusLargeCards, 20.0);

    final dark = TongdonTheme.dark();
    expect(dark.scaffoldBackgroundColor, TongdonDesignTokens.voidBlack);
    expect(dark.colorScheme.primary, TongdonDesignTokens.mist);
    expect(dark.colorScheme.onPrimary, TongdonDesignTokens.iron);
    expect(dark.colorScheme.secondary, TongdonDesignTokens.coralPulse);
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
