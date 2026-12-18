import 'package:tongdon_networking/tongdon_networking.dart';

/// Bundled sample artwork that dresses Desktop mock/demo content.
///
/// The frozen catalog contract carries no artwork URLs, so mock data arrives
/// without images. A curated set of sample banners, posters, episode stills
/// and cast portraits (copied from the repository `Assets/` folder) is
/// bundled under `assets/mock/` and selected deterministically so each title
/// keeps the same artwork across rebuilds. Any real `artworkUrl` from the API
/// always takes precedence over these samples.
class DesktopMockArtwork {
  const DesktopMockArtwork._();

  static const String _root = 'assets/mock';

  static String _asset(String file) => '$_root/$file';

  // Hand-picked artwork for the known mock catalog titles. Matching uses the
  // slug (a season/episode matches its parent through the `<slug>-` prefix) or
  // the title text when a slug is unavailable.
  static const Map<String, String> _bannerBySlug = {
    'horizon-signal': 'banner_horizon_signal.webp',
    'neon-meridian': 'banner_neon_meridian.webp',
  };

  static const Map<String, String> _posterBySlug = {
    'horizon-signal': 'poster_horizon_signal.webp',
    'neon-meridian': 'poster_neon_meridian.webp',
  };

  static const Map<String, String> _stillBySlug = {
    'neon-meridian-s1-e1': 'still_ghost_relay.webp',
  };

  static const Map<String, String> _sectionBanners = {
    'live': 'banner_live_tv.webp',
    'short': 'banner_shorts.webp',
    'video': 'banner_videos.webp',
    'movie': 'banner_movies.webp',
    'drama': 'banner_dramas.webp',
    'genre': 'banner_genres.webp',
    'tv': 'banner_tv_shows.webp',
    'series': 'banner_tv_shows.webp',
    'mix': 'banner_mix.webp',
    'home': 'banner_mix.webp',
  };

  // Deterministic pools for titles/sections without a hand-picked match.
  static const List<String> _bannerPool = [
    'banner_mix.webp',
    'banner_movies.webp',
    'banner_tv_shows.webp',
    'banner_videos.webp',
    'banner_shorts.webp',
    'banner_genres.webp',
    'banner_live_tv.webp',
    'banner_dramas.webp',
    'banner_horizon_signal.webp',
    'banner_neon_meridian.webp',
  ];

  static const List<String> _posterPool = [
    'poster_horizon_signal.webp',
    'poster_neon_meridian.webp',
    'poster_01.webp',
    'poster_02.webp',
    'poster_03.webp',
    'poster_04.webp',
    'poster_05.webp',
    'poster_06.webp',
  ];

  static const List<String> _stillPool = [
    'still_ghost_relay.webp',
    'still_01.webp',
    'still_02.webp',
    'still_03.webp',
    'still_04.webp',
  ];

  static const List<String> _castPool = [
    'cast_01.webp',
    'cast_02.webp',
    'cast_03.webp',
    'cast_04.webp',
    'cast_05.webp',
    'cast_06.webp',
    'cast_07.webp',
    'cast_08.webp',
    'cast_09.webp',
    'cast_10.webp',
    'cast_11.webp',
    'cast_12.webp',
    'cast_13.webp',
  ];

  /// Every bundled sample artwork file, used by tests to verify the bundle.
  static List<String> get allAssets {
    final files = <String>{
      ..._bannerBySlug.values,
      ..._posterBySlug.values,
      ..._stillBySlug.values,
      ..._sectionBanners.values,
      ..._bannerPool,
      ..._posterPool,
      ..._stillPool,
      ..._castPool,
    };
    return [for (final file in files) _asset(file)];
  }

  /// Wide banner for a title (hero banners and the detail-page backdrop).
  static String? bannerFor(TitleSummaryDto? title) {
    final known = _matchKnown(title, _bannerBySlug);
    if (known != null) return _asset(known);
    final key = _keyFor(title);
    if (key == null) return null;
    return _asset(_bannerPool[_stableHash(key) % _bannerPool.length]);
  }

  /// Portrait poster for a title card. Seasons and episodes reuse their
  /// parent's poster unless they have a hand-picked still.
  static String? posterFor(TitleSummaryDto? title) {
    final known = _matchKnown(title, _posterBySlug);
    if (known != null) return _asset(known);
    final key = _keyFor(title);
    if (key == null) return null;
    return _asset(_posterPool[_stableHash(key) % _posterPool.length]);
  }

  /// Landscape card/still for videos, live cards and episode thumbnails.
  static String? stillFor(TitleSummaryDto? title) {
    final handPicked = _matchKnown(title, _stillBySlug);
    if (handPicked != null) return _asset(handPicked);
    final banner = _matchKnown(title, _bannerBySlug);
    if (banner != null) return _asset(banner);
    final key = _keyFor(title);
    if (key == null) return null;
    return _asset(_stillPool[_stableHash(key) % _stillPool.length]);
  }

  /// Thumbnail for compact list rows: episode stills for episodes, portraits
  /// for seasons and other titles.
  static String? listThumbFor(TitleSummaryDto? title) {
    final type = title?.type.trim().toLowerCase() ?? '';
    if (type.contains('episode')) {
      final still = stillFor(title);
      if (still != null) return still;
    }
    return posterFor(title);
  }

  /// Banner for a page/section that has no API `artworkUrl`, matched from the
  /// page keywords (Mix, Movies, TV Shows, Videos, Shorts, Genres, Live TV,
  /// Dramas) and otherwise from the section's first title.
  static String? bannerForSection(ExperienceSectionDto section) {
    final haystack = '${section.id} ${section.title} ${section.headline ?? ''}'
        .toLowerCase();
    for (final entry in _sectionBanners.entries) {
      if (haystack.contains(entry.key)) return _asset(entry.value);
    }
    if (section.items.isNotEmpty) return bannerFor(section.items.first);
    final key = '${section.id} ${section.title}'.trim().toLowerCase();
    if (key.isEmpty) return null;
    return _asset(_bannerPool[_stableHash(key) % _bannerPool.length]);
  }

  /// Portrait sample for a cast or crew member.
  static String? castPortraitFor(String name) {
    final key = name.trim().toLowerCase();
    if (key.isEmpty) return null;
    return _asset(_castPool[_stableHash(key) % _castPool.length]);
  }

  static String? _matchKnown(
    TitleSummaryDto? title,
    Map<String, String> known,
  ) {
    if (title == null) return null;
    final slug = title.slug.trim().toLowerCase();
    if (slug.isNotEmpty) {
      for (final entry in known.entries) {
        if (slug == entry.key || slug.startsWith('${entry.key}-')) {
          return entry.value;
        }
      }
    }
    final name = title.title.trim().toLowerCase();
    if (name.isNotEmpty) {
      for (final entry in known.entries) {
        final needle = entry.key.replaceAll('-', ' ');
        if (name.contains(needle)) return entry.value;
      }
    }
    return null;
  }

  static String? _keyFor(TitleSummaryDto? title) {
    if (title == null) return null;
    final slug = title.slug.trim();
    if (slug.isNotEmpty) return slug.toLowerCase();
    final name = title.title.trim();
    if (name.isNotEmpty) return name.toLowerCase();
    return null;
  }

  /// FNV-1a hash so the sample picked for a title never changes between runs
  /// (unlike `String.hashCode`, which is not guaranteed to be stable).
  static int _stableHash(String value) {
    var hash = 0x811c9dc5;
    for (final unit in value.toLowerCase().codeUnits) {
      hash ^= unit;
      hash = (hash * 0x01000193) & 0x7fffffff;
    }
    return hash;
  }
}
