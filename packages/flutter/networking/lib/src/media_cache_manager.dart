import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Snapshot of disk media cache usage.
class MediaCacheStats {
  const MediaCacheStats({
    required this.entryCount,
    required this.totalBytes,
  });

  final int entryCount;
  final int totalBytes;
}

class _MediaCacheMeta {
  _MediaCacheMeta({
    required this.url,
    required this.sizeBytes,
    required this.expiresAtMs,
    required this.lastAccessedAtMs,
    this.etag,
    this.lastModified,
  });

  factory _MediaCacheMeta.fromJson(Map<String, dynamic> json) {
    return _MediaCacheMeta(
      url: json['url'] as String? ?? '',
      sizeBytes: (json['sizeBytes'] as num?)?.toInt() ?? 0,
      expiresAtMs: (json['expiresAtMs'] as num?)?.toInt() ?? 0,
      lastAccessedAtMs: (json['lastAccessedAtMs'] as num?)?.toInt() ?? 0,
      etag: json['etag'] as String?,
      lastModified: json['lastModified'] as String?,
    );
  }

  final String url;
  int sizeBytes;
  int expiresAtMs;
  int lastAccessedAtMs;
  String? etag;
  String? lastModified;

  Map<String, dynamic> toJson() => <String, dynamic>{
        'url': url,
        'sizeBytes': sizeBytes,
        'expiresAtMs': expiresAtMs,
        'lastAccessedAtMs': lastAccessedAtMs,
        if (etag != null) 'etag': etag,
        if (lastModified != null) 'lastModified': lastModified,
      };
}

/// Bounded LRU disk cache for media images (posters, backdrops, thumbnails, avatars).
///
/// Uses pure Dart + [Dio] + [Directory] so it runs uniformly across Android, iOS,
/// Windows, macOS, and Linux without native SQLite FFI dependencies.
/// Supports `ETag` / `If-Modified-Since` revalidation when online and falls back
/// to stale cached bytes when offline or on transient network errors.
class MediaCacheManager {
  MediaCacheManager({
    Dio? dio,
    Directory? cacheDir,
    this.maxBytes = defaultMaxBytes,
    this.defaultMaxAge = defaultStaleAge,
    DateTime Function()? now,
  })  : _dio = dio ??
            Dio(
              BaseOptions(
                connectTimeout: const Duration(seconds: 8),
                receiveTimeout: const Duration(seconds: 15),
              ),
            ),
        _cacheDirOverride = cacheDir,
        _now = now ?? DateTime.now;

  static const int defaultMaxBytes = 250 * 1024 * 1024;
  static const Duration defaultStaleAge = Duration(hours: 24);

  static MediaCacheManager? _instance;
  static MediaCacheManager get instance => _instance ??= MediaCacheManager();

  static void resetInstanceForTest() {
    _instance = null;
  }

  final Dio _dio;
  final Directory? _cacheDirOverride;
  final int maxBytes;
  final Duration defaultMaxAge;
  final DateTime Function() _now;

  final Map<String, Future<Uint8List?>> _inFlight =
      <String, Future<Uint8List?>>{};
  Directory? _resolvedDir;

  Future<Directory> _ensureDir() async {
    if (_resolvedDir != null) return _resolvedDir!;
    final dir = _cacheDirOverride ?? _defaultCacheDirectory();
    if (!await dir.exists()) {
      await dir.create(recursive: true);
    }
    _resolvedDir = dir;
    return dir;
  }

  static Directory _defaultCacheDirectory() {
    final env = Platform.environment;
    final String base;
    if (Platform.isWindows && (env['LOCALAPPDATA']?.isNotEmpty ?? false)) {
      base = '${env['LOCALAPPDATA']}\\TongdonTV\\media_cache';
    } else if (Platform.isMacOS && (env['HOME']?.isNotEmpty ?? false)) {
      base = '${env['HOME']}/Library/Caches/TongdonTV/media_cache';
    } else if (Platform.isLinux &&
        (env['XDG_CACHE_HOME']?.isNotEmpty ?? false)) {
      base = '${env['XDG_CACHE_HOME']}/tongdontv/media_cache';
    } else if (Platform.isLinux && (env['HOME']?.isNotEmpty ?? false)) {
      base = '${env['HOME']}/.cache/tongdontv/media_cache';
    } else {
      base = '${Directory.systemTemp.path}${Platform.pathSeparator}tongdontv_media_cache';
    }
    return Directory(base);
  }

  /// Deterministic 128-bit FNV-1a hex key + length suffix for collision resistance.
  static String cacheKeyForUrl(String url) {
    int h1 = 0xcbf29ce484222325;
    int h2 = 0x84222325cbf29ce4;
    const int prime1 = 0x100000001b3;
    const int prime2 = 0x100000001b5;
    final bytes = utf8.encode(url);
    for (final b in bytes) {
      h1 ^= b;
      h1 = (h1 * prime1) & 0x7fffffffffffffff;
      h2 ^= (b ^ 0x5a);
      h2 = (h2 * prime2) & 0x7fffffffffffffff;
    }
    final p1 = h1.toRadixString(16).padLeft(16, '0');
    final p2 = h2.toRadixString(16).padLeft(16, '0');
    return '$p1${p2}_${bytes.length}';
  }

  /// Returns cached or freshly downloaded bytes for [url], or `null` if unavailable.
  Future<Uint8List?> getBytes(
    String url, {
    bool forceRefresh = false,
  }) {
    final trimmed = url.trim();
    final uri = Uri.tryParse(trimmed);
    if (trimmed.isEmpty ||
        uri == null ||
        !(uri.scheme == 'http' || uri.scheme == 'https')) {
      return Future<Uint8List?>.value(null);
    }

    final existing = _inFlight[trimmed];
    if (existing != null) {
      return existing;
    }

    final future = _fetchOrServe(trimmed, forceRefresh: forceRefresh);
    _inFlight[trimmed] = future;
    future.whenComplete(() {
      if (identical(_inFlight[trimmed], future)) {
        _inFlight.remove(trimmed);
      }
    });
    return future;
  }

  Future<Uint8List?> _fetchOrServe(
    String url, {
    required bool forceRefresh,
  }) async {
    final dir = await _ensureDir();
    final key = cacheKeyForUrl(url);
    final binFile = File('${dir.path}${Platform.pathSeparator}$key.bin');
    final metaFile = File('${dir.path}${Platform.pathSeparator}$key.json');

    Uint8List? cachedBytes;
    _MediaCacheMeta? meta;

    if (await binFile.exists() && await metaFile.exists()) {
      try {
        final rawMeta = jsonDecode(await metaFile.readAsString());
        if (rawMeta is Map<String, dynamic>) {
          meta = _MediaCacheMeta.fromJson(rawMeta);
          cachedBytes = await binFile.readAsBytes();
        }
      } catch (_) {
        cachedBytes = null;
        meta = null;
      }
    }

    final nowMs = _now().millisecondsSinceEpoch;
    if (!forceRefresh &&
        cachedBytes != null &&
        meta != null &&
        nowMs < meta.expiresAtMs) {
      meta.lastAccessedAtMs = nowMs;
      await _writeMetaQuietly(metaFile, meta);
      return cachedBytes;
    }

    final headers = <String, dynamic>{};
    if (meta?.etag != null && meta!.etag!.isNotEmpty) {
      headers['If-None-Match'] = meta.etag;
    }
    if (meta?.lastModified != null && meta!.lastModified!.isNotEmpty) {
      headers['If-Modified-Since'] = meta.lastModified;
    }

    try {
      final response = await _dio.get<List<int>>(
        url,
        options: Options(
          responseType: ResponseType.bytes,
          headers: headers.isEmpty ? null : headers,
          validateStatus: (status) =>
              status != null && (status == 200 || status == 304),
        ),
      );

      if (response.statusCode == 304 && cachedBytes != null && meta != null) {
        final ttl = _parseMaxAge(response.headers) ?? defaultMaxAge;
        meta.expiresAtMs = nowMs + ttl.inMilliseconds;
        meta.lastAccessedAtMs = nowMs;
        meta.etag = response.headers.value('etag') ?? meta.etag;
        meta.lastModified =
            response.headers.value('last-modified') ?? meta.lastModified;
        await _writeMetaQuietly(metaFile, meta);
        return cachedBytes;
      }

      final data = response.data;
      if (data != null && data.isNotEmpty) {
        final bytes = Uint8List.fromList(data);
        final ttl = _parseMaxAge(response.headers) ?? defaultMaxAge;
        final nextMeta = _MediaCacheMeta(
          url: url,
          sizeBytes: bytes.length,
          expiresAtMs: nowMs + ttl.inMilliseconds,
          lastAccessedAtMs: nowMs,
          etag: response.headers.value('etag'),
          lastModified: response.headers.value('last-modified'),
        );
        await binFile.writeAsBytes(bytes, flush: true);
        await _writeMetaQuietly(metaFile, nextMeta);
        await _evictIfNeeded(dir);
        return bytes;
      }
    } catch (_) {
      // Offline or transient network error: fall back to stale cached bytes.
      if (cachedBytes != null && meta != null) {
        meta.lastAccessedAtMs = nowMs;
        await _writeMetaQuietly(metaFile, meta);
        return cachedBytes;
      }
    }

    return cachedBytes;
  }

  Duration? _parseMaxAge(Headers headers) {
    final cc = headers.value('cache-control');
    if (cc == null || cc.isEmpty) return null;
    final match = RegExp(r'max-age=(\d+)').firstMatch(cc);
    if (match == null) return null;
    final seconds = int.tryParse(match.group(1) ?? '');
    if (seconds == null || seconds <= 0) return null;
    return Duration(seconds: seconds);
  }

  Future<void> _writeMetaQuietly(File file, _MediaCacheMeta meta) async {
    try {
      await file.writeAsString(jsonEncode(meta.toJson()), flush: true);
    } catch (_) {
      // Ignore metadata write failures so image rendering is never blocked.
    }
  }

  Future<void> _evictIfNeeded(Directory dir) async {
    if (maxBytes <= 0) return;
    final entries = <_CacheDiskEntry>[];
    int totalBytes = 0;

    await for (final entity in dir.list(followLinks: false)) {
      if (entity is! File || !entity.path.endsWith('.json')) continue;
      try {
        final raw = jsonDecode(await entity.readAsString());
        if (raw is! Map<String, dynamic>) continue;
        final meta = _MediaCacheMeta.fromJson(raw);
        final binPath =
            '${entity.path.substring(0, entity.path.length - 5)}.bin';
        entries.add(
          _CacheDiskEntry(
            metaFile: entity,
            binFile: File(binPath),
            sizeBytes: meta.sizeBytes,
            lastAccessedAtMs: meta.lastAccessedAtMs,
          ),
        );
        totalBytes += meta.sizeBytes;
      } catch (_) {
        // Skip corrupt metadata.
      }
    }

    if (totalBytes <= maxBytes) return;

    entries.sort((a, b) => a.lastAccessedAtMs.compareTo(b.lastAccessedAtMs));
    for (final entry in entries) {
      if (totalBytes <= maxBytes) break;
      try {
        if (await entry.binFile.exists()) {
          await entry.binFile.delete();
        }
        if (await entry.metaFile.exists()) {
          await entry.metaFile.delete();
        }
        totalBytes -= entry.sizeBytes;
      } catch (_) {
        // Ignore deletion race.
      }
    }
  }

  /// Returns current cached item count and total disk bytes.
  Future<MediaCacheStats> stats() async {
    final dir = await _ensureDir();
    int count = 0;
    int total = 0;
    await for (final entity in dir.list(followLinks: false)) {
      if (entity is! File || !entity.path.endsWith('.bin')) continue;
      count += 1;
      total += await entity.length();
    }
    return MediaCacheStats(entryCount: count, totalBytes: total);
  }

  /// Clears all cached media files from disk.
  Future<void> clear() async {
    final dir = await _ensureDir();
    if (!await dir.exists()) return;
    await for (final entity in dir.list(followLinks: false)) {
      if (entity is File &&
          (entity.path.endsWith('.bin') || entity.path.endsWith('.json'))) {
        try {
          await entity.delete();
        } catch (_) {}
      }
    }
  }
}

class _CacheDiskEntry {
  _CacheDiskEntry({
    required this.metaFile,
    required this.binFile,
    required this.sizeBytes,
    required this.lastAccessedAtMs,
  });

  final File metaFile;
  final File binFile;
  final int sizeBytes;
  final int lastAccessedAtMs;
}

/// Shared Riverpod provider for [MediaCacheManager].
final mediaCacheManagerProvider = Provider<MediaCacheManager>(
  (ref) => MediaCacheManager.instance,
);
