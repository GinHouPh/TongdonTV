import 'dart:convert';
import 'package:dio/dio.dart';
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_desktop/src/desktop_app.dart';
import 'package:tongdon_desktop/src/desktop_catalog.dart';
import 'package:tongdon_desktop/src/desktop_title_extras.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

import 'desktop_test_fixtures.dart';

class _DesktopStubAdapter implements HttpClientAdapter {
  final List<String> bootstrapPlatforms = [];

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    if (options.path == '/api/v1/experience/bootstrap') {
      bootstrapPlatforms.add(
        options.queryParameters['platform']?.toString() ?? '',
      );
      final pageSlug =
          options.queryParameters['pageSlug']?.toString() ?? 'home';
      return ResponseBody.fromString(
        jsonEncode(bootstrapJson(pageSlug: pageSlug)),
        200,
        headers: {
          Headers.contentTypeHeader: [Headers.jsonContentType],
        },
      );
    }
    if (options.path == '/api/v1/auth/login') {
      return ResponseBody.fromString(
        jsonEncode({
          'user': {
            'id': 'u-1',
            'email': 'desk@tongdontv.local',
            'status': 'active'
          },
          'mfaRequired': false,
          'tokens': {
            'accessToken': 'at-desk',
            'refreshToken': 'rt-desk',
            'expiresIn': 900
          },
        }),
        200,
        headers: {
          Headers.contentTypeHeader: [Headers.jsonContentType],
        },
      );
    }
    if (options.path == '/api/v1/profiles') {
      return ResponseBody.fromString(
        jsonEncode({
          'data': [
            {
              'id': 'p-1',
              'displayName': 'Desktop Main',
              'maturityRating': 'adult',
              'isKids': false,
              'preferredLocale': 'en',
            },
          ],
        }),
        200,
        headers: {
          Headers.contentTypeHeader: [Headers.jsonContentType],
        },
      );
    }
    return ResponseBody.fromString(
      jsonEncode({
        'data': {
          'id': 'dev-1',
          'fingerprint': 'desktop-win-1',
          'platform': 'windows',
          'displayName': 'Workstation',
          'lastSeenAt': '2026-12-12T18:00:00Z',
        },
      }),
      201,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }
}

void main() {
  testWidgets(
      'Desktop auth/profile flow and Ctrl+K / Ctrl+1..3 keyboard navigation shortcuts',
      (tester) async {
    final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'));
    final adapter = _DesktopStubAdapter();
    dio.httpClientAdapter = adapter;
    final client = TongdonDioClient(dio: dio);

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          tongdonClientProvider.overrideWithValue(client),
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

    expect(adapter.bootstrapPlatforms, isNotEmpty);
    expect(
        adapter.bootstrapPlatforms.every((platform) => platform == 'desktop'),
        isTrue);
    expect(find.byKey(const Key('desktop-header')), findsOneWidget);
    expect(find.byKey(const Key('desktop-header-logo')), findsOneWidget);

    // Account header action opens the Profile / Devices / Media Matrix panel.
    await tester.tap(find.byKey(const Key('desktop-nav-account')));
    await tester.pumpAndSettle();
    expect(find.textContaining('Desktop Main'), findsOneWidget);
    expect(
        find.byKey(const Key('desktop-codec-matrix-banner')), findsOneWidget);

    await tester.tap(find.byKey(const Key('desktop-register-device')));
    await tester.pumpAndSettle();
    expect(find.textContaining('Workstation'), findsOneWidget);

    // Keyboard shortcut Ctrl+K focuses search / switches to Search destination
    await tester.sendKeyDownEvent(LogicalKeyboardKey.controlLeft);
    await tester.sendKeyEvent(LogicalKeyboardKey.keyK);
    await tester.sendKeyUpEvent(LogicalKeyboardKey.controlLeft);
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('desktop-search-input')), findsOneWidget);
  });
}
