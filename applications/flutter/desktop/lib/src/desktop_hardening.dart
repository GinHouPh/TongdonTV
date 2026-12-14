import 'dart:convert';
import 'dart:io';
import 'dart:ui';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tongdon_playback/tongdon_playback.dart';

/// Minimum desktop window sizing and responsive breakpoint policy.
class DesktopWindowPolicy {
  const DesktopWindowPolicy._();

  static const Size minWindowSize = Size(800, 600);
  static const double compactWidthThreshold = 720;

  static Size clampSize(Size candidate) {
    return Size(
      candidate.width < minWindowSize.width ? minWindowSize.width : candidate.width,
      candidate.height < minWindowSize.height ? minWindowSize.height : candidate.height,
    );
  }

  static bool isCompactLayout(Size viewport) => viewport.width < compactWidthThreshold;
}

/// Supported M0-02 Desktop OS targets (`Windows 10+`, `macOS 12+`, `Ubuntu 22.04+ LTS`).
enum DesktopOsTarget { windows, macos, linux }

final desktopOsTargetProvider = Provider<DesktopOsTarget>((ref) {
  switch (defaultTargetPlatform) {
    case TargetPlatform.macOS:
      return DesktopOsTarget.macos;
    case TargetPlatform.linux:
      return DesktopOsTarget.linux;
    case TargetPlatform.windows:
    default:
      return DesktopOsTarget.windows;
  }
});

/// Per-OS codec and DRM capability fallback profile aligned with SPK-002.
class DesktopCodecMatrix {
  const DesktopCodecMatrix({
    required this.os,
    required this.preferredProtocol,
    required this.fallbackProtocols,
    required this.supportedCodecs,
    required this.hardwareDecode,
    required this.drmNote,
  });

  final DesktopOsTarget os;
  final String preferredProtocol;
  final List<String> fallbackProtocols;
  final List<String> supportedCodecs;
  final String hardwareDecode;
  final String drmNote;

  factory DesktopCodecMatrix.forOs(DesktopOsTarget os) {
    switch (os) {
      case DesktopOsTarget.windows:
        return const DesktopCodecMatrix(
          os: DesktopOsTarget.windows,
          preferredProtocol: 'hls',
          fallbackProtocols: ['dash'],
          supportedCodecs: ['h264', 'hevc', 'av1'],
          hardwareDecode: 'D3D11VA / DXVA2',
          drmNote: 'SPK-002 clear HLS/DASH active; native PlayReady/Widevine deferred.',
        );
      case DesktopOsTarget.macos:
        return const DesktopCodecMatrix(
          os: DesktopOsTarget.macos,
          preferredProtocol: 'hls',
          fallbackProtocols: ['dash'],
          supportedCodecs: ['h264', 'hevc'],
          hardwareDecode: 'VideoToolbox',
          drmNote: 'SPK-002 clear HLS active; FairPlay native pipeline deferred.',
        );
      case DesktopOsTarget.linux:
        return const DesktopCodecMatrix(
          os: DesktopOsTarget.linux,
          preferredProtocol: 'dash',
          fallbackProtocols: ['hls'],
          supportedCodecs: ['h264', 'vp9', 'av1'],
          hardwareDecode: 'VAAPI / VDPAU',
          drmNote: 'SPK-002 clear DASH/HLS fallback active; external Widevine CDM optional.',
        );
    }
  }
}

/// Strips signed playback URLs and query secrets before surfacing desktop errors (DR-005).
String sanitizeDesktopError(Object error) => redactPlaybackError(error);

/// Non-secret playback resume checkpoint persisted across desktop restarts.
class DesktopResumeRecord {
  const DesktopResumeRecord({
    required this.titleSlug,
    required this.positionSeconds,
    required this.durationSeconds,
    required this.updatedAtIso,
  });

  final String titleSlug;
  final int positionSeconds;
  final int durationSeconds;
  final String updatedAtIso;

  Map<String, dynamic> toJson() => {
        'titleSlug': titleSlug,
        'positionSeconds': positionSeconds,
        'durationSeconds': durationSeconds,
        'updatedAtIso': updatedAtIso,
      };

  factory DesktopResumeRecord.fromJson(Map<String, dynamic> json) => DesktopResumeRecord(
        titleSlug: json['titleSlug'] as String,
        positionSeconds: (json['positionSeconds'] as num).toInt(),
        durationSeconds: (json['durationSeconds'] as num).toInt(),
        updatedAtIso: (json['updatedAtIso'] as String?) ?? '',
      );
}

abstract interface class DesktopResumeStore {
  Future<DesktopResumeRecord?> load(String titleSlug);
  Future<void> save(DesktopResumeRecord record);
  Future<void> clear(String titleSlug);
}

class InMemoryDesktopResumeStore implements DesktopResumeStore {
  final Map<String, DesktopResumeRecord> _records = {};

  @override
  Future<DesktopResumeRecord?> load(String titleSlug) async => _records[titleSlug];

  @override
  Future<void> save(DesktopResumeRecord record) async {
    _records[record.titleSlug] = record;
  }

  @override
  Future<void> clear(String titleSlug) async {
    _records.remove(titleSlug);
  }
}

class FileDesktopResumeStore implements DesktopResumeStore {
  FileDesktopResumeStore({File? storageFile})
      : _file = storageFile ??
            File('${Directory.systemTemp.path}${Platform.pathSeparator}tongdon_desktop_resume.json');

  final File _file;

  Future<Map<String, dynamic>> _readAll() async {
    try {
      if (!_file.existsSync()) return {};
      final raw = _file.readAsStringSync();
      final decoded = jsonDecode(raw);
      return decoded is Map<String, dynamic> ? decoded : {};
    } catch (_) {
      return {};
    }
  }

  Future<void> _writeAll(Map<String, dynamic> payload) async {
    try {
      _file.writeAsStringSync(jsonEncode(payload));
    } catch (_) {
      // Non-fatal fallback if sandbox filesystem is read-only.
    }
  }

  @override
  Future<DesktopResumeRecord?> load(String titleSlug) async {
    final map = await _readAll();
    final raw = map[titleSlug];
    if (raw is Map<String, dynamic>) {
      return DesktopResumeRecord.fromJson(raw);
    }
    return null;
  }

  @override
  Future<void> save(DesktopResumeRecord record) async {
    final map = await _readAll();
    map[record.titleSlug] = record.toJson();
    await _writeAll(map);
  }

  @override
  Future<void> clear(String titleSlug) async {
    final map = await _readAll();
    map.remove(titleSlug);
    await _writeAll(map);
  }
}

final desktopResumeStoreProvider = Provider<DesktopResumeStore>((ref) {
  return FileDesktopResumeStore();
});
