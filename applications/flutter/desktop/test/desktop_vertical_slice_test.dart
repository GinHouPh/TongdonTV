import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_desktop/src/desktop_app.dart';
import 'package:tongdon_desktop/src/desktop_catalog.dart';
import 'package:tongdon_desktop/src/desktop_title_extras.dart';
import 'package:tongdon_networking/tongdon_networking.dart';
import 'package:tongdon_playback/tongdon_playback.dart';

import 'desktop_test_fixtures.dart';

class _DesktopSliceAdapter implements HttpClientAdapter {
  bool playbackAllowed = false;
  final List<String> bootstrapPlatforms = [];
  final List<String> bootstrapPageSlugs = [];

  @override
  void close({bool force = false}) {}

  ResponseBody _json(Object body, int status) => ResponseBody.fromString(
        jsonEncode(body),
        status,
        headers: {
          Headers.contentTypeHeader: [Headers.jsonContentType],
        },
      );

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
            'status': 'active'
          },
          'mfaRequired': false,
          'tokens': {
            'accessToken': 'at-d',
            'refreshToken': 'rt-d',
            'expiresIn': 900
          },
        }, 200);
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
        }, 200);
      case '/api/v1/devices':
        return _json({
          'data': [
            {
              'id': 'dev-1',
              'fingerprint': 'desktop-win-1',
              'platform': 'windows',
              'displayName': 'Workstation',
              'lastSeenAt': '2026-12-12T18:00:00Z',
            },
          ],
        }, 200);
      case '/api/v1/experience/bootstrap':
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
                'id': 'r-1',
                'type': 'collection_rail',
                'title': 'Desktop Picks',
                'items': [
                  titleJson(
                    slug: 'solar-forge',
                    title: 'Solar Forge',
                    maturityRating: 'pg13',
                    synopsis: 'Widescreen epic',
                  ),
                ],
              },
            ],
          ),
          200,
        );
      case '/api/v1/me/continue-watching':
        return _json({'data': []}, 200);
      case '/api/v1/catalog/titles/solar-forge':
        return _json({
          'data': {
            'id': 't-1',
            'slug': 'solar-forge',
            'type': 'movie',
            'title': 'Solar Forge',
            'synopsis': 'Desktop 4K edition',
            'maturityRating': 'pg13',
            'editorialStatus': 'published',
            'territoryAvailable': true,
          },
        }, 200);
      case '/api/v1/plans':
        return _json({
          'data': [
            {
              'id': 'plan-1',
              'code': 'standard_monthly',
              'name': 'Standard Monthly',
              'billingInterval': 'monthly',
              'priceMinor': 1299,
              'currency': 'USD',
              'maxConcurrentStreams': 2,
              'maxDevices': 5,
            },
          ],
        }, 200);
      case '/api/v1/checkout/session':
        return _json({
          'checkoutSessionId': 'cs_desk_1',
          'redirectUrl': 'https://sandbox.stripe.local/pay/cs_desk_1',
          'provider': 'stripe',
        }, 201);
      case '/api/v1/me/entitlements':
        return _json({'data': []}, 200);
      case '/api/v1/playback/authorize':
        if (!playbackAllowed) {
          return _json({
            'error': {
              'code': 'ERR_PLAYBACK_DENIED',
              'message': 'Geo-blocked in current region',
              'correlationId': '00000000-0000-4000-8000-000000000001',
            },
          }, 403);
        }
        return _json({
          'sessionId': 'sess-desk-1',
          'protocol': 'hls',
          'streamUrl':
              'http://localhost:8888/packaged/t-1/master.m3u8?token=secret',
          'expiresAt': '2026-12-12T19:00:00Z',
          'heartbeatIntervalSec': 30,
          'captions': [],
        }, 200);
      default:
        return _json({'data': []}, 200);
    }
  }
}

class _CodecFailEngine extends InMemoryPlaybackEngine {
  @override
  Future<void> open(String streamUrl) async {
    throw Exception('Unsupported codec opening $streamUrl');
  }
}

void main() {
  testWidgets(
      'Desktop vertical slice: browse -> detail -> geo-block denial -> playback + codec redaction + checkout pending',
      (tester) async {
    final adapter = _DesktopSliceAdapter();
    final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'));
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
        find.byKey(const Key('desktop-login-email')), 'desk@tongdontv.local');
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

    // Switch to Browse via the library header action
    await tester.tap(find.byKey(const Key('desktop-nav-browse')));
    await tester.pumpAndSettle();
    expect(find.text('Desktop Picks'), findsOneWidget);
    expect(adapter.bootstrapPageSlugs, contains('browse'));

    await tester.tap(find.text('Solar Forge').first);
    await tester.pumpAndSettle();
    expect(find.text('Desktop 4K edition'), findsOneWidget);

    // Negative: geo-block denial
    await tester.tap(find.byKey(const Key('desktop-watch-now')));
    await tester.pumpAndSettle();
    expect(
        find.textContaining('Geo-blocked in current region'), findsOneWidget);

    // Positive: authorized clear HLS playback
    adapter.playbackAllowed = true;
    await tester.tap(find.byKey(const Key('desktop-watch-now')));
    await tester.pumpAndSettle();
    expect(find.textContaining('Playing (hls)'), findsOneWidget);

    // Keyboard shortcut space pauses / plays
    await tester.sendKeyEvent(LogicalKeyboardKey.space);
    await tester.pumpAndSettle();

    // Checkout pending verification (Subscription Plans live in Account)
    await tester.tap(find.byKey(const Key('desktop-nav-account')));
    await tester.pumpAndSettle();
    final subscribeButton = find.byKey(const Key('desktop-subscribe-plan-1'));
    await tester.ensureVisible(subscribeButton);
    await tester.pumpAndSettle();
    await tester.tap(subscribeButton);
    await tester.pumpAndSettle();
    expect(find.textContaining('Pending'), findsOneWidget);

    // Verify codec error redaction unit safeguard per DR-005
    final failCtrl = PlaybackController(engine: _CodecFailEngine());
    await failCtrl.startSession(
      const PlaybackAuthorizationDto(
        sessionId: 's1',
        protocol: 'hls',
        streamUrl: 'https://edge.tongdontv.local/master.m3u8?token=leak123',
        expiresAt: '2026-12-12T19:00:00Z',
        heartbeatIntervalSec: 30,
        captions: [],
      ),
    );
    expect(failCtrl.value.errorMessage, isNot(contains('leak123')));
    failCtrl.dispose();
  });
}
