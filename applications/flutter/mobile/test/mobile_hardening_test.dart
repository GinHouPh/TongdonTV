import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_mobile/src/flavor_config.dart';
import 'package:tongdon_mobile/src/mobile_app.dart';
import 'package:tongdon_mobile/src/mobile_hardening.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

class _HardeningStubAdapter implements HttpClientAdapter {
  int heartbeatCalls = 0;
  int entitlementCalls = 0;
  bool activeEntitlement = false;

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
          'email': 'mob@tongdontv.local',
          'status': 'active'
        },
        'mfaRequired': false,
        'tokens': {
          'accessToken': 'at-1',
          'refreshToken': 'rt-1',
          'expiresIn': 900
        },
      });
    }
    if (options.path == '/api/v1/profiles') {
      return _json({
        'data': [
          {
            'id': 'p-1',
            'displayName': 'Adult',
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
            'id': 'd-1',
            'fingerprint': 'mobile-device-1',
            'platform': 'android',
            'displayName': 'Mobile Phone',
            'lastSeenAt': '2026-12-14T00:00:00Z',
          },
        ],
      });
    }
    if (options.path == '/api/v1/experience/bootstrap') {
      return _json({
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
              'id': 'rail-1',
              'type': 'collection_rail',
              'title': 'Featured Mobile Originals',
              'items': [
                {
                  'id': 't-1',
                  'slug': 'orbit-zero',
                  'title': 'Orbit Zero: Extended Director Cut',
                  'type': 'movie',
                  'maturityRating': 'PG-13',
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
      });
    }
    if (options.path == '/api/v1/catalog/titles/orbit-zero') {
      return _json({
        'data': {
          'id': 't-1',
          'slug': 'orbit-zero',
          'title': 'Orbit Zero: Extended Director Cut',
          'type': 'movie',
          'maturityRating': 'PG-13',
          'releaseYear': 2026,
          'synopsis':
              'Deep-space salvage crew confronts a derelict telemetry beacon.',
          'posterUrl': 'https://cdn.example.com/orbit.jpg',
        },
      });
    }
    if (options.path == '/api/v1/playback/authorize') {
      return _json({
        'sessionId': 'sess-mob-1',
        'protocol': 'hls',
        'streamUrl':
            'https://cdn.example.com/hls/orbit/master.m3u8?token=secret123',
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
      heartbeatCalls += 1;
      return _json({'ok': true});
    }
    if (options.path == '/api/v1/plans') {
      return _json({
        'data': [
          {
            'id': 'plan-basic',
            'code': 'basic-monthly',
            'name': 'Basic Monthly',
            'priceMinor': 999,
            'currency': 'USD',
            'billingInterval': 'month',
            'maxConcurrentStreams': 2,
            'maxDevices': 5,
          },
        ],
      });
    }
    if (options.path == '/api/v1/me/entitlements') {
      entitlementCalls += 1;
      return _json({
        'data': activeEntitlement
            ? [
                {
                  'id': 'ent-1',
                  'scopeType': 'plan',
                  'scopeId': 'plan-basic',
                  'sourceType': 'store_receipt',
                  'status': 'active',
                  'validFrom': '2026-12-14T00:00:00Z',
                },
              ]
            : [],
      });
    }
    return _json({'data': []});
  }
}

class _FakeStoreBillingAdapter implements MobileStoreBillingAdapter {
  _FakeStoreBillingAdapter(this.nextVerifyResult, this.nextRestoreResult);

  StoreReceiptVerificationResult nextVerifyResult;
  StoreReceiptVerificationResult nextRestoreResult;
  int verifyCalls = 0;
  int restoreCalls = 0;

  @override
  Future<StoreReceiptVerificationResult> verifyReceipt(
      StoreReceiptSubmission submission) async {
    verifyCalls += 1;
    return nextVerifyResult;
  }

  @override
  Future<StoreReceiptVerificationResult> restorePurchases(
      {required String platform}) async {
    restoreCalls += 1;
    return nextRestoreResult;
  }
}

Future<void> _signIn(WidgetTester tester) async {
  await tester.enterText(
      find.byKey(const Key('mobile-login-email')), 'mob@tongdontv.local');
  await tester.enterText(
      find.byKey(const Key('mobile-login-password')), 'StrongPass!123');
  await tester.tap(find.byKey(const Key('mobile-login-submit')));
  await tester.pumpAndSettle();
}

void main() {
  test('Flavor configuration resolves dev, staging, and prod deterministically',
      () {
    final dev = MobileAppConfig.forFlavor(MobileFlavor.dev);
    final staging = MobileAppConfig.forFlavor(MobileFlavor.staging);
    final prod = MobileAppConfig.forFlavor(MobileFlavor.prod);

    expect(dev.appId, 'com.tongdontv.mobile.dev');
    expect(staging.appId, 'com.tongdontv.mobile.staging');
    expect(prod.appId, 'com.tongdontv.mobile');
    expect(dev.deepLinkScheme, 'tongdontv');
    expect(MobileAppConfig.parseFlavor('STAGING'), MobileFlavor.staging);
    expect(MobileAppConfig.parseFlavor('unknown'), MobileFlavor.dev);
  });

  testWidgets(
      'App lifecycle background & audio-focus interruption pause playback and flush heartbeat',
      (tester) async {
    final stub = _HardeningStubAdapter();
    final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'))
      ..httpClientAdapter = stub;
    final audioFocus = MobileAudioFocusNotifier();

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          tongdonClientProvider.overrideWithValue(TongdonDioClient(dio: dio)),
          mobileAudioFocusProvider.overrideWithValue(audioFocus),
        ],
        child: const TongdonMobileApp(),
      ),
    );

    await _signIn(tester);

    await tester.tap(find.byKey(const Key('mobile-nav-browse')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Orbit Zero: Extended Director Cut'));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('mobile-watch-now')));
    await tester.pumpAndSettle();

    expect(find.text('Pause'), findsOneWidget);

    // Backgrounding pauses playback and triggers immediate heartbeat flush.
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
    await tester.idle();

    // Returning to foreground renders paused recovery controls without auto-playing.
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.pump();
    await tester.pumpAndSettle();
    expect(stub.heartbeatCalls, greaterThanOrEqualTo(1));
    expect(find.text('Play'), findsOneWidget);
    expect(find.byKey(const Key('mobile-interruption-banner')), findsOneWidget);

    // Resuming after interruption restores control cleanly.
    await tester.tap(find.byKey(const Key('mobile-resume-interrupted')));
    await tester.pump();
    await tester.pumpAndSettle();
    expect(find.text('Pause'), findsOneWidget);

    // Transient audio focus loss pauses playback; regaining transient focus resumes it.
    audioFocus.emit(AudioInterruptionEvent.lostTransient);
    await tester.pump();
    await tester.pumpAndSettle();
    expect(find.text('Play'), findsOneWidget);

    audioFocus.emit(AudioInterruptionEvent.focusGained);
    await tester.pump();
    await tester.pumpAndSettle();
    expect(find.text('Pause'), findsOneWidget);
  });

  testWidgets(
      'Accessibility 2.0x text scaling and Semantics labels render without overflow across routes',
      (tester) async {
    final stub = _HardeningStubAdapter();
    final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'))
      ..httpClientAdapter = stub;
    tester.view.physicalSize = const Size(320, 568);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);

    final semHandle = tester.ensureSemantics();

    await tester.pumpWidget(
      MediaQuery(
        data: const MediaQueryData(textScaler: TextScaler.linear(2.0)),
        child: ProviderScope(
          overrides: [
            tongdonClientProvider.overrideWithValue(TongdonDioClient(dio: dio)),
          ],
          child: const TongdonMobileApp(),
        ),
      ),
    );

    expect(tester.takeException(), isNull);
    expect(find.bySemanticsLabel('Sign in to TongdonTV'), findsOneWidget);

    await _signIn(tester);
    expect(tester.takeException(), isNull);

    await tester.tap(find.byKey(const Key('mobile-nav-browse')));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);

    final cardFinder = find.text('Orbit Zero: Extended Director Cut');
    await tester.dragUntilVisible(
      cardFinder,
      find.byType(ListView),
      const Offset(0, -100),
    );
    await tester.pumpAndSettle();
    await tester.tap(cardFinder);
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);

    final watchFinder = find.byKey(const Key('mobile-watch-now'));
    await tester.dragUntilVisible(
      watchFinder,
      find.byType(ListView),
      const Offset(0, -100),
    );
    await tester.pumpAndSettle();
    expect(watchFinder, findsOneWidget);
    expect(find.bySemanticsLabel('Watch Orbit Zero: Extended Director Cut'),
        findsOneWidget);

    await tester.tap(find.byKey(const Key('mobile-nav-plans')));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    semHandle.dispose();
  });

  testWidgets(
      'Deep-link auth guard defers protected route until user authenticates',
      (tester) async {
    final stub = _HardeningStubAdapter();
    final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'))
      ..httpClientAdapter = stub;
    final deepLinks = MobileDeepLinkNotifier();

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          tongdonClientProvider.overrideWithValue(TongdonDioClient(dio: dio)),
          mobileDeepLinkProvider.overrideWithValue(deepLinks),
        ],
        child: const TongdonMobileApp(),
      ),
    );

    // Dispatch protected title deep link while unauthenticated.
    deepLinks.openUri(Uri.parse('tongdontv://title/orbit-zero'));
    await tester.pumpAndSettle();

    // Must remain on login screen and display auth guard notice rather than bypassing auth.
    expect(find.byKey(const Key('mobile-login-submit')), findsOneWidget);
    expect(
        find.byKey(const Key('mobile-deeplink-guard-banner')), findsOneWidget);

    await _signIn(tester);
    await tester.pumpAndSettle();

    // Deferred deep link is fulfilled post-auth.
    expect(find.text('Orbit Zero: Extended Director Cut'), findsOneWidget);
    expect(find.byKey(const Key('mobile-watch-now')), findsOneWidget);
  });

  testWidgets(
      'Store receipt verify & restore honor server-only entitlement truth (DR-003)',
      (tester) async {
    final stub = _HardeningStubAdapter();
    final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'))
      ..httpClientAdapter = stub;
    final store = _FakeStoreBillingAdapter(
      const StoreReceiptVerificationResult(
        state: StoreBillingState.pending,
        message: 'Receipt queued for server store webhook verification.',
      ),
      const StoreReceiptVerificationResult(
        state: StoreBillingState.failed,
        message: 'Store purchase restoration denied by billing server.',
      ),
    );

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          tongdonClientProvider.overrideWithValue(TongdonDioClient(dio: dio)),
          mobileStoreBillingProvider.overrideWithValue(store),
        ],
        child: const TongdonMobileApp(),
      ),
    );

    await _signIn(tester);
    await tester.tap(find.byKey(const Key('mobile-nav-plans')));
    await tester.pumpAndSettle();

    // Verify receipt returning pending must NOT grant active subscription client-side.
    await tester.tap(find.byKey(const Key('mobile-verify-receipt')));
    await tester.pumpAndSettle();
    expect(store.verifyCalls, 1);
    expect(find.textContaining('queued for server'), findsOneWidget);
    expect(find.text('Subscription active.'), findsNothing);

    // Failed restore shows server failure message cleanly without mutating entitlements.
    await tester.tap(find.byKey(const Key('mobile-restore-purchases')));
    await tester.pumpAndSettle();
    expect(store.restoreCalls, 1);
    expect(find.textContaining('denied by billing server'), findsOneWidget);
    expect(find.text('Subscription active.'), findsNothing);

    // When backend actually activates entitlement and store reports restored, UI unlocks.
    stub.activeEntitlement = true;
    store.nextRestoreResult = const StoreReceiptVerificationResult(
      state: StoreBillingState.restored,
      message: 'Purchases verified and restored by server.',
    );
    await tester.tap(find.byKey(const Key('mobile-restore-purchases')));
    await tester.pumpAndSettle();
    expect(find.text('Subscription active.'), findsOneWidget);
  });
}
