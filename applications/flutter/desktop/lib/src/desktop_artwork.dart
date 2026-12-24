// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

/// Real artwork URLs (Admin console / TMDb) for one catalog title.
///
/// The frozen shared catalog DTO carries no artwork fields, so the Desktop
/// shell hydrates them from the public title detail endpoint and exposes them
/// through [DesktopArtworkScope]. Widgets keep their bundled sample fallbacks
/// whenever a title has no real artwork.
class DesktopArtwork {
  const DesktopArtwork({
    this.posterUrl,
    this.backdropUrl,
    this.thumbnailUrl,
  });

  final String? posterUrl;
  final String? backdropUrl;
  final String? thumbnailUrl;

  static const empty = DesktopArtwork();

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
  factory DesktopArtwork.fromApiData(Map<String, dynamic> data) {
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
    return DesktopArtwork(
      posterUrl: poster,
      backdropUrl: backdrop,
      thumbnailUrl: thumbnail,
    );
  }
}

/// Exposes real title artwork to cards, banners, the detail page and playlist
/// artwork without threading URLs through every renderer layer.
///
/// Lookups are keyed by lowercase title slug. Widgets rendered without a scope
/// (for example standalone widget tests) keep their bundled sample artwork.
class DesktopArtworkScope extends InheritedWidget {
  const DesktopArtworkScope({
    super.key,
    required this.artworkBySlug,
    this.featured,
    this.genresBySlug = const {},
    this.synopsisBySlug = const {},
    required super.child,
  });

  /// Real artwork by lowercase title slug.
  final Map<String, DesktopArtwork> artworkBySlug;

  /// Fallback artwork used by page banners with no bound title of their own.
  final DesktopArtwork? featured;

  /// Real genres by lowercase title slug, hydrated with artwork from the
  /// public catalog payload (the frozen summary DTO carries none).
  final Map<String, List<String>> genresBySlug;

  /// Real synopsis/description by lowercase title slug, hydrated the same
  /// way. Hero banners prefer these over static section subheadlines.
  final Map<String, String> synopsisBySlug;

  static String _key(String? slug) => (slug ?? '').trim().toLowerCase();

  /// Subscribes to artwork updates when called from `build`.
  static DesktopArtworkScope? maybeOf(BuildContext context) {
    return context.dependOnInheritedWidgetOfExactType<DesktopArtworkScope>();
  }

  /// Reads the scope without registering a dependency (safe in callbacks).
  static DesktopArtworkScope? read(BuildContext context) {
    return context.getInheritedWidgetOfExactType<DesktopArtworkScope>();
  }

  DesktopArtwork artworkForSlug(String? slug) {
    final key = _key(slug);
    if (key.isEmpty) return DesktopArtwork.empty;
    return artworkBySlug[key] ?? DesktopArtwork.empty;
  }

  static DesktopArtwork artworkOf(
    BuildContext context,
    TitleSummaryDto? title,
  ) {
    if (title == null) return DesktopArtwork.empty;
    final scope = maybeOf(context);
    if (scope == null) return DesktopArtwork.empty;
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

  /// Hydrated genres for [title] (empty when unknown).
  static List<String> genresOf(
    BuildContext context,
    TitleSummaryDto? title,
  ) {
    if (title == null) return const [];
    final scope = maybeOf(context);
    if (scope == null) return const [];
    return scope.genresBySlug[_key(title.slug)] ?? const [];
  }

  /// Hydrated synopsis for [title], falling back to any synopsis already on
  /// the summary DTO.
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
  bool updateShouldNotify(DesktopArtworkScope oldWidget) {
    if (!identical(oldWidget.artworkBySlug, artworkBySlug)) return true;
    if (!identical(oldWidget.genresBySlug, genresBySlug)) return true;
    if (!identical(oldWidget.synopsisBySlug, synopsisBySlug)) return true;
    if (oldWidget.featured?.backdrop != featured?.backdrop) return true;
    if (oldWidget.featured?.poster != featured?.poster) return true;
    return false;
  }
}
