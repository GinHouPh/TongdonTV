import 'dart:convert';
import 'dart:typed_data';
import 'package:dio/dio.dart';
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_mobile/src/mobile_app.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

class _MobileStubAdapter implements HttpClientAdapter {
  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    if (options.path == '/api/v1/auth/login') {
      return ResponseBody.fromString(
        jsonEncode({
          'user': {'id': 'u-1', 'email': 'mob@tongdontv.local', 'status': 'active'},
          'mfaRequired': false,
          'tokens': {'accessToken': 'at-1', 'refreshToken': 'rt-1', 'expiresIn': 900},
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
              'displayName': 'Adult',
              'maturityRating': 'adult',
              'isKids': false,
              'preferredLocale': 'en',
            },
            {
              'id': 'p-2',
              'displayName': 'Kids',
              'maturityRating': 'G',
              'isKids': true,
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
    if (options.path == '/api/v1/devices' && options.method == 'POST') {
      return ResponseBody.fromString(
        jsonEncode({
          'error': {
            'code': 'ERR_AUTH_DEVICE_LIMIT',
            'message': 'Device limit reached. Remove an existing device to continue.',
            'correlationId': '00000000-0000-4000-8000-000000000001',
          },
        }),
        409,
        headers: {
          Headers.contentTypeHeader: [Headers.jsonContentType],
        },
      );
    }
    return ResponseBody.fromString(
      jsonEncode({'data': []}),
      200,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }
}

void main() {
  testWidgets('Mobile auth login -> profile switch -> 409 device limit error state',
      (tester) async {
    final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'));
    dio.httpClientAdapter = _MobileStubAdapter();
    final client = TongdonDioClient(dio: dio);

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          tongdonClientProvider.overrideWithValue(client),
        ],
        child: const TongdonMobileApp(),
      ),
    );

    await tester.enterText(
      find.byKey(const Key('mobile-login-email')),
      'mob@tongdontv.local',
    );
    await tester.enterText(
      find.byKey(const Key('mobile-login-password')),
      'VeryStrongPassword!123',
    );
    await tester.tap(find.byKey(const Key('mobile-login-submit')));
    await tester.pumpAndSettle();

    expect(find.text('Select Profile'), findsOneWidget);
    await tester.tap(find.text('Kids'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Active profile: Kids'), findsOneWidget);

    await tester.tap(find.byKey(const Key('mobile-register-device')));
    await tester.pumpAndSettle();
    expect(find.textContaining('Device limit reached'), findsOneWidget);
  });
}
