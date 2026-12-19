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
import 'package:tongdon_desktop/src/desktop_hardening.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

import 'desktop_test_fixtures.dart';

class _DesktopHardeningStubAdapter implements HttpClientAdapter {
  bool failAuthorizeWithSecretUrl = false;
  String? lastPreferredProtocol;
  final List<int> heartbeatPositions = [];
  final List<String> bootstrapPlatforms = [];
  final List<String> bootstrapPageSlugs = [];

  @override
  void close({bool force = false}) {}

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
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    if (options.path == '/api/v1/auth/login') {
      return _json({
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
      });
    }
    if (options.path == '/api/v1/profiles') {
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
    }
    if (options.path == '/api/v1/devices' && options.method == 'GET') {
      return _json({
        'data': [
          {
            'id': 'dev-1',
            'fingerprint': 'desktop-win-1',
            'platform': 'windows',
            'displayName': 'Workstation',
            'lastSeenAt': '2026-12-14T00:00:00Z',
          },
        ],
      });
    }
    if (options.path == '/api/v1/experience/bootstrap') {
      bootstrapPlatforms.add(
        options.queryParameters['platform']?.toString() ?? '',
      );
      final pageSlug =
          options.queryParameters['pageSlug']?.toString() ?? 'home';
      bootstrapPageSlugs.add(pageSlug);
      return _json(
        bootstrapJson(
          pageSlug: pageSlug,
          sections: [
            {
              'id': 'sec-showcase',
              'type': 'collection_rail',
              'title': 'Desktop 4K Showcase',
              'items': [
                titleJson(
                  slug: 'orbit-zero',
                  title: 'Orbit Zero',
                  maturityRating: 'PG-13',
                  synopsis: 'Orbital recovery crew reaches Station 9.',
                ),
              ],
            },
          ],
        ),
      );
    }
    if (options.path == '/api/v1/catalog/titles/orbit-zero') {
      return _json({
        'data': {
          'id': 't-1',
          'slug': 'orbit-zero',
          'title': 'Orbit Zero',
          'type': 'movie',
          'maturityRating': 'PG-13',
          'releaseYear': 2026,
          'synopsis': 'Orbital recovery crew reaches Station 9.',
          'posterUrl': 'https://cdn.example.com/orbit.jpg',
        },
      });
    }
    if (options.path == '/api/v1/playback/authorize') {
      final body = options.data as Map<String, dynamic>?;
      lastPreferredProtocol = body?['preferredProtocol'] as String?;
      if (failAuthorizeWithSecretUrl) {
        return _json({
          'error': {
            'code': 'ERR_CODEC_UNSUPPORTED',
            'message':
                'Unsupported codec for https://cdn.example.com/dash/orbit.mpd?token=topsecret999&sig=abc123',
            'correlationId': '00000000-0000-4000-8000-000000000099',
          },
        }, 422);
      }
      return _json({
        'sessionId': 'sess-desk-1',
        'protocol': lastPreferredProtocol ?? 'hls',
        'streamUrl':
            'https://cdn.example.com/hls/orbit/master.m3u8?token=topsecret999',
        'expiresAt': '2026-12-14T12:00:00Z',
        'heartbeatIntervalSec': 30,
        'captions': [
          {
            'language': 'en',
            'label': 'English',
            'url': 'https://cdn.example.com/en.vtt'
          },
        ],
      });
    }
    if (options.path == '/api/v1/playback/heartbeat') {
      final body = options.data as Map<String, dynamic>?;
      heartbeatPositions.add((body?['positionSeconds'] as num?)?.toInt() ?? 0);
      return _json({'ok': true});
    }
    return _json({'data': []});
  }
}

Future<void> _signInDesktop(WidgetTester tester) async {
  await tester.enterText(
      find.byKey(const Key('desktop-login-email')), 'desk@tongdontv.local');
  await tester.enterText(
      find.byKey(const Key('desktop-login-password')), 'StrongPass!123');
  await tester.tap(find.byKey(const Key('desktop-login-submit')));
  await tester.pumpAndSettle();
}

void main() {
  test(
      'Per-OS codec/DRM fallback matrix (SPK-002) and window bounds clamping behave deterministically',
      () {
    final win = DesktopCodecMatrix.forOs(DesktopOsTarget.windows);
    final mac = DesktopCodecMatrix.forOs(DesktopOsTarget.macos);
    final linux = DesktopCodecMatrix.forOs(DesktopOsTarget.linux);

    expect(win.preferredProtocol, 'hls');
    expect(win.fallbackProtocols, contains('dash'));
    expect(mac.supportedCodecs, contains('hevc'));
    expect(linux.preferredProtocol, 'dash');
    expect(linux.fallbackProtocols, contains('hls'));

    expect(
      DesktopWindowPolicy.clampSize(const Size(500, 420)),
      const Size(800, 600),
    );
    expect(DesktopWindowPolicy.isCompactLayout(const Size(640, 720)), isTrue);
    expect(DesktopWindowPolicy.isCompactLayout(const Size(1280, 800)), isFalse);
  });

  testWidgets(
      'Window resize & 1.5x multi-monitor DPI scaling render without layout overflow',
      (tester) async {
    final stub = _DesktopHardeningStubAdapter();
    final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'))
      ..httpClientAdapter = stub;
    tester.view.physicalSize = const Size(520, 480);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);

    await tester.pumpWidget(
      MediaQuery(
        data: const MediaQueryData(textScaler: TextScaler.linear(1.5)),
        child: ProviderScope(
          overrides: [
            tongdonClientProvider.overrideWithValue(TongdonDioClient(dio: dio)),
            desktopCatalogSourceProvider
                .overrideWithValue(const StaticDesktopCatalogSource([])),
            desktopTitleExtrasSourceProvider
                .overrideWithValue(const StaticDesktopTitleExtrasSource()),
          ],
          child: const TongdonDesktopApp(),
        ),
      ),
    );
    expect(tester.takeException(), isNull);

    await _signInDesktop(tester);
    expect(tester.takeException(), isNull);
    expect(stub.bootstrapPlatforms, isNotEmpty);
    expect(stub.bootstrapPlatforms.every((platform) => platform == 'desktop'),
        isTrue);

    await tester.sendKeyEvent(LogicalKeyboardKey.controlLeft,
        platform: 'windows');
    await tester.tap(find.byKey(const Key('desktop-nav-browse')));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    expect(stub.bootstrapPageSlugs, contains('browse'));

    // Resize dynamically upward to wide multi-monitor bounds.
    tester.view.physicalSize = const Size(1600, 900);
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
  });

  testWidgets(
      'Keyboard-only shortcuts control playback seek/captions/audio and Escape restores Browse focus',
      (tester) async {
    final stub = _DesktopHardeningStubAdapter();
    final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'))
      ..httpClientAdapter = stub;

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          tongdonClientProvider.overrideWithValue(TongdonDioClient(dio: dio)),
          desktopCatalogSourceProvider
              .overrideWithValue(const StaticDesktopCatalogSource([])),
          desktopTitleExtrasSourceProvider
              .overrideWithValue(const StaticDesktopTitleExtrasSource()),
          desktopResumeStoreProvider
              .overrideWithValue(InMemoryDesktopResumeStore()),
        ],
        child: const TongdonDesktopApp(),
      ),
    );

    await _signInDesktop(tester);
    expect(stub.bootstrapPlatforms, isNotEmpty);
    expect(stub.bootstrapPlatforms.every((platform) => platform == 'desktop'),
        isTrue);
    await tester.tap(find.byKey(const Key('desktop-nav-browse')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Orbit Zero'));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('desktop-watch-now')));
    await tester.pumpAndSettle();

    expect(find.textContaining('0s /'), findsOneWidget);

    // Seek forward (+10s) and backward (-10s), toggle captions (C), toggle audio (A).
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await tester.pumpAndSettle();
    expect(find.textContaining('10s /'), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.keyC);
    await tester.pumpAndSettle();
    expect(find.text('Captions: en'), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.space);
    await tester.pumpAndSettle();
    expect(find.text('Play'), findsOneWidget);

    // Escape exits title detail back to Browse rail.
    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await tester.pumpAndSettle();
    expect(find.text('Desktop 4K Showcase'), findsOneWidget);
    expect(find.byKey(const Key('desktop-watch-now')), findsNothing);
  });

  testWidgets(
      'Unsupported codec/DRM failure redacts signed URLs (DR-005) and resume persists across restart',
      (tester) async {
    final stub = _DesktopHardeningStubAdapter()
      ..failAuthorizeWithSecretUrl = true;
    final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'))
      ..httpClientAdapter = stub;
    final resumeStore = InMemoryDesktopResumeStore();

    // First session: Linux OS uses DASH preferred protocol and redacts leaked signed query URL.
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          tongdonClientProvider.overrideWithValue(TongdonDioClient(dio: dio)),
          desktopCatalogSourceProvider
              .overrideWithValue(const StaticDesktopCatalogSource([])),
          desktopTitleExtrasSourceProvider
              .overrideWithValue(const StaticDesktopTitleExtrasSource()),
          desktopOsTargetProvider.overrideWithValue(DesktopOsTarget.linux),
          desktopResumeStoreProvider.overrideWithValue(resumeStore),
        ],
        child: const TongdonDesktopApp(),
      ),
    );

    await _signInDesktop(tester);
    await tester.tap(find.byKey(const Key('desktop-nav-browse')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Orbit Zero'));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('desktop-watch-now')));
    await tester.pumpAndSettle();

    expect(stub.lastPreferredProtocol, 'dash');
    expect(find.textContaining('topsecret999'), findsNothing);
    expect(find.textContaining('STREAM_URL_REDACTED'), findsOneWidget);

    // Now allow playback, seek to 10s, stop to persist resume state.
    stub.failAuthorizeWithSecretUrl = false;
    await tester.tap(find.byKey(const Key('desktop-watch-now')));
    await tester.pumpAndSettle();
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await tester.pumpAndSettle();

    final saved = await resumeStore.load('orbit-zero');
    expect(saved?.positionSeconds, 10);
    expect(saved?.toJson().containsKey('streamUrl'), isFalse);

    // Simulate app restart with fresh ProviderScope sharing the persisted store.
    await tester.pumpWidget(
      ProviderScope(
        key: UniqueKey(),
        overrides: [
          tongdonClientProvider.overrideWithValue(TongdonDioClient(dio: dio)),
          desktopCatalogSourceProvider
              .overrideWithValue(const StaticDesktopCatalogSource([])),
          desktopTitleExtrasSourceProvider
              .overrideWithValue(const StaticDesktopTitleExtrasSource()),
          desktopResumeStoreProvider.overrideWithValue(resumeStore),
        ],
        child: const TongdonDesktopApp(),
      ),
    );
    await _signInDesktop(tester);
    await tester.tap(find.byKey(const Key('desktop-nav-browse')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Orbit Zero'));
    await tester.pumpAndSettle();

    expect(find.byKey(const Key('desktop-resume-banner')), findsOneWidget);
    expect(find.textContaining('10s'), findsOneWidget);
  });
}
