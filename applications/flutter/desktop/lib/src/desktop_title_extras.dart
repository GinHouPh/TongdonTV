import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'desktop_artwork.dart';

/// One cast or crew credit parsed from the catalog title payload.
class DesktopCastMember {
  const DesktopCastMember({
    required this.name,
    required this.role,
    this.avatarUrl,
  });

  final String name;
  final String role;

  /// Real portrait URL when the catalog payload carries one.
  final String? avatarUrl;
}

/// Rich presentation metadata for the Desktop title detail page.
///
/// The frozen shared Flutter DTO only carries summary fields, so the Desktop
/// app reads the additional public catalog fields directly and degrades to an
/// empty value set whenever a field or the request itself is unavailable.
class DesktopTitleExtras {
  const DesktopTitleExtras({
    this.tagline,
    this.genres = const [],
    this.publishAt,
    this.runtimeMinutes,
    this.viewCount,
    this.rating,
    this.spokenLanguages = const [],
    this.productionCountries = const [],
    this.productionCompanies = const [],
    this.cast = const [],
    this.relatedTitleIds = const [],
    this.parentTitleId,
    this.posterUrl,
    this.backdropUrl,
    this.thumbnailUrl,
  });

  /// Real artwork URLs from the catalog payload (Admin console / TMDb).
  final String? posterUrl;
  final String? backdropUrl;
  final String? thumbnailUrl;

  DesktopArtwork get artwork => DesktopArtwork(
        posterUrl: posterUrl,
        backdropUrl: backdropUrl,
        thumbnailUrl: thumbnailUrl,
      );

  final String? tagline;
  final List<String> genres;
  final DateTime? publishAt;
  final int? runtimeMinutes;
  final int? viewCount;

  /// Numeric audience score (0-10 scale) when the API provides one.
  final double? rating;
  final List<String> spokenLanguages;
  final List<String> productionCountries;
  final List<String> productionCompanies;

  /// All `castCrew` credits from the catalog payload.
  final List<DesktopCastMember> cast;
  final List<String> relatedTitleIds;
  final String? parentTitleId;

  static const empty = DesktopTitleExtras();

  static final _crewRolePattern = RegExp(
    r'\b('
    r'director|creator|writer|producer|screenplay|screenwriter|story|'
    r'showrunner|cinematographer|photography|composer|music|editor|editing|'
    r'casting|costume|makeup|hair|sound|audio|vfx|effects|stunt|animator|'
    r'animation|art\s+direct\w*|production\s+design\w*|gaffer|grip|camera|crew'
    r')\b',
    caseSensitive: false,
  );

  static bool _isCastRole(String role) {
    final trimmed = role.trim();
    if (trimmed.isEmpty) return true;
    return !_crewRolePattern.hasMatch(trimmed);
  }

  /// Credits whose role reads as on-screen cast (or is unspecified).
  List<DesktopCastMember> get castMembers =>
      cast.where((member) => _isCastRole(member.role)).toList(growable: false);

  /// Credits whose role reads as crew (director, writer, producer...).
  List<DesktopCastMember> get crewMembers =>
      cast.where((member) => !_isCastRole(member.role)).toList(growable: false);

  factory DesktopTitleExtras.fromApiData(Map<String, dynamic> data) {
    // The public catalog payload nests TMDb-style fields under `metadata`;
    // fall back to those values whenever the top-level field is absent.
    final metadata = data['metadata'] is Map<String, dynamic>
        ? data['metadata'] as Map<String, dynamic>
        : const <String, dynamic>{};
    final artwork = DesktopArtwork.fromApiData(data);
    return DesktopTitleExtras(
      posterUrl: artwork.posterUrl,
      backdropUrl: artwork.backdropUrl,
      thumbnailUrl: artwork.thumbnailUrl,
      tagline:
          _optionalText(data['tagline']) ?? _optionalText(metadata['tagline']),
      genres: _stringList(data['genres']),
      publishAt: _optionalDate(data['publishAt']) ??
          _optionalDate(metadata['releaseDate']),
      runtimeMinutes: _optionalInt(
        data['runtimeMinutes'] ?? data['runtime'] ?? metadata['runtimeMinutes'],
      ),
      viewCount: _optionalInt(
        data['viewCount'] ?? data['views'] ?? metadata['viewCount'],
      ),
      rating: _optionalRating(
        data['rating'] ?? data['imdbRating'] ?? metadata['rating'],
      ),
      spokenLanguages: _stringList(
        data['spokenLanguages'] != null && data['spokenLanguages'] is List
            ? data['spokenLanguages']
            : metadata['spokenLanguages'],
      ),
      productionCountries: _stringList(
        data['productionCountries'] != null &&
                data['productionCountries'] is List
            ? data['productionCountries']
            : metadata['productionCountries'],
      ),
      productionCompanies: _stringList(
        data['productionCompanies'] != null &&
                data['productionCompanies'] is List
            ? data['productionCompanies']
            : metadata['productionCompanies'],
      ),
      cast: _castList(data['castCrew']),
      relatedTitleIds: _stringList(data['relatedTitleIds']),
      parentTitleId: _optionalText(data['parentTitleId']),
    );
  }

  static double? _optionalRating(dynamic raw) {
    double? value;
    if (raw is num) {
      value = raw.toDouble();
    } else if (raw is String) {
      value = double.tryParse(raw.trim());
    }
    if (value == null || value <= 0 || value > 10) return null;
    return value;
  }

  static String? _optionalText(dynamic raw) {
    if (raw is! String) return null;
    final trimmed = raw.trim();
    return trimmed.isEmpty ? null : trimmed;
  }

  static List<String> _stringList(dynamic raw) {
    if (raw is! List<dynamic>) return const [];
    return raw
        .whereType<String>()
        .map((entry) => entry.trim())
        .where((entry) => entry.isNotEmpty)
        .toList(growable: false);
  }

  static DateTime? _optionalDate(dynamic raw) {
    if (raw is! String) return null;
    return DateTime.tryParse(raw)?.toLocal();
  }

  static int? _optionalInt(dynamic raw) {
    if (raw is int) return raw > 0 ? raw : null;
    if (raw is num) {
      final value = raw.round();
      return value > 0 ? value : null;
    }
    if (raw is String) {
      final parsed = int.tryParse(raw.trim());
      return (parsed != null && parsed > 0) ? parsed : null;
    }
    return null;
  }

  static List<DesktopCastMember> _castList(dynamic raw) {
    if (raw is! List<dynamic>) return const [];
    final members = <DesktopCastMember>[];
    for (final entry in raw) {
      if (entry is! Map<String, dynamic>) continue;
      final name = _optionalText(entry['name']);
      if (name == null) continue;
      members.add(
        DesktopCastMember(
          name: name,
          role: _optionalText(entry['role']) ?? '',
          avatarUrl: DesktopArtwork.cleanUrl(entry['avatarUrl']) ??
              DesktopArtwork.cleanUrl(entry['profileUrl']) ??
              DesktopArtwork.cleanUrl(entry['thumbnailUrl']) ??
              DesktopArtwork.cleanUrl(entry['imageUrl']),
        ),
      );
    }
    return List.unmodifiable(members);
  }
}

/// Supplies presentation extras for a catalog title on the Desktop app.
abstract interface class DesktopTitleExtrasSource {
  Future<DesktopTitleExtras> fetchExtras(String slug);
}

/// Optional capability describing catalog parent relationships
/// (`child title id -> parent title id`), used to group seasons and episodes.
abstract interface class DesktopTitleHierarchySource {
  Future<Map<String, String>> fetchParentTitleIds();
}

/// Default Desktop extras loader hitting the public catalog detail endpoint.
/// Failures degrade to [DesktopTitleExtras.empty] so the detail page still
/// renders summary fields and honest metadata fallbacks.
class DesktopHttpTitleExtrasSource
    implements DesktopTitleExtrasSource, DesktopTitleHierarchySource {
  DesktopHttpTitleExtrasSource({Dio? dio, String? baseUrl})
      : _dio = dio ??
            Dio(
              BaseOptions(
                baseUrl: baseUrl ??
                    const String.fromEnvironment(
                      'TONGDON_API_BASE_URL',
                      defaultValue: 'http://127.0.0.1:4000',
                    ),
                connectTimeout: const Duration(seconds: 4),
                receiveTimeout: const Duration(seconds: 6),
              ),
            );

  final Dio _dio;

  @override
  Future<DesktopTitleExtras> fetchExtras(String slug) async {
    try {
      final res = await _dio.get<dynamic>(
        '/api/v1/catalog/titles/${Uri.encodeComponent(slug)}',
      );
      final body = res.data;
      if (body is! Map<String, dynamic>) return DesktopTitleExtras.empty;
      final data = body['data'];
      if (data is! Map<String, dynamic>) return DesktopTitleExtras.empty;
      return DesktopTitleExtras.fromApiData(data);
    } catch (_) {
      return DesktopTitleExtras.empty;
    }
  }

  @override
  Future<Map<String, String>> fetchParentTitleIds() async {
    try {
      final res = await _dio.get<dynamic>(
        '/api/v1/catalog/titles',
        queryParameters: {'page': 1, 'limit': 50},
      );
      final body = res.data;
      if (body is! Map<String, dynamic>) return const {};
      final list = body['data'];
      if (list is! List<dynamic>) return const {};
      final parents = <String, String>{};
      for (final item in list) {
        if (item is! Map<String, dynamic>) continue;
        final id = item['id'];
        final parent = item['parentTitleId'];
        if (id is String &&
            id.isNotEmpty &&
            parent is String &&
            parent.isNotEmpty) {
          parents[id] = parent;
        }
      }
      return parents;
    } catch (_) {
      return const {};
    }
  }
}

/// Static extras source used by tests and offline fallbacks.
class StaticDesktopTitleExtrasSource implements DesktopTitleExtrasSource {
  const StaticDesktopTitleExtrasSource(
      [this.extras = DesktopTitleExtras.empty]);

  final DesktopTitleExtras extras;

  @override
  Future<DesktopTitleExtras> fetchExtras(String slug) async => extras;
}

final desktopTitleExtrasSourceProvider =
    Provider<DesktopTitleExtrasSource>((ref) {
  return DesktopHttpTitleExtrasSource();
});
