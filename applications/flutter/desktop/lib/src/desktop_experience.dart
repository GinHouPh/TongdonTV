import 'dart:ui' show Color;

import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

/// Root navigation entry adapted from the Admin App Experience navigation tree.
class DesktopNavEntry {
  const DesktopNavEntry({
    required this.id,
    required this.label,
    required this.targetPageSlug,
    this.icon,
    this.children = const [],
  });

  final String id;
  final String label;
  final String targetPageSlug;
  final String? icon;
  final List<DesktopNavEntry> children;

  bool get hasChildren => children.isNotEmpty;
}

/// Built-in page identities rendered with Desktop-native templates when Admin
/// has not published a desktop-targeted layout for the slug yet.
enum DesktopPageKind {
  mix,
  movies,
  tvShows,
  videos,
  shorts,
  liveTv,
  genres,
  dramas,
  custom
}

class DramaRegion {
  const DramaRegion(this.code, this.label, this.countryCode);

  final String code;
  final String label;
  final String countryCode;

  String get chipLabel => '$label ($countryCode)';
}

/// Conventional genres are intentionally separate from regional drama groups.
const List<String> desktopGenres = [
  'Action',
  'Adventure',
  'Animation',
  'Biography',
  'Comedy',
  'Crime',
  'Documentary',
  'Drama',
  'Family',
  'Fantasy',
  'History',
  'Horror',
  'Music',
  'Mystery',
  'Romance',
  'Sci-Fi',
  'Sport',
  'Thriller',
  'War',
  'Western',
];

const List<DramaRegion> desktopDramaRegions = [
  DramaRegion('korean', 'Korean', 'KR'),
  DramaRegion('chinese', 'Chinese', 'CN'),
  DramaRegion('japanese', 'Japanese', 'JP'),
  DramaRegion('us', 'US', 'US'),
  DramaRegion('filipino', 'Pilipino', 'PH'),
  DramaRegion('thai', 'Thai', 'TH'),
  DramaRegion('indian', 'Indian', 'IN'),
  DramaRegion('turkish', 'Turkish', 'TR'),
];

const List<String> desktopLiveTvCategories = [
  'News',
  'Sports',
  'Entertainment',
  'Movies',
  'Kids',
  'Music',
  'Documentary',
  'Lifestyle',
  'Comedy',
  'Drama',
  'Religion',
  'Business',
  'Weather',
  'Education',
  'Culture',
  'Travel',
  'Food',
  'Nature',
  'Gaming',
  'Events',
  'Local',
  'International',
];

/// Parsed destination used for bootstrap requests and template selection.
class DesktopPageTarget {
  const DesktopPageTarget({required this.pageSlug, this.query = const {}});

  static const DesktopPageTarget home = DesktopPageTarget(pageSlug: 'home');

  final String pageSlug;
  final Map<String, String> query;

  String? get region => query['region'];

  String get cacheKey {
    if (query.isEmpty) return pageSlug;
    final keys = query.keys.toList()..sort();
    return '$pageSlug?${keys.map((k) => '$k=${query[k]}').join('&')}';
  }

  DesktopPageTarget withRegion(String? region) {
    if (region == null || region.isEmpty) {
      return DesktopPageTarget(pageSlug: pageSlug);
    }
    return DesktopPageTarget(pageSlug: pageSlug, query: {'region': region});
  }

  /// Accepts Admin authored targets such as `/p/home`, `movies`,
  /// `/p/dramas?region=korean`, built-in `dramas-korean` and full URLs.
  factory DesktopPageTarget.parse(String raw) {
    var value = raw.trim();
    if (value.isEmpty) return home;
    final uri = Uri.tryParse(value);
    if (uri != null && uri.hasScheme && uri.host.isNotEmpty) {
      value = uri.path + (uri.hasQuery ? '?${uri.query}' : '');
    }
    var path = value;
    var queryString = '';
    final qIndex = value.indexOf('?');
    if (qIndex >= 0) {
      path = value.substring(0, qIndex);
      queryString = value.substring(qIndex + 1);
    }
    path = path.split('#').first;
    if (path.startsWith('/p/')) {
      path = path.substring(3);
    }
    path = path.replaceAll(RegExp(r'^/+'), '').replaceAll(RegExp(r'/+$'), '');
    if (path.startsWith('p/')) path = path.substring(2);
    if (path.isEmpty) path = 'home';

    final segments = path.split('/').where((s) => s.isNotEmpty).toList();
    var slug = segments.isEmpty ? 'home' : segments.first.toLowerCase();
    final query = <String, String>{};
    for (final pair in queryString.split('&')) {
      if (pair.isEmpty) continue;
      final eq = pair.indexOf('=');
      final key =
          Uri.decodeQueryComponent(eq < 0 ? pair : pair.substring(0, eq));
      final val =
          Uri.decodeQueryComponent(eq < 0 ? '' : pair.substring(eq + 1));
      if (key.isNotEmpty && val.isNotEmpty) query[key] = val;
    }
    if (slug == 'mix') slug = 'home';
    if (slug.startsWith('dramas-') && !query.containsKey('region')) {
      final region = slug.substring('dramas-'.length);
      slug = 'dramas';
      if (region.isNotEmpty) query['region'] = region;
    }
    return DesktopPageTarget(pageSlug: slug, query: query);
  }
}

DesktopPageKind desktopPageKindFor(String pageSlug) {
  switch (pageSlug) {
    case 'home':
    case 'mix':
      return DesktopPageKind.mix;
    case 'movies':
      return DesktopPageKind.movies;
    case 'tv-shows':
    case 'tv_shows':
    case 'tvshows':
    case 'tv-show':
    case 'tv':
    case 'series':
      return DesktopPageKind.tvShows;
    case 'videos':
      return DesktopPageKind.videos;
    case 'shorts':
      return DesktopPageKind.shorts;
    case 'live-tv':
    case 'live':
      return DesktopPageKind.liveTv;
    case 'genres':
    case 'genre':
      return DesktopPageKind.genres;
    case 'dramas':
    case 'drama':
      return DesktopPageKind.dramas;
    default:
      return DesktopPageKind.custom;
  }
}

String desktopPageDisplayName(DesktopPageTarget target) {
  switch (desktopPageKindFor(target.pageSlug)) {
    case DesktopPageKind.mix:
      return 'Mix';
    case DesktopPageKind.movies:
      return 'Movies';
    case DesktopPageKind.tvShows:
      return 'TV Shows';
    case DesktopPageKind.videos:
      return 'Videos';
    case DesktopPageKind.shorts:
      return 'Shorts';
    case DesktopPageKind.liveTv:
      return 'Live TV';
    case DesktopPageKind.genres:
      return 'Genres';
    case DesktopPageKind.dramas:
      final region = desktopDramaRegionByCode(target.region);
      return region == null
          ? 'Dramas'
          : '${region.label} Dramas (${region.countryCode})';
    case DesktopPageKind.custom:
      final words =
          target.pageSlug.replaceAll('-', ' ').replaceAll('_', ' ').trim();
      if (words.isEmpty) return 'TongdonTV';
      return words
          .split(RegExp(r'\s+'))
          .map((w) => w.isEmpty ? w : '${w[0].toUpperCase()}${w.substring(1)}')
          .join(' ');
  }
}

DramaRegion? desktopDramaRegionByCode(String? code) {
  if (code == null) return null;
  final normalized = code.toLowerCase();
  for (final region in desktopDramaRegions) {
    if (region.code == normalized ||
        region.countryCode.toLowerCase() == normalized) {
      return region;
    }
  }
  return null;
}

DramaRegion? desktopDramaRegionForLabel(String label) {
  final normalized = label.toLowerCase();
  for (final region in desktopDramaRegions) {
    if (region.chipLabel.toLowerCase() == normalized ||
        '${region.label} dramas'.toLowerCase() == normalized ||
        region.label.toLowerCase() == normalized) {
      return region;
    }
  }
  return null;
}

/// Built-in fallback navigation shown only when Admin has not published
/// desktop navigation items.
List<DesktopNavEntry> defaultDesktopNavigation() {
  const entries = [
    DesktopNavEntry(id: 'builtin-mix', label: 'Mix', targetPageSlug: 'home'),
    DesktopNavEntry(
        id: 'builtin-movies', label: 'Movies', targetPageSlug: 'movies'),
    DesktopNavEntry(
        id: 'builtin-tv-shows', label: 'TV Shows', targetPageSlug: 'tv-shows'),
    DesktopNavEntry(
        id: 'builtin-videos', label: 'Videos', targetPageSlug: 'videos'),
    DesktopNavEntry(
        id: 'builtin-shorts', label: 'Shorts', targetPageSlug: 'shorts'),
    DesktopNavEntry(
        id: 'builtin-live-tv', label: 'Live TV', targetPageSlug: 'live-tv'),
    DesktopNavEntry(
        id: 'builtin-genres', label: 'Genres', targetPageSlug: 'genres'),
  ];
  final dramaChildren = [
    for (final region in desktopDramaRegions)
      DesktopNavEntry(
        id: 'builtin-dramas-${region.code}',
        label: '${region.label} (${region.countryCode})',
        targetPageSlug: 'dramas?region=${region.code}',
      ),
  ];
  return [
    ...entries,
    DesktopNavEntry(
      id: 'builtin-dramas',
      label: 'Dramas',
      targetPageSlug: 'dramas',
      children: dramaChildren,
    ),
  ];
}

/// Filters authored navigation for the Desktop platform (`desktop` or `all`),
/// keeps active entries, sorts siblings by `sortOrder`, and falls back to the
/// built-in Desktop navigation when nothing is published.
List<DesktopNavEntry> buildDesktopNavigation(
  ExperienceNavigationDto? navigation, {
  List<DesktopNavEntry>? fallback,
}) {
  List<DesktopNavEntry> convert(List<ExperienceNavItemDto> items) {
    final sorted = [...items]
      ..sort((a, b) => a.sortOrder.compareTo(b.sortOrder));
    final result = <DesktopNavEntry>[];
    for (final item in sorted) {
      if (!item.isActive) continue;
      final platforms = item.platforms;
      final desktopAllowed =
          platforms.contains('desktop') || platforms.contains('all');
      if (!desktopAllowed) continue;
      result.add(
        DesktopNavEntry(
          id: item.id,
          label: item.label,
          targetPageSlug: item.targetPageSlug,
          icon: item.icon,
          children: convert(item.children),
        ),
      );
    }
    return result;
  }

  final authored = convert(navigation?.items ?? const []);
  if (authored.isNotEmpty) return authored;
  return fallback ?? defaultDesktopNavigation();
}

/// Whether an Admin Widget Studio page is **linked** to Desktop: bootstrap
/// returned a published config for this slug/platform (exact `desktop`
/// preferred over `all` by the backend resolver). A linked page is
/// authoritative even when it has zero widgets — publishing blank in Admin
/// starts the link immediately (CR-046). Draft/missing pages are unlinked and
/// keep the native template fallback. Older payloads without an id fall back
/// to the published status.
bool desktopPageIsLinked(ExperienceBootstrapDto? bootstrap) {
  if (bootstrap == null) return false;
  final page = bootstrap.page;
  if (page.id != null && page.id!.isNotEmpty) return true;
  return page.status == 'published';
}

/// Whether the header shows Admin logo text beside the round logo mark.
/// Admin's `rectangle` logoShape is the wide wordmark variant; `square` is the
/// compact mark-only variant. Without Admin header data Desktop shows its
/// default wordmark.
bool desktopLogoShowsText(ExperienceHeaderConfigDto? header) {
  if (header == null) return true;
  return header.logoShape != 'square';
}

/// Header actions fall back to the standard Desktop actions when Admin has not
/// supplied any enabled action.
List<ExperienceHeaderActionDto> desktopHeaderActions(
    ExperienceHeaderConfigDto? header) {
  final actions = (header?.actions ?? const <ExperienceHeaderActionDto>[])
      .where((action) => action.enabled)
      .toList()
    ..sort((a, b) => (a.sortOrder ?? 0).compareTo(b.sortOrder ?? 0));
  if (actions.isNotEmpty) return actions;
  return const [
    ExperienceHeaderActionDto(
        id: 'act-search',
        kind: 'search',
        label: 'Search',
        enabled: true,
        href: '/search',
        sortOrder: 0),
    ExperienceHeaderActionDto(
        id: 'act-library',
        kind: 'library',
        label: 'Library',
        enabled: true,
        href: '/browse',
        sortOrder: 1),
    ExperienceHeaderActionDto(
        id: 'act-playlist',
        kind: 'playlist',
        label: 'Playlist',
        enabled: true,
        href: '/profiles',
        sortOrder: 2),
    ExperienceHeaderActionDto(
        id: 'act-account',
        kind: 'account',
        label: 'Account',
        enabled: true,
        href: '/account',
        sortOrder: 3),
  ];
}

Color desktopAccentColor(ExperienceAppearanceDto? appearance) {
  final raw = appearance?.theme.accentColor.trim();
  if (raw == null || raw.isEmpty) return TongdonDesignTokens.accent;
  var hex = raw.replaceAll('#', '');
  if (hex.length == 3) {
    hex = hex.split('').map((c) => '$c$c').join();
  }
  if (hex.length == 6) hex = 'FF$hex';
  if (hex.length != 8) return TongdonDesignTokens.accent;
  final value = int.tryParse(hex, radix: 16);
  return value == null ? TongdonDesignTokens.accent : Color(value);
}

/// Converts legacy `rails` payloads into modern collection rail sections.
List<ExperienceSectionDto> desktopSectionsFromRails(
    List<CollectionRailDto> rails) {
  return [
    for (final rail in rails)
      ExperienceSectionDto(
        id: rail.id,
        type: 'collection_rail',
        title: rail.title,
        items: rail.items,
      ),
  ];
}

String _humanize(String slug) {
  final words = slug.replaceAll('-', ' ').replaceAll('_', ' ').trim();
  if (words.isEmpty) return 'TongdonTV';
  return words
      .split(RegExp(r'\s+'))
      .map((w) => w.isEmpty ? w : '${w[0].toUpperCase()}${w.substring(1)}')
      .join(' ');
}

List<TitleSummaryDto> _limit(List<TitleSummaryDto> items, int max) =>
    items.take(max).toList();

bool _isMovie(TitleSummaryDto t) => t.type.toLowerCase() == 'movie';
bool _isSeries(TitleSummaryDto t) {
  final type = t.type.toLowerCase();
  return type == 'series' || type == 'show';
}

bool _isSeriesChild(TitleSummaryDto t) {
  final type = t.type.toLowerCase();
  return type == 'season' || type == 'episode';
}

bool _isTopLevel(TitleSummaryDto t) =>
    !_isSeriesChild(t) && t.type.toLowerCase() != 'season';

bool _isShort(TitleSummaryDto t) {
  final type = t.type.toLowerCase();
  return type == 'short' || type == 'clip';
}

bool _isVideo(TitleSummaryDto t) {
  final type = t.type.toLowerCase();
  return type == 'video' ||
      type == 'trailer' ||
      type == 'audio' ||
      type == 'music';
}

/// Native Desktop template layout for a page that has no published desktop
/// Admin layout. Content comes from Admin-published catalog/continue-watching
/// data; only the layout and fallback classification labels are client-owned.
List<ExperienceSectionDto> buildDesktopFallbackSections({
  required DesktopPageTarget target,
  required List<TitleSummaryDto> catalog,
  List<ContinueWatchingItemDto> continueWatching = const [],
  String? selectedGenre,
}) {
  final kind = desktopPageKindFor(target.pageSlug);
  final movies = catalog.where(_isMovie).toList();
  final series = catalog.where(_isSeries).toList();
  final seriesChildren = catalog.where(_isSeriesChild).toList();
  final shorts = catalog.where(_isShort).toList();
  final videos = catalog.where(_isVideo).toList();
  final topLevel = catalog.where(_isTopLevel).toList();
  final browseCatalog = topLevel.isNotEmpty ? topLevel : catalog;
  final title = desktopPageDisplayName(target);

  final mixSections = <ExperienceSectionDto>[
    ExperienceSectionDto(
      id: 'fallback-mix-hero',
      type: 'main_banner',
      title: 'Mix',
      headline: 'Mix',
      subheadline: 'Top picks across movies, series, live TV and shorts.',
      ctaLabel: 'Explore Movies',
      ctaHref: '/p/movies',
      items: catalog.isEmpty ? const [] : [catalog.first],
    ),
    const ExperienceSectionDto(
      id: 'fallback-continue',
      type: 'continue_watching',
      title: 'Continue Watching',
      autoForSignedIn: true,
      maxItems: 12,
      items: [],
    ),
    ExperienceSectionDto(
      id: 'fallback-top-ten',
      type: 'top_ten_slider',
      title: 'Top 10 Movies',
      cardStyle: 'top_10_ranked',
      showRankNumbers: true,
      maxItems: 10,
      items: _limit(movies.isNotEmpty ? movies : catalog, 10),
    ),
    ExperienceSectionDto(
      id: 'fallback-upcoming',
      type: 'collection_rail',
      title: 'Upcoming',
      cardStyle: 'portrait',
      maxItems: 12,
      items: _limit(browseCatalog, 12),
    ),
    ExperienceSectionDto(
      id: 'fallback-trending-mix',
      type: 'collection_rail',
      title: 'Trending Now',
      cardStyle: 'portrait',
      maxItems: 12,
      items: _limit(browseCatalog.reversed.toList(), 12),
    ),
    const ExperienceSectionDto(
      id: 'fallback-mix-categories',
      type: 'genre_tag_widget',
      title: 'Browse by Genre',
      genres: [
        'Action',
        'Comedy',
        'Drama',
        'Sci-Fi',
        'Thriller',
        'Documentary'
      ],
      items: [],
    ),
  ];

  switch (kind) {
    case DesktopPageKind.mix:
      return mixSections;
    case DesktopPageKind.movies:
      return [
        ExperienceSectionDto(
          id: 'fallback-movies-hero',
          type: 'main_banner',
          title: 'Movies',
          headline: 'Movies',
          subheadline: 'Blockbusters, festival favourites and new releases.',
          ctaLabel: 'Top 10 Movies',
          ctaHref: '/p/movies',
          items: movies.isEmpty ? const [] : [movies.first],
        ),
        ExperienceSectionDto(
          id: 'fallback-movies-top-ten',
          type: 'top_ten_slider',
          title: 'Top 10 Movies',
          cardStyle: 'top_10_ranked',
          showRankNumbers: true,
          maxItems: 10,
          items: _limit(movies.isNotEmpty ? movies : catalog, 10),
        ),
        ExperienceSectionDto(
          id: 'fallback-movies-upcoming',
          type: 'collection_rail',
          title: 'Upcoming',
          cardStyle: 'portrait',
          maxItems: 12,
          items: _limit(catalog, 12),
        ),
        ExperienceSectionDto(
          id: 'fallback-movies-action',
          type: 'collection_rail',
          title: 'Action & Adventure',
          cardStyle: 'portrait',
          maxItems: 12,
          items: _limit(movies.reversed.toList(), 12),
        ),
        ExperienceSectionDto(
          id: 'fallback-movies-all',
          type: 'collection_grid',
          title: 'All Movies',
          cardStyle: 'portrait',
          items: movies.isNotEmpty ? movies : catalog,
        ),
        const ExperienceSectionDto(
          id: 'fallback-movies-genres',
          type: 'genre_tag_widget',
          title: 'Movie Genres',
          genres: [
            'Action',
            'Adventure',
            'Comedy',
            'Drama',
            'Horror',
            'Sci-Fi',
            'Thriller',
            'Romance'
          ],
          items: [],
        ),
      ];
    case DesktopPageKind.tvShows:
      return [
        ExperienceSectionDto(
          id: 'fallback-tv-hero',
          type: 'main_banner',
          title: 'TV Shows',
          headline: 'TV Shows',
          subheadline: 'Binge-worthy series, seasons and episodes.',
          ctaLabel: 'Series Hub',
          ctaHref: '/p/tv-shows',
          items: series.isEmpty ? const [] : [series.first],
        ),
        ExperienceSectionDto(
          id: 'fallback-tv-trending',
          type: 'vertical_thumbnail_banner',
          title: 'Trending Series',
          cardStyle: 'portrait',
          maxItems: 12,
          items: _limit(series.isNotEmpty ? series : catalog, 12),
        ),
        ExperienceSectionDto(
          id: 'fallback-tv-tabs',
          type: 'tvshow_tab',
          title: 'Series Hub',
          maxItems: 8,
          items: _limit(series.isNotEmpty ? series : catalog, 8),
        ),
        ExperienceSectionDto(
          id: 'fallback-tv-seasons',
          type: 'tvshow_season',
          title: 'Seasons & Episodes',
          maxItems: 12,
          items:
              _limit(seriesChildren.isNotEmpty ? seriesChildren : series, 12),
        ),
        ExperienceSectionDto(
          id: 'fallback-tv-binge',
          type: 'collection_rail',
          title: 'Binge-Worthy Shows',
          cardStyle: 'portrait',
          maxItems: 12,
          items: _limit(
              series.isNotEmpty
                  ? series.reversed.toList()
                  : browseCatalog.reversed.toList(),
              12),
        ),
      ];
    case DesktopPageKind.videos:
      return [
        const ExperienceSectionDto(
          id: 'fallback-videos-banner',
          type: 'simple_banner',
          title: 'Videos',
          headline: 'Videos',
          subheadline:
              'Trailers, highlights, music videos and behind-the-scenes clips.',
          ctaLabel: 'Watch Shorts',
          ctaHref: '/p/shorts',
          items: [],
        ),
        ExperienceSectionDto(
          id: 'fallback-videos-latest',
          type: 'collection_grid',
          title: 'Latest Videos',
          cardStyle: 'landscape_16_9',
          items: videos.isNotEmpty ? videos : catalog,
        ),
        ExperienceSectionDto(
          id: 'fallback-videos-popular',
          type: 'collection_rail',
          title: 'Popular Videos',
          cardStyle: 'landscape_16_9',
          maxItems: 12,
          items: _limit(catalog.reversed.toList(), 12),
        ),
      ];
    case DesktopPageKind.shorts:
      return [
        const ExperienceSectionDto(
          id: 'fallback-shorts-banner',
          type: 'simple_banner',
          title: 'Shorts',
          headline: 'Shorts',
          subheadline: 'Quick vertical picks you can finish in a minute.',
          items: [],
        ),
        ExperienceSectionDto(
          id: 'fallback-shorts-spotlight',
          type: 'vertical_thumbnail_banner',
          title: 'Shorts Spotlight',
          cardStyle: 'portrait',
          maxItems: 12,
          items: _limit(shorts.isNotEmpty ? shorts : catalog, 12),
        ),
        ExperienceSectionDto(
          id: 'fallback-shorts-trending',
          type: 'collection_rail',
          title: 'Trending Shorts',
          cardStyle: 'portrait',
          maxItems: 12,
          items: _limit(
              shorts.isNotEmpty ? shorts : catalog.reversed.toList(), 12),
        ),
        ExperienceSectionDto(
          id: 'fallback-shorts-all',
          type: 'collection_grid',
          title: 'All Shorts',
          cardStyle: 'portrait',
          items: shorts.isNotEmpty ? shorts : catalog,
        ),
      ];
    case DesktopPageKind.liveTv:
      return [
        ExperienceSectionDto(
          id: 'fallback-live-hero',
          type: 'main_banner',
          title: 'Live TV',
          headline: 'Live TV',
          subheadline:
              'Live channels, scheduled premieres and broadcast cards.',
          ctaLabel: 'Browse Channels',
          ctaHref: '/p/live-tv',
          items: catalog.isEmpty ? const [] : [catalog.first],
        ),
        ExperienceSectionDto(
          id: 'fallback-live-now',
          type: 'collection_rail',
          title: 'Live Now',
          cardStyle: 'landscape_16_9',
          maxItems: 12,
          items: _limit(catalog, 12),
        ),
        const ExperienceSectionDto(
          id: 'fallback-live-categories',
          type: 'genre_tag_widget',
          title: 'Live TV Categories',
          genres: desktopLiveTvCategories,
          items: [],
        ),
        ExperienceSectionDto(
          id: 'fallback-live-upcoming',
          type: 'collection_rail',
          title: 'Upcoming on Live TV',
          cardStyle: 'landscape_16_9',
          maxItems: 12,
          items: _limit(catalog.reversed.toList(), 12),
        ),
      ];
    case DesktopPageKind.genres:
      return [
        const ExperienceSectionDto(
          id: 'fallback-genres-banner',
          type: 'simple_banner',
          title: 'Genres',
          headline: 'Browse by Genre',
          subheadline:
              'Explore movies and series by conventional genre. Regional dramas are grouped separately under Dramas.',
          items: [],
        ),
        const ExperienceSectionDto(
          id: 'fallback-genres-tags',
          type: 'genre_tag_widget',
          title: 'Genres',
          genres: desktopGenres,
          items: [],
        ),
        ExperienceSectionDto(
          id: 'fallback-genres-grid',
          type: 'collection_grid',
          title: selectedGenre == null
              ? 'Explore Titles'
              : 'Selected Genre: $selectedGenre',
          cardStyle: 'portrait',
          items: browseCatalog,
        ),
      ];
    case DesktopPageKind.dramas:
      final region = desktopDramaRegionByCode(target.region);
      final regionChips = [for (final r in desktopDramaRegions) r.chipLabel];
      return [
        ExperienceSectionDto(
          id: 'fallback-dramas-banner',
          type: 'main_banner',
          title: title,
          headline: title,
          subheadline:
              'Regional drama collections, classified separately from conventional genres.',
          items: catalog.isEmpty ? const [] : [catalog.first],
        ),
        ExperienceSectionDto(
          id: 'fallback-dramas-regions',
          type: 'genre_tag_widget',
          title: 'Drama Regions',
          genres: regionChips,
          items: [],
        ),
        ExperienceSectionDto(
          id: 'fallback-dramas-popular',
          type: 'collection_rail',
          title: region == null ? 'Popular Dramas' : '${region.label} Dramas',
          cardStyle: 'portrait',
          maxItems: 12,
          items: _limit(browseCatalog, 12),
        ),
        ExperienceSectionDto(
          id: 'fallback-dramas-grid',
          type: 'collection_grid',
          title: region == null
              ? 'All Dramas'
              : '${region.label} Drama Collection',
          cardStyle: 'portrait',
          items: browseCatalog,
        ),
      ];
    case DesktopPageKind.custom:
      final name = _humanize(target.pageSlug);
      return [
        ExperienceSectionDto(
          id: 'fallback-custom-banner',
          type: 'simple_banner',
          title: name,
          headline: name,
          subheadline:
              'No desktop layout is published for this page yet. Showing the default catalog view.',
          items: const [],
        ),
        ExperienceSectionDto(
          id: 'fallback-custom-rail',
          type: 'collection_rail',
          title: 'Trending Now',
          cardStyle: 'portrait',
          maxItems: 12,
          items: _limit(catalog, 12),
        ),
        ExperienceSectionDto(
          id: 'fallback-custom-grid',
          type: 'collection_grid',
          title: 'Catalog',
          cardStyle: 'portrait',
          items: catalog,
        ),
      ];
  }
}
