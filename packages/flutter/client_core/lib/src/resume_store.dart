import 'dart:convert';
import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Persisted playback resume position for a single title.
class ClientResumeRecord {
  const ClientResumeRecord({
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

  factory ClientResumeRecord.fromJson(Map<String, dynamic> json) =>
      ClientResumeRecord(
        titleSlug: (json['titleSlug'] as String?) ?? '',
        positionSeconds: (json['positionSeconds'] as num?)?.toInt() ?? 0,
        durationSeconds: (json['durationSeconds'] as num?)?.toInt() ?? 0,
        updatedAtIso: (json['updatedAtIso'] as String?) ?? '',
      );
}

abstract interface class ClientResumeStore {
  Future<ClientResumeRecord?> load(String titleSlug);
  Future<void> save(ClientResumeRecord record);
  Future<void> clear(String titleSlug);
}

class InMemoryClientResumeStore implements ClientResumeStore {
  final Map<String, ClientResumeRecord> _records = {};

  @override
  Future<ClientResumeRecord?> load(String titleSlug) async =>
      _records[titleSlug];

  @override
  Future<void> save(ClientResumeRecord record) async {
    _records[record.titleSlug] = record;
  }

  @override
  Future<void> clear(String titleSlug) async {
    _records.remove(titleSlug);
  }
}

class FileClientResumeStore implements ClientResumeStore {
  FileClientResumeStore({
    File? storageFile,
    String defaultFileName = 'tongdon_resume.json',
  }) : _file = storageFile ??
            File(
              '${Directory.systemTemp.path}${Platform.pathSeparator}'
              '$defaultFileName',
            );

  final File _file;

  Future<Map<String, dynamic>> _readAll() async {
    try {
      if (!_file.existsSync()) return {};
      final raw = await _file.readAsString();
      final decoded = jsonDecode(raw);
      return decoded is Map<String, dynamic> ? decoded : {};
    } catch (_) {
      return {};
    }
  }

  Future<void> _writeAll(Map<String, dynamic> map) async {
    try {
      _file.parent.createSync(recursive: true);
      await _file.writeAsString(jsonEncode(map));
    } catch (_) {
      // Best-effort local persistence.
    }
  }

  @override
  Future<ClientResumeRecord?> load(String titleSlug) async {
    final all = await _readAll();
    final entry = all[titleSlug];
    if (entry is Map<String, dynamic>) {
      return ClientResumeRecord.fromJson(entry);
    }
    return null;
  }

  @override
  Future<void> save(ClientResumeRecord record) async {
    final all = await _readAll();
    all[record.titleSlug] = record.toJson();
    await _writeAll(all);
  }

  @override
  Future<void> clear(String titleSlug) async {
    final all = await _readAll();
    all.remove(titleSlug);
    await _writeAll(all);
  }
}

final clientResumeStoreProvider = Provider<ClientResumeStore>((ref) {
  return FileClientResumeStore();
});
