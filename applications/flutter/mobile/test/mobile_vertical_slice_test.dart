import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_mobile/src/mobile_app.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

class _MobileVerticalSliceAdapter implements HttpClientAdapter {
  bool playbackAllowed = false;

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
            'email': 'mob@tongdontv.local',
            'status': 'active'
          },
          'mfaRequired': false,
          'tokens': {
            'accessToken': 'at-1',
            'refreshToken': 'rt-1',
            'expiresIn': 900
          },
        }, 200);
      case '/api/v1/profiles':
        return _json({
          'data': [
            {
              'id': 'p-1',
              'displayName': 'Main',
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
              'fingerprint': 'mob-1',
              'platform': 'android',
              'displayName': 'Pixel',
              'lastSeenAt': '2026-12-12T18:00:00Z',
            },
          ],
        }, 200);
      case '/api/v1/experience/bootstrap':
        return _json({
          'hero': null,
          'platform': 'mobile',
          'pageSlug': 'home',
          'page': {
            'pageSlug': 'home',
            'platform': 'mobile',
            'status': 'published',
            'hero': null,
            'rails': [],
            'sections': [
              {
                'id': 'r-1',
                'type': 'collection_rail',
                'title': 'Trending Mobile',
                'items': [
                  {
                    'id': 't-1',
                    'slug': 'orbit-zero',
                    'type': 'movie',
                    'title': 'Orbit Zero',
                    'synopsis': 'Deep orbit thriller',
                    'maturityRating': 'pg13',
                  },
                ],
              },
            ],
          },
          'navigation': {
            'platform': 'mobile',
            'status': 'published',
            'version': 1,
            'items': [],
          },
          'appearance': {
            'platform': 'mobile',
            'status': 'published',
            'version': 1,
            'theme': {
              'presetName': 'Editorial Crimson',
              'accentColor': '#d90429',
              'surfaceMode': 'dark',
              'bannerText': '',
            },
            'popups': [],
          },
        }, 200);
      case '/api/v1/me/continue-watching':
        return _json({
          'data': [
            {
              'title': {
                'id': 't-1',
                'slug': 'orbit-zero',
                'type': 'movie',
                'title': 'Orbit Zero',
                'synopsis': 'Deep orbit thriller',
                'maturityRating': 'pg13',
              },
              'positionSeconds': 60,
              'durationSeconds': 1200,
            },
          ],
        }, 200);
      case '/api/v1/catalog/search':
        return _json({
          'data': [
            {
              'id': 't-1',
              'slug': 'orbit-zero',
              'type': 'movie',
              'title': 'Orbit Zero',
              'synopsis': 'Deep orbit thriller',
              'maturityRating': 'pg13',
            },
          ],
          'pagination': {'total': 1, 'page': 1, 'limit': 20, 'pages': 1},
        }, 200);
      case '/api/v1/catalog/titles/orbit-zero':
        return _json({
          'data': {
            'id': 't-1',
            'slug': 'orbit-zero',
            'type': 'movie',
            'title': 'Orbit Zero',
            'synopsis': 'Extended orbital cut',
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
          'checkoutSessionId': 'cs_mob_1',
          'redirectUrl': 'https://sandbox.stripe.local/pay/cs_mob_1',
          'provider': 'stripe',
        }, 201);
      case '/api/v1/me/entitlements':
        return _json({'data': []}, 200);
      case '/api/v1/playback/authorize':
        if (!playbackAllowed) {
          return _json({
            'error': {
              'code': 'ERR_PLAYBACK_DENIED',
              'message': 'Subscription entitlement required',
              'correlationId': '00000000-0000-4000-8000-000000000001',
            },
          }, 403);
        }
        return _json({
          'sessionId': 'sess-mob-1',
          'protocol': 'hls',
          'streamUrl':
              'http://localhost:8888/packaged/t-1/master.m3u8?token=mob',
          'expiresAt': '2026-12-12T19:00:00Z',
          'heartbeatIntervalSec': 30,
          'captions': [],
        }, 200);
      default:
        return _json({'data': []}, 200);
    }
  }
}

void main() {
  testWidgets(
      'Mobile UF-001 slice: browse rails -> title detail -> denied/authorized playback -> checkout pending',
      (tester) async {
    final adapter = _MobileVerticalSliceAdapter();
    final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'));
    dio.httpClientAdapter = adapter;
    final client = TongdonDioClient(dio: dio);

    await tester.pumpWidget(
      ProviderScope(
        overrides: [tongdonClientProvider.overrideWithValue(client)],
        child: const TongdonMobileApp(),
      ),
    );

    await tester.enterText(
        find.byKey(const Key('mobile-login-email')), 'mob@tongdontv.local');
    await tester.enterText(
      find.byKey(const Key('mobile-login-password')),
      'VeryStrongPassword!123',
    );
    await tester.tap(find.byKey(const Key('mobile-login-submit')));
    await tester.pumpAndSettle();

    // Navigate to Browse tab
    await tester.tap(find.byKey(const Key('mobile-nav-browse')));
    await tester.pumpAndSettle();
    expect(find.text('Trending Mobile'), findsOneWidget);

    // Open Title detail
    await tester.tap(find.text('Orbit Zero').first);
    await tester.pumpAndSettle();
    expect(find.text('Extended orbital cut'), findsOneWidget);

    // Attempt playback when unentitled -> denied banner
    await tester.tap(find.byKey(const Key('mobile-watch-now')));
    await tester.pumpAndSettle();
    expect(find.textContaining('Subscription entitlement required'),
        findsOneWidget);

    // Enable entitlement and retry playback -> playing
    adapter.playbackAllowed = true;
    await tester.tap(find.byKey(const Key('mobile-watch-now')));
    await tester.pumpAndSettle();
    expect(find.textContaining('Playing (hls)'), findsOneWidget);

    // Navigate to Plans and start checkout -> shows pending state
    await tester.tap(find.byKey(const Key('mobile-nav-plans')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('mobile-subscribe-plan-1')));
    await tester.pumpAndSettle();
    expect(find.textContaining('Pending'), findsOneWidget);
  });
}
