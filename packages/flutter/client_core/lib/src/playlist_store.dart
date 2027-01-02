import 'dart:convert';
import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

import 'title_extras.dart';

/// Whether a playlist is hand-built or auto-curated from catalog metadata.
enum ClientPlaylistKind { custom, smart }

/// One title inside a playlist, together with the presentation metadata that
/// was available when the entry was added.
class ClientPlaylistEntry {
  const ClientPlaylistEntry({
    required this.title,
    this.year,
    this.genres = const [],
    this.runtimeMinutes,
    this.rating,
  });

  final TitleSummaryDto title;
  final int? year;
  final List<String> genres;
  final int? runtimeMinutes;
  final double? rating;

  String get slug => title.slug;

  factory ClientPlaylistEntry.fromTitle(
    TitleSummaryDto title, [
    TongdonTitleExtras extras = TongdonTitleExtras.empty,
  ]) {
    return ClientPlaylistEntry(
      title: title,
      year: extras.publishAt?.year,
      genres: List.unmodifiable(extras.genres.take(5)),
      runtimeMinutes: extras.runtimeMinutes,
      rating: extras.rating,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'title': {
        'id': title.id,
        'slug': title.slug,
        'type': title.type,
        'title': title.title,
        'maturityRating': title.maturityRating,
        if (title.synopsis != null) 'synopsis': title.synopsis,
      },
      if (year != null) 'year': year,
      if (genres.isNotEmpty) 'genres': genres,
      if (runtimeMinutes != null) 'runtimeMinutes': runtimeMinutes,
      if (rating != null) 'rating': rating,
    };
  }

  static ClientPlaylistEntry? tryFromJson(dynamic raw) {
    if (raw is! Map<String, dynamic>) return null;
    final titleRaw = raw['title'];
    if (titleRaw is! Map<String, dynamic>) return null;
    final id = titleRaw['id'];
    final slug = titleRaw['slug'];
    final type = titleRaw['type'];
    final name = titleRaw['title'];
    final maturity = titleRaw['maturityRating'];
    if (id is! String ||
        slug is! String ||
        type is! String ||
        name is! String ||
        maturity is! String) {
      return null;
    }
    final genresRaw = raw['genres'];
    final genres = genresRaw is List
        ? genresRaw
            .whereType<String>()
            .map((g) => g.trim())
            .where((g) => g.isNotEmpty)
            .toList(growable: false)
        : const <String>[];
    final runtimeRaw = raw['runtimeMinutes'];
    final ratingRaw = raw['rating'];
    final yearRaw = raw['year'];
    return ClientPlaylistEntry(
      title: TitleSummaryDto(
        id: id,
        slug: slug,
        type: type,
        title: name,
        maturityRating: maturity,
        synopsis: titleRaw['synopsis'] is String
            ? titleRaw['synopsis'] as String
            : null,
      ),
      year: yearRaw is num ? yearRaw.toInt() : null,
      genres: genres,
      runtimeMinutes: runtimeRaw is num ? runtimeRaw.toInt() : null,
      rating: ratingRaw is num ? ratingRaw.toDouble() : null,
    );
  }
}

/// A client playlist with an ordered queue of titles.
class ClientPlaylist {
  const ClientPlaylist({
    required this.id,
    required this.name,
    required this.kind,
    this.description = '',
    this.items = const [],
    this.favorite = false,
    required this.createdAt,
    required this.updatedAt,
  });

  final String id;
  final String name;
  final ClientPlaylistKind kind;
  final String description;
  final List<ClientPlaylistEntry> items;
  final bool favorite;
  final DateTime createdAt;
  final DateTime updatedAt;

  int get movieCount => items.length;

  /// Sum of every known runtime. Returns `null` when empty or unknown.
  int? get totalRuntimeMinutes {
    var total = 0;
    var known = 0;
    for (final item in items) {
      final runtime = item.runtimeMinutes;
      if (runtime != null && runtime > 0) {
        total += runtime;
        known++;
      }
    }
    return known == 0 ? null : total;
  }

  bool get runtimeComplete =>
      items.isNotEmpty && items.every((i) => (i.runtimeMinutes ?? 0) > 0);

  ClientPlaylist copyWith({
    String? name,
    ClientPlaylistKind? kind,
    String? description,
    List<ClientPlaylistEntry>? items,
    bool? favorite,
    DateTime? updatedAt,
  }) {
    return ClientPlaylist(
      id: id,
      name: name ?? this.name,
      kind: kind ?? this.kind,
      description: description ?? this.description,
      items: items ?? this.items,
      favorite: favorite ?? this.favorite,
      createdAt: createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'kind': kind.name,
      'description': description,
      'favorite': favorite,
      'createdAt': createdAt.toUtc().toIso8601String(),
      'updatedAt': updatedAt.toUtc().toIso8601String(),
      'items': [for (final item in items) item.toJson()],
    };
  }

  static ClientPlaylist? tryFromJson(dynamic raw) {
    if (raw is! Map<String, dynamic>) return null;
    final id = raw['id'];
    final name = raw['name'];
    if (id is! String || id.isEmpty || name is! String || name.isEmpty) {
      return null;
    }
    final kindRaw = raw['kind'];
    final kind = kindRaw == ClientPlaylistKind.smart.name
        ? ClientPlaylistKind.smart
        : ClientPlaylistKind.custom;
    final items = <ClientPlaylistEntry>[];
    final itemsRaw = raw['items'];
    if (itemsRaw is List) {
      for (final item in itemsRaw) {
        final parsed = ClientPlaylistEntry.tryFromJson(item);
        if (parsed != null) items.add(parsed);
      }
    }
    final fallback = DateTime.fromMillisecondsSinceEpoch(0, isUtc: true);
    return ClientPlaylist(
      id: id,
      name: name,
      kind: kind,
      description:
          raw['description'] is String ? raw['description'] as String : '',
      items: List.unmodifiable(items),
      favorite: raw['favorite'] == true,
      createdAt:
          DateTime.tryParse(raw['createdAt']?.toString() ?? '')?.toUtc() ??
              fallback,
      updatedAt:
          DateTime.tryParse(raw['updatedAt']?.toString() ?? '')?.toUtc() ??
              fallback,
    );
  }
}

/// Ordering options for the playlists grid.
enum ClientPlaylistSort { recentlyUpdated, nameAsc, mostMovies }

String clientPlaylistSortLabel(ClientPlaylistSort sort) {
  switch (sort) {
    case ClientPlaylistSort.recentlyUpdated:
      return 'Recently Updated';
    case ClientPlaylistSort.nameAsc:
      return 'Name (A-Z)';
    case ClientPlaylistSort.mostMovies:
      return 'Most Movies';
  }
}

/// Filter options shown above the playlist grid.
enum ClientPlaylistFilter { all, custom, smart, favorites }

String clientPlaylistFilterLabel(ClientPlaylistFilter filter) {
  switch (filter) {
    case ClientPlaylistFilter.all:
      return 'All Playlists';
    case ClientPlaylistFilter.custom:
      return 'Custom';
    case ClientPlaylistFilter.smart:
      return 'Smart Lists';
    case ClientPlaylistFilter.favorites:
      return 'Favorites';
  }
}

abstract interface class ClientPlaylistStore {
  Future<List<ClientPlaylist>> load();
  Future<void> save(List<ClientPlaylist> playlists);
}

class InMemoryClientPlaylistStore implements ClientPlaylistStore {
  InMemoryClientPlaylistStore([List<ClientPlaylist>? initial])
      : _playlists = List.of(initial ?? const []);

  List<ClientPlaylist> _playlists;

  @override
  Future<List<ClientPlaylist>> load() async => List.unmodifiable(_playlists);

  @override
  Future<void> save(List<ClientPlaylist> playlists) async {
    _playlists = List.of(playlists);
  }
}

class FileClientPlaylistStore implements ClientPlaylistStore {
  FileClientPlaylistStore({
    File? storageFile,
    String defaultFileName = 'tongdon_playlists.json',
  }) : _file = storageFile ??
            File(
              '${Directory.systemTemp.path}${Platform.pathSeparator}'
              '$defaultFileName',
            );

  final File _file;

  @override
  Future<List<ClientPlaylist>> load() async {
    try {
      if (!_file.existsSync()) return const [];
      final raw = jsonDecode(await _file.readAsString());
      final list = raw is Map<String, dynamic>
          ? raw['playlists']
          : raw is List
              ? raw
              : null;
      if (list is! List) return const [];
      final playlists = <ClientPlaylist>[];
      for (final entry in list) {
        final parsed = ClientPlaylist.tryFromJson(entry);
        if (parsed != null) playlists.add(parsed);
      }
      return List.unmodifiable(playlists);
    } catch (_) {
      return const [];
    }
  }

  @override
  Future<void> save(List<ClientPlaylist> playlists) async {
    try {
      _file.parent.createSync(recursive: true);
      await _file.writeAsString(
        jsonEncode({
          'version': 1,
          'playlists': [for (final p in playlists) p.toJson()],
        }),
      );
    } catch (_) {
      // Persistence is best-effort; the in-memory list stays authoritative.
    }
  }
}

final clientPlaylistStoreProvider = Provider<ClientPlaylistStore>((ref) {
  return FileClientPlaylistStore();
});

class ClientPlaylistDraft {
  const ClientPlaylistDraft({required this.name, this.description = ''});

  final String name;
  final String description;
}
