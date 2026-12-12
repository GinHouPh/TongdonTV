import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';

void main() {
  testWidgets('TongdonMediaRail renders loading, empty, error, and populated states',
      (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: TongdonTheme.dark(),
        home: const Scaffold(
          body: Column(
            children: [
              TongdonMediaRail<String>(
                title: 'Loading Rail',
                state: RailViewState.loading,
                items: [],
                itemBuilder: _buildDummy,
              ),
              TongdonMediaRail<String>(
                title: 'Empty Rail',
                state: RailViewState.empty,
                items: [],
                itemBuilder: _buildDummy,
              ),
              TongdonMediaRail<String>(
                title: 'Error Rail',
                state: RailViewState.error,
                items: [],
                errorMessage: 'Network failure',
                itemBuilder: _buildDummy,
              ),
              TongdonMediaRail<String>(
                title: 'Populated Rail',
                state: RailViewState.populated,
                items: ['Night Sky'],
                itemBuilder: _buildDummy,
              ),
            ],
          ),
        ),
      ),
    );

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
