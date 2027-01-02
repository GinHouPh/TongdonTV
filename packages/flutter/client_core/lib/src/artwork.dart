// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

/// Real artwork URLs (Admin console / TMDb) for one catalog title.
///
/// The frozen shared catalog DTO carries no artwork fields, so Flutter clients
/// hydrate them from the public title detail endpoint and expose them through
/// [TongdonArtworkScope].
class TongdonArtwork {
  const TongdonArtwork({
    this.posterUrl,
    this.backdropUrl,
    this.thumbnailUrl,
  });

  final String? posterUrl;
  final String? backdropUrl;
  final String? thumbnailUrl;

  static const empty = TongdonArtwork();

  bool get isEmpty =>
      posterUrl == null && backdropUrl == null && thumbnailUrl == null;
  bool get isNotEmpty => !isEmpty;

  /// Wide banner/backdrop artwork.
  String? get backdrop => backdropUrl ?? thumbnailUrl ?? posterUrl;

  /// Portrait poster artwork.
  String? get poster => posterUrl ?? thumbnailUrl ?? backdropUrl;

  /// Landscape still artwork (episode thumbnails and wide cards).
  String? get still => thumbnailUrl ?? backdropUrl ?? posterUrl;

  /// Accepts only absolute http(s) URLs so malformed metadata never reaches
  /// `Image.network`.
  static String? cleanUrl(dynamic raw) {
    if (raw is! String) return null;
    final trimmed = raw.trim();
    if (trimmed.isEmpty) return null;
    final uri = Uri.tryParse(trimmed);
    if (uri == null) return null;
    if (uri.scheme != 'http' && uri.scheme != 'https') return null;
    if (uri.host.isEmpty) return null;
    return trimmed;
  }

  /// Reads artwork fields from a public catalog title payload, preferring
  /// top-level fields and falling back to the nested `metadata` map.
  factory TongdonArtwork.fromApiData(Map<String, dynamic> data) {
    final metadata = data['metadata'] is Map<String, dynamic>
        ? data['metadata'] as Map<String, dynamic>
        : const <String, dynamic>{};
    final poster = cleanUrl(data['posterUrl']) ??
        cleanUrl(data['poster']) ??
        cleanUrl(metadata['posterUrl']) ??
        cleanUrl(metadata['poster']);
    final backdrop = cleanUrl(data['backdropUrl']) ??
        cleanUrl(data['artworkUrl']) ??
        cleanUrl(metadata['backdropUrl']) ??
        cleanUrl(metadata['artworkUrl']);
    final thumbnail = cleanUrl(data['thumbnailUrl']) ??
        cleanUrl(data['stillUrl']) ??
        cleanUrl(metadata['thumbnailUrl']) ??
        cleanUrl(metadata['stillUrl']);
    return TongdonArtwork(
      posterUrl: poster,
      backdropUrl: backdrop,
      thumbnailUrl: thumbnail,
    );
  }
}

/// Exposes real title artwork to cards, banners, detail views, and playlists
/// without threading URLs through every renderer layer.
class TongdonArtworkScope extends InheritedWidget {
  const TongdonArtworkScope({
    super.key,
    required this.artworkBySlug,
    this.featured,
    this.genresBySlug = const {},
    this.synopsisBySlug = const {},
    required super.child,
  });

  final Map<String, TongdonArtwork> artworkBySlug;
  final TongdonArtwork? featured;
  final Map<String, List<String>> genresBySlug;
  final Map<String, String> synopsisBySlug;

  static String _key(String? slug) => (slug ?? '').trim().toLowerCase();

  static TongdonArtworkScope? maybeOf(BuildContext context) {
    return context.dependOnInheritedWidgetOfExactType<TongdonArtworkScope>();
  }

  static TongdonArtworkScope? read(BuildContext context) {
    return context.getInheritedWidgetOfExactType<TongdonArtworkScope>();
  }

  TongdonArtwork artworkForSlug(String? slug) {
    final key = _key(slug);
    if (key.isEmpty) return TongdonArtwork.empty;
    return artworkBySlug[key] ?? TongdonArtwork.empty;
  }

  static TongdonArtwork artworkOf(
    BuildContext context,
    TitleSummaryDto? title,
  ) {
    if (title == null) return TongdonArtwork.empty;
    final scope = maybeOf(context);
    if (scope == null) return TongdonArtwork.empty;
    return scope.artworkForSlug(title.slug);
  }

  static String? posterFor(BuildContext context, TitleSummaryDto? title) =>
      artworkOf(context, title).poster;

  static String? backdropFor(BuildContext context, TitleSummaryDto? title) =>
      artworkOf(context, title).backdrop;

  static String? stillFor(BuildContext context, TitleSummaryDto? title) =>
      artworkOf(context, title).still;

  static String? featuredBackdrop(BuildContext context) =>
      maybeOf(context)?.featured?.backdrop;

  static List<String> genresOf(
    BuildContext context,
    TitleSummaryDto? title,
  ) {
    if (title == null) return const [];
    final scope = maybeOf(context);
    if (scope == null) return const [];
    return scope.genresBySlug[_key(title.slug)] ?? const [];
  }

  static String? synopsisOf(
    BuildContext context,
    TitleSummaryDto? title,
  ) {
    if (title == null) return null;
    final scope = maybeOf(context);
    final hydrated = scope?.synopsisBySlug[_key(title.slug)]?.trim();
    if (hydrated != null && hydrated.isNotEmpty) return hydrated;
    final dto = title.synopsis?.trim();
    return (dto != null && dto.isNotEmpty) ? dto : null;
  }

  @override
  bool updateShouldNotify(TongdonArtworkScope oldWidget) {
    if (!identical(oldWidget.artworkBySlug, artworkBySlug)) return true;
    if (!identical(oldWidget.genresBySlug, genresBySlug)) return true;
    if (!identical(oldWidget.synopsisBySlug, synopsisBySlug)) return true;
    if (oldWidget.featured?.backdrop != featured?.backdrop) return true;
    if (oldWidget.featured?.poster != featured?.poster) return true;
    return false;
  }
}
