import 'dart:io';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

class _FakeHttpClientAdapter implements HttpClientAdapter {
  _FakeHttpClientAdapter(this.handler);

  final Future<ResponseBody> Function(RequestOptions options) handler;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) {
    return handler(options);
  }

  @override
  void close({bool force = false}) {}
}

void main() {
  late Directory tempDir;

  setUp(() async {
    tempDir = await Directory.systemTemp.createTemp('tongdon_media_cache_test_');
  });

  tearDown(() async {
    if (await tempDir.exists()) {
      await tempDir.delete(recursive: true);
    }
  });

  test('caches downloaded bytes on disk and serves fresh cache without network',
      () async {
    int networkCalls = 0;
    final dio = Dio();
    dio.httpClientAdapter = _FakeHttpClientAdapter((options) async {
      networkCalls += 1;
      return ResponseBody.fromBytes(
        <int>[1, 2, 3, 4],
        200,
        headers: <String, List<String>>{
          'etag': <String>['"v1"'],
          'cache-control': <String>['max-age=3600'],
        },
      );
    });

    final cache = MediaCacheManager(dio: dio, cacheDir: tempDir);
    const url = 'https://cdn.example.com/posters/movie-1.jpg';

    final first = await cache.getBytes(url);
    final second = await cache.getBytes(url);

    expect(first, Uint8List.fromList(<int>[1, 2, 3, 4]));
    expect(second, Uint8List.fromList(<int>[1, 2, 3, 4]));
    expect(networkCalls, 1);

    final stats = await cache.stats();
    expect(stats.entryCount, 1);
    expect(stats.totalBytes, 4);
  });

  test('revalidates stale entry with If-None-Match 304 and falls back offline',
      () async {
    DateTime clock = DateTime(2026, 12, 30, 10, 0, 0);
    bool offline = false;
    String? seenIfNoneMatch;

    final dio = Dio();
    dio.httpClientAdapter = _FakeHttpClientAdapter((options) async {
      if (offline) {
        throw DioException(
          requestOptions: options,
          type: DioExceptionType.connectionError,
          error: 'No network',
        );
      }
      seenIfNoneMatch = options.headers['If-None-Match'] as String?;
      if (seenIfNoneMatch == '"etag-1"') {
        return ResponseBody.fromBytes(
          <int>[],
          304,
          headers: <String, List<String>>{
            'etag': <String>['"etag-1"'],
            'cache-control': <String>['max-age=60'],
          },
        );
      }
      return ResponseBody.fromBytes(
        <int>[9, 8, 7],
        200,
        headers: <String, List<String>>{
          'etag': <String>['"etag-1"'],
          'cache-control': <String>['max-age=60'],
        },
      );
    });

    final cache = MediaCacheManager(
      dio: dio,
      cacheDir: tempDir,
      now: () => clock,
    );
    const url = 'https://cdn.example.com/backdrops/hero.jpg';

    final initial = await cache.getBytes(url);
    expect(initial, Uint8List.fromList(<int>[9, 8, 7]));

    // Advance past max-age=60s -> triggers 304 revalidation
    clock = clock.add(const Duration(minutes: 2));
    final revalidated = await cache.getBytes(url);
    expect(seenIfNoneMatch, '"etag-1"');
    expect(revalidated, Uint8List.fromList(<int>[9, 8, 7]));

    // Advance past TTL again while offline -> falls back to stale cached bytes
    clock = clock.add(const Duration(minutes: 5));
    offline = true;
    final offlineResult = await cache.getBytes(url);
    expect(offlineResult, Uint8List.fromList(<int>[9, 8, 7]));
  });

  test('evicts least-recently-used entries when exceeding maxBytes and clears',
      () async {
    int tick = 0;
    final dio = Dio();
    dio.httpClientAdapter = _FakeHttpClientAdapter((options) async {
      final name = options.uri.pathSegments.last;
      final payload = List<int>.filled(6, name.codeUnitAt(0));
      return ResponseBody.fromBytes(payload, 200);
    });

    final cache = MediaCacheManager(
      dio: dio,
      cacheDir: tempDir,
      maxBytes: 12,
      now: () => DateTime.fromMillisecondsSinceEpoch(1000 + (++tick) * 100),
    );

    await cache.getBytes('https://cdn.example.com/a.jpg');
    await cache.getBytes('https://cdn.example.com/b.jpg');
    // Touch a.jpg so b.jpg becomes least recently used
    await cache.getBytes('https://cdn.example.com/a.jpg');
    // Adding c.jpg (6 bytes -> total 18 > 12) should evict b.jpg
    await cache.getBytes('https://cdn.example.com/c.jpg');

    final stats = await cache.stats();
    expect(stats.entryCount, 2);
    expect(stats.totalBytes, 12);

    await cache.clear();
    final cleared = await cache.stats();
    expect(cleared.entryCount, 0);
    expect(cleared.totalBytes, 0);
  });
}
