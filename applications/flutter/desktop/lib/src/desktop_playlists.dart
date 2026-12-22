import 'dart:convert';
import 'dart:io';
import 'dart:math';

// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

import 'desktop_artwork.dart';
import 'desktop_mock_artwork.dart';
import 'desktop_renderer.dart' show initialsFor;
import 'desktop_smooth_scroll.dart';
import 'desktop_title_extras.dart';

/// Whether a playlist is hand-built or auto-curated from catalog metadata.
enum DesktopPlaylistKind { custom, smart }

/// One title inside a playlist, together with the presentation metadata that
/// was available when the entry was added.
///
/// The frozen [TitleSummaryDto] carries no runtime or genre fields, so these
/// values are copied from [DesktopTitleExtras] and degrade to `null`/empty
/// whenever the catalog does not provide them.
class DesktopPlaylistEntry {
  const DesktopPlaylistEntry({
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

  factory DesktopPlaylistEntry.fromTitle(
    TitleSummaryDto title, [
    DesktopTitleExtras extras = DesktopTitleExtras.empty,
  ]) {
    return DesktopPlaylistEntry(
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

  static DesktopPlaylistEntry? tryFromJson(dynamic raw) {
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
    return DesktopPlaylistEntry(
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

/// A Desktop playlist with an ordered queue of titles.
class DesktopPlaylist {
  const DesktopPlaylist({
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
  final DesktopPlaylistKind kind;
  final String description;
  final List<DesktopPlaylistEntry> items;
  final bool favorite;
  final DateTime createdAt;
  final DateTime updatedAt;

  int get movieCount => items.length;

  /// Sum of every known runtime. Returns `null` when the playlist is empty or
  /// no entry carries runtime metadata, so callers can degrade honestly.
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

  DesktopPlaylist copyWith({
    String? name,
    DesktopPlaylistKind? kind,
    String? description,
    List<DesktopPlaylistEntry>? items,
    bool? favorite,
    DateTime? updatedAt,
  }) {
    return DesktopPlaylist(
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

  static DesktopPlaylist? tryFromJson(dynamic raw) {
    if (raw is! Map<String, dynamic>) return null;
    final id = raw['id'];
    final name = raw['name'];
    if (id is! String || id.isEmpty || name is! String || name.isEmpty) {
      return null;
    }
    final kindRaw = raw['kind'];
    final kind = kindRaw == DesktopPlaylistKind.smart.name
        ? DesktopPlaylistKind.smart
        : DesktopPlaylistKind.custom;
    final items = <DesktopPlaylistEntry>[];
    final itemsRaw = raw['items'];
    if (itemsRaw is List) {
      for (final item in itemsRaw) {
        final parsed = DesktopPlaylistEntry.tryFromJson(item);
        if (parsed != null) items.add(parsed);
      }
    }
    final fallback = DateTime.fromMillisecondsSinceEpoch(0, isUtc: true);
    return DesktopPlaylist(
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

/// Ordering options for the My Playlists grid.
enum DesktopPlaylistSort { recentlyUpdated, nameAsc, mostMovies }

String desktopPlaylistSortLabel(DesktopPlaylistSort sort) {
  switch (sort) {
    case DesktopPlaylistSort.recentlyUpdated:
      return 'Recently Updated';
    case DesktopPlaylistSort.nameAsc:
      return 'Name (A-Z)';
    case DesktopPlaylistSort.mostMovies:
      return 'Most Movies';
  }
}

/// Filter options shown as chips above the playlist grid.
enum DesktopPlaylistFilter { all, custom, smart, favorites }

String desktopPlaylistFilterLabel(DesktopPlaylistFilter filter) {
  switch (filter) {
    case DesktopPlaylistFilter.all:
      return 'All Playlists';
    case DesktopPlaylistFilter.custom:
      return 'Custom';
    case DesktopPlaylistFilter.smart:
      return 'Smart Lists';
    case DesktopPlaylistFilter.favorites:
      return 'Favorites';
  }
}

/// Formats a runtime as "11h 40m", "2h" or "45m". Empty string when unknown.
String desktopFormatPlaylistDuration(int? minutes) {
  if (minutes == null || minutes <= 0) return '';
  final hours = minutes ~/ 60;
  final remainder = minutes % 60;
  if (hours == 0) return '${remainder}m';
  if (remainder == 0) return '${hours}h';
  return '${hours}h ${remainder}m';
}

String desktopFormatMovieCount(int count) =>
    count == 1 ? '1 Movie' : '$count Movies';

/// Relative "Updated 2d ago" label for playlist cards and detail headers.
String desktopFormatPlaylistUpdated(DateTime? updatedAt, {DateTime? now}) {
  if (updatedAt == null) return 'Updated recently';
  final reference = (now ?? DateTime.now()).toUtc();
  final diff = reference.difference(updatedAt.toUtc());
  if (diff.isNegative || diff.inSeconds < 60) return 'Updated just now';
  if (diff.inMinutes < 60) return 'Updated ${diff.inMinutes}m ago';
  if (diff.inHours < 24) return 'Updated ${diff.inHours}h ago';
  if (diff.inDays < 7) return 'Updated ${diff.inDays}d ago';
  if (diff.inDays < 60) return 'Updated ${diff.inDays ~/ 7}w ago';
  if (diff.inDays < 365) return 'Updated ${diff.inDays ~/ 30}mo ago';
  return 'Updated ${diff.inDays ~/ 365}y ago';
}

/// Subtitle under a playlist card title.
String desktopPlaylistCardSubtitle(DesktopPlaylist playlist, {DateTime? now}) {
  final count = desktopFormatMovieCount(playlist.movieCount);
  if (playlist.kind == DesktopPlaylistKind.smart) {
    return '$count • Smart Playlist';
  }
  return '$count • ${desktopFormatPlaylistUpdated(playlist.updatedAt, now: now)}';
}

/// Meta line for the open playlist header:
/// "5 Movies • 11h 40m • Updated 2d ago".
String desktopPlaylistDetailMeta(DesktopPlaylist playlist, {DateTime? now}) {
  final parts = <String>[desktopFormatMovieCount(playlist.movieCount)];
  final duration = desktopFormatPlaylistDuration(playlist.totalRuntimeMinutes);
  if (duration.isNotEmpty) parts.add(duration);
  parts.add(desktopFormatPlaylistUpdated(playlist.updatedAt, now: now));
  return parts.join(' • ');
}

/// Tagline used when a playlist has no saved description.
String desktopPlaylistDefaultDescription(DesktopPlaylist playlist) {
  if (playlist.kind == DesktopPlaylistKind.smart) {
    return 'Auto-curated from the catalog and refreshed as titles change.';
  }
  return 'A custom queue of movies picked for this profile.';
}

/// One metadata line for a queue row: "2023 • Sci-Fi, Adventure • PG-13".
/// Falls back to the title type when the catalog carries no metadata.
String desktopFormatPlaylistItemMeta(DesktopPlaylistEntry entry) {
  final parts = <String>[];
  if (entry.year != null) parts.add('${entry.year}');
  if (entry.genres.isNotEmpty) parts.add(entry.genres.join(', '));
  final maturity = entry.title.maturityRating.trim().toUpperCase();
  if (maturity.isNotEmpty) parts.add(maturity);
  if (parts.isNotEmpty) return parts.join(' • ');
  final type = entry.title.type.trim().toLowerCase();
  if (type.contains('episode')) return 'Episode';
  if (type.contains('series') || type.contains('tv')) return 'Series';
  if (type.contains('short')) return 'Short';
  return 'Movie';
}

/// Returns a shuffled copy of [items] used by the Shuffle action.
List<DesktopPlaylistEntry> shuffleDesktopPlaylistEntries(
  List<DesktopPlaylistEntry> items, {
  Random? random,
}) {
  final copy = List<DesktopPlaylistEntry>.of(items);
  if (copy.length < 2) return copy;
  copy.shuffle(random ?? Random());
  return copy;
}

bool _hasGenre(DesktopPlaylistEntry entry, List<String> needles) {
  for (final genre in entry.genres) {
    final lower = genre.toLowerCase();
    for (final needle in needles) {
      if (lower == needle || lower.contains(needle)) return true;
    }
  }
  return false;
}

bool _titleHasWord(DesktopPlaylistEntry entry, List<String> words) {
  final lower = entry.title.title.toLowerCase();
  for (final word in words) {
    if (lower.contains(word)) return true;
  }
  return false;
}

class _SeedTemplate {
  const _SeedTemplate({
    required this.id,
    required this.name,
    required this.description,
    required this.kind,
    required this.matches,
    this.sortByYear = false,
  });

  final String id;
  final String name;
  final String description;
  final DesktopPlaylistKind kind;
  final bool Function(DesktopPlaylistEntry entry) matches;
  final bool sortByYear;
}

/// Builds the starter playlists shown the first time the Playlist screen
/// opens, derived only from real catalog titles and their metadata.
///
/// Genre/era templates are added when at least two catalog titles match;
/// otherwise honest catalog slices ("Watch Later", "Top Picks", ...) are
/// produced so the screen never shows invented movies that are not in the
/// catalog. Returns an empty list when the catalog has no playable titles.
List<DesktopPlaylist> buildDesktopSeedPlaylists(
  List<TitleSummaryDto> catalog,
  Map<String, DesktopTitleExtras> extrasBySlug, {
  DateTime? now,
}) {
  final reference = (now ?? DateTime.now()).toUtc();
  final seenSlugs = <String>{};
  final entries = <DesktopPlaylistEntry>[];
  for (final title in catalog) {
    final type = title.type.toLowerCase();
    if (type.contains('episode') || type.contains('season')) continue;
    if (!seenSlugs.add(title.slug)) continue;
    entries.add(
      DesktopPlaylistEntry.fromTitle(
        title,
        extrasBySlug[title.slug] ?? DesktopTitleExtras.empty,
      ),
    );
  }
  if (entries.isEmpty) return const [];

  final templates = <_SeedTemplate>[
    _SeedTemplate(
      id: 'sci-fi-marathon',
      name: 'Sci-Fi Marathon',
      description:
          'Mind-bending futuristic classics in chronological viewing order.',
      kind: DesktopPlaylistKind.custom,
      matches: (e) => _hasGenre(e, const ['sci-fi', 'science fiction']),
      sortByYear: true,
    ),
    _SeedTemplate(
      id: 'weekend-action',
      name: 'Weekend Action',
      description: 'High-octane picks for a weekend watch.',
      kind: DesktopPlaylistKind.custom,
      matches: (e) => _hasGenre(
        e,
        const ['action', 'adventure', 'thriller'],
      ),
    ),
    _SeedTemplate(
      id: 'studio-classics',
      name: 'Studio Classics',
      description: 'Timeless favourites from the vault.',
      kind: DesktopPlaylistKind.custom,
      matches: (e) =>
          e.year != null &&
          e.year! <= 2005 &&
          _hasGenre(e, const ['drama', 'classic', 'romance', 'history']),
      sortByYear: true,
    ),
    _SeedTemplate(
      id: 'late-night-thrillers',
      name: 'Late Night Thrillers',
      description: 'Tense after-dark picks that keep you guessing.',
      kind: DesktopPlaylistKind.custom,
      matches: (e) =>
          _hasGenre(e, const ['thriller', 'horror', 'mystery', 'crime']),
    ),
    _SeedTemplate(
      id: 'space-and-cosmos',
      name: 'Space & Cosmos',
      description: 'Auto-curated sci-fi set among the stars.',
      kind: DesktopPlaylistKind.smart,
      matches: (e) =>
          _hasGenre(e, const ['sci-fi', 'science fiction']) ||
          _titleHasWord(
            e,
            const [
              'space',
              'star',
              'cosmos',
              'orbit',
              'galaxy',
              'moon',
              'mars'
            ],
          ),
    ),
    _SeedTemplate(
      id: '90s-comedies',
      name: '90s Comedies',
      description: 'Laugh-out-loud favourites from the nineties.',
      kind: DesktopPlaylistKind.smart,
      matches: (e) =>
          e.year != null &&
          e.year! >= 1990 &&
          e.year! <= 1999 &&
          _hasGenre(e, const ['comedy']),
      sortByYear: true,
    ),
    _SeedTemplate(
      id: 'chronological-saga',
      name: 'Chronological Saga',
      description: 'Highest-rated films arranged in viewing order.',
      kind: DesktopPlaylistKind.smart,
      matches: (e) => (e.rating ?? 0) >= 7.5,
      sortByYear: true,
    ),
  ];

  final playlists = <DesktopPlaylist>[];
  var dayOffset = 2;
  for (final template in templates) {
    final matches = entries.where(template.matches).toList();
    if (matches.length < 2) continue;
    if (template.sortByYear) {
      matches.sort((a, b) {
        final ay = a.year ?? 9999;
        final by = b.year ?? 9999;
        if (ay != by) return ay.compareTo(by);
        return a.title.title.compareTo(b.title.title);
      });
    }
    final updatedAt = reference.subtract(Duration(days: dayOffset));
    dayOffset += 2;
    playlists.add(
      DesktopPlaylist(
        id: 'seed-${template.id}',
        name: template.name,
        kind: template.kind,
        description: template.description,
        items: List.unmodifiable(matches.take(12)),
        createdAt: updatedAt.subtract(const Duration(days: 7)),
        updatedAt: updatedAt,
      ),
    );
  }

  if (playlists.isNotEmpty) return playlists;

  // No metadata-driven matches (for example a catalog without genres or
  // ratings yet): build honest slices of the real catalog instead.
  final fallback = <DesktopPlaylist>[];
  List<DesktopPlaylistEntry> takeSlice(
    Iterable<DesktopPlaylistEntry> source,
    int count,
  ) {
    final out = <DesktopPlaylistEntry>[];
    final used = <String>{};
    for (final entry in source) {
      if (out.length >= count) break;
      if (used.add(entry.slug)) out.add(entry);
    }
    return out;
  }

  void addFallback({
    required String id,
    required String name,
    required String description,
    required DesktopPlaylistKind kind,
    required List<DesktopPlaylistEntry> items,
  }) {
    if (items.length < 2) return;
    final updatedAt = reference.subtract(Duration(days: dayOffset));
    dayOffset += 2;
    fallback.add(
      DesktopPlaylist(
        id: 'seed-$id',
        name: name,
        kind: kind,
        description: description,
        items: List.unmodifiable(items),
        createdAt: updatedAt.subtract(const Duration(days: 7)),
        updatedAt: updatedAt,
      ),
    );
  }

  addFallback(
    id: 'watch-later',
    name: 'Watch Later',
    description: 'A hand-picked queue of titles to watch next.',
    kind: DesktopPlaylistKind.custom,
    items: takeSlice(entries, 5),
  );
  addFallback(
    id: 'top-picks',
    name: 'Top Picks',
    description: 'Auto-curated highlights from the catalog.',
    kind: DesktopPlaylistKind.smart,
    items: takeSlice(entries.reversed, 4),
  );
  addFallback(
    id: 'weekend-queue',
    name: 'Weekend Queue',
    description: 'A ready-to-watch mix for the weekend.',
    kind: DesktopPlaylistKind.custom,
    items: takeSlice(entries.skip(1).followedBy(entries), 4),
  );
  addFallback(
    id: 'new-releases',
    name: 'New Releases',
    description: 'Auto-curated recent additions to the catalog.',
    kind: DesktopPlaylistKind.smart,
    items: takeSlice(entries.skip(2).followedBy(entries), 4),
  );

  if (fallback.isEmpty && entries.isNotEmpty) {
    // A single-title catalog still gets one usable playlist.
    final updatedAt = reference.subtract(Duration(days: dayOffset));
    fallback.add(
      DesktopPlaylist(
        id: 'seed-watch-later',
        name: 'Watch Later',
        kind: DesktopPlaylistKind.custom,
        description: 'A hand-picked queue of titles to watch next.',
        items: List.unmodifiable(takeSlice(entries, 5)),
        createdAt: updatedAt.subtract(const Duration(days: 7)),
        updatedAt: updatedAt,
      ),
    );
  }
  return fallback;
}

/// Persistence boundary for Desktop playlists.
abstract interface class DesktopPlaylistStore {
  Future<List<DesktopPlaylist>> load();
  Future<void> save(List<DesktopPlaylist> playlists);
}

/// In-memory store for tests and ephemeral sessions.
class InMemoryDesktopPlaylistStore implements DesktopPlaylistStore {
  InMemoryDesktopPlaylistStore([List<DesktopPlaylist>? initial])
      : _playlists = List.of(initial ?? const []);

  List<DesktopPlaylist> _playlists;

  @override
  Future<List<DesktopPlaylist>> load() async => List.unmodifiable(_playlists);

  @override
  Future<void> save(List<DesktopPlaylist> playlists) async {
    _playlists = List.of(playlists);
  }
}

/// File-backed local store. Playlists are app-local because the backend
/// contract has no playlist endpoint yet, so they persist to the Desktop
/// machine's temp directory across launches.
class FileDesktopPlaylistStore implements DesktopPlaylistStore {
  FileDesktopPlaylistStore({File? storageFile})
      : _file = storageFile ??
            File(
              '${Directory.systemTemp.path}${Platform.pathSeparator}'
              'tongdon_desktop_playlists.json',
            );

  final File _file;

  @override
  Future<List<DesktopPlaylist>> load() async {
    try {
      if (!_file.existsSync()) return const [];
      final raw = jsonDecode(await _file.readAsString());
      final list = raw is Map<String, dynamic>
          ? raw['playlists']
          : raw is List
              ? raw
              : null;
      if (list is! List) return const [];
      final playlists = <DesktopPlaylist>[];
      for (final entry in list) {
        final parsed = DesktopPlaylist.tryFromJson(entry);
        if (parsed != null) playlists.add(parsed);
      }
      return List.unmodifiable(playlists);
    } catch (_) {
      return const [];
    }
  }

  @override
  Future<void> save(List<DesktopPlaylist> playlists) async {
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

final desktopPlaylistStoreProvider = Provider<DesktopPlaylistStore>((ref) {
  return FileDesktopPlaylistStore();
});

/// Result of the create/rename dialog.
class DesktopPlaylistDraft {
  const DesktopPlaylistDraft({required this.name, this.description = ''});

  final String name;
  final String description;
}

enum _PlaylistMenuAction { open, rename, toggleFavorite, delete }

enum _QueueAction { play, remove }

const _textShadow = [
  Shadow(color: Color(0xCC000000), blurRadius: 12, offset: Offset(0, 1)),
];

/// My Playlists screen: responsive grid + create tile + filters, and the
/// open-playlist detail with hero artwork and a reorderable queue.
class DesktopPlaylistsPage extends StatefulWidget {
  const DesktopPlaylistsPage({
    super.key,
    required this.playlists,
    required this.catalog,
    required this.openPlaylistId,
    required this.accentColor,
    required this.now,
    required this.onOpenPlaylist,
    required this.onClosePlaylist,
    required this.onCreatePlaylist,
    required this.onRenamePlaylist,
    required this.onDeletePlaylist,
    required this.onToggleFavorite,
    required this.onOpenTitle,
    required this.onPlayAll,
    required this.onShuffle,
    required this.onAddMovies,
    required this.onRemoveItem,
    required this.onReorderItems,
    required this.onClearPlaylist,
    this.loading = false,
  });

  final List<DesktopPlaylist> playlists;
  final List<TitleSummaryDto> catalog;
  final String? openPlaylistId;
  final Color accentColor;
  final DateTime? now;
  final bool loading;
  final ValueChanged<String> onOpenPlaylist;
  final VoidCallback onClosePlaylist;
  final ValueChanged<DesktopPlaylistDraft> onCreatePlaylist;
  final void Function(String id, DesktopPlaylistDraft draft) onRenamePlaylist;
  final ValueChanged<String> onDeletePlaylist;
  final ValueChanged<String> onToggleFavorite;
  final ValueChanged<String> onOpenTitle;
  final ValueChanged<DesktopPlaylist> onPlayAll;
  final ValueChanged<DesktopPlaylist> onShuffle;
  final void Function(String id, List<String> slugs) onAddMovies;
  final void Function(String id, String slug) onRemoveItem;
  final void Function(String id, int oldIndex, int newIndex) onReorderItems;
  final ValueChanged<String> onClearPlaylist;

  @override
  State<DesktopPlaylistsPage> createState() => _DesktopPlaylistsPageState();
}

class _DesktopPlaylistsPageState extends State<DesktopPlaylistsPage> {
  final _searchController = TextEditingController();
  DesktopPlaylistFilter _filter = DesktopPlaylistFilter.all;
  DesktopPlaylistSort _sort = DesktopPlaylistSort.recentlyUpdated;
  bool _reordering = false;
  String _query = '';

  @override
  void didUpdateWidget(covariant DesktopPlaylistsPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.openPlaylistId != widget.openPlaylistId) {
      _reordering = false;
    }
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  DesktopPlaylist? get _openPlaylist {
    final id = widget.openPlaylistId;
    if (id == null) return null;
    for (final playlist in widget.playlists) {
      if (playlist.id == id) return playlist;
    }
    return null;
  }

  List<DesktopPlaylist> _visiblePlaylists() {
    final query = _query.trim().toLowerCase();
    final filtered = widget.playlists.where((playlist) {
      switch (_filter) {
        case DesktopPlaylistFilter.all:
          break;
        case DesktopPlaylistFilter.custom:
          if (playlist.kind != DesktopPlaylistKind.custom) return false;
        case DesktopPlaylistFilter.smart:
          if (playlist.kind != DesktopPlaylistKind.smart) return false;
        case DesktopPlaylistFilter.favorites:
          if (!playlist.favorite) return false;
      }
      if (query.isEmpty) return true;
      if (playlist.name.toLowerCase().contains(query)) return true;
      if (playlist.description.toLowerCase().contains(query)) return true;
      return playlist.items
          .any((item) => item.title.title.toLowerCase().contains(query));
    }).toList();

    filtered.sort((a, b) {
      switch (_sort) {
        case DesktopPlaylistSort.recentlyUpdated:
          final byDate = b.updatedAt.compareTo(a.updatedAt);
          if (byDate != 0) return byDate;
          return a.name.toLowerCase().compareTo(b.name.toLowerCase());
        case DesktopPlaylistSort.nameAsc:
          return a.name.toLowerCase().compareTo(b.name.toLowerCase());
        case DesktopPlaylistSort.mostMovies:
          final byCount = b.movieCount.compareTo(a.movieCount);
          if (byCount != 0) return byCount;
          return a.name.toLowerCase().compareTo(b.name.toLowerCase());
      }
    });
    return filtered;
  }

  Future<void> _openCreateDialog() async {
    final draft = await showDialog<DesktopPlaylistDraft>(
      context: context,
      builder: (_) => const _PlaylistEditorDialog(
        title: 'Create New Playlist',
        confirmLabel: 'Create Playlist',
      ),
    );
    if (draft == null) return;
    widget.onCreatePlaylist(draft);
  }

  Future<void> _openRenameDialog(DesktopPlaylist playlist) async {
    final draft = await showDialog<DesktopPlaylistDraft>(
      context: context,
      builder: (_) => _PlaylistEditorDialog(
        title: 'Rename Playlist',
        confirmLabel: 'Save Changes',
        initialName: playlist.name,
        initialDescription: playlist.description,
      ),
    );
    if (draft == null) return;
    widget.onRenamePlaylist(playlist.id, draft);
  }

  Future<void> _confirmDelete(DesktopPlaylist playlist) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        key: const Key('desktop-playlist-delete-dialog'),
        backgroundColor: TongdonDesignTokens.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: const BorderSide(color: TongdonDesignTokens.line),
        ),
        title: const Text(
          'Delete playlist?',
          style: TextStyle(
            color: TongdonDesignTokens.headline,
            fontWeight: FontWeight.w800,
          ),
        ),
        content: Text(
          '"${playlist.name}" will be removed from this workstation. Catalog '
          'titles are not deleted.',
          style: const TextStyle(color: TongdonDesignTokens.body),
        ),
        actions: [
          TextButton(
            key: const Key('desktop-playlist-delete-cancel'),
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text('Cancel'),
          ),
          _GradientActionButton(
            key: const Key('desktop-playlist-delete-confirm'),
            label: 'Delete',
            onPressed: () => Navigator.of(context).pop(true),
          ),
        ],
      ),
    );
    if (confirmed == true) widget.onDeletePlaylist(playlist.id);
  }

  Future<void> _confirmClear(DesktopPlaylist playlist) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        key: const Key('desktop-playlist-clear-dialog'),
        backgroundColor: TongdonDesignTokens.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: const BorderSide(color: TongdonDesignTokens.line),
        ),
        title: const Text(
          'Clear queue?',
          style: TextStyle(
            color: TongdonDesignTokens.headline,
            fontWeight: FontWeight.w800,
          ),
        ),
        content: Text(
          'Remove all ${playlist.movieCount} movies from "${playlist.name}"? '
          'The playlist itself stays.',
          style: const TextStyle(color: TongdonDesignTokens.body),
        ),
        actions: [
          TextButton(
            key: const Key('desktop-playlist-clear-cancel'),
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text('Cancel'),
          ),
          _GradientActionButton(
            key: const Key('desktop-playlist-clear-confirm'),
            label: 'Clear Queue',
            onPressed: () => Navigator.of(context).pop(true),
          ),
        ],
      ),
    );
    if (confirmed == true) widget.onClearPlaylist(playlist.id);
  }

  Future<void> _openAddMoviesDialog(DesktopPlaylist playlist) async {
    final existing = {for (final item in playlist.items) item.slug};
    final catalog = widget.catalog.where((title) {
      final type = title.type.toLowerCase();
      return !type.contains('episode') && !type.contains('season');
    }).toList(growable: false);
    final selected = await showDialog<List<TitleSummaryDto>>(
      context: context,
      builder: (_) => _AddMoviesDialog(catalog: catalog, existing: existing),
    );
    if (selected == null || selected.isEmpty) return;
    widget.onAddMovies(playlist.id, [
      for (final title in selected) title.slug,
    ]);
  }

  void _handleMenuAction(DesktopPlaylist playlist, _PlaylistMenuAction action) {
    switch (action) {
      case _PlaylistMenuAction.open:
        widget.onOpenPlaylist(playlist.id);
      case _PlaylistMenuAction.rename:
        _openRenameDialog(playlist);
      case _PlaylistMenuAction.toggleFavorite:
        widget.onToggleFavorite(playlist.id);
      case _PlaylistMenuAction.delete:
        _confirmDelete(playlist);
    }
  }

  @override
  Widget build(BuildContext context) {
    final open = _openPlaylist;
    if (widget.openPlaylistId != null && open != null) {
      return _buildDetail(open);
    }
    return _buildGrid();
  }

  // ---------------------------------------------------------------------------
  // Grid view
  // ---------------------------------------------------------------------------

  Widget _buildGrid() {
    final visible = _visiblePlaylists();
    final showCreateTile =
        _filter == DesktopPlaylistFilter.all && _query.trim().isEmpty;
    final count = widget.playlists.length;

    return DesktopSmoothScrollView(
      key: const Key('desktop-playlist-scroll'),
      padding: const EdgeInsets.fromLTRB(28, 16, 28, 32),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 1220),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              LayoutBuilder(
                builder: (context, constraints) {
                  final wide = constraints.maxWidth >= 860;
                  final title = Row(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.center,
                    children: [
                      Flexible(
                        child: Text(
                          'My Playlists',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 28,
                            fontWeight: FontWeight.w900,
                            color: TongdonDesignTokens.headline,
                            shadows: _textShadow,
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      _CountBadge(
                        key: const Key('desktop-playlist-count'),
                        count: count,
                      ),
                    ],
                  );
                  final controls = Wrap(
                    spacing: 10,
                    runSpacing: 10,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      SizedBox(
                        width: 224,
                        child: TextField(
                          key: const Key('desktop-playlist-search'),
                          controller: _searchController,
                          onChanged: (value) => setState(() => _query = value),
                          style: const TextStyle(
                            color: TongdonDesignTokens.headline,
                            fontSize: 13,
                          ),
                          decoration: InputDecoration(
                            isDense: true,
                            hintText: 'Search playlists...',
                            hintStyle: const TextStyle(
                              color: TongdonDesignTokens.muted,
                              fontSize: 13,
                            ),
                            prefixIcon: const Icon(
                              Icons.search_rounded,
                              size: 18,
                              color: TongdonDesignTokens.mutedAa,
                            ),
                            prefixIconConstraints: const BoxConstraints(
                              minWidth: 36,
                              minHeight: 36,
                            ),
                            filled: true,
                            fillColor: const Color(0xFF141414),
                            contentPadding: const EdgeInsets.symmetric(
                              horizontal: 12,
                              vertical: 12,
                            ),
                            enabledBorder: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(12),
                              borderSide: const BorderSide(
                                color: TongdonDesignTokens.line,
                              ),
                            ),
                            focusedBorder: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(12),
                              borderSide: BorderSide(
                                color: widget.accentColor,
                              ),
                            ),
                          ),
                        ),
                      ),
                      PopupMenuButton<DesktopPlaylistSort>(
                        key: const Key('desktop-playlist-sort'),
                        tooltip: 'Sort playlists',
                        color: TongdonDesignTokens.surface,
                        onSelected: (value) => setState(() => _sort = value),
                        itemBuilder: (context) => [
                          for (final sort in DesktopPlaylistSort.values)
                            PopupMenuItem<DesktopPlaylistSort>(
                              key: Key('desktop-playlist-sort-${sort.name}'),
                              value: sort,
                              child: Row(
                                children: [
                                  Icon(
                                    sort == _sort
                                        ? Icons.radio_button_checked
                                        : Icons.radio_button_unchecked,
                                    size: 16,
                                    color: sort == _sort
                                        ? widget.accentColor
                                        : TongdonDesignTokens.mutedAa,
                                  ),
                                  const SizedBox(width: 8),
                                  Text(desktopPlaylistSortLabel(sort)),
                                ],
                              ),
                            ),
                        ],
                        child: _MenuPill(
                          label: 'Sort: ${desktopPlaylistSortLabel(_sort)}',
                          icon: Icons.expand_more_rounded,
                        ),
                      ),
                      _GradientActionButton(
                        key: const Key('desktop-playlist-create'),
                        label: 'Create Playlist',
                        icon: Icons.add_rounded,
                        accentColor: widget.accentColor,
                        onPressed: _openCreateDialog,
                      ),
                    ],
                  );
                  if (wide) {
                    return Row(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        Expanded(child: title),
                        const SizedBox(width: 12),
                        Flexible(child: controls),
                      ],
                    );
                  }
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      title,
                      const SizedBox(height: 14),
                      controls,
                    ],
                  );
                },
              ),
              const SizedBox(height: 16),
              Wrap(
                spacing: 10,
                runSpacing: 8,
                children: [
                  for (final filter in DesktopPlaylistFilter.values)
                    _PlaylistFilterChip(
                      key: Key('desktop-playlist-filter-${filter.name}'),
                      label: desktopPlaylistFilterLabel(filter),
                      selected: _filter == filter,
                      onTap: () => setState(() => _filter = filter),
                    ),
                ],
              ),
              const SizedBox(height: 18),
              if (widget.loading && widget.playlists.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 36),
                  child: Center(child: CircularProgressIndicator()),
                )
              else
                LayoutBuilder(
                  builder: (context, constraints) {
                    final width = constraints.maxWidth;
                    final columns = width >= 1080
                        ? 4
                        : width >= 780
                            ? 3
                            : width >= 500
                                ? 2
                                : 1;
                    const spacing = 16.0;
                    final cardWidth =
                        (width - spacing * (columns - 1)) / columns;
                    final children = <Widget>[
                      if (showCreateTile)
                        _CreatePlaylistTile(
                          key: const Key('desktop-playlist-create-tile'),
                          width: cardWidth,
                          onTap: _openCreateDialog,
                        ),
                      for (final playlist in visible)
                        _buildPlaylistCard(playlist, cardWidth),
                    ];
                    if (children.isEmpty) {
                      return Padding(
                        padding: const EdgeInsets.symmetric(vertical: 36),
                        child: Column(
                          key: const Key('desktop-playlist-empty'),
                          crossAxisAlignment: CrossAxisAlignment.center,
                          children: [
                            const Icon(
                              Icons.queue_music_rounded,
                              size: 36,
                              color: TongdonDesignTokens.mutedAa,
                            ),
                            const SizedBox(height: 10),
                            Text(
                              _query.trim().isNotEmpty
                                  ? 'No playlists match "${_query.trim()}".'
                                  : 'No playlists in this filter yet.',
                              style: const TextStyle(
                                color: TongdonDesignTokens.body,
                                fontSize: 14,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ),
                      );
                    }
                    return Wrap(
                      spacing: spacing,
                      runSpacing: spacing,
                      crossAxisAlignment: WrapCrossAlignment.start,
                      children: children,
                    );
                  },
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildPlaylistCard(DesktopPlaylist playlist, double width) {
    final duration = desktopFormatPlaylistDuration(
      playlist.totalRuntimeMinutes,
    );
    return SizedBox(
      width: width,
      child: Material(
        key: Key('desktop-playlist-card-${playlist.id}'),
        color: const Color(0xF2141414),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: const BorderSide(color: TongdonDesignTokens.line),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => widget.onOpenPlaylist(playlist.id),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: [
              Stack(
                children: [
                  _PlaylistCollage(
                    entries: playlist.items,
                    seedKey: playlist.id,
                    aspectRatio: 2.0,
                    borderRadius: BorderRadius.zero,
                  ),
                  if (duration.isNotEmpty)
                    Positioned(
                      top: 10,
                      right: 10,
                      child: _PillBadge(
                        key: Key('desktop-playlist-duration-${playlist.id}'),
                        label: duration,
                        background: const Color(0xCC0C0C0C),
                      ),
                    ),
                  if (playlist.favorite)
                    Positioned(
                      top: 10,
                      left: 10,
                      child: Tooltip(
                        message: 'Favorite playlist',
                        child: Container(
                          padding: const EdgeInsets.all(5),
                          decoration: const BoxDecoration(
                            color: Color(0xCC0C0C0C),
                            shape: BoxShape.circle,
                          ),
                          child: const Icon(
                            Icons.star_rounded,
                            size: 14,
                            color: Color(0xFFFFC857),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(14, 11, 4, 11),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            playlist.name,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              color: TongdonDesignTokens.headline,
                              fontSize: 15,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Row(
                            children: [
                              if (playlist.kind == DesktopPlaylistKind.smart)
                                const Padding(
                                  padding: EdgeInsets.only(right: 4),
                                  child: Icon(
                                    Icons.auto_awesome_rounded,
                                    size: 12,
                                    color: TongdonDesignTokens.mutedAa,
                                  ),
                                ),
                              Expanded(
                                child: Text(
                                  desktopPlaylistCardSubtitle(
                                    playlist,
                                    now: widget.now,
                                  ),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    color: TongdonDesignTokens.mutedAa,
                                    fontSize: 12,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                    PopupMenuButton<_PlaylistMenuAction>(
                      key: Key('desktop-playlist-menu-${playlist.id}'),
                      tooltip: 'Playlist actions',
                      color: TongdonDesignTokens.surface,
                      padding: EdgeInsets.zero,
                      onSelected: (action) =>
                          _handleMenuAction(playlist, action),
                      itemBuilder: (context) => [
                        PopupMenuItem<_PlaylistMenuAction>(
                          key: Key('desktop-playlist-menu-open-${playlist.id}'),
                          value: _PlaylistMenuAction.open,
                          child: const Text('Open'),
                        ),
                        PopupMenuItem<_PlaylistMenuAction>(
                          key: Key(
                              'desktop-playlist-menu-rename-${playlist.id}'),
                          value: _PlaylistMenuAction.rename,
                          child: const Text('Rename...'),
                        ),
                        PopupMenuItem<_PlaylistMenuAction>(
                          key: Key(
                              'desktop-playlist-menu-favorite-${playlist.id}'),
                          value: _PlaylistMenuAction.toggleFavorite,
                          child: Text(
                            playlist.favorite
                                ? 'Remove from Favorites'
                                : 'Add to Favorites',
                          ),
                        ),
                        PopupMenuItem<_PlaylistMenuAction>(
                          key: Key(
                              'desktop-playlist-menu-delete-${playlist.id}'),
                          value: _PlaylistMenuAction.delete,
                          child: const Text(
                            'Delete',
                            style: TextStyle(
                                color: TongdonDesignTokens.accentText),
                          ),
                        ),
                      ],
                      child: const Padding(
                        padding: EdgeInsets.all(8),
                        child: Icon(
                          Icons.more_vert_rounded,
                          size: 18,
                          color: TongdonDesignTokens.body,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  // ---------------------------------------------------------------------------
  // Open playlist detail
  // ---------------------------------------------------------------------------

  Widget _buildDetail(DesktopPlaylist playlist) {
    final accent = widget.accentColor;
    final isSmart = playlist.kind == DesktopPlaylistKind.smart;
    final duration = desktopFormatPlaylistDuration(
      playlist.totalRuntimeMinutes,
    );
    final metaParts = <String>[
      desktopFormatMovieCount(playlist.movieCount),
      if (duration.isNotEmpty) duration,
      desktopFormatPlaylistUpdated(playlist.updatedAt, now: widget.now),
    ];
    final description = playlist.description.trim().isEmpty
        ? desktopPlaylistDefaultDescription(playlist)
        : playlist.description.trim();
    final canPlay = playlist.items.isNotEmpty;

    return DesktopSmoothScrollView(
      key: const Key('desktop-playlist-detail-scroll'),
      padding: const EdgeInsets.fromLTRB(28, 16, 28, 32),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 1220),
          child: Column(
            key: const Key('desktop-playlist-detail'),
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: TextButton.icon(
                  key: const Key('desktop-playlist-back'),
                  onPressed: widget.onClosePlaylist,
                  style: TextButton.styleFrom(
                    foregroundColor: TongdonDesignTokens.body,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 6,
                    ),
                  ),
                  icon: const Icon(Icons.arrow_back_rounded, size: 16),
                  label: const Text(
                    'All Playlists',
                    style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
                  ),
                ),
              ),
              LayoutBuilder(
                builder: (context, constraints) {
                  final wide = constraints.maxWidth >= 760;
                  final artWidth = wide ? 320.0 : constraints.maxWidth;
                  final art = SizedBox(
                    width: artWidth,
                    child: _PlaylistCollage(
                      key: const Key('desktop-playlist-hero-art'),
                      entries: playlist.items,
                      seedKey: playlist.id,
                      aspectRatio: wide ? 16 / 9.4 : 16 / 9,
                      borderRadius: BorderRadius.circular(16),
                      accentColor: accent,
                      showPlayOverlay: true,
                      playKey: const Key('desktop-playlist-hero-play'),
                      onPlay: canPlay ? () => widget.onPlayAll(playlist) : null,
                    ),
                  );
                  final info = Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 4,
                        ),
                        decoration: BoxDecoration(
                          color: const Color(0xFF1F1F1F),
                          borderRadius: BorderRadius.circular(999),
                          border: Border.all(color: TongdonDesignTokens.line),
                        ),
                        child: Text(
                          isSmart ? 'SMART PLAYLIST' : 'CURATED PLAYLIST',
                          key: const Key('desktop-playlist-kind-chip'),
                          style: const TextStyle(
                            color: TongdonDesignTokens.body,
                            fontSize: 10,
                            fontWeight: FontWeight.w800,
                            letterSpacing: 1.2,
                          ),
                        ),
                      ),
                      const SizedBox(height: 10),
                      Text(
                        playlist.name,
                        key: const Key('desktop-playlist-title'),
                        style: const TextStyle(
                          color: TongdonDesignTokens.headline,
                          fontSize: 30,
                          fontWeight: FontWeight.w900,
                          height: 1.1,
                          shadows: _textShadow,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        description,
                        key: const Key('desktop-playlist-description'),
                        style: const TextStyle(
                          color: TongdonDesignTokens.mutedAa,
                          fontSize: 13,
                          height: 1.35,
                        ),
                      ),
                      const SizedBox(height: 10),
                      Text(
                        metaParts.join(' • '),
                        key: const Key('desktop-playlist-meta'),
                        style: const TextStyle(
                          color: TongdonDesignTokens.mutedAa,
                          fontSize: 12.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 16),
                      Wrap(
                        spacing: 10,
                        runSpacing: 10,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          _GradientActionButton(
                            key: const Key('desktop-playlist-play-all'),
                            label: 'Play All',
                            icon: Icons.play_arrow_rounded,
                            accentColor: accent,
                            onPressed: canPlay
                                ? () => widget.onPlayAll(playlist)
                                : null,
                          ),
                          _OutlineActionButton(
                            key: const Key('desktop-playlist-shuffle'),
                            label: 'Shuffle',
                            icon: Icons.shuffle_rounded,
                            onPressed: canPlay
                                ? () => widget.onShuffle(playlist)
                                : null,
                          ),
                          _OutlineActionButton(
                            key: const Key('desktop-playlist-add-movies'),
                            label: 'Add Movies',
                            icon: Icons.add_rounded,
                            onPressed: () => _openAddMoviesDialog(playlist),
                          ),
                          IconButton(
                            key: const Key('desktop-playlist-favorite'),
                            tooltip: playlist.favorite
                                ? 'Remove from Favorites'
                                : 'Add to Favorites',
                            onPressed: () =>
                                widget.onToggleFavorite(playlist.id),
                            icon: Icon(
                              playlist.favorite
                                  ? Icons.star_rounded
                                  : Icons.star_border_rounded,
                              size: 20,
                              color: playlist.favorite
                                  ? const Color(0xFFFFC857)
                                  : TongdonDesignTokens.body,
                            ),
                          ),
                          PopupMenuButton<_PlaylistMenuAction>(
                            key: const Key('desktop-playlist-detail-menu'),
                            tooltip: 'Playlist actions',
                            color: TongdonDesignTokens.surface,
                            onSelected: (action) =>
                                _handleMenuAction(playlist, action),
                            itemBuilder: (context) => [
                              PopupMenuItem<_PlaylistMenuAction>(
                                key:
                                    const Key('desktop-playlist-detail-rename'),
                                value: _PlaylistMenuAction.rename,
                                child: const Text('Rename...'),
                              ),
                              PopupMenuItem<_PlaylistMenuAction>(
                                key:
                                    const Key('desktop-playlist-detail-delete'),
                                value: _PlaylistMenuAction.delete,
                                child: const Text(
                                  'Delete',
                                  style: TextStyle(
                                    color: TongdonDesignTokens.accentText,
                                  ),
                                ),
                              ),
                            ],
                            child: const Padding(
                              padding: EdgeInsets.all(8),
                              child: Icon(
                                Icons.more_horiz_rounded,
                                size: 20,
                                color: TongdonDesignTokens.body,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ],
                  );
                  if (wide) {
                    return Row(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        art,
                        const SizedBox(width: 26),
                        Expanded(child: info),
                      ],
                    );
                  }
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      art,
                      const SizedBox(height: 18),
                      info,
                    ],
                  );
                },
              ),
              const SizedBox(height: 22),
              const Divider(
                height: 1,
                thickness: 1,
                color: TongdonDesignTokens.line,
              ),
              const SizedBox(height: 16),
              Wrap(
                spacing: 8,
                runSpacing: 4,
                alignment: WrapAlignment.spaceBetween,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  Wrap(
                    spacing: 8,
                    runSpacing: 2,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      const Text(
                        'Up Next in Queue',
                        style: TextStyle(
                          color: TongdonDesignTokens.headline,
                          fontSize: 15,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      Text(
                        '${playlist.movieCount} '
                        '${playlist.movieCount == 1 ? 'item' : 'items'}',
                        style: const TextStyle(
                          color: TongdonDesignTokens.mutedAa,
                          fontSize: 12,
                        ),
                      ),
                    ],
                  ),
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      TextButton.icon(
                        key: const Key('desktop-playlist-clear'),
                        onPressed:
                            canPlay ? () => _confirmClear(playlist) : null,
                        style: TextButton.styleFrom(
                          foregroundColor: TongdonDesignTokens.body,
                          disabledForegroundColor: TongdonDesignTokens.muted,
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 6,
                          ),
                        ),
                        icon:
                            const Icon(Icons.delete_outline_rounded, size: 16),
                        label: const Text(
                          'Clear',
                          style: TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                      const SizedBox(width: 4),
                      TextButton.icon(
                        key: const Key('desktop-playlist-reorder'),
                        onPressed: canPlay
                            ? () => setState(() => _reordering = !_reordering)
                            : null,
                        style: TextButton.styleFrom(
                          foregroundColor:
                              _reordering ? accent : TongdonDesignTokens.body,
                          disabledForegroundColor: TongdonDesignTokens.muted,
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 6,
                          ),
                        ),
                        icon: Icon(
                          _reordering
                              ? Icons.check_rounded
                              : Icons.swap_vert_rounded,
                          size: 16,
                        ),
                        label: Text(
                          _reordering ? 'Done' : 'Reorder',
                          style: const TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
              const SizedBox(height: 8),
              if (playlist.items.isEmpty)
                Container(
                  key: const Key('desktop-playlist-queue-empty'),
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(
                    horizontal: 20,
                    vertical: 28,
                  ),
                  decoration: BoxDecoration(
                    color: const Color(0x99141414),
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: TongdonDesignTokens.line),
                  ),
                  child: Column(
                    children: [
                      const Icon(
                        Icons.playlist_add_rounded,
                        size: 32,
                        color: TongdonDesignTokens.mutedAa,
                      ),
                      const SizedBox(height: 10),
                      const Text(
                        'This queue is empty',
                        style: TextStyle(
                          color: TongdonDesignTokens.headline,
                          fontSize: 15,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: 4),
                      const Text(
                        'Add movies from the catalog to start watching.',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          color: TongdonDesignTokens.mutedAa,
                          fontSize: 12.5,
                        ),
                      ),
                      const SizedBox(height: 14),
                      _OutlineActionButton(
                        key: const Key('desktop-playlist-empty-add'),
                        label: 'Add Movies',
                        icon: Icons.add_rounded,
                        onPressed: () => _openAddMoviesDialog(playlist),
                      ),
                    ],
                  ),
                )
              else
                ReorderableListView.builder(
                  key: const Key('desktop-playlist-queue'),
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  buildDefaultDragHandles: false,
                  itemCount: playlist.items.length,
                  onReorderItem: (oldIndex, newIndex) {
                    if (newIndex == oldIndex) return;
                    widget.onReorderItems(playlist.id, oldIndex, newIndex);
                  },
                  proxyDecorator: (child, index, animation) => Material(
                    color: Colors.transparent,
                    elevation: 0,
                    child: Opacity(opacity: 0.92, child: child),
                  ),
                  itemBuilder: (context, index) {
                    final entry = playlist.items[index];
                    return _QueueRow(
                      key: ValueKey('queue-${playlist.id}-${entry.slug}'),
                      rowKey: Key('desktop-playlist-row-$index'),
                      index: index,
                      entry: entry,
                      accentColor: accent,
                      highlighted: index == 0,
                      reordering: _reordering,
                      onTap: () => widget.onOpenTitle(entry.slug),
                      onAction: (action) {
                        switch (action) {
                          case _QueueAction.play:
                            widget.onOpenTitle(entry.slug);
                          case _QueueAction.remove:
                            widget.onRemoveItem(playlist.id, entry.slug);
                        }
                      },
                    );
                  },
                ),
              if (widget.loading) ...[
                const SizedBox(height: 16),
                const LinearProgressIndicator(minHeight: 2),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

// -----------------------------------------------------------------------------
// Queue row
// -----------------------------------------------------------------------------

class _QueueRow extends StatelessWidget {
  const _QueueRow({
    super.key,
    required this.rowKey,
    required this.index,
    required this.entry,
    required this.accentColor,
    required this.highlighted,
    required this.reordering,
    required this.onTap,
    required this.onAction,
  });

  final Key rowKey;
  final int index;
  final DesktopPlaylistEntry entry;
  final Color accentColor;
  final bool highlighted;
  final bool reordering;
  final VoidCallback onTap;
  final ValueChanged<_QueueAction> onAction;

  @override
  Widget build(BuildContext context) {
    final duration = desktopFormatPlaylistDuration(entry.runtimeMinutes);
    final shape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(14),
      side: BorderSide(
        color: highlighted
            ? (reordering ? accentColor : TongdonDesignTokens.line)
            : Colors.transparent,
      ),
    );
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Material(
        key: rowKey,
        color: highlighted
            ? Color.lerp(
                TongdonDesignTokens.surface,
                accentColor,
                reordering ? 0.16 : 0.08,
              )!
            : Colors.transparent,
        shape: shape,
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
            decoration: highlighted
                ? null
                : const BoxDecoration(
                    border: Border(
                      bottom: BorderSide(color: Color(0x55383838)),
                    ),
                  ),
            child: Row(
              children: [
                ReorderableDragStartListener(
                  index: index,
                  child: MouseRegion(
                    cursor: SystemMouseCursors.grab,
                    child: SizedBox(
                      key: Key('desktop-playlist-drag-$index'),
                      width: 26,
                      height: 44,
                      child: Icon(
                        Icons.drag_indicator_rounded,
                        size: 18,
                        color: reordering
                            ? accentColor
                            : TongdonDesignTokens.mutedAa,
                      ),
                    ),
                  ),
                ),
                SizedBox(
                  width: 22,
                  child: Text(
                    '${index + 1}',
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      color: TongdonDesignTokens.mutedAa,
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                SizedBox(
                  width: 84,
                  height: 47,
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(8),
                    child: _ArtworkCell(entry: entry, seed: index),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        entry.title.title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: TongdonDesignTokens.headline,
                          fontSize: 13.5,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: 3),
                      Text(
                        desktopFormatPlaylistItemMeta(entry),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: TongdonDesignTokens.mutedAa,
                          fontSize: 11.5,
                        ),
                      ),
                    ],
                  ),
                ),
                if (duration.isNotEmpty) ...[
                  const SizedBox(width: 10),
                  _PillBadge(
                    key: Key('desktop-playlist-row-duration-$index'),
                    label: duration,
                    background: const Color(0xFF1E1E1E),
                    borderColor: TongdonDesignTokens.line,
                    foreground: TongdonDesignTokens.body,
                  ),
                ],
                PopupMenuButton<_QueueAction>(
                  key: Key('desktop-playlist-row-menu-$index'),
                  tooltip: 'Movie actions',
                  color: TongdonDesignTokens.surface,
                  padding: EdgeInsets.zero,
                  onSelected: onAction,
                  itemBuilder: (context) => [
                    PopupMenuItem<_QueueAction>(
                      key: Key('desktop-playlist-row-play-$index'),
                      value: _QueueAction.play,
                      child: const Text('Play'),
                    ),
                    PopupMenuItem<_QueueAction>(
                      key: Key('desktop-playlist-row-remove-$index'),
                      value: _QueueAction.remove,
                      child: const Text(
                        'Remove from playlist',
                        style: TextStyle(color: TongdonDesignTokens.accentText),
                      ),
                    ),
                  ],
                  child: const Padding(
                    padding: EdgeInsets.all(7),
                    child: Icon(
                      Icons.more_vert_rounded,
                      size: 17,
                      color: TongdonDesignTokens.mutedAa,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

// -----------------------------------------------------------------------------
// Collage + artwork
// -----------------------------------------------------------------------------

class _PlaylistCollage extends StatelessWidget {
  const _PlaylistCollage({
    super.key,
    required this.entries,
    required this.seedKey,
    required this.aspectRatio,
    required this.borderRadius,
    this.accentColor = TongdonDesignTokens.accent,
    this.showPlayOverlay = false,
    this.playKey,
    this.onPlay,
  });

  final List<DesktopPlaylistEntry> entries;
  final String seedKey;
  final double aspectRatio;
  final BorderRadius borderRadius;
  final Color accentColor;
  final bool showPlayOverlay;
  final Key? playKey;
  final VoidCallback? onPlay;

  @override
  Widget build(BuildContext context) {
    Widget cell(int index) {
      if (index < entries.length) {
        return Expanded(
          child: _ArtworkCell(entry: entries[index], seed: index),
        );
      }
      return Expanded(
        child: _ArtworkCell(entry: null, seed: index ^ seedKey.hashCode),
      );
    }

    return AspectRatio(
      aspectRatio: aspectRatio,
      child: ClipRRect(
        borderRadius: borderRadius,
        child: ColoredBox(
          color: TongdonDesignTokens.ink,
          child: Stack(
            fit: StackFit.expand,
            children: [
              Column(
                children: [
                  Expanded(
                    child: Row(
                        children: [cell(0), const SizedBox(width: 2), cell(1)]),
                  ),
                  const SizedBox(height: 2),
                  Expanded(
                    child: Row(
                        children: [cell(2), const SizedBox(width: 2), cell(3)]),
                  ),
                ],
              ),
              if (showPlayOverlay)
                Center(
                  child: Tooltip(
                    message:
                        onPlay == null ? 'Queue is empty' : 'Play playlist',
                    child: Material(
                      color: const Color(0xAA0C0C0C),
                      shape: CircleBorder(
                        side: BorderSide(
                          color: Colors.white.withValues(alpha: 0.35),
                        ),
                      ),
                      clipBehavior: Clip.antiAlias,
                      child: InkWell(
                        key: playKey,
                        onTap: onPlay,
                        child: SizedBox(
                          width: 46,
                          height: 46,
                          child: Icon(
                            Icons.play_arrow_rounded,
                            size: 28,
                            color: onPlay == null
                                ? TongdonDesignTokens.muted
                                : TongdonDesignTokens.headline,
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ArtworkCell extends StatelessWidget {
  const _ArtworkCell({required this.entry, required this.seed});

  final DesktopPlaylistEntry? entry;
  final int seed;

  static const _palettes = [
    [Color(0xFF3A0D16), Color(0xFF12070A)],
    [Color(0xFF102A43), Color(0xFF060B12)],
    [Color(0xFF1B3A2F), Color(0xFF070F0C)],
    [Color(0xFF3B2A12), Color(0xFF120D06)],
    [Color(0xFF2A1840), Color(0xFF0B0712)],
    [Color(0xFF12323A), Color(0xFF061012)],
  ];

  Widget _fallback() {
    final palette = _palettes[seed.abs() % _palettes.length];
    final item = entry;
    return DecoratedBox(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: palette,
        ),
      ),
      child: Center(
        child: item == null
            ? Icon(
                Icons.movie_outlined,
                size: 20,
                color: Colors.white.withValues(alpha: 0.14),
              )
            : Text(
                initialsFor(item.title.title),
                style: const TextStyle(
                  color: Color(0xCCFFFFFF),
                  fontSize: 14,
                  fontWeight: FontWeight.w900,
                  letterSpacing: 1.6,
                ),
              ),
      ),
    );
  }

  Widget _sampleOrFallback(TitleSummaryDto title) {
    final asset = DesktopMockArtwork.stillFor(title);
    if (asset == null) return _fallback();
    return Image.asset(
      asset,
      fit: BoxFit.cover,
      errorBuilder: (_, __, ___) => _fallback(),
    );
  }

  @override
  Widget build(BuildContext context) {
    final item = entry;
    if (item == null) return _fallback();
    final realUrl = DesktopArtworkScope.stillFor(context, item.title);
    if (realUrl == null) return _sampleOrFallback(item.title);
    return Image.network(
      realUrl,
      fit: BoxFit.cover,
      errorBuilder: (_, __, ___) => _sampleOrFallback(item.title),
      loadingBuilder: (context, child, progress) =>
          progress == null ? child : _fallback(),
    );
  }
}

// -----------------------------------------------------------------------------
// Small shared controls
// -----------------------------------------------------------------------------

class _CountBadge extends StatelessWidget {
  const _CountBadge({super.key, required this.count});

  final int count;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
      decoration: BoxDecoration(
        color: TongdonDesignTokens.box,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: TongdonDesignTokens.line),
      ),
      child: Text(
        '$count',
        style: const TextStyle(
          color: TongdonDesignTokens.body,
          fontSize: 12,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

class _PillBadge extends StatelessWidget {
  const _PillBadge({
    super.key,
    required this.label,
    required this.background,
    this.borderColor,
    this.foreground = TongdonDesignTokens.headline,
  });

  final String label;
  final Color background;
  final Color? borderColor;
  final Color foreground;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(999),
        border: borderColor == null ? null : Border.all(color: borderColor!),
      ),
      child: Text(
        label,
        maxLines: 1,
        style: TextStyle(
          color: foreground,
          fontSize: 10.5,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

class _PlaylistFilterChip extends StatelessWidget {
  const _PlaylistFilterChip({
    super.key,
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: selected ? const Color(0xFF2E2E2E) : const Color(0xFF161616),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(999),
        side: BorderSide(
          color: selected ? const Color(0xFF5A5A5A) : TongdonDesignTokens.line,
        ),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 8),
          child: Text(
            label,
            style: TextStyle(
              color: selected
                  ? TongdonDesignTokens.headline
                  : TongdonDesignTokens.mutedAa,
              fontSize: 12.5,
              fontWeight: selected ? FontWeight.w700 : FontWeight.w600,
            ),
          ),
        ),
      ),
    );
  }
}

class _GradientActionButton extends StatelessWidget {
  const _GradientActionButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.accentColor = TongdonDesignTokens.accent,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final Color accentColor;

  @override
  Widget build(BuildContext context) {
    final enabled = onPressed != null;
    final radius = BorderRadius.circular(12);
    final colors = enabled
        ? [accentColor, Color.lerp(accentColor, Colors.black, 0.4)!]
        : [TongdonDesignTokens.box, TongdonDesignTokens.box];
    return Material(
      color: Colors.transparent,
      borderRadius: radius,
      clipBehavior: Clip.antiAlias,
      child: Ink(
        decoration: BoxDecoration(
          gradient: LinearGradient(colors: colors),
          borderRadius: radius,
        ),
        child: InkWell(
          onTap: onPressed,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (icon != null) ...[
                  Icon(
                    icon,
                    size: 16,
                    color: enabled
                        ? TongdonDesignTokens.onAccent
                        : TongdonDesignTokens.muted,
                  ),
                  const SizedBox(width: 7),
                ],
                Flexible(
                  child: Text(
                    label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: enabled
                          ? TongdonDesignTokens.onAccent
                          : TongdonDesignTokens.mutedAa,
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Non-interactive pill used as the child of a [PopupMenuButton]; the popup
/// button itself owns the tap handling.
class _MenuPill extends StatelessWidget {
  const _MenuPill({required this.label, required this.icon});

  final String label;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: const Color(0xFF161616),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: TongdonDesignTokens.line),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Flexible(
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                color: TongdonDesignTokens.body,
                fontSize: 13,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
          const SizedBox(width: 4),
          Icon(icon, size: 17, color: TongdonDesignTokens.body),
        ],
      ),
    );
  }
}

class _OutlineActionButton extends StatelessWidget {
  const _OutlineActionButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final enabled = onPressed != null;
    final radius = BorderRadius.circular(12);
    final fg = enabled ? TongdonDesignTokens.body : TongdonDesignTokens.muted;
    final iconWidget = icon == null ? null : Icon(icon, size: 17, color: fg);
    return Material(
      color: const Color(0xFF161616),
      shape: RoundedRectangleBorder(
        borderRadius: radius,
        side: const BorderSide(color: TongdonDesignTokens.line),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onPressed,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (iconWidget != null) ...[
                iconWidget,
                const SizedBox(width: 7),
              ],
              Flexible(
                child: Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: fg,
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _CreatePlaylistTile extends StatelessWidget {
  const _CreatePlaylistTile({
    super.key,
    required this.width,
    required this.onTap,
  });

  final double width;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: width,
      child: Material(
        color: const Color(0x99141414),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: CustomPaint(
            foregroundPainter: _DashedRRectPainter(
              color: const Color(0xFF4A4A4A),
              radius: 16,
            ),
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 196),
              child: Center(
                child: Padding(
                  padding: const EdgeInsets.all(18),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Container(
                        width: 44,
                        height: 44,
                        decoration: BoxDecoration(
                          color: const Color(0xFF1F1F1F),
                          shape: BoxShape.circle,
                          border: Border.all(color: TongdonDesignTokens.line),
                        ),
                        child: const Icon(
                          Icons.add_rounded,
                          size: 20,
                          color: TongdonDesignTokens.body,
                        ),
                      ),
                      const SizedBox(height: 12),
                      const Text(
                        'Create New Playlist',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          color: TongdonDesignTokens.headline,
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: 4),
                      const Text(
                        'Combine movies into a custom queue',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          color: TongdonDesignTokens.mutedAa,
                          fontSize: 12,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _DashedRRectPainter extends CustomPainter {
  const _DashedRRectPainter({required this.color, required this.radius});

  final Color color;
  final double radius;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    final path = Path()
      ..addRRect(RRect.fromRectAndRadius(rect, Radius.circular(radius)));
    final paint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.4;
    const dash = 6.0;
    const gap = 5.0;
    for (final metric in path.computeMetrics()) {
      var distance = 0.0;
      while (distance < metric.length) {
        final next = distance + dash;
        canvas.drawPath(
          metric.extractPath(
            distance,
            next > metric.length ? metric.length : next,
          ),
          paint,
        );
        distance = next + gap;
      }
    }
  }

  @override
  bool shouldRepaint(covariant _DashedRRectPainter oldDelegate) {
    return oldDelegate.color != color || oldDelegate.radius != radius;
  }
}

// -----------------------------------------------------------------------------
// Dialogs
// -----------------------------------------------------------------------------

class _PlaylistEditorDialog extends StatefulWidget {
  const _PlaylistEditorDialog({
    required this.title,
    required this.confirmLabel,
    this.initialName = '',
    this.initialDescription = '',
  });

  final String title;
  final String confirmLabel;
  final String initialName;
  final String initialDescription;

  @override
  State<_PlaylistEditorDialog> createState() => _PlaylistEditorDialogState();
}

class _PlaylistEditorDialogState extends State<_PlaylistEditorDialog> {
  late final TextEditingController _nameController;
  late final TextEditingController _descriptionController;

  @override
  void initState() {
    super.initState();
    _nameController = TextEditingController(text: widget.initialName);
    _descriptionController =
        TextEditingController(text: widget.initialDescription);
  }

  @override
  void dispose() {
    _nameController.dispose();
    _descriptionController.dispose();
    super.dispose();
  }

  void _submit() {
    final name = _nameController.text.trim();
    if (name.isEmpty) return;
    Navigator.of(context).pop(
      DesktopPlaylistDraft(
        name: name,
        description: _descriptionController.text.trim(),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final border = OutlineInputBorder(
      borderRadius: BorderRadius.circular(12),
      borderSide: const BorderSide(color: TongdonDesignTokens.line),
    );
    return AlertDialog(
      key: const Key('desktop-playlist-editor-dialog'),
      backgroundColor: TongdonDesignTokens.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(18),
        side: const BorderSide(color: TongdonDesignTokens.line),
      ),
      title: Text(
        widget.title,
        style: const TextStyle(
          color: TongdonDesignTokens.headline,
          fontSize: 18,
          fontWeight: FontWeight.w800,
        ),
      ),
      content: SizedBox(
        width: 420,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            TextField(
              key: const Key('desktop-playlist-name-field'),
              controller: _nameController,
              autofocus: true,
              onChanged: (_) => setState(() {}),
              onSubmitted: (_) => _submit(),
              style: const TextStyle(
                color: TongdonDesignTokens.headline,
                fontSize: 14,
              ),
              decoration: InputDecoration(
                labelText: 'Playlist name',
                labelStyle: const TextStyle(
                  color: TongdonDesignTokens.mutedAa,
                ),
                filled: true,
                fillColor: const Color(0xFF0C0C0C),
                border: border,
                enabledBorder: border,
                focusedBorder: border.copyWith(
                  borderSide: const BorderSide(
                    color: TongdonDesignTokens.accent,
                  ),
                ),
              ),
            ),
            const SizedBox(height: 12),
            TextField(
              key: const Key('desktop-playlist-description-field'),
              controller: _descriptionController,
              maxLines: 3,
              style: const TextStyle(
                color: TongdonDesignTokens.headline,
                fontSize: 13,
              ),
              decoration: InputDecoration(
                labelText: 'Description (optional)',
                labelStyle: const TextStyle(
                  color: TongdonDesignTokens.mutedAa,
                ),
                filled: true,
                fillColor: const Color(0xFF0C0C0C),
                border: border,
                enabledBorder: border,
                focusedBorder: border.copyWith(
                  borderSide: const BorderSide(
                    color: TongdonDesignTokens.accent,
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
      actions: [
        TextButton(
          key: const Key('desktop-playlist-dialog-cancel'),
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('Cancel'),
        ),
        _GradientActionButton(
          key: const Key('desktop-playlist-dialog-save'),
          label: widget.confirmLabel,
          onPressed: _nameController.text.trim().isEmpty ? null : _submit,
        ),
      ],
    );
  }
}

class _AddMoviesDialog extends StatefulWidget {
  const _AddMoviesDialog({required this.catalog, required this.existing});

  final List<TitleSummaryDto> catalog;
  final Set<String> existing;

  @override
  State<_AddMoviesDialog> createState() => _AddMoviesDialogState();
}

class _AddMoviesDialogState extends State<_AddMoviesDialog> {
  final _searchController = TextEditingController();
  final Set<String> _selected = {};
  String _query = '';

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  void _toggle(TitleSummaryDto title) {
    setState(() {
      if (!_selected.add(title.slug)) _selected.remove(title.slug);
    });
  }

  @override
  Widget build(BuildContext context) {
    final query = _query.trim().toLowerCase();
    final titles = widget.catalog.where((title) {
      if (query.isEmpty) return true;
      return title.title.toLowerCase().contains(query) ||
          title.slug.toLowerCase().contains(query);
    }).toList(growable: false);
    final count = _selected.length;
    final confirmLabel = count == 1 ? 'Add 1 Movie' : 'Add $count Movies';

    return AlertDialog(
      key: const Key('desktop-playlist-add-dialog'),
      backgroundColor: TongdonDesignTokens.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(18),
        side: const BorderSide(color: TongdonDesignTokens.line),
      ),
      title: const Text(
        'Add Movies',
        style: TextStyle(
          color: TongdonDesignTokens.headline,
          fontSize: 18,
          fontWeight: FontWeight.w800,
        ),
      ),
      content: SizedBox(
        width: 460,
        height: 380,
        child: Column(
          children: [
            TextField(
              key: const Key('desktop-playlist-add-search'),
              controller: _searchController,
              onChanged: (value) => setState(() => _query = value),
              style: const TextStyle(
                color: TongdonDesignTokens.headline,
                fontSize: 13,
              ),
              decoration: InputDecoration(
                isDense: true,
                hintText: 'Search catalog...',
                hintStyle: const TextStyle(
                  color: TongdonDesignTokens.muted,
                  fontSize: 13,
                ),
                prefixIcon: const Icon(
                  Icons.search_rounded,
                  size: 18,
                  color: TongdonDesignTokens.mutedAa,
                ),
                prefixIconConstraints: const BoxConstraints(
                  minWidth: 36,
                  minHeight: 36,
                ),
                filled: true,
                fillColor: const Color(0xFF0C0C0C),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: const BorderSide(
                    color: TongdonDesignTokens.line,
                  ),
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: const BorderSide(
                    color: TongdonDesignTokens.line,
                  ),
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: const BorderSide(
                    color: TongdonDesignTokens.accent,
                  ),
                ),
              ),
            ),
            const SizedBox(height: 10),
            Expanded(
              child: titles.isEmpty
                  ? const Center(
                      child: Text(
                        'No catalog titles available yet.',
                        style: TextStyle(
                          color: TongdonDesignTokens.mutedAa,
                          fontSize: 13,
                        ),
                      ),
                    )
                  : ListView.builder(
                      itemCount: titles.length,
                      itemBuilder: (context, index) {
                        final title = titles[index];
                        final exists = widget.existing.contains(title.slug);
                        final selected = _selected.contains(title.slug);
                        return Material(
                          key: Key('desktop-playlist-add-option-${title.slug}'),
                          color: Colors.transparent,
                          child: InkWell(
                            borderRadius: BorderRadius.circular(10),
                            onTap: exists ? null : () => _toggle(title),
                            child: Padding(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 4,
                                vertical: 7,
                              ),
                              child: Row(
                                children: [
                                  SizedBox(
                                    width: 30,
                                    height: 30,
                                    child: ClipRRect(
                                      borderRadius: BorderRadius.circular(6),
                                      child: _ArtworkCell(
                                        entry:
                                            DesktopPlaylistEntry(title: title),
                                        seed: index,
                                      ),
                                    ),
                                  ),
                                  const SizedBox(width: 10),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          title.title,
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: TextStyle(
                                            color: exists
                                                ? TongdonDesignTokens.mutedAa
                                                : TongdonDesignTokens.headline,
                                            fontSize: 13,
                                            fontWeight: FontWeight.w600,
                                          ),
                                        ),
                                        if (exists)
                                          const Text(
                                            'Already in playlist',
                                            style: TextStyle(
                                              color: TongdonDesignTokens.muted,
                                              fontSize: 11,
                                            ),
                                          ),
                                      ],
                                    ),
                                  ),
                                  if (exists)
                                    const Icon(
                                      Icons.check_circle_rounded,
                                      size: 18,
                                      color: TongdonDesignTokens.muted,
                                    )
                                  else
                                    Icon(
                                      selected
                                          ? Icons.check_box_rounded
                                          : Icons
                                              .check_box_outline_blank_rounded,
                                      size: 18,
                                      color: selected
                                          ? TongdonDesignTokens.accent
                                          : TongdonDesignTokens.mutedAa,
                                    ),
                                ],
                              ),
                            ),
                          ),
                        );
                      },
                    ),
            ),
          ],
        ),
      ),
      actions: [
        TextButton(
          key: const Key('desktop-playlist-add-cancel'),
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('Cancel'),
        ),
        _GradientActionButton(
          key: const Key('desktop-playlist-add-confirm'),
          label: confirmLabel,
          onPressed: count == 0
              ? null
              : () => Navigator.of(context).pop(
                    widget.catalog
                        .where((title) => _selected.contains(title.slug))
                        .toList(growable: false),
                  ),
        ),
      ],
    );
  }
}

/// Result of the add-to-playlist picker: either an existing playlist id or a
/// new playlist draft that must be created before adding the title.
class DesktopPlaylistPick {
  const DesktopPlaylistPick.existing(String this.playlistId) : draft = null;
  const DesktopPlaylistPick.newPlaylist(DesktopPlaylistDraft this.draft)
      : playlistId = null;

  final String? playlistId;
  final DesktopPlaylistDraft? draft;
}

/// Lets a title card or the title detail page pick which playlist receives
/// [title]. Resolves to `null` when the user cancels.
Future<DesktopPlaylistPick?> showDesktopAddToPlaylistDialog(
  BuildContext context, {
  required List<DesktopPlaylist> playlists,
  required TitleSummaryDto title,
  Color accentColor = TongdonDesignTokens.accent,
}) {
  return showDialog<DesktopPlaylistPick>(
    context: context,
    builder: (_) => _AddToPlaylistDialog(
      playlists: playlists,
      title: title,
      accentColor: accentColor,
    ),
  );
}

class _AddToPlaylistDialog extends StatelessWidget {
  const _AddToPlaylistDialog({
    required this.playlists,
    required this.title,
    required this.accentColor,
  });

  final List<DesktopPlaylist> playlists;
  final TitleSummaryDto title;
  final Color accentColor;

  Future<void> _createAndPick(BuildContext context) async {
    final draft = await showDialog<DesktopPlaylistDraft>(
      context: context,
      builder: (_) => const _PlaylistEditorDialog(
        title: 'Create Playlist',
        confirmLabel: 'Create & Add',
      ),
    );
    if (draft == null || !context.mounted) return;
    Navigator.of(context).pop(DesktopPlaylistPick.newPlaylist(draft));
  }

  Widget _buildOption(
    BuildContext context,
    DesktopPlaylist playlist,
    bool contains,
  ) {
    final count = playlist.items.length;
    final subtitle =
        '$count ${count == 1 ? 'title' : 'titles'}${contains ? ' (Already added)' : ''}';
    return Material(
      color: TongdonDesignTokens.surfaceDarkSubtle,
      borderRadius: BorderRadius.circular(12),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        key: ValueKey('desktop-add-to-playlist-option-${playlist.id}'),
        onTap: () => Navigator.of(context).pop(
          DesktopPlaylistPick.existing(playlist.id),
        ),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: TongdonDesignTokens.line),
          ),
          child: Row(
            children: [
              Icon(
                playlist.kind == DesktopPlaylistKind.smart
                    ? Icons.auto_awesome_rounded
                    : Icons.playlist_play_rounded,
                size: 18,
                color: TongdonDesignTokens.mutedAa,
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      playlist.name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: TongdonDesignTokens.headline,
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: TongdonDesignTokens.mutedAa,
                        fontSize: 11,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Icon(
                contains
                    ? Icons.check_circle_rounded
                    : Icons.add_circle_outline_rounded,
                size: 18,
                color: contains ? accentColor : TongdonDesignTokens.mutedAa,
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      key: const Key('desktop-add-to-playlist-dialog'),
      backgroundColor: TongdonDesignTokens.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(18),
        side: const BorderSide(color: TongdonDesignTokens.line),
      ),
      title: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Add to Playlist',
            style: TextStyle(
              color: TongdonDesignTokens.headline,
              fontSize: 18,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            title.title,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: TongdonDesignTokens.mutedAa,
              fontSize: 13,
              fontWeight: FontWeight.w500,
            ),
          ),
        ],
      ),
      content: SizedBox(
        width: 420,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (playlists.isEmpty)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 12),
                child: Text(
                  'No playlists yet. Create one to start saving titles.',
                  style: TextStyle(
                    color: TongdonDesignTokens.mutedAa,
                    fontSize: 13,
                  ),
                ),
              )
            else
              ConstrainedBox(
                constraints: const BoxConstraints(maxHeight: 300),
                child: ListView.separated(
                  shrinkWrap: true,
                  itemCount: playlists.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 8),
                  itemBuilder: (context, index) {
                    final playlist = playlists[index];
                    final contains =
                        playlist.items.any((item) => item.slug == title.slug);
                    return _buildOption(context, playlist, contains);
                  },
                ),
              ),
            const SizedBox(height: 14),
            Align(
              alignment: Alignment.centerLeft,
              child: _OutlineActionButton(
                key: const Key('desktop-add-to-playlist-new'),
                label: 'New Playlist',
                icon: Icons.add_rounded,
                onPressed: () => _createAndPick(context),
              ),
            ),
          ],
        ),
      ),
      actions: [
        TextButton(
          key: const Key('desktop-add-to-playlist-cancel'),
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('Cancel'),
        ),
      ],
    );
  }
}
