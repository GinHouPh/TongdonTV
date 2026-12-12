import 'dart:convert';
import 'dart:typed_data';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

class _StubAdapter implements HttpClientAdapter {
  _StubAdapter(this.handler);
  final Future<ResponseBody> Function(RequestOptions options) handler;

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) {
    return handler(options);
  }
}

void main() {
  test('TongdonDioClient parses login tokens and maps 409 ERR_AUTH_DEVICE_LIMIT', () async {
    final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'));
    dio.httpClientAdapter = _StubAdapter((options) async {
      if (options.path == '/api/v1/auth/login') {
        return ResponseBody.fromString(
          jsonEncode({
            'user': {'id': 'u-1', 'email': 'mobile@tongdontv.local', 'status': 'active'},
            'mfaRequired': false,
            'tokens': {'accessToken': 'at-mob', 'refreshToken': 'rt-mob', 'expiresIn': 900},
          }),
          200,
          headers: {
            Headers.contentTypeHeader: [Headers.jsonContentType],
          },
        );
      }
      return ResponseBody.fromString(
        jsonEncode({
          'error': {
            'code': 'ERR_AUTH_DEVICE_LIMIT',
            'message': 'Device limit reached.',
            'correlationId': '00000000-0000-4000-8000-000000000001',
          },
        }),
        409,
        headers: {
          Headers.contentTypeHeader: [Headers.jsonContentType],
        },
      );
    });

    final client = TongdonDioClient(dio: dio);
    final login = await client.login(
      email: 'mobile@tongdontv.local',
      password: 'VeryStrongPassword!123',
    );
    expect(login.tokens?.accessToken, 'at-mob');

    await expectLater(
      client.registerDevice(
        const DeviceRegistrationDto(
          fingerprint: 'android-6',
          platform: 'android',
          displayName: 'Pixel',
        ),
      ),
      throwsA(
        isA<ApiException>()
            .having((e) => e.statusCode, 'statusCode', 409)
            .having((e) => e.code, 'code', 'ERR_AUTH_DEVICE_LIMIT'),
      ),
    );
  });
}
