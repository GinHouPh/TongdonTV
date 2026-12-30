import 'dart:async';

import 'package:dio/dio.dart';
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

import 'desktop_chrome.dart';
import 'desktop_mock_artwork.dart';
import 'desktop_smooth_scroll.dart';

/// One media entry in the sign-in trailer carousel.
///
/// The frozen [TitleSummaryDto] only carries summary fields, so the Desktop
/// login loader reads the additional public catalog/experience fields
/// (tags, genres, publish date and artwork URLs) defensively and degrades to
/// built-in sample artwork whenever a field or the request is unavailable.
class DesktopLoginMedia {
  const DesktopLoginMedia({
    required this.title,
    this.tags = const [],
    this.matchedTags = const [],
    this.publishAt,
    this.backdropUrl,
    this.posterUrl,
    this.featured = false,
  });

  final TitleSummaryDto title;

  /// Genre/tag labels attached to the title in the catalog payload.
  final List<String> tags;

  /// Admin App Experience tags/categories this title was matched against.
  final List<String> matchedTags;
  final DateTime? publishAt;
  final String? backdropUrl;
  final String? posterUrl;

  /// True when an authored App Experience section pins this title.
  final bool featured;

  /// Maximum number of cards rendered by the sign-in carousel.
  static const int maxItems = 12;

  /// Labels shown for the title, preferring the matched tags/categories.
  List<String> get displayTags => matchedTags.isNotEmpty ? matchedTags : tags;

  /// Wide artwork: real API backdrop, then poster, then bundled sample.
  String? get _remoteArtwork {
    final backdrop = backdropUrl?.trim();
    if (backdrop != null && backdrop.isNotEmpty) return backdrop;
    final poster = posterUrl?.trim();
    if (poster != null && poster.isNotEmpty) return poster;
    return null;
  }
}

/// Media types excluded from the sign-in trailer carousel: seasons, episodes,
/// audio tracks and live channels are not movie/trailer cards.
const _excludedTypes = {'season', 'episode', 'audio', 'live_tv'};

const _slideDuration = Duration(seconds: 7);
const _tickInterval = Duration(milliseconds: 250);

/// Supplies the auto-loaded media list shown on the sign-in trailer stage.
abstract interface class DesktopLoginMediaSource {
  Future<List<DesktopLoginMedia>> fetchLoginMedia();
}

/// Static source used by tests and offline fallbacks.
class StaticDesktopLoginMediaSource implements DesktopLoginMediaSource {
  const StaticDesktopLoginMediaSource([this.media = const []]);

  final List<DesktopLoginMedia> media;

  @override
  Future<List<DesktopLoginMedia>> fetchLoginMedia() async => media;
}

/// Default login media loader.
///
/// On every app run it combines the public catalog with the published desktop
/// App Experience bootstrap so newly added Admin tags/categories and featured
/// titles automatically flow into the sign-in carousel:
/// 1. Active tags/categories come from authored section `tags` and `genres`.
/// 2. Titles matching those tags/categories rank first, then titles pinned in
///    sections (`titleIds` / section `items`), then the remaining catalog
///    ordered newest-published first.
/// 3. Trailer titles fold into their parent title so the parent card carries
///    the trailer; orphan trailers stay as their own cards.
/// Failures degrade to an empty list so the login screen keeps its default
/// backdrop.
class DesktopHttpLoginMediaSource implements DesktopLoginMediaSource {
  DesktopHttpLoginMediaSource({Dio? dio, String? baseUrl})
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
  Future<List<DesktopLoginMedia>> fetchLoginMedia() async {
    final results = await Future.wait<dynamic>([
      _fetchCatalog(),
      _fetchBootstrap(),
    ]);
    final catalog = results[0] as List<Map<String, dynamic>>;
    final bootstrapPage = results[1] as Map<String, dynamic>?;
    return buildLoginMedia(catalog: catalog, bootstrapPage: bootstrapPage);
  }

  Future<List<Map<String, dynamic>>> _fetchCatalog() async {
    try {
      final res = await _dio.get<dynamic>(
        '/api/v1/catalog/titles',
        queryParameters: {'page': 1, 'limit': 50},
      );
      final body = res.data;
      if (body is! Map<String, dynamic>) return const [];
      final list = body['data'];
      if (list is! List<dynamic>) return const [];
      final items = <Map<String, dynamic>>[
        for (final item in list)
          if (item is Map<String, dynamic>) item,
      ];
      return await _hydrateCatalogArtwork(items);
    } catch (_) {
      return const [];
    }
  }

  /// The public catalog list omits metadata artwork fields; hydrate titles
  /// without artwork from the public detail endpoint so the sign-in stage
  /// shows the real Admin-console posters/backdrops. Best-effort: any title
  /// that fails to hydrate keeps its summary payload.
  Future<List<Map<String, dynamic>>> _hydrateCatalogArtwork(
    List<Map<String, dynamic>> items,
  ) async {
    final missing = [
      for (final item in items)
        if (_parseArtwork(item, preferBackdrop: true) == null &&
            _parseArtwork(item, preferBackdrop: false) == null)
          item,
    ];
    if (missing.isEmpty) return items;

    final hydrated = <String, Map<String, dynamic>>{};
    const batchSize = 6;
    for (var i = 0; i < missing.length; i += batchSize) {
      final end =
          i + batchSize > missing.length ? missing.length : i + batchSize;
      final batch = missing.sublist(i, end);
      final results = await Future.wait(batch.map((item) async {
        final slug = _cleanString(item['slug']);
        if (slug == null) {
          return const MapEntry<String, Map<String, dynamic>>('', {});
        }
        try {
          final res = await _dio.get<dynamic>(
            '/api/v1/catalog/titles/${Uri.encodeComponent(slug)}',
          );
          final body = res.data;
          if (body is! Map<String, dynamic>) {
            return MapEntry<String, Map<String, dynamic>>(slug, const {});
          }
          final data = body['data'];
          if (data is! Map<String, dynamic>) {
            return MapEntry<String, Map<String, dynamic>>(slug, const {});
          }
          return MapEntry<String, Map<String, dynamic>>(slug, data);
        } catch (_) {
          return MapEntry<String, Map<String, dynamic>>(slug, const {});
        }
      }));
      for (final entry in results) {
        if (entry.key.isNotEmpty && entry.value.isNotEmpty) {
          hydrated[entry.key] = entry.value;
        }
      }
    }
    if (hydrated.isEmpty) return items;
    return [
      for (final item in items)
        _mergeCatalogArtwork(item, hydrated[_cleanString(item['slug'])]),
    ];
  }

  static Map<String, dynamic> _mergeCatalogArtwork(
    Map<String, dynamic> summary,
    Map<String, dynamic>? detail,
  ) {
    if (detail == null) return summary;
    final merged = Map<String, dynamic>.from(summary);
    final summaryMeta = summary['metadata'];
    final detailMeta = detail['metadata'];
    final meta = <String, dynamic>{
      if (summaryMeta is Map<String, dynamic>) ...summaryMeta,
    };
    if (detailMeta is Map<String, dynamic>) {
      for (final entry in detailMeta.entries) {
        if (entry.value != null) meta[entry.key] = entry.value;
      }
    }
    if (meta.isNotEmpty) merged['metadata'] = meta;
    for (final key in const [
      'artworkUrl',
      'posterUrl',
      'backdropUrl',
      'thumbnailUrl',
      'genres',
      'publishAt',
      'parentTitleId',
    ]) {
      final current = merged[key];
      final missingValue =
          current == null || (current is String && current.trim().isEmpty);
      if (missingValue && detail[key] != null) {
        merged[key] = detail[key];
      }
    }
    return merged;
  }

  Future<Map<String, dynamic>?> _fetchBootstrap() async {
    try {
      final res = await _dio.get<dynamic>(
        '/api/v1/experience/bootstrap',
        queryParameters: {'platform': 'desktop', 'pageSlug': 'home'},
      );
      final body = res.data;
      if (body is! Map<String, dynamic>) return null;
      final page = body['page'];
      return page is Map<String, dynamic> ? page : null;
    } catch (_) {
      return null;
    }
  }
}

/// Authored tag/category and featured-title data parsed from the bootstrap.
class _BootstrapMedia {
  const _BootstrapMedia({
    required this.activeTags,
    required this.featuredIds,
    required this.items,
  });

  final List<String> activeTags;
  final List<String> featuredIds;
  final List<Map<String, dynamic>> items;

  factory _BootstrapMedia.fromPage(Map<String, dynamic> page) {
    final activeTags = <String>[];
    final featuredIds = <String>[];
    final items = <Map<String, dynamic>>[];
    void addTags(dynamic raw) {
      if (raw is! List<dynamic>) return;
      for (final entry in raw) {
        final tag = _cleanString(entry);
        if (tag == null) continue;
        if (!activeTags.any((t) => t.toLowerCase() == tag.toLowerCase())) {
          activeTags.add(tag);
        }
      }
    }

    void addSection(dynamic raw) {
      if (raw is! Map<String, dynamic>) return;
      addTags(raw['tags']);
      addTags(raw['genres']);
      final ids = raw['titleIds'];
      if (ids is List<dynamic>) {
        for (final id in ids) {
          final value = _cleanString(id);
          if (value != null && !featuredIds.contains(value)) {
            featuredIds.add(value);
          }
        }
      }
      final sectionItems = raw['items'];
      if (sectionItems is List<dynamic>) {
        for (final item in sectionItems) {
          if (item is Map<String, dynamic>) items.add(item);
        }
      }
    }

    final sections = page['sections'];
    if (sections is List<dynamic>) {
      for (final section in sections) {
        addSection(section);
      }
    }
    final rails = page['rails'];
    if (rails is List<dynamic>) {
      for (final rail in rails) {
        addSection(rail);
      }
    }
    return _BootstrapMedia(
      activeTags: activeTags,
      featuredIds: featuredIds,
      items: items,
    );
  }
}

/// Merges the catalog and bootstrap payloads into the ranked carousel list.
List<DesktopLoginMedia> buildLoginMedia({
  required List<Map<String, dynamic>> catalog,
  Map<String, dynamic>? bootstrapPage,
}) {
  final bootstrapData =
      bootstrapPage == null ? null : _BootstrapMedia.fromPage(bootstrapPage);
  final entries = <String, _LoginMediaEntry>{};
  var order = 0;

  void upsert(Map<String, dynamic> raw) {
    final title = _parseTitleSummary(raw);
    if (title == null) return;
    final existing = entries[title.id];
    if (existing == null) {
      entries[title.id] = _LoginMediaEntry(
        index: order++,
        title: title,
        tags: _stringList(raw['genres']) + _stringList(raw['tags']),
        publishAt: _parseDate(raw['publishAt'] ?? raw['publishedAt']),
        backdropUrl: _parseArtwork(raw, preferBackdrop: true),
        posterUrl: _parseArtwork(raw, preferBackdrop: false),
        parentTitleId: _cleanString(raw['parentTitleId']),
      );
      return;
    }
    existing.merge(
      tags: _stringList(raw['genres']) + _stringList(raw['tags']),
      publishAt: _parseDate(raw['publishAt'] ?? raw['publishedAt']),
      backdropUrl: _parseArtwork(raw, preferBackdrop: true),
      posterUrl: _parseArtwork(raw, preferBackdrop: false),
    );
  }

  for (final item in catalog) {
    upsert(item);
  }
  if (bootstrapData != null) {
    for (final item in bootstrapData.items) {
      upsert(item);
    }
  }

  final featuredOrder = <String, int>{};
  if (bootstrapData != null) {
    for (var i = 0; i < bootstrapData.featuredIds.length; i++) {
      featuredOrder.putIfAbsent(bootstrapData.featuredIds[i], () => i);
    }
  }
  final activeTags = bootstrapData?.activeTags ?? const <String>[];
  final activeLower = [
    for (final tag in activeTags) tag.toLowerCase(),
  ];

  final candidates = <_RankedLoginMedia>[];
  for (final entry in entries.values) {
    final type = entry.title.type.toLowerCase();
    if (_excludedTypes.contains(type)) continue;
    // Trailers attached to a parent title fold into the parent card; orphan
    // trailers stay as their own cards.
    if (type == 'trailer') {
      final parentId = entry.parentTitleId;
      if (parentId != null && entries.containsKey(parentId)) continue;
    }
    final matched = <String>[];
    for (var i = 0; i < activeTags.length; i++) {
      final tag = activeLower[i];
      final has = entry.tags.any((t) => t.toLowerCase() == tag);
      if (has) matched.add(activeTags[i]);
    }
    final isFeatured = featuredOrder.containsKey(entry.title.id);
    final featuredRank = featuredOrder[entry.title.id] ?? 1 << 30;
    final firstMatchIndex = matched.isEmpty
        ? 1 << 30
        : activeLower.indexOf(matched.first.toLowerCase());
    candidates.add(
      _RankedLoginMedia(
        entry: entry,
        matchedTags: matched,
        featured: isFeatured,
        group: matched.isNotEmpty ? 0 : (isFeatured ? 1 : 2),
        tagRank: firstMatchIndex,
        featuredRank: featuredRank,
      ),
    );
  }

  candidates.sort((a, b) {
    if (a.group != b.group) return a.group.compareTo(b.group);
    if (a.group == 0 && a.tagRank != b.tagRank) {
      return a.tagRank.compareTo(b.tagRank);
    }
    if (a.group == 1 && a.featuredRank != b.featuredRank) {
      return a.featuredRank.compareTo(b.featuredRank);
    }
    if (a.group == 2) {
      final aDate = a.entry.publishAt;
      final bDate = b.entry.publishAt;
      if (aDate != null && bDate != null && aDate != bDate) {
        return bDate.compareTo(aDate);
      }
      if (aDate != null && bDate == null) return -1;
      if (aDate == null && bDate != null) return 1;
    }
    return a.entry.index.compareTo(b.entry.index);
  });

  final result = <DesktopLoginMedia>[];
  for (final candidate in candidates.take(DesktopLoginMedia.maxItems)) {
    final entry = candidate.entry;
    result.add(
      DesktopLoginMedia(
        title: entry.title,
        tags: List.unmodifiable(entry.tags.toSet()),
        matchedTags: List.unmodifiable(candidate.matchedTags),
        publishAt: entry.publishAt,
        backdropUrl: entry.backdropUrl,
        posterUrl: entry.posterUrl,
        featured: candidate.featured,
      ),
    );
  }
  return List.unmodifiable(result);
}

class _LoginMediaEntry {
  _LoginMediaEntry({
    required this.index,
    required this.title,
    required this.tags,
    required this.publishAt,
    required this.backdropUrl,
    required this.posterUrl,
    required this.parentTitleId,
  });

  final int index;
  final TitleSummaryDto title;
  final List<String> tags;
  DateTime? publishAt;
  String? backdropUrl;
  String? posterUrl;
  final String? parentTitleId;

  void merge({
    required List<String> tags,
    required DateTime? publishAt,
    required String? backdropUrl,
    required String? posterUrl,
  }) {
    for (final tag in tags) {
      if (!this.tags.any((t) => t.toLowerCase() == tag.toLowerCase())) {
        this.tags.add(tag);
      }
    }
    this.publishAt ??= publishAt;
    this.backdropUrl ??= backdropUrl;
    this.posterUrl ??= posterUrl;
  }
}

class _RankedLoginMedia {
  const _RankedLoginMedia({
    required this.entry,
    required this.matchedTags,
    required this.featured,
    required this.group,
    required this.tagRank,
    required this.featuredRank,
  });

  final _LoginMediaEntry entry;
  final List<String> matchedTags;
  final bool featured;
  final int group;
  final int tagRank;
  final int featuredRank;
}

TitleSummaryDto? _parseTitleSummary(Map<String, dynamic> raw) {
  final id = _cleanString(raw['id']);
  final slug = _cleanString(raw['slug']);
  final title = _cleanString(raw['title']);
  final type = _cleanString(raw['type']) ?? 'movie';
  if (id == null || slug == null || title == null) return null;
  return TitleSummaryDto(
    id: id,
    slug: slug,
    type: type,
    title: title,
    maturityRating: _cleanString(raw['maturityRating']) ?? 'NR',
    synopsis: _cleanString(raw['synopsis']),
  );
}

String? _parseArtwork(Map<String, dynamic> raw,
    {required bool preferBackdrop}) {
  final metadata = raw['metadata'];
  final meta = metadata is Map<String, dynamic> ? metadata : null;
  final candidates = preferBackdrop
      ? [
          raw['artworkUrl'],
          raw['backdropUrl'],
          meta?['backdropUrl'],
          meta?['posterUrl'],
          raw['posterUrl']
        ]
      : [
          raw['posterUrl'],
          meta?['posterUrl'],
          raw['artworkUrl'],
          raw['backdropUrl'],
          meta?['backdropUrl']
        ];
  for (final candidate in candidates) {
    if (candidate is String) {
      final trimmed = candidate.trim();
      if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
        return trimmed;
      }
    }
  }
  return null;
}

DateTime? _parseDate(dynamic raw) {
  if (raw is! String) return null;
  return DateTime.tryParse(raw.trim());
}

String? _cleanString(dynamic raw) {
  if (raw is! String) return null;
  final trimmed = raw.trim();
  return trimmed.isEmpty ? null : trimmed;
}

List<String> _stringList(dynamic raw) {
  if (raw is! List<dynamic>) return [];
  return [
    for (final entry in raw)
      if (_cleanString(entry) != null) _cleanString(entry)!,
  ];
}

final desktopLoginMediaSourceProvider =
    Provider<DesktopLoginMediaSource>((ref) {
  return DesktopHttpLoginMediaSource();
});

enum _LoginPaneMode { signIn, register }

/// Full-window sign-in screen: a cinematic trailer stage plays the selected
/// title's backdrop, a carousel of movie cards runs along the top (the
/// selected card restarts its trailer immediately; otherwise titles advance
/// one by one every [_slideDuration]), and a simple transparent sign-in pane
/// sits on the right like the movie detail panel.
class DesktopLoginView extends StatefulWidget {
  const DesktopLoginView({
    super.key,
    required this.media,
    required this.emailController,
    required this.passwordController,
    required this.busy,
    required this.errorMessage,
    this.displayNameController,
    this.registerBusy = false,
    this.registerErrorMessage,
    this.onRegister,
    required this.maximized,
    required this.onLogin,
    required this.onMinimize,
    required this.onToggleMaximize,
    required this.onClose,
    required this.onDragStart,
  });

  final List<DesktopLoginMedia> media;
  final TextEditingController emailController;
  final TextEditingController passwordController;
  final TextEditingController? displayNameController;
  final bool busy;
  final bool registerBusy;
  final String? errorMessage;
  final String? registerErrorMessage;
  final bool maximized;
  final VoidCallback? onRegister;
  final VoidCallback onLogin;
  final VoidCallback onMinimize;
  final VoidCallback onToggleMaximize;
  final VoidCallback onClose;
  final VoidCallback onDragStart;

  /// Trailer length represented by the stage progress bar.
  static const Duration trailerDuration = _slideDuration;

  @override
  State<DesktopLoginView> createState() => _DesktopLoginViewState();
}

class _DesktopLoginViewState extends State<DesktopLoginView> {
  static const double _cardWidth = 168;
  static const double _cardHeight = 94;
  static const double _cardGap = 14;
  static const double _cardPitch = _cardWidth + _cardGap;
  static const double _carouselHeight = _cardHeight + 6 + 18 + 4 + 3;

  final ScrollController _carouselController = ScrollController();
  TextEditingController? _ownedDisplayNameController;
  Timer? _ticker;
  int _selectedIndex = 0;
  _LoginPaneMode _mode = _LoginPaneMode.signIn;
  Duration _elapsed = Duration.zero;

  List<DesktopLoginMedia> get _media => widget.media;

  TextEditingController get _displayNameController =>
      widget.displayNameController ??
      (_ownedDisplayNameController ??= TextEditingController());

  @override
  void initState() {
    super.initState();
    _syncMedia();
  }

  @override
  void didUpdateWidget(covariant DesktopLoginView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!_sameMedia(oldWidget.media, widget.media)) {
      _syncMedia();
    }
  }

  bool _sameMedia(List<DesktopLoginMedia> a, List<DesktopLoginMedia> b) {
    if (identical(a, b)) return true;
    if (a.length != b.length) return false;
    for (var i = 0; i < a.length; i++) {
      if (a[i].title.id != b[i].title.id) return false;
    }
    return true;
  }

  void _syncMedia() {
    if (_media.isEmpty) {
      _ticker?.cancel();
      _ticker = null;
      _selectedIndex = 0;
      _elapsed = Duration.zero;
      return;
    }
    if (_selectedIndex >= _media.length) _selectedIndex = 0;
    _elapsed = Duration.zero;
    _restartTicker();
    _scheduleCarouselReveal();
  }

  void _restartTicker() {
    _ticker?.cancel();
    if (_media.isEmpty) return;
    _ticker = Timer.periodic(_tickInterval, (_) => _onTick());
  }

  void _onTick() {
    if (!mounted || _media.isEmpty) return;
    final next = _elapsed + _tickInterval;
    if (next >= _slideDuration) {
      _selectIndex(_selectedIndex + 1);
      return;
    }
    setState(() => _elapsed = next);
  }

  void _selectIndex(int index) {
    if (_media.isEmpty) return;
    final normalized = index % _media.length;
    setState(() {
      _selectedIndex = normalized;
      _elapsed = Duration.zero;
    });
    _restartTicker();
    _scheduleCarouselReveal();
  }

  /// Scrolls the carousel by whole cards only, so a card always starts flush
  /// with the rail's start inset and the rail never rests mid-card.
  void _scheduleCarouselReveal() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !_carouselController.hasClients) return;
      final position = _carouselController.position;
      final viewport = position.viewportDimension;
      if (!viewport.isFinite || viewport <= 0) return;
      final visibleCount = (((viewport - _cardWidth) / _cardPitch).floor() + 1)
          .clamp(1, _media.length);
      final maxStart = (position.maxScrollExtent / _cardPitch).round();
      final currentStart = (position.pixels / _cardPitch).round();
      var targetStart = currentStart;
      if (_selectedIndex < currentStart) {
        targetStart = _selectedIndex;
      } else if (_selectedIndex > currentStart + visibleCount - 1) {
        targetStart = _selectedIndex - visibleCount + 1;
      }
      targetStart = targetStart.clamp(0, maxStart);
      final target = (targetStart * _cardPitch)
          .clamp(position.minScrollExtent, position.maxScrollExtent)
          .toDouble();
      if ((position.pixels - target).abs() < 0.5) return;
      _carouselController.animateTo(
        target,
        duration: const Duration(milliseconds: 360),
        curve: Curves.easeOutCubic,
      );
    });
  }

  @override
  void dispose() {
    _ticker?.cancel();
    _carouselController.dispose();
    _ownedDisplayNameController?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final textScale = MediaQuery.textScalerOf(context).scale(1);
    return LayoutBuilder(
      builder: (context, constraints) {
        final width = constraints.maxWidth;
        final height = constraints.maxHeight;
        // The right pane covers ~30% of the window; below 900px it becomes a
        // compact right-aligned overlay like the detail page's panel.
        final compact = width < 900;
        final tight = height < 640 || textScale > 1.2;
        final panelWidth = (width * 0.30).clamp(300.0, 430.0).toDouble();
        final media = _media;
        final hasMedia = media.isNotEmpty;
        final selectedIndex =
            hasMedia ? _selectedIndex.clamp(0, media.length - 1) : 0;
        final selected = hasMedia ? media[selectedIndex] : null;
        final showCarousel = hasMedia && (!compact || !tight);
        final carouselTop = compact ? 60.0 : 64.0;
        final paneTop = showCarousel
            ? carouselTop + _carouselHeight + 8
            : (compact ? 60.0 : 72.0);
        final progress =
            (_elapsed.inMilliseconds / _slideDuration.inMilliseconds)
                .clamp(0.0, 1.0);

        return Stack(
          key: const Key('desktop-login-view'),
          fit: StackFit.expand,
          children: [
            AnimatedSwitcher(
              duration: const Duration(milliseconds: 450),
              switchInCurve: Curves.easeOut,
              switchOutCurve: Curves.easeIn,
              layoutBuilder: (currentChild, previousChildren) => Stack(
                fit: StackFit.expand,
                children: [
                  ...previousChildren,
                  if (currentChild != null) currentChild,
                ],
              ),
              child: KeyedSubtree(
                key: ValueKey(
                  selected == null
                      ? 'desktop-login-stage-empty'
                      : 'desktop-login-stage-${selected.title.slug}',
                ),
                child: _LoginStageBackdrop(media: selected),
              ),
            ),
            IgnorePointer(
              child: _LoginScrims(compact: compact),
            ),
            if (selected != null && !compact)
              _buildNowPlaying(selected, panelWidth),
            if (compact)
              Positioned(
                top: 0,
                // Keep the pane below the carousel when it is visible.
                bottom: 0,
                right: 0,
                left: width < 440 ? 0 : width - 400,
                child: _buildPane(
                  height: height,
                  paneTop: paneTop,
                  compact: true,
                  tight: tight,
                ),
              )
            else
              Positioned(
                top: 0,
                right: 0,
                bottom: 0,
                width: panelWidth,
                child: _buildPane(
                  height: height,
                  paneTop: paneTop,
                  compact: false,
                  tight: tight,
                ),
              ),
            // The trailer carousel runs the full width of the stage, with a
            // start/end bleed matching the content sections so cards never
            // touch the window edges. It sits above the transparent pane's
            // top padding so every card stays clickable across the width.
            if (showCarousel)
              Positioned(
                top: carouselTop,
                left: compact ? 16 : 32,
                right: compact ? 16 : 32,
                child: SizedBox(
                  height: _carouselHeight,
                  child: LayoutBuilder(
                    builder: (context, constraints) {
                      // Pad the end by up to one card so the furthest scroll
                      // offset lands on a card boundary too; the last card
                      // then rests fully visible and aligned at the start inset
                      // instead of leaving a clipped card at the left edge.
                      final viewport = constraints.maxWidth;
                      final contentWidth = media.length * _cardPitch;
                      final overflow = contentWidth - viewport;
                      final remainder =
                          overflow > 0 ? overflow % _cardPitch : 0.0;
                      final trailing = remainder == 0
                          ? 0.0
                          : _cardPitch - remainder;
                      return SingleChildScrollView(
                        key: const Key('desktop-login-carousel'),
                        controller: _carouselController,
                        scrollDirection: Axis.horizontal,
                        physics: const _LoginCarouselSnapPhysics(
                            pitch: _cardPitch),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            for (var i = 0; i < media.length; i++)
                              Padding(
                                padding: const EdgeInsets.only(right: _cardGap),
                                child: _LoginMovieCard(
                                  key: ValueKey(
                                      'desktop-login-card-${media[i].title.slug}'),
                                  media: media[i],
                                  selected: i == selectedIndex,
                                  progress: i == selectedIndex ? progress : 0,
                                  onTap: () => _selectIndex(i),
                                ),
                              ),
                            if (trailing > 0) SizedBox(width: trailing),
                          ],
                        ),
                      );
                    },
                  ),
                ),
              ),
            _buildWindowBar(context),
          ],
        );
      },
    );
  }

  Widget _buildNowPlaying(DesktopLoginMedia media, double panelWidth) {
    final tags = media.displayTags;
    final typeLabel = _typeLabel(media.title.type);
    final meta = <String>[
      if (typeLabel.isNotEmpty) typeLabel,
      if (media.publishAt != null) '${media.publishAt!.year}',
      ...tags,
    ];
    return Positioned(
      left: 56,
      right: panelWidth + 40,
      bottom: 44,
      child: IgnorePointer(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 8,
                  height: 8,
                  decoration: const BoxDecoration(
                    color: TongdonDesignTokens.accent,
                    shape: BoxShape.circle,
                  ),
                ),
                const SizedBox(width: 8),
                const Text(
                  'TRAILER PREVIEW',
                  style: TextStyle(
                    color: TongdonDesignTokens.pureWhite,
                    fontSize: 11,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 1.6,
                    shadows: _textShadow,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            AnimatedSwitcher(
              duration: const Duration(milliseconds: 300),
              layoutBuilder: (currentChild, previousChildren) => Stack(
                alignment: Alignment.bottomLeft,
                children: [
                  ...previousChildren,
                  if (currentChild != null) currentChild,
                ],
              ),
              child: Text(
                media.title.title.toUpperCase(),
                key: ValueKey(
                  'desktop-login-now-playing-title-${media.title.slug}',
                ),
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  color: TongdonDesignTokens.pureWhite,
                  fontSize: 40,
                  fontWeight: FontWeight.w900,
                  height: 1.02,
                  letterSpacing: 0.5,
                  shadows: _textShadow,
                ),
              ),
            ),
            if (meta.isNotEmpty) ...[
              const SizedBox(height: 10),
              Text(
                meta.join('  •  '),
                key: const Key('desktop-login-now-playing-meta'),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: TongdonDesignTokens.pureWhite.withValues(alpha: 0.86),
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                  letterSpacing: 0.2,
                  shadows: _textShadow,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  /// Transparent right-hand pane matching the movie-detail panel: no
  /// background, borders or boxes; only the brand mark and text-only section
  /// labels ("Sign in" / "Create account") with the active form sliding open
  /// beneath its label.
  Widget _buildPane({
    required double height,
    required double paneTop,
    required bool compact,
    required bool tight,
  }) {
    final horizontal = compact ? 16.0 : 0.0;
    final bottom = compact ? 12.0 : 28.0;
    return KeyedSubtree(
      key: const Key('desktop-login-pane'),
      child: DesktopSmoothScrollView(
        key: const Key('desktop-login-scroll'),
        padding: EdgeInsets.fromLTRB(
          horizontal + (compact ? 0 : 8),
          paneTop,
          horizontal + (compact ? 0 : 24),
          bottom,
        ),
        child: ConstrainedBox(
          constraints: BoxConstraints(
            minHeight: (height - paneTop - bottom).clamp(0.0, double.infinity),
          ),
          child: Column(
            mainAxisAlignment:
                compact ? MainAxisAlignment.start : MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (!tight) ...[
                Row(
                  children: [
                    Container(
                      width: 42,
                      height: 42,
                      decoration: BoxDecoration(
                        color: TongdonDesignTokens.accent,
                        borderRadius: BorderRadius.circular(13),
                      ),
                      child: const Icon(
                        Icons.play_arrow_rounded,
                        color: TongdonDesignTokens.onAccent,
                        size: 28,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        'TongdonTV',
                        key: const Key('desktop-login-brand'),
                        style: Theme.of(context).textTheme.titleLarge?.copyWith(
                              fontWeight: FontWeight.w900,
                              color: TongdonDesignTokens.pureWhite,
                              shadows: _textShadow,
                            ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 20),
              ],
              _buildModeSection(_LoginPaneMode.signIn, tight: tight),
              _buildModeSection(_LoginPaneMode.register, tight: tight),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildModeSection(_LoginPaneMode mode, {required bool tight}) {
    final active = _mode == mode;
    final isSignIn = mode == _LoginPaneMode.signIn;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        InkWell(
          key: ValueKey(
              'desktop-login-tab-${isSignIn ? 'signin' : 'register'}'),
          borderRadius: BorderRadius.circular(6),
          onTap: () {
            if (_mode != mode) setState(() => _mode = mode);
          },
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 7, horizontal: 2),
            child: Text(
              isSignIn ? 'Sign in' : 'Create account',
              key: isSignIn
                  ? const Key('desktop-login-heading')
                  : const Key('desktop-login-register-heading'),
              style: TextStyle(
                color: active
                    ? TongdonDesignTokens.pureWhite
                    : TongdonDesignTokens.pureWhite.withValues(alpha: 0.62),
                fontSize: tight ? 17 : 19,
                fontWeight: active ? FontWeight.w800 : FontWeight.w600,
                letterSpacing: 0.2,
                shadows: _textShadow,
              ),
            ),
          ),
        ),
        AnimatedSize(
          duration: const Duration(milliseconds: 280),
          curve: Curves.easeInOutCubic,
          alignment: Alignment.topCenter,
          child: active
              ? Padding(
                  padding: const EdgeInsets.fromLTRB(2, 4, 0, 10),
                  child: TweenAnimationBuilder<double>(
                    key: ValueKey(
                        'desktop-login-reveal-${isSignIn ? 'signin' : 'register'}'),
                    tween: Tween<double>(begin: 0, end: 1),
                    duration: const Duration(milliseconds: 260),
                    curve: Curves.easeOutCubic,
                    builder: (context, t, child) => Opacity(
                      opacity: t,
                      child: Transform.translate(
                        offset: Offset(0, -10 * (1 - t)),
                        child: child,
                      ),
                    ),
                    child: isSignIn
                        ? _buildSignInForm(tight: tight)
                        : _buildRegisterForm(tight: tight),
                  ),
                )
              : const SizedBox(width: double.infinity, height: 0),
        ),
      ],
    );
  }

  Widget _buildSignInForm({required bool tight}) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _panelField(
          key: const Key('desktop-login-email'),
          controller: widget.emailController,
          label: 'Email',
          enabled: !widget.busy,
          tight: tight,
        ),
        SizedBox(height: tight ? 6 : 10),
        _panelField(
          key: const Key('desktop-login-password'),
          controller: widget.passwordController,
          label: 'Password',
          obscure: true,
          enabled: !widget.busy,
          tight: tight,
        ),
        SizedBox(height: tight ? 10 : 16),
        TongdonButton(
          key: const Key('desktop-login-submit'),
          label: 'Sign in',
          loading: widget.busy,
          onPressed: widget.onLogin,
        ),
        if (widget.errorMessage != null) ...[
          SizedBox(height: tight ? 6 : 10),
          TongdonStateBanner(
            key: const Key('desktop-login-error'),
            message: widget.errorMessage!,
            isError: true,
          ),
        ],
      ],
    );
  }

  Widget _buildRegisterForm({required bool tight}) {
    final loading = widget.registerBusy || widget.busy;
    final error = widget.registerErrorMessage;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _panelField(
          key: const Key('desktop-login-display-name'),
          controller: _displayNameController,
          label: 'Display name',
          enabled: !loading,
          tight: tight,
        ),
        SizedBox(height: tight ? 6 : 10),
        _panelField(
          key: const Key('desktop-login-email'),
          controller: widget.emailController,
          label: 'Email',
          enabled: !loading,
          tight: tight,
        ),
        SizedBox(height: tight ? 6 : 10),
        _panelField(
          key: const Key('desktop-login-password'),
          controller: widget.passwordController,
          label: 'Password',
          obscure: true,
          enabled: !loading,
          tight: tight,
        ),
        SizedBox(height: tight ? 10 : 16),
        TongdonButton(
          key: const Key('desktop-login-register-submit'),
          label: 'Create account',
          loading: loading,
          onPressed: widget.onRegister,
        ),
        if (error != null) ...[
          SizedBox(height: tight ? 6 : 10),
          TongdonStateBanner(
            key: const Key('desktop-login-register-error'),
            message: error,
            isError: true,
          ),
        ],
      ],
    );
  }

  /// Borderless, label-only field matching the detail panel's meta rows.
  Widget _panelField({
    required Key key,
    required TextEditingController controller,
    required String label,
    required bool tight,
    bool obscure = false,
    bool enabled = true,
  }) {
    const labelStyle = TextStyle(
      color: TongdonDesignTokens.body,
      fontSize: 11.5,
      fontWeight: FontWeight.w700,
      letterSpacing: 0.4,
      shadows: _textShadow,
    );
    return TextField(
      key: key,
      controller: controller,
      obscureText: obscure,
      enabled: enabled,
      style: const TextStyle(
        color: TongdonDesignTokens.pureWhite,
        fontSize: 14,
        fontWeight: FontWeight.w600,
        shadows: _textShadow,
      ),
      cursorColor: TongdonDesignTokens.accent,
      decoration: InputDecoration(
        labelText: label,
        labelStyle: labelStyle,
        floatingLabelStyle: const TextStyle(
          color: TongdonDesignTokens.pureWhite,
          fontSize: 11.5,
          fontWeight: FontWeight.w700,
          letterSpacing: 0.4,
        ),
        isDense: true,
        contentPadding: EdgeInsets.symmetric(vertical: tight ? 6 : 8),
        enabledBorder: UnderlineInputBorder(
          borderSide: BorderSide(
            color: TongdonDesignTokens.pureWhite.withValues(alpha: 0.22),
          ),
        ),
        disabledBorder: UnderlineInputBorder(
          borderSide: BorderSide(
            color: TongdonDesignTokens.pureWhite.withValues(alpha: 0.12),
          ),
        ),
        focusedBorder: const UnderlineInputBorder(
          borderSide: BorderSide(
            color: TongdonDesignTokens.accent,
            width: 1.4,
          ),
        ),
      ),
    );
  }

  // The sign-in screen has no header, so the frameless window's controls and a
  // drag strip float at the top (same top/right insets as the header
  // capsules). Translucent hit testing keeps the carousel and login pane
  // beneath reachable.
  Widget _buildWindowBar(BuildContext context) {
    return Positioned(
      top: 0,
      left: 0,
      right: 0,
      child: GestureDetector(
        key: const Key('desktop-login-window-bar'),
        behavior: HitTestBehavior.translucent,
        onPanStart: (_) => widget.onDragStart(),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(12, 8, 12, 0),
          child: Align(
            alignment: Alignment.topRight,
            child: DesktopWindowControlsPill(
              maximized: widget.maximized,
              compact: MediaQuery.sizeOf(context).width < 900,
              onMinimize: widget.onMinimize,
              onToggleMaximize: widget.onToggleMaximize,
              onClose: widget.onClose,
            ),
          ),
        ),
      ),
    );
  }
}

String _typeLabel(String type) {
  final normalized = type.trim().toLowerCase();
  if (normalized.isEmpty) return '';
  const known = {
    'movie': 'Movie',
    'series': 'Series',
    'short': 'Short',
    'trailer': 'Trailer',
    'audio': 'Audio',
    'live_tv': 'Live TV',
  };
  return known[normalized] ??
      '${normalized[0].toUpperCase()}${normalized.substring(1)}';
}

const _textShadow = [
  Shadow(color: Color(0xCC000000), blurRadius: 12, offset: Offset(0, 1)),
];

const _stagePalettes = [
  [Color(0xFF3A0D16), Color(0xFF12070A)],
  [Color(0xFF102A43), Color(0xFF060B12)],
  [Color(0xFF1B3A2F), Color(0xFF070F0C)],
  [Color(0xFF3B2A12), Color(0xFF120D06)],
  [Color(0xFF2A1840), Color(0xFF0B0712)],
  [Color(0xFF12323A), Color(0xFF061012)],
];

/// Full-bleed background for the selected title: real API artwork takes
/// precedence, then the bundled sample banner, then an honest gradient with
/// initials.
class _LoginStageBackdrop extends StatelessWidget {
  const _LoginStageBackdrop({required this.media});

  final DesktopLoginMedia? media;

  @override
  Widget build(BuildContext context) {
    final selected = media;
    if (selected == null) {
      return const _LoginBrandBackdrop();
    }
    final title = selected.title;
    final seed = _stableHash('${title.id}|${title.title}');
    final palette = _stagePalettes[seed % _stagePalettes.length];
    final initials = _initialsFor(title.title);
    final remote = selected._remoteArtwork;
    final asset = DesktopMockArtwork.bannerFor(title);
    Widget imageFallback({Key? key}) {
      if (asset == null) return const SizedBox.shrink();
      return Image.asset(
        asset,
        key: key,
        fit: BoxFit.cover,
        errorBuilder: (_, __, ___) => const SizedBox.shrink(),
      );
    }

    return DecoratedBox(
      key: const Key('desktop-login-background'),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: palette,
        ),
      ),
      child: Stack(
        fit: StackFit.expand,
        children: [
          Positioned(
            right: 60,
            top: 40,
            child: IgnorePointer(
              child: Text(
                initials,
                style: TextStyle(
                  color: Colors.white.withValues(alpha: 0.06),
                  fontSize: 280,
                  fontWeight: FontWeight.w900,
                  height: 1,
                ),
              ),
            ),
          ),
          if (remote != null)
            CachedMediaImage(
              remote,
              key: const Key('desktop-login-background-remote'),
              fit: BoxFit.cover,
              errorBuilder: (context, _, __) => imageFallback(),
            )
          else
            imageFallback(key: const Key('desktop-login-background-asset')),
          DecoratedBox(
            decoration: BoxDecoration(
              gradient: RadialGradient(
                center: const Alignment(-0.45, -0.4),
                radius: 1.2,
                colors: [
                  TongdonDesignTokens.accent.withValues(alpha: 0.30),
                  Colors.transparent,
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Default stage shown when no login media has loaded: the brand gradient
/// with ambient glows so the sign-in pane and window controls stay legible.
class _LoginBrandBackdrop extends StatelessWidget {
  const _LoginBrandBackdrop();

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      key: const Key('desktop-login-background'),
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF1C0A0E), Color(0xFF0C0C0C), Color(0xFF07070A)],
        ),
      ),
      child: Stack(
        fit: StackFit.expand,
        children: const [
          DecoratedBox(
            decoration: BoxDecoration(
              gradient: RadialGradient(
                center: Alignment(-0.85, -0.7),
                radius: 1.2,
                colors: [Color(0x59D90429), Color(0x00000000)],
              ),
            ),
          ),
          DecoratedBox(
            decoration: BoxDecoration(
              gradient: RadialGradient(
                center: Alignment(0.9, 0.85),
                radius: 1.0,
                colors: [Color(0x332B1B4D), Color(0x00000000)],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Scrims that keep the carousel, now-playing block and right pane legible
/// over any backdrop artwork.
class _LoginScrims extends StatelessWidget {
  const _LoginScrims({required this.compact});

  final bool compact;

  @override
  Widget build(BuildContext context) {
    return Stack(
      fit: StackFit.expand,
      children: [
        DecoratedBox(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: [
                Colors.black.withValues(alpha: 0.62),
                Colors.black.withValues(alpha: 0.10),
                Colors.black.withValues(alpha: 0.22),
                Colors.black.withValues(alpha: 0.88),
              ],
              stops: const [0, 0.24, 0.58, 1],
            ),
          ),
        ),
        DecoratedBox(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.centerLeft,
              end: Alignment.centerRight,
              colors: [
                Colors.black.withValues(alpha: compact ? 0.10 : 0.30),
                Colors.black.withValues(alpha: compact ? 0.55 : 0.05),
                Colors.black.withValues(alpha: compact ? 0.86 : 0.68),
              ],
              stops: [
                0,
                compact ? 0.30 : 0.55,
                1,
              ],
            ),
          ),
        ),
      ],
    );
  }
}

/// Snaps the login carousel to whole-card offsets so the rail never rests
/// with a card sliced in half at either edge.
class _LoginCarouselSnapPhysics extends ClampingScrollPhysics {
  const _LoginCarouselSnapPhysics({super.parent, required this.pitch});

  final double pitch;

  @override
  _LoginCarouselSnapPhysics applyTo(ScrollPhysics? ancestor) {
    return _LoginCarouselSnapPhysics(
      parent: buildParent(ancestor),
      pitch: pitch,
    );
  }

  @override
  Simulation? createBallisticSimulation(
      ScrollMetrics position, double velocity) {
    final pixels = position.pixels;
    if ((velocity <= 0 && pixels <= position.minScrollExtent) ||
        (velocity >= 0 && pixels >= position.maxScrollExtent)) {
      return null;
    }
    final tolerance = toleranceFor(position);
    final page = pixels / pitch;
    final double targetPage;
    if (velocity > 0) {
      targetPage = page.ceilToDouble();
    } else if (velocity < 0) {
      targetPage = page.floorToDouble();
    } else {
      targetPage = page.roundToDouble();
    }
    final target = (targetPage * pitch)
        .clamp(position.minScrollExtent, position.maxScrollExtent)
        .toDouble();
    if ((target - pixels).abs() <= tolerance.distance) return null;
    return ScrollSpringSimulation(
      spring,
      pixels,
      target,
      velocity,
      tolerance: tolerance,
    );
  }
}

/// Landscape movie card in the top carousel. The selected card shows the
/// trailer progress bar and a play badge; tapping restarts its trailer
/// immediately.
class _LoginMovieCard extends StatelessWidget {
  const _LoginMovieCard({
    super.key,
    required this.media,
    required this.selected,
    required this.progress,
    required this.onTap,
  });

  final DesktopLoginMedia media;
  final bool selected;
  final double progress;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final remote = media._remoteArtwork;
    final asset = DesktopMockArtwork.stillFor(media.title);
    final palette =
        _stagePalettes[_stableHash(media.title.id) % _stagePalettes.length];
    return Semantics(
      button: true,
      selected: selected,
      label:
          '${media.title.title}, ${selected ? 'playing trailer' : 'play trailer'}',
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: MouseRegion(
          cursor: SystemMouseCursors.click,
          child: SizedBox(
            width: 168,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 168,
                  height: 94,
                  clipBehavior: Clip.antiAlias,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(12),
                    gradient: LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: palette,
                    ),
                    border: selected
                        ? Border.all(
                            color: TongdonDesignTokens.accent,
                            width: 2,
                          )
                        : Border.all(
                            color: Colors.white.withValues(alpha: 0.18),
                          ),
                    boxShadow: selected
                        ? [
                            BoxShadow(
                              color: TongdonDesignTokens.accent
                                  .withValues(alpha: 0.45),
                              blurRadius: 18,
                              offset: const Offset(0, 6),
                            ),
                          ]
                        : null,
                  ),
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      if (remote != null)
                        CachedMediaImage(
                          remote,
                          fit: BoxFit.cover,
                          errorBuilder: (_, __, ___) => _cardFallback(asset),
                        )
                      else
                        _cardFallback(asset),
                      if (!selected)
                        ColoredBox(
                          color: Colors.black.withValues(alpha: 0.34),
                        ),
                      if (selected)
                        Center(
                          child: Container(
                            width: 30,
                            height: 30,
                            decoration: BoxDecoration(
                              color: Colors.black.withValues(alpha: 0.45),
                              shape: BoxShape.circle,
                            ),
                            child: const Icon(
                              Icons.play_arrow_rounded,
                              size: 20,
                              color: TongdonDesignTokens.pureWhite,
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  media.title.title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: selected ? FontWeight.w800 : FontWeight.w600,
                    color: TongdonDesignTokens.pureWhite.withValues(
                      alpha: selected ? 1 : 0.72,
                    ),
                    shadows: _textShadow,
                  ),
                ),
                const SizedBox(height: 4),
                if (selected)
                  _LoginProgressBar(
                    key: const Key('desktop-login-trailer-progress'),
                    value: progress,
                  )
                else
                  const SizedBox(height: 3),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _cardFallback(String? asset) {
    if (asset == null) return const SizedBox.shrink();
    return Image.asset(
      asset,
      fit: BoxFit.cover,
      errorBuilder: (_, __, ___) => const SizedBox.shrink(),
    );
  }
}

class _LoginProgressBar extends StatelessWidget {
  const _LoginProgressBar({super.key, required this.value});

  final double value;

  @override
  Widget build(BuildContext context) {
    final clamped = value.clamp(0.0, 1.0);
    return ClipRRect(
      borderRadius: BorderRadius.circular(2),
      child: SizedBox(
        height: 3,
        child: Stack(
          fit: StackFit.expand,
          children: [
            ColoredBox(color: Colors.white.withValues(alpha: 0.22)),
            Align(
              alignment: Alignment.centerLeft,
              child: FractionallySizedBox(
                widthFactor: clamped,
                heightFactor: 1,
                child: const ColoredBox(color: TongdonDesignTokens.accent),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

String _initialsFor(String value) {
  final parts = value
      .trim()
      .split(RegExp(r'\s+'))
      .where((part) => part.isNotEmpty)
      .toList();
  if (parts.isEmpty) return 'TV';
  if (parts.length == 1) {
    final word = parts.first;
    return word.length >= 2
        ? word.substring(0, 2).toUpperCase()
        : word.toUpperCase();
  }
  return '${parts[0][0]}${parts[1][0]}'.toUpperCase();
}

int _stableHash(String value) {
  var hash = 0x811c9dc5;
  for (final unit in value.toLowerCase().codeUnits) {
    hash ^= unit;
    hash = (hash * 0x01000193) & 0x7fffffff;
  }
  return hash;
}
