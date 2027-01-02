import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'artwork.dart';

/// One cast or crew credit parsed from the catalog title payload.
class TongdonCastMember {
  const TongdonCastMember({
    required this.name,
    required this.role,
    this.avatarUrl,
  });

  final String name;
  final String role;
  final String? avatarUrl;
}

/// Rich presentation metadata for a catalog title detail view.
///
/// The frozen shared Flutter DTO only carries summary fields, so clients read
/// the additional public catalog fields directly and degrade to an empty value
/// set whenever a field or the request itself is unavailable.
class TongdonTitleExtras {
  const TongdonTitleExtras({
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

  final String? posterUrl;
  final String? backdropUrl;
  final String? thumbnailUrl;

  TongdonArtwork get artwork => TongdonArtwork(
        posterUrl: posterUrl,
        backdropUrl: backdropUrl,
        thumbnailUrl: thumbnailUrl,
      );

  final String? tagline;
  final List<String> genres;
  final DateTime? publishAt;
  final int? runtimeMinutes;
  final int? viewCount;
  final double? rating;
  final List<String> spokenLanguages;
  final List<String> productionCountries;
  final List<String> productionCompanies;
  final List<TongdonCastMember> cast;
  final List<String> relatedTitleIds;
  final String? parentTitleId;

  static const empty = TongdonTitleExtras();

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

  List<TongdonCastMember> get castMembers =>
      cast.where((member) => _isCastRole(member.role)).toList(growable: false);

  List<TongdonCastMember> get crewMembers =>
      cast.where((member) => !_isCastRole(member.role)).toList(growable: false);

  factory TongdonTitleExtras.fromApiData(Map<String, dynamic> data) {
    final metadata = data['metadata'] is Map<String, dynamic>
        ? data['metadata'] as Map<String, dynamic>
        : const <String, dynamic>{};
    final artwork = TongdonArtwork.fromApiData(data);
    return TongdonTitleExtras(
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

  static List<TongdonCastMember> _castList(dynamic raw) {
    if (raw is! List<dynamic>) return const [];
    final members = <TongdonCastMember>[];
    for (final entry in raw) {
      if (entry is! Map<String, dynamic>) continue;
      final name = _optionalText(entry['name']);
      if (name == null) continue;
      members.add(
        TongdonCastMember(
          name: name,
          role: _optionalText(entry['role']) ?? '',
          avatarUrl: TongdonArtwork.cleanUrl(entry['avatarUrl']) ??
              TongdonArtwork.cleanUrl(entry['profileUrl']) ??
              TongdonArtwork.cleanUrl(entry['thumbnailUrl']) ??
              TongdonArtwork.cleanUrl(entry['imageUrl']),
        ),
      );
    }
    return List.unmodifiable(members);
  }
}

/// Supplies presentation extras for a catalog title.
abstract interface class TongdonTitleExtrasSource {
  Future<TongdonTitleExtras> fetchExtras(String slug);
}

/// Optional capability describing catalog parent relationships
/// (`child title id -> parent title id`), used to group seasons and episodes.
abstract interface class TongdonTitleHierarchySource {
  Future<Map<String, String>> fetchParentTitleIds();
}

/// Default extras loader hitting the public catalog detail endpoint.
class TongdonHttpTitleExtrasSource
    implements TongdonTitleExtrasSource, TongdonTitleHierarchySource {
  TongdonHttpTitleExtrasSource({Dio? dio, String? baseUrl})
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
  Future<TongdonTitleExtras> fetchExtras(String slug) async {
    try {
      final res = await _dio.get<dynamic>(
        '/api/v1/catalog/titles/${Uri.encodeComponent(slug)}',
      );
      final body = res.data;
      if (body is! Map<String, dynamic>) return TongdonTitleExtras.empty;
      final data = body['data'];
      if (data is! Map<String, dynamic>) return TongdonTitleExtras.empty;
      return TongdonTitleExtras.fromApiData(data);
    } catch (_) {
      return TongdonTitleExtras.empty;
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
class StaticTongdonTitleExtrasSource implements TongdonTitleExtrasSource {
  const StaticTongdonTitleExtrasSource(
      [this.extras = TongdonTitleExtras.empty]);

  final TongdonTitleExtras extras;

  @override
  Future<TongdonTitleExtras> fetchExtras(String slug) async => extras;
}

final tongdonTitleExtrasSourceProvider =
    Provider<TongdonTitleExtrasSource>((ref) {
  return TongdonHttpTitleExtrasSource();
});
