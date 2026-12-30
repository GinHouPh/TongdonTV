import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';

// 1x1 transparent PNG
final Uint8List _samplePng = base64Decode(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
);

void main() {
  testWidgets('CachedMediaImage renders bytes from MediaCacheScope loader',
      (tester) async {
    String? requestedUrl;

    await tester.pumpWidget(
      MediaCacheScope(
        loader: (url) async {
          requestedUrl = url;
          return _samplePng;
        },
        child: const Directionality(
          textDirection: TextDirection.ltr,
          child: CachedMediaImage(
            'https://cdn.example.com/poster.png',
            width: 80,
            height: 120,
          ),
        ),
      ),
    );

    await tester.pumpAndSettle();

    expect(requestedUrl, 'https://cdn.example.com/poster.png');
    expect(find.byType(Image), findsOneWidget);
  });

  testWidgets('CachedMediaImage renders errorBuilder when unavailable offline',
      (tester) async {
    await tester.pumpWidget(
      MediaCacheScope(
        loader: (_) async => null,
        child: Directionality(
          textDirection: TextDirection.ltr,
          child: CachedMediaImage(
            'https://cdn.example.com/missing.png',
            errorBuilder: (_, __, ___) => const Text('fallback'),
          ),
        ),
      ),
    );

    await tester.pumpAndSettle();
    expect(find.text('fallback'), findsOneWidget);
  });
}
