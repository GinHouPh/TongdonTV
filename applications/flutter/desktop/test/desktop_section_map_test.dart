import 'dart:convert';
import 'dart:typed_data';
import 'dart:ui' show PointerDeviceKind;

import 'package:dio/dio.dart';
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_desktop/src/desktop_app.dart';
import 'package:tongdon_desktop/src/desktop_catalog.dart';
import 'package:tongdon_desktop/src/desktop_section_map.dart';
import 'package:tongdon_desktop/src/desktop_title_extras.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

import 'desktop_test_fixtures.dart';

class _SectionMapStubAdapter implements HttpClientAdapter {
  _SectionMapStubAdapter(this.bootstrapBuilder);

  final Map<String, dynamic> Function(String pageSlug) bootstrapBuilder;

  ResponseBody _json(Object body, [int status = 200]) {
    return ResponseBody.fromString(
      jsonEncode(body),
      status,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    switch (options.path) {
      case '/api/v1/auth/login':
        return _json({
          'user': {
            'id': 'u-1',
            'email': 'desk@tongdontv.local',
            'status': 'active',
          },
          'mfaRequired': false,
          'tokens': {
            'accessToken': 'at-desk',
            'refreshToken': 'rt-desk',
            'expiresIn': 900,
          },
        });
      case '/api/v1/profiles':
        return _json({
          'data': [
            {
              'id': 'p-1',
              'displayName': 'Desktop Main',
              'maturityRating': 'adult',
              'isKids': false,
              'preferredLocale': 'en',
            },
          ],
        });
      case '/api/v1/experience/bootstrap':
        final pageSlug =
            options.queryParameters['pageSlug']?.toString() ?? 'home';
        return _json(bootstrapBuilder(pageSlug));
      default:
        return _json({'data': <dynamic>[]});
    }
  }
}

Map<String, dynamic> _railSection({
  required String id,
  required String title,
  int itemCount = 6,
}) {
  return {
    'id': id,
    'type': 'collection_rail',
    'title': title,
    'items': [
      for (var i = 0; i < itemCount; i++)
        titleJson(
          id: '$id-t$i',
          slug: '$id-title-$i',
          title: '$title Title $i',
        ),
    ],
  };
}

Future<void> _pumpSignedIn(
  WidgetTester tester,
  Map<String, dynamic> Function(String) bootstrapBuilder,
) async {
  tester.view.physicalSize = const Size(1280, 800);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);

  final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'))
    ..httpClientAdapter = _SectionMapStubAdapter(bootstrapBuilder);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        tongdonClientProvider.overrideWithValue(TongdonDioClient(dio: dio)),
        desktopCatalogSourceProvider
            .overrideWithValue(const StaticDesktopCatalogSource([])),
        desktopTitleExtrasSourceProvider
            .overrideWithValue(const StaticDesktopTitleExtrasSource()),
      ],
      child: const TongdonDesktopApp(),
    ),
  );
  await tester.enterText(
    find.byKey(const Key('desktop-login-email')),
    'desk@tongdontv.local',
  );
  await tester.enterText(
    find.byKey(const Key('desktop-login-password')),
    'VeryStrongPassword!123',
  );
  await tester.tap(find.byKey(const Key('desktop-login-submit')));
  await tester.pumpAndSettle();
}

Future<TestGesture> _mouseAt(WidgetTester tester, Offset location) async {
  final gesture = await tester.createGesture(kind: PointerDeviceKind.mouse);
  await gesture.addPointer(location: location);
  addTearDown(gesture.removePointer);
  await gesture.moveTo(location);
  await tester.pumpAndSettle();
  return gesture;
}

void main() {
  group('DesktopSectionMap widget', () {
    final entries = [
      const DesktopSectionMapEntry(
          id: 's-1', title: 'Featured Movies', type: 'main_banner'),
      const DesktopSectionMapEntry(
          id: 's-2', title: 'Trending Now', type: 'collection_rail'),
    ];

    testWidgets(
        'reveals on edge hover, lists only passed sections, highlights active',
        (tester) async {
      String? selected;
      var activeId = 's-1';
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: StatefulBuilder(
              builder: (context, setState) => Stack(
                children: [
                  const Positioned.fill(child: SizedBox.expand()),
                  DesktopSectionMap(
                    sections: entries,
                    activeSectionId: activeId,
                    onSectionSelected: (id) {
                      selected = id;
                      setState(() => activeId = id);
                    },
                  ),
                ],
              ),
            ),
          ),
        ),
      );

      // Hidden until the right edge is hovered.
      expect(
        find
            .byKey(const ValueKey('desktop-section-map-item-s-1'))
            .hitTestable(),
        findsNothing,
      );
      final edge = find.byKey(const Key('desktop-section-map-edge'));
      final mouse = await _mouseAt(tester, tester.getCenter(edge));
      await tester.pumpAndSettle();

      expect(find.text('SECTION MAP'), findsOneWidget);
      expect(find.text('Featured Movies').hitTestable(), findsOneWidget);
      expect(find.text('Trending Now').hitTestable(), findsOneWidget);

      await tester
          .tap(find.byKey(const ValueKey('desktop-section-map-item-s-2')));
      await tester.pumpAndSettle();
      expect(selected, 's-2');

      // Pinning keeps the panel open after the pointer leaves.
      await tester.tap(find.byKey(const Key('desktop-section-map-pin')));
      await tester.pumpAndSettle();
      await mouse.moveTo(const Offset(100, 400));
      await tester.pump(const Duration(milliseconds: 600));
      await tester.pumpAndSettle();
      expect(find.text('Trending Now').hitTestable(), findsOneWidget);
    });

    testWidgets('auto-collapses when pointer leaves an unpinned panel',
        (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Stack(
              children: [
                const Positioned.fill(child: SizedBox.expand()),
                DesktopSectionMap(
                  sections: entries,
                  activeSectionId: 's-1',
                  onSectionSelected: (_) {},
                ),
              ],
            ),
          ),
        ),
      );
      final edge = find.byKey(const Key('desktop-section-map-edge'));
      final mouse = await _mouseAt(tester, tester.getCenter(edge));
      await tester.pumpAndSettle();
      expect(find.text('Featured Movies').hitTestable(), findsOneWidget);

      await mouse.moveTo(const Offset(60, 400));
      await tester.pump(const Duration(milliseconds: 500));
      await tester.pumpAndSettle();
      expect(find.text('Featured Movies').hitTestable(), findsNothing);
    });
  });

  group('Desktop Section Map integration', () {
    testWidgets('lists the Admin-authored sections rendered on the page',
        (tester) async {
      await _pumpSignedIn(tester, (pageSlug) {
        if (pageSlug != 'home') {
          return bootstrapJson(pageSlug: pageSlug, sections: []);
        }
        return bootstrapJson(
          pageSlug: 'home',
          sections: [
            _railSection(id: 's-one', title: 'Curated For You'),
            _railSection(id: 's-two', title: 'New Releases'),
            _railSection(id: 's-three', title: 'Award Winners'),
          ],
        );
      });

      // The built-in fallback "home" page is linked with authored sections.
      final edge = find.byKey(const Key('desktop-section-map-edge'));
      expect(edge, findsOneWidget);
      await _mouseAt(tester, tester.getCenter(edge));

      final map = find.byKey(const Key('desktop-section-map'));
      expect(map.hitTestable(), findsOneWidget);
      Finder mapText(String value) =>
          find.descendant(of: map, matching: find.text(value));
      expect(mapText('Curated For You').hitTestable(), findsOneWidget);
      expect(mapText('New Releases').hitTestable(), findsOneWidget);
      expect(mapText('Award Winners').hitTestable(), findsOneWidget);

      // Tapping a later section scrolls the page down and marks it active.
      final scrollable = find.descendant(
        of: find.byKey(const Key('desktop-page-scroll')),
        matching: find.byType(Scrollable),
      );
      final position = tester.state<ScrollableState>(scrollable.first).position;
      expect(position.pixels, 0);
      await tester
          .tap(find.byKey(const ValueKey('desktop-section-map-item-s-three')));
      await tester.pumpAndSettle();
      expect(position.pixels, greaterThan(0));
    });

    testWidgets('is hidden when a non-page panel is open', (tester) async {
      await _pumpSignedIn(tester, (pageSlug) {
        if (pageSlug != 'home') {
          return bootstrapJson(pageSlug: pageSlug, sections: []);
        }
        return bootstrapJson(
          pageSlug: 'home',
          sections: [_railSection(id: 's-one', title: 'Curated For You')],
        );
      });
      expect(find.byKey(const Key('desktop-section-map-edge')), findsOneWidget);

      await tester.sendKeyDownEvent(LogicalKeyboardKey.control);
      await tester.sendKeyEvent(LogicalKeyboardKey.keyK);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.control);
      await tester.pumpAndSettle();

      expect(find.byKey(const Key('desktop-section-map-edge')), findsNothing);
    });
  });
}
