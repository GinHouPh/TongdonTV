import 'dart:async';

// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

import 'desktop_artwork.dart';
import 'desktop_mock_artwork.dart';
import 'desktop_playlist_scope.dart';

/// Renders Admin-authored App Experience sections with Desktop-native Flutter
/// layout, centred section titles, hero banners and hover-zooming poster cards.
class DesktopExperienceRenderer extends StatelessWidget {
  const DesktopExperienceRenderer({
    super.key,
    required this.sections,
    this.continueWatching = const [],
    this.accentColor = TongdonDesignTokens.accent,
    this.onTitleSelected,
    this.onContinueWatching,
    this.onCtaSelected,
    this.onGenreSelected,
    this.selectedGenre,
    this.showContinueWatchingFirst = false,
    this.sectionKeys = const {},
  });

  final List<ExperienceSectionDto> sections;

  /// Optional keys used by the Section Map to measure and scroll to each
  /// rendered section. The outer section Padding keeps its ValueKey.
  final Map<String, GlobalKey> sectionKeys;
  final List<ContinueWatchingItemDto> continueWatching;
  final Color accentColor;
  final ValueChanged<TitleSummaryDto>? onTitleSelected;
  final ValueChanged<TitleSummaryDto>? onContinueWatching;
  final ValueChanged<String>? onCtaSelected;
  final ValueChanged<String>? onGenreSelected;
  final String? selectedGenre;
  final bool showContinueWatchingFirst;

  @override
  Widget build(BuildContext context) {
    final progressBySlug = <String, ContinueWatchingItemDto>{
      for (final item in continueWatching) item.title.slug: item,
    };
    final ordered = <ExperienceSectionDto>[];
    if (showContinueWatchingFirst &&
        continueWatching.isNotEmpty &&
        !sections.any((s) => s.type == 'continue_watching')) {
      ordered.add(
        const ExperienceSectionDto(
          id: 'desktop-continue-watching',
          type: 'continue_watching',
          title: 'Continue Watching',
          maxItems: 12,
          items: [],
        ),
      );
    }
    ordered.addAll(sections);

    return LayoutBuilder(
      builder: (context, constraints) {
        final compact = constraints.maxWidth < 760;
        final horizontal = compact ? 16.0 : 32.0;
        return Column(
          key: const Key('desktop-experience-renderer'),
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            for (var index = 0; index < ordered.length; index++)
              Builder(
                builder: (context) {
                  final section = ordered[index];
                  final isPromo = section.type == 'simple_banner' ||
                      section.type == 'promo_banner';
                  final isBanner = isPromo ||
                      section.type == 'main_banner' ||
                      section.type == 'hero_banner';
                  // The leading banner fills the whole screen behind the
                  // floating header, whatever banner type the page leads with.
                  final fillViewport = index == 0 && isBanner;
                  final framedPromo = isPromo && !fillViewport;
                  final child = _DesktopSection(
                    section: section,
                    continueWatching: continueWatching,
                    progressBySlug: progressBySlug,
                    accentColor: accentColor,
                    compact: compact,
                    selectedGenre: selectedGenre,
                    fillViewport: fillViewport,
                    onTitleSelected: onTitleSelected,
                    onContinueWatching: onContinueWatching,
                    onCtaSelected: onCtaSelected,
                    onGenreSelected: onGenreSelected,
                  );
                  // Media sections keep a start/end bleed so sliding cards
                  // stop short of the window edges; full-bleed banners stay
                  // edge to edge.
                  final sideInset =
                      isBanner ? (framedPromo ? horizontal : 0.0) : horizontal;
                  final measureKey = sectionKeys[section.id];
                  return Padding(
                    key: ValueKey('desktop-section-${section.id}'),
                    padding: EdgeInsets.only(
                      left: sideInset,
                      right: sideInset,
                      top: framedPromo ? 16 : 0,
                      bottom: framedPromo ? 8 : 0,
                    ),
                    child: measureKey == null
                        ? child
                        : SizedBox(key: measureKey, child: child),
                  );
                },
              ),
          ],
        );
      },
    );
  }
}

class _DesktopSection extends StatelessWidget {
  const _DesktopSection({
    required this.section,
    required this.continueWatching,
    required this.progressBySlug,
    required this.accentColor,
    required this.compact,
    required this.selectedGenre,
    this.fillViewport = false,
    this.onTitleSelected,
    this.onContinueWatching,
    this.onCtaSelected,
    this.onGenreSelected,
  });

  final ExperienceSectionDto section;
  final List<ContinueWatchingItemDto> continueWatching;
  final Map<String, ContinueWatchingItemDto> progressBySlug;
  final Color accentColor;
  final bool compact;
  final String? selectedGenre;
  final bool fillViewport;
  final ValueChanged<TitleSummaryDto>? onTitleSelected;
  final ValueChanged<TitleSummaryDto>? onContinueWatching;
  final ValueChanged<String>? onCtaSelected;
  final ValueChanged<String>? onGenreSelected;

  @override
  Widget build(BuildContext context) {
    switch (section.type) {
      case 'main_banner':
      case 'hero_banner':
        return _DesktopHeroBanner(
          section: section,
          accentColor: accentColor,
          compact: compact,
          fillViewport: fillViewport,
          onCtaSelected: onCtaSelected,
          onTitleSelected: onTitleSelected,
        );
      case 'simple_banner':
      case 'promo_banner':
        return _DesktopPromoBanner(
          section: section,
          accentColor: accentColor,
          compact: compact,
          fillViewport: fillViewport,
          onCtaSelected: onCtaSelected,
        );
      case 'main_card_slider':
      case 'hero_carousel':
        return _buildRailSection(context, landscape: true);
      case 'vertical_thumbnail_banner':
        return _DesktopVerticalThumbnailBanner(
          section: section,
          accentColor: accentColor,
          compact: compact,
          onCtaSelected: onCtaSelected,
          onTitleSelected: onTitleSelected,
        );
      case 'collection_rail':
        return _buildRailSection(
          context,
          landscape: section.cardStyle == 'landscape_16_9',
        );
      case 'collection_grid':
        return _buildGridSection(context);
      case 'top_ten_slider':
        return _buildRailSection(context, ranked: true);
      case 'genre_tag_widget':
      case 'category_filter_bar':
        return _buildGenreSection(context);
      case 'persons_card_rail':
        return _buildPersonsSection(context);
      case 'tvshow_season':
        return _DesktopSeasonSelector(
          section: section,
          accentColor: accentColor,
          compact: compact,
          onTitleSelected: onTitleSelected,
          onCtaSelected: onCtaSelected,
        );
      case 'tvshow_tab':
        return _DesktopTitleTabs(
          section: section,
          accentColor: accentColor,
          onTitleSelected: onTitleSelected,
        );
      case 'continue_watching':
        return _buildContinueSection(context);
      default:
        return Padding(
          padding: const EdgeInsets.symmetric(vertical: 16),
          child: Container(
            key: ValueKey('desktop-unsupported-${section.id}'),
            width: double.infinity,
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: TongdonDesignTokens.surfaceDarkSubtle,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: TongdonDesignTokens.line),
            ),
            child: Text(
              'Section unavailable',
              textAlign: TextAlign.center,
              style: const TextStyle(color: TongdonDesignTokens.mutedAa),
            ),
          ),
        );
    }
  }

  Widget _title(
    BuildContext context,
    String text, {
    bool showSeeMore = false,
  }) {
    return Padding(
      padding: const EdgeInsets.only(top: 30, bottom: 14),
      child: SizedBox(
        width: double.infinity,
        child: Stack(
          alignment: Alignment.center,
          children: [
            SizedBox(
              width: double.infinity,
              child: Text(
                text,
                key: ValueKey('desktop-section-title-${section.id}'),
                textAlign: TextAlign.center,
                style: TextStyle(
                  color: TongdonDesignTokens.headline,
                  fontSize: compact ? 20 : 24,
                  fontWeight: FontWeight.w700,
                  letterSpacing: 0.4,
                ),
              ),
            ),
            if (showSeeMore)
              Positioned(
                right: 0,
                top: 0,
                bottom: 0,
                child: Center(
                  child: TextButton(
                    key: ValueKey('desktop-section-see-more-${section.id}'),
                    onPressed: () => _openSeeMore(context),
                    style: TextButton.styleFrom(
                      foregroundColor: TongdonDesignTokens.body,
                      overlayColor: accentColor.withValues(alpha: 0.18),
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 6,
                      ),
                      minimumSize: const Size(0, 32),
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      textStyle: TextStyle(
                        fontSize: compact ? 12 : 13,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.2,
                      ),
                    ),
                    child: const Text('See More'),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }

  Future<void> _openSeeMore(BuildContext context) {
    return showDialog<void>(
      context: context,
      barrierColor: TongdonDesignTokens.ink.withValues(alpha: 0.82),
      builder: (dialogContext) => _DesktopSeeMoreDialog(
        section: section,
        accentColor: accentColor,
        onTitleSelected: onTitleSelected,
      ),
    );
  }

  List<TitleSummaryDto> get _limitedItems {
    final maxItems = section.maxItems;
    return maxItems == null
        ? section.items
        : section.items.take(maxItems).toList();
  }

  Widget _buildRailSection(
    BuildContext context, {
    bool landscape = false,
    bool ranked = false,
    double? posterWidth,
  }) {
    final items = _limitedItems;
    // Card sliders offer the full section listing from the title bar.
    final showSeeMore = section.items.isNotEmpty;
    final content = items.isEmpty
        ? const _DesktopEmptyMessage(message: 'No titles available yet.')
        : _DesktopCardRail(
            sectionId: section.id,
            items: items,
            accentColor: accentColor,
            landscape: landscape,
            ranked: ranked && section.showRankNumbers != false,
            posterWidth: posterWidth,
            onTitleSelected: onTitleSelected,
          );
    if (landscape && section.type == 'main_card_slider') {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _title(context, section.title, showSeeMore: showSeeMore),
          content,
        ],
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _title(context, section.title, showSeeMore: showSeeMore),
        content,
      ],
    );
  }

  Widget _buildContinueSection(BuildContext context) {
    final items = _limitedItems.isNotEmpty
        ? _limitedItems
        : continueWatching.map((entry) => entry.title).toList();
    final content = items.isEmpty
        ? const _DesktopEmptyMessage(message: 'Nothing in progress yet.')
        : _DesktopCardRail(
            sectionId: section.id,
            items: items,
            accentColor: accentColor,
            progressBySlug: progressBySlug,
            onTitleSelected: onContinueWatching ?? onTitleSelected,
          );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [_title(context, section.title), content],
    );
  }

  Widget _buildGridSection(BuildContext context) {
    final items = _limitedItems;
    if (items.isEmpty) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _title(context, section.title),
          const _DesktopEmptyMessage(message: 'No titles available yet.'),
        ],
      );
    }
    final landscape = section.cardStyle == 'landscape_16_9';
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _title(context, section.title),
        LayoutBuilder(
          builder: (context, constraints) {
            final gap = compact ? 14.0 : 20.0;
            final columns = (constraints.maxWidth / 188).floor().clamp(2, 7);
            final width =
                ((constraints.maxWidth - gap * (columns - 1)) / columns)
                    .clamp(130.0, 208.0);
            return Wrap(
              alignment: WrapAlignment.center,
              spacing: gap,
              runSpacing: 24,
              children: [
                for (final item in items)
                  DesktopTitleCard(
                    sectionId: section.id,
                    item: item,
                    width: width,
                    landscape: landscape,
                    accentColor: accentColor,
                    onTap: onTitleSelected == null
                        ? null
                        : () => onTitleSelected!(item),
                  ),
              ],
            );
          },
        ),
      ],
    );
  }

  Widget _buildGenreSection(BuildContext context) {
    final tags = section.genres.isNotEmpty ? section.genres : section.tags;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _title(context, section.title),
        if (tags.isEmpty)
          const _DesktopEmptyMessage(message: 'No categories available yet.')
        else
          Wrap(
            alignment: WrapAlignment.center,
            spacing: 10,
            runSpacing: 10,
            children: [
              for (var i = 0; i < tags.length; i++)
                _DesktopTagChip(
                  key: ValueKey('desktop-chip-${section.id}-$i'),
                  label: tags[i],
                  selected: selectedGenre == tags[i],
                  accentColor: accentColor,
                  onTap: onGenreSelected == null
                      ? null
                      : () => onGenreSelected!(tags[i]),
                ),
            ],
          ),
      ],
    );
  }

  Widget _buildPersonsSection(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _title(context, section.title),
        if (section.persons.isEmpty)
          const _DesktopEmptyMessage(message: 'No people available yet.')
        else
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                for (final person in section.persons)
                  Padding(
                    padding: const EdgeInsets.only(right: 20),
                    child: SizedBox(
                      width: 108,
                      child: Column(
                        children: [
                          ClipOval(
                            child: SizedBox(
                              width: 76,
                              height: 76,
                              child: person.avatarUrl != null &&
                                      person.avatarUrl!.isNotEmpty
                                  ? CachedMediaImage(
                                      person.avatarUrl!,
                                      fit: BoxFit.cover,
                                      errorBuilder: (_, __, ___) =>
                                          _PersonPlaceholder(name: person.name),
                                    )
                                  : _PersonPlaceholder(name: person.name),
                            ),
                          ),
                          const SizedBox(height: 8),
                          Text(
                            person.name,
                            textAlign: TextAlign.center,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              color: TongdonDesignTokens.headline,
                              fontSize: 13,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          if (person.role != null)
                            Text(
                              person.role!,
                              textAlign: TextAlign.center,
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
                  ),
              ],
            ),
          ),
      ],
    );
  }

}

class _DesktopSeasonTabEntry {
  const _DesktopSeasonTabEntry({
    required this.label,
    required this.episodes,
    this.seasonItem,
  });

  final String label;
  final TitleSummaryDto? seasonItem;
  final List<TitleSummaryDto> episodes;
}

class _DesktopSeasonSelector extends StatefulWidget {
  const _DesktopSeasonSelector({
    required this.section,
    required this.accentColor,
    required this.compact,
    this.onTitleSelected,
    this.onCtaSelected,
  });

  final ExperienceSectionDto section;
  final Color accentColor;
  final bool compact;
  final ValueChanged<TitleSummaryDto>? onTitleSelected;
  final ValueChanged<String>? onCtaSelected;

  @override
  State<_DesktopSeasonSelector> createState() => _DesktopSeasonSelectorState();
}

class _DesktopSeasonSelectorState extends State<_DesktopSeasonSelector> {
  final ScrollController _showRailController = ScrollController();
  final ScrollController _episodeRailController = ScrollController();
  int _activeShowIndex = 0;
  int _selectedSeasonIndex = 0;

  @override
  void dispose() {
    _showRailController.dispose();
    _episodeRailController.dispose();
    super.dispose();
  }

  void _scrollEpisodeRail(int direction) {
    if (!_episodeRailController.hasClients) return;
    final cardStep = (widget.compact ? 240.0 : 276.0) + 14.0;
    final target = (_episodeRailController.offset + (direction * cardStep * 2))
        .clamp(0.0, _episodeRailController.position.maxScrollExtent);
    _episodeRailController.animateTo(
      target,
      duration: const Duration(milliseconds: 300),
      curve: Curves.easeInOutCubic,
    );
  }

  Widget _artworkImage(String? url, Widget fallback) {
    final trimmed = url?.trim();
    if (trimmed == null || trimmed.isEmpty) return fallback;
    if (trimmed.startsWith('assets/')) {
      return Image.asset(
        trimmed,
        fit: BoxFit.cover,
        errorBuilder: (_, __, ___) => fallback,
      );
    }
    return Image.network(
      trimmed,
      fit: BoxFit.cover,
      errorBuilder: (_, __, ___) => fallback,
    );
  }

  List<_DesktopSeasonTabEntry> _buildSeasonTabs(
    List<TitleSummaryDto> seasons,
    List<TitleSummaryDto> episodes,
    TitleSummaryDto? activeShow,
  ) {
    final effectiveSeasons = activeShow != null
        ? seasons.where((s) => s.parentTitleId == activeShow.id).toList()
        : seasons;

    if (effectiveSeasons.isNotEmpty) {
      return [
        for (var i = 0; i < effectiveSeasons.length; i++)
          _DesktopSeasonTabEntry(
            label: effectiveSeasons[i].title.trim().isNotEmpty
                ? effectiveSeasons[i].title.trim().toUpperCase()
                : 'SEASON ${effectiveSeasons[i].seasonNumber ?? (i + 1)}',
            seasonItem: effectiveSeasons[i],
            episodes: episodes.where((ep) {
              if (ep.parentTitleId == effectiveSeasons[i].id) return true;
              if (activeShow == null &&
                  ep.seasonNumber != null &&
                  effectiveSeasons[i].seasonNumber != null) {
                return ep.seasonNumber == effectiveSeasons[i].seasonNumber;
              }
              return false;
            }).toList(),
          ),
      ];
    }

    final scopedEpisodes = activeShow != null
        ? episodes.where((ep) => ep.parentTitleId == activeShow.id).toList()
        : episodes;
    if (scopedEpisodes.isEmpty) return const [];

    final grouped = <int, List<TitleSummaryDto>>{};
    for (final ep in scopedEpisodes) {
      final num = ep.seasonNumber ?? 1;
      grouped.putIfAbsent(num, () => []).add(ep);
    }
    final sortedKeys = grouped.keys.toList()..sort();
    return [
      for (final seasonNum in sortedKeys)
        _DesktopSeasonTabEntry(
          label: 'SEASON $seasonNum',
          episodes: grouped[seasonNum]!,
        ),
    ];
  }

  Widget _buildShowThumbnail(
    BuildContext context,
    TitleSummaryDto show, {
    required bool selected,
  }) {
    final artworkUrl = DesktopArtworkScope.backdropFor(context, show) ??
        DesktopArtworkScope.posterFor(context, show) ??
        DesktopMockArtwork.posterFor(show);
    final fallback = Container(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          colors: [
            TongdonDesignTokens.surfaceDarkBadge,
            TongdonDesignTokens.ink,
          ],
        ),
      ),
    );

    return AnimatedScale(
      scale: selected ? 1.03 : 1.0,
      duration: const Duration(milliseconds: 220),
      curve: Curves.easeOutCubic,
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          key: ValueKey('desktop-season-show-${widget.section.id}-${show.id}'),
          borderRadius: BorderRadius.circular(4),
          onTap: () {
            setState(() {
              _activeShowIndex = widget.section.items.indexOf(show).clamp(0, 999);
              _selectedSeasonIndex = 0;
            });
            if (_episodeRailController.hasClients) {
              _episodeRailController.jumpTo(0);
            }
          },
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 220),
            curve: Curves.easeOutCubic,
            width: 164,
            height: 86,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(4),
              border: Border.all(
                color: selected
                    ? widget.accentColor
                    : TongdonDesignTokens.line.withValues(alpha: 0.7),
                width: selected ? 2 : 1,
              ),
              color: TongdonDesignTokens.surfaceDarkElevated,
            ),
            clipBehavior: Clip.antiAlias,
            child: Stack(
              fit: StackFit.expand,
              children: [
                _artworkImage(artworkUrl, fallback),
                DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topCenter,
                      end: Alignment.bottomCenter,
                      colors: [
                        Colors.transparent,
                        TongdonDesignTokens.ink.withValues(alpha: 0.88),
                      ],
                    ),
                  ),
                ),
                Positioned(
                  left: 8,
                  right: 8,
                  bottom: 6,
                  child: Text(
                    show.title.toUpperCase(),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: selected
                          ? TongdonDesignTokens.headline
                          : TongdonDesignTokens.body,
                      fontSize: 10,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 0.5,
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

  Widget _buildHeroSpotlight(
    BuildContext context, {
    required TitleSummaryDto? activeShow,
    required List<_DesktopSeasonTabEntry> seasonTabs,
    required TitleSummaryDto? firstEpisode,
  }) {
    final section = widget.section;
    final adminArtwork = section.artworkUrl?.trim();
    final scopeBackdropUrl = activeShow != null
        ? DesktopArtworkScope.backdropFor(context, activeShow) ??
            DesktopArtworkScope.posterFor(context, activeShow)
        : (firstEpisode != null
            ? DesktopArtworkScope.backdropFor(context, firstEpisode)
            : null);
    final mockPosterUrl = activeShow != null
        ? DesktopMockArtwork.posterFor(activeShow)
        : (firstEpisode != null
            ? DesktopMockArtwork.posterFor(firstEpisode)
            : null);
    final heroArtworkUrl = (adminArtwork != null && adminArtwork.isNotEmpty)
        ? adminArtwork
        : (scopeBackdropUrl ?? mockPosterUrl);
    final heroFallback = Container(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            widget.accentColor.withValues(alpha: 0.22),
            TongdonDesignTokens.surfaceDarkElevated,
            TongdonDesignTokens.ink,
          ],
        ),
      ),
    );

    final badgeText = (section.headline?.trim().isNotEmpty ?? false)
        ? section.headline!.trim().toUpperCase()
        : 'FEATURED SERIES';
    final displayTitle =
        (activeShow?.title ?? section.title).trim().toUpperCase();
    final synopsisText = (section.subheadline?.trim().isNotEmpty ?? false)
        ? section.subheadline!.trim()
        : (activeShow?.synopsis?.trim() ?? '');
    final seasonCountLabel = seasonTabs.isNotEmpty
        ? '${seasonTabs.length} ${seasonTabs.length == 1 ? 'SEASON' : 'SEASONS'}'
        : null;
    final ratingLabel = activeShow?.maturityRating.toUpperCase() ??
        firstEpisode?.maturityRating.toUpperCase();
    final metaParts = <String>[
      if (seasonCountLabel != null) seasonCountLabel,
      if (ratingLabel != null && ratingLabel.isNotEmpty) ratingLabel,
    ];

    final defaultWatchLabel = firstEpisode != null
        ? 'WATCH S${firstEpisode.seasonNumber ?? 1} E${(firstEpisode.episodeNumber ?? 1).toString().padLeft(2, '0')}'
        : 'WATCH NOW';
    final primaryCtaLabel = (section.ctaLabel?.trim().isNotEmpty ?? false)
        ? section.ctaLabel!.trim().toUpperCase()
        : defaultWatchLabel;
    final primaryTarget = firstEpisode ?? activeShow;

    return Container(
      key: ValueKey('desktop-season-hero-${section.id}'),
      height: widget.compact ? 280 : 340,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(10),
        border: Border.all(
            color: TongdonDesignTokens.line.withValues(alpha: 0.6)),
        color: TongdonDesignTokens.surfaceDarkElevated,
      ),
      clipBehavior: Clip.antiAlias,
      child: Stack(
        fit: StackFit.expand,
        children: [
          _artworkImage(heroArtworkUrl, heroFallback),
          DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.centerLeft,
                end: Alignment.centerRight,
                colors: [
                  TongdonDesignTokens.ink.withValues(alpha: 0.94),
                  TongdonDesignTokens.ink.withValues(alpha: 0.76),
                  TongdonDesignTokens.ink.withValues(alpha: 0.18),
                ],
                stops: const [0.0, 0.52, 1.0],
              ),
            ),
          ),
          DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [
                  Colors.transparent,
                  TongdonDesignTokens.ink.withValues(alpha: 0.55),
                ],
              ),
            ),
          ),
          Padding(
            padding: EdgeInsets.symmetric(
              horizontal: widget.compact ? 22 : 32,
              vertical: widget.compact ? 20 : 28,
            ),
            child: Align(
              alignment: Alignment.centerLeft,
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 520),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 10, vertical: 4),
                          decoration: BoxDecoration(
                            color: widget.accentColor,
                            borderRadius: BorderRadius.circular(3),
                          ),
                          child: Text(
                            badgeText,
                            style: const TextStyle(
                              color: TongdonDesignTokens.onAccent,
                              fontSize: 10,
                              fontWeight: FontWeight.w800,
                              letterSpacing: 0.8,
                            ),
                          ),
                        ),
                        if (metaParts.isNotEmpty) ...[
                          const SizedBox(width: 12),
                          Text(
                            metaParts.join(' • '),
                            style: const TextStyle(
                              color: TongdonDesignTokens.body,
                              fontSize: 11,
                              fontWeight: FontWeight.w600,
                              letterSpacing: 0.8,
                            ),
                          ),
                        ],
                      ],
                    ),
                    const SizedBox(height: 10),
                    Text(
                      displayTitle,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        color: TongdonDesignTokens.headline,
                        fontSize: widget.compact ? 26 : 36,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 0.5,
                        height: 1.08,
                      ),
                    ),
                    if (synopsisText.isNotEmpty) ...[
                      const SizedBox(height: 10),
                      Text(
                        synopsisText,
                        maxLines: 3,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: TongdonDesignTokens.body,
                          fontSize: 13,
                          height: 1.45,
                        ),
                      ),
                    ],
                    const SizedBox(height: 18),
                    Wrap(
                      spacing: 12,
                      runSpacing: 8,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        FilledButton.icon(
                          key: ValueKey('desktop-season-cta-${section.id}'),
                          style: FilledButton.styleFrom(
                            backgroundColor: TongdonDesignTokens.pureWhite,
                            foregroundColor: TongdonDesignTokens.ink,
                            padding: const EdgeInsets.symmetric(
                                horizontal: 20, vertical: 14),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(3),
                            ),
                          ),
                          onPressed: () {
                            if (primaryTarget != null &&
                                widget.onTitleSelected != null) {
                              widget.onTitleSelected!(primaryTarget);
                            } else if ((section.ctaHref?.trim().isNotEmpty ??
                                    false) &&
                                widget.onCtaSelected != null) {
                              widget.onCtaSelected!(section.ctaHref!.trim());
                            }
                          },
                          icon: const Icon(Icons.play_arrow, size: 18),
                          label: Text(
                            primaryCtaLabel,
                            style: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 0.7,
                            ),
                          ),
                        ),
                        OutlinedButton.icon(
                          style: OutlinedButton.styleFrom(
                            foregroundColor: TongdonDesignTokens.headline,
                            side: BorderSide(
                              color: widget.accentColor.withValues(alpha: 0.55),
                            ),
                            padding: const EdgeInsets.symmetric(
                                horizontal: 18, vertical: 14),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(3),
                            ),
                          ),
                          onPressed: activeShow != null &&
                                  widget.onTitleSelected != null
                              ? () => widget.onTitleSelected!(activeShow)
                              : null,
                          icon: const Icon(Icons.add, size: 16),
                          label: const Text(
                            'MY LIST',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 0.7,
                            ),
                          ),
                        ),
                        TextButton.icon(
                          style: TextButton.styleFrom(
                            foregroundColor: TongdonDesignTokens.headline,
                            padding: const EdgeInsets.symmetric(
                                horizontal: 14, vertical: 14),
                          ),
                          onPressed: activeShow != null &&
                                  widget.onTitleSelected != null
                              ? () => widget.onTitleSelected!(activeShow)
                              : null,
                          icon: const Icon(Icons.movie_outlined, size: 16),
                          label: const Text(
                            'TRAILER',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 0.7,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildEpisodeCard(
    BuildContext context,
    TitleSummaryDto ep,
    int fallbackSeason,
  ) {
    final seasonNum = ep.seasonNumber ?? fallbackSeason;
    final epNum = ep.episodeNumber ?? 1;
    final codeLabel =
        'S${seasonNum.toString().padLeft(2, '0')} E${epNum.toString().padLeft(2, '0')}';
    final epArtworkUrl = DesktopArtworkScope.backdropFor(context, ep) ??
        DesktopArtworkScope.posterFor(context, ep) ??
        DesktopMockArtwork.posterFor(ep);
    final epFallback = Container(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            TongdonDesignTokens.surfaceDarkBadge,
            TongdonDesignTokens.ink,
          ],
        ),
      ),
    );

    return SizedBox(
      width: widget.compact ? 240 : 276,
      child: Material(
        color: TongdonDesignTokens.surfaceDarkElevated,
        borderRadius: BorderRadius.circular(6),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          key: ValueKey('desktop-episode-${widget.section.id}-${ep.id}'),
          onTap: widget.onTitleSelected == null
              ? null
              : () => widget.onTitleSelected!(ep),
          child: Container(
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(6),
              border: Border.all(
                color: TongdonDesignTokens.line.withValues(alpha: 0.65),
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Container(
                  height: 2.5,
                  color: widget.accentColor,
                ),
                AspectRatio(
                  aspectRatio: 16 / 9,
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      _artworkImage(epArtworkUrl, epFallback),
                      Center(
                        child: Container(
                          width: 36,
                          height: 36,
                          decoration: BoxDecoration(
                            color:
                                TongdonDesignTokens.ink.withValues(alpha: 0.72),
                            borderRadius: BorderRadius.circular(4),
                            border: Border.all(
                              color: widget.accentColor.withValues(alpha: 0.7),
                            ),
                          ),
                          child: Icon(
                            Icons.play_arrow,
                            color: widget.accentColor,
                            size: 20,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(12, 10, 12, 12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            codeLabel,
                            style: TextStyle(
                              color: widget.accentColor,
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 0.5,
                            ),
                          ),
                          Text(
                            ep.maturityRating.toUpperCase(),
                            style: const TextStyle(
                              color: TongdonDesignTokens.mutedAa,
                              fontSize: 11,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(
                        ep.title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: TongdonDesignTokens.headline,
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final section = widget.section;
    final allItems = section.items;

    final rawSeriesItems = allItems.where((item) {
      final t = item.type.toLowerCase();
      return t == 'series' || t == 'show' || t == 'tv_show';
    }).toList();
    final seriesItems = section.maxItems == null
        ? rawSeriesItems
        : rawSeriesItems.take(section.maxItems!).toList();
    final seasonItems = allItems
        .where((item) => item.type.toLowerCase() == 'season')
        .toList();
    final episodeItems = allItems.where((item) {
      final t = item.type.toLowerCase();
      return t != 'series' && t != 'show' && t != 'tv_show' && t != 'season';
    }).toList();

    final showIndex = seriesItems.isEmpty
        ? 0
        : _activeShowIndex.clamp(0, seriesItems.length - 1);
    final activeShow =
        seriesItems.isNotEmpty ? seriesItems[showIndex] : null;
    final seasonTabs =
        _buildSeasonTabs(seasonItems, episodeItems, activeShow);
    final seasonIdx = seasonTabs.isEmpty
        ? 0
        : _selectedSeasonIndex.clamp(0, seasonTabs.length - 1);
    final activeSeason =
        seasonTabs.isNotEmpty ? seasonTabs[seasonIdx] : null;
    final visibleEpisodes = activeSeason?.episodes ?? const <TitleSummaryDto>[];

    final showHero = activeShow != null ||
        (section.headline?.trim().isNotEmpty ?? false) ||
        (section.subheadline?.trim().isNotEmpty ?? false) ||
        (section.artworkUrl?.trim().isNotEmpty ?? false);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.only(top: 24, bottom: 12),
          child: Text(
            section.title,
            key: ValueKey('desktop-section-title-${section.id}'),
            textAlign: TextAlign.center,
            style: const TextStyle(
              color: TongdonDesignTokens.headline,
              fontSize: 18,
              fontWeight: FontWeight.w700,
              letterSpacing: 0.3,
            ),
          ),
        ),
        if (seriesItems.length > 1) ...[
          SizedBox(
            height: 88,
            child: ListView.separated(
              controller: _showRailController,
              scrollDirection: Axis.horizontal,
              itemCount: seriesItems.length,
              separatorBuilder: (_, __) => const SizedBox(width: 10),
              itemBuilder: (context, index) => _buildShowThumbnail(
                context,
                seriesItems[index],
                selected: index == showIndex,
              ),
            ),
          ),
          const SizedBox(height: 14),
        ],
        if (showHero) ...[
          AnimatedSwitcher(
            duration: const Duration(milliseconds: 350),
            switchInCurve: Curves.easeOutCubic,
            switchOutCurve: Curves.easeInCubic,
            transitionBuilder: (child, animation) => FadeTransition(
              opacity: animation,
              child: SlideTransition(
                position: Tween<Offset>(
                  begin: const Offset(0.02, 0),
                  end: Offset.zero,
                ).animate(animation),
                child: child,
              ),
            ),
            child: KeyedSubtree(
              key: ValueKey(
                  'desktop-season-hero-anim-${section.id}-${activeShow?.id ?? 'default'}'),
              child: _buildHeroSpotlight(
                context,
                activeShow: activeShow,
                seasonTabs: seasonTabs,
                firstEpisode: visibleEpisodes.isNotEmpty
                    ? visibleEpisodes.first
                    : (episodeItems.isNotEmpty ? episodeItems.first : null),
              ),
            ),
          ),
          const SizedBox(height: 18),
        ],
        if (seasonTabs.isNotEmpty)
          Container(
            decoration: const BoxDecoration(
              border: Border(
                bottom: BorderSide(color: TongdonDesignTokens.line),
              ),
            ),
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  for (var i = 0; i < seasonTabs.length; i++)
                    InkWell(
                      key: ValueKey('desktop-season-tab-${section.id}-$i'),
                      onTap: () {
                        setState(() => _selectedSeasonIndex = i);
                        if (_episodeRailController.hasClients) {
                          _episodeRailController.jumpTo(0);
                        }
                      },
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 220),
                        curve: Curves.easeOutCubic,
                        margin: const EdgeInsets.only(right: 26),
                        padding: const EdgeInsets.only(top: 10, bottom: 12),
                        decoration: BoxDecoration(
                          border: Border(
                            bottom: BorderSide(
                              color: i == seasonIdx
                                  ? widget.accentColor
                                  : Colors.transparent,
                              width: 2.5,
                            ),
                          ),
                        ),
                        child: AnimatedDefaultTextStyle(
                          duration: const Duration(milliseconds: 200),
                          style: TextStyle(
                            color: i == seasonIdx
                                ? TongdonDesignTokens.headline
                                : TongdonDesignTokens.mutedAa,
                            fontSize: 12,
                            fontWeight: i == seasonIdx
                                ? FontWeight.w700
                                : FontWeight.w600,
                            letterSpacing: 0.8,
                          ),
                          child: Text(seasonTabs[i].label),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
        const SizedBox(height: 18),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(
              'EPISODES (${visibleEpisodes.length})',
              key: ValueKey('desktop-season-episodes-count-${section.id}'),
              style: const TextStyle(
                color: TongdonDesignTokens.headline,
                fontSize: 15,
                fontWeight: FontWeight.w700,
                letterSpacing: 0.6,
              ),
            ),
            if (visibleEpisodes.isNotEmpty)
              Row(
                children: [
                  _DesktopRailArrowButton(
                    key: ValueKey('desktop-season-prev-${section.id}'),
                    icon: Icons.chevron_left,
                    onTap: () => _scrollEpisodeRail(-1),
                  ),
                  const SizedBox(width: 8),
                  _DesktopRailArrowButton(
                    key: ValueKey('desktop-season-next-${section.id}'),
                    icon: Icons.chevron_right,
                    onTap: () => _scrollEpisodeRail(1),
                  ),
                ],
              ),
          ],
        ),
        const SizedBox(height: 14),
        AnimatedSwitcher(
          duration: const Duration(milliseconds: 280),
          switchInCurve: Curves.easeOutCubic,
          switchOutCurve: Curves.easeInCubic,
          transitionBuilder: (child, animation) => FadeTransition(
            opacity: animation,
            child: SlideTransition(
              position: Tween<Offset>(
                begin: const Offset(0.03, 0),
                end: Offset.zero,
              ).animate(animation),
              child: child,
            ),
          ),
          child: KeyedSubtree(
            key: ValueKey(
                'desktop-season-episodes-anim-${section.id}-${activeShow?.id ?? 'default'}-$seasonIdx'),
            child: visibleEpisodes.isEmpty
                ? const _DesktopEmptyMessage(
                    message: 'No episodes available yet.')
                : SizedBox(
                    height: widget.compact ? 214 : 234,
                    child: ListView.separated(
                      controller: _episodeRailController,
                      scrollDirection: Axis.horizontal,
                      itemCount: visibleEpisodes.length,
                      separatorBuilder: (_, __) => const SizedBox(width: 14),
                      itemBuilder: (context, index) => _buildEpisodeCard(
                        context,
                        visibleEpisodes[index],
                        seasonIdx + 1,
                      ),
                    ),
                  ),
          ),
        ),
      ],
    );
  }
}

class _DesktopRailArrowButton extends StatelessWidget {
  const _DesktopRailArrowButton({
    super.key,
    required this.icon,
    required this.onTap,
  });

  final IconData icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: TongdonDesignTokens.surfaceDarkBadge,
      borderRadius: BorderRadius.circular(4),
      child: InkWell(
        borderRadius: BorderRadius.circular(4),
        onTap: onTap,
        child: Container(
          width: 32,
          height: 32,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(4),
            border: Border.all(color: TongdonDesignTokens.line),
          ),
          child: Icon(
            icon,
            size: 18,
            color: TongdonDesignTokens.headline,
          ),
        ),
      ),
    );
  }
}


/// Full listing of every title bound to a card slider section, opened from the
/// "See More" action at the end of the section's title bar.
class _DesktopSeeMoreDialog extends StatelessWidget {
  const _DesktopSeeMoreDialog({
    required this.section,
    required this.accentColor,
    this.onTitleSelected,
  });

  final ExperienceSectionDto section;
  final Color accentColor;
  final ValueChanged<TitleSummaryDto>? onTitleSelected;

  @override
  Widget build(BuildContext context) {
    final items = section.items;
    final landscape = section.cardStyle == 'landscape_16_9' ||
        section.type == 'main_card_slider' ||
        section.type == 'hero_carousel';
    final ranked = section.type == 'top_ten_slider' ||
        section.cardStyle == 'top_10_ranked';
    final showRanks = ranked && section.showRankNumbers != false;
    return Dialog(
      key: ValueKey('desktop-see-more-${section.id}'),
      clipBehavior: Clip.antiAlias,
      backgroundColor: TongdonDesignTokens.surfaceDarkCanvas,
      insetPadding: const EdgeInsets.symmetric(horizontal: 32, vertical: 40),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(18),
        side: const BorderSide(color: TongdonDesignTokens.line),
      ),
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxWidth: 1120,
          maxHeight: MediaQuery.sizeOf(context).height * 0.82,
        ),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(24, 18, 16, 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      section.title,
                      key: ValueKey('desktop-see-more-title-${section.id}'),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: TongdonDesignTokens.headline,
                        fontSize: 20,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.3,
                      ),
                    ),
                  ),
                  IconButton(
                    key: ValueKey('desktop-see-more-close-${section.id}'),
                    tooltip: 'Close',
                    onPressed: () => Navigator.of(context).pop(),
                    icon: const Icon(Icons.close_rounded, size: 20),
                    color: TongdonDesignTokens.body,
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Flexible(
                child: items.isEmpty
                    ? const _DesktopEmptyMessage(
                        message: 'No titles available yet.')
                    : SingleChildScrollView(
                        padding: const EdgeInsets.only(
                            right: 8, top: 6, bottom: 6),
                        child: LayoutBuilder(
                          builder: (context, constraints) {
                            final targetWidth = landscape ? 288.0 : 176.0;
                            final gap = landscape ? 18.0 : 16.0;
                            final columns =
                                (constraints.maxWidth / targetWidth).floor();
                            final count = columns.clamp(1, 8);
                            final width = ((constraints.maxWidth -
                                        gap * (count - 1)) /
                                    count)
                                .clamp(132.0, landscape ? 320.0 : 208.0);
                            return Wrap(
                              spacing: gap,
                              runSpacing: 22,
                              children: [
                                for (var i = 0; i < items.length; i++)
                                  DesktopTitleCard(
                                    sectionId: '${section.id}-see-more',
                                    item: items[i],
                                    width: width,
                                    landscape: landscape,
                                    rank: showRanks ? i + 1 : null,
                                    accentColor: accentColor,
                                    onTap: onTitleSelected == null
                                        ? null
                                        : () {
                                            Navigator.of(context).pop();
                                            onTitleSelected!(items[i]);
                                          },
                                  ),
                              ],
                            );
                          },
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

class _DesktopTitleTabs extends StatefulWidget {
  const _DesktopTitleTabs({
    required this.section,
    required this.accentColor,
    this.onTitleSelected,
  });

  final ExperienceSectionDto section;
  final Color accentColor;
  final ValueChanged<TitleSummaryDto>? onTitleSelected;

  @override
  State<_DesktopTitleTabs> createState() => _DesktopTitleTabsState();
}

class _DesktopTitleTabsState extends State<_DesktopTitleTabs> {
  int _selectedIndex = 0;

  @override
  Widget build(BuildContext context) {
    final allItems = widget.section.items;
    final seasons = allItems
        .where((item) => item.type.toLowerCase() == 'season')
        .toList();
    final episodes = allItems
        .where((item) => item.type.toLowerCase() != 'season')
        .toList();
    final hasSeasonHierarchy = seasons.isNotEmpty && episodes.isNotEmpty;

    final tabItems = hasSeasonHierarchy
        ? seasons
        : (widget.section.maxItems == null
            ? allItems
            : allItems.take(widget.section.maxItems!).toList());

    if (tabItems.isEmpty) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 24),
            child: Text(
              widget.section.title,
              textAlign: TextAlign.center,
              style: const TextStyle(
                color: TongdonDesignTokens.headline,
                fontSize: 22,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          const _DesktopEmptyMessage(message: 'No episodes available yet.'),
        ],
      );
    }
    final index = _selectedIndex.clamp(0, tabItems.length - 1);
    final selected = tabItems[index];
    final seasonEpisodes = hasSeasonHierarchy
        ? episodes
            .where((ep) => ep.parentTitleId == selected.id)
            .take(widget.section.maxItems ?? episodes.length)
            .toList()
        : const <TitleSummaryDto>[];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.only(top: 30, bottom: 14),
          child: SizedBox(
            width: double.infinity,
            child: Text(
              widget.section.title,
              key: ValueKey('desktop-section-title-${widget.section.id}'),
              textAlign: TextAlign.center,
              style: const TextStyle(
                color: TongdonDesignTokens.headline,
                fontSize: 24,
                fontWeight: FontWeight.w700,
                letterSpacing: 0.4,
              ),
            ),
          ),
        ),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.symmetric(horizontal: 12),
          child: Row(
            children: [
              for (var i = 0; i < tabItems.length; i++)
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: _DesktopTagChip(
                    key: ValueKey('desktop-tab-${widget.section.id}-$i'),
                    label: tabItems[i].title,
                    selected: index == i,
                    accentColor: widget.accentColor,
                    onTap: () => setState(() => _selectedIndex = i),
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 18),
        if (hasSeasonHierarchy)
          if (seasonEpisodes.isEmpty)
            const _DesktopEmptyMessage(message: 'No episodes available yet.')
          else
            Column(
              children: [
                for (final ep in seasonEpisodes)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Material(
                      color: TongdonDesignTokens.surfaceDarkBadge
                          .withValues(alpha: 0.45),
                      borderRadius: BorderRadius.circular(12),
                      child: InkWell(
                        key: ValueKey(
                            'desktop-tab-episode-${widget.section.id}-${ep.id}'),
                        borderRadius: BorderRadius.circular(12),
                        onTap: widget.onTitleSelected == null
                            ? null
                            : () => widget.onTitleSelected!(ep),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 16, vertical: 12),
                          child: Row(
                            children: [
                              Icon(Icons.play_circle_outline,
                                  color: widget.accentColor),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      ep.title,
                                      maxLines: 2,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        color: TongdonDesignTokens.headline,
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                    const SizedBox(height: 2),
                                    Text(
                                      ep.episodeNumber != null
                                          ? 'Episode ${ep.episodeNumber} · ${ep.maturityRating}'
                                          : '${ep.type} · ${ep.maturityRating}',
                                      style: const TextStyle(
                                        color: TongdonDesignTokens.mutedAa,
                                        fontSize: 12,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              const Icon(Icons.chevron_right,
                                  color: TongdonDesignTokens.mutedAa),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            )
        else
          Center(
            child: DesktopTitleCard(
              sectionId: '${widget.section.id}-tab',
              item: selected,
              width: 320,
              landscape: true,
              accentColor: widget.accentColor,
              onTap: widget.onTitleSelected == null
                  ? null
                  : () => widget.onTitleSelected!(selected),
            ),
          ),
      ],
    );
  }
}

class _DesktopTagChip extends StatelessWidget {
  const _DesktopTagChip({
    super.key,
    required this.label,
    required this.selected,
    required this.accentColor,
    this.onTap,
  });

  final String label;
  final bool selected;
  final Color accentColor;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: selected ? accentColor : TongdonDesignTokens.surfaceDarkBadge,
      shape: const StadiumBorder(),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
          child: Text(
            label,
            style: TextStyle(
              color: selected
                  ? TongdonDesignTokens.onAccent
                  : TongdonDesignTokens.body,
              fontSize: 13,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      ),
    );
  }
}

class DesktopTitleCard extends StatefulWidget {
  const DesktopTitleCard({
    super.key,
    required this.sectionId,
    required this.item,
    required this.width,
    required this.accentColor,
    this.landscape = false,
    this.rank,
    this.progressSeconds,
    this.durationSeconds,
    this.onTap,
    this.onHoverChanged,
  });

  final String sectionId;
  final TitleSummaryDto item;
  final double width;
  final Color accentColor;
  final bool landscape;
  final int? rank;
  final int? progressSeconds;
  final int? durationSeconds;
  final VoidCallback? onTap;
  final ValueChanged<bool>? onHoverChanged;

  @override
  State<DesktopTitleCard> createState() => _DesktopTitleCardState();
}

class _DesktopTitleCardState extends State<DesktopTitleCard> {
  bool _hovered = false;
  bool _focused = false;
  bool _inPlaylist = false;

  void _setHovered(bool value) {
    if (_hovered == value) return;
    setState(() => _hovered = value);
    widget.onHoverChanged?.call(value);
  }

  @override
  Widget build(BuildContext context) {
    final playlistScope = DesktopPlaylistScope.maybeOf(context);
    final inPlaylist = playlistScope?.contains(widget.item.slug) ?? _inPlaylist;
    final showActions = _hovered || _focused;
    final posterHeight =
        widget.landscape ? widget.width * 9 / 16 : widget.width * 3 / 2;
    final progress = widget.progressSeconds;
    final duration = widget.durationSeconds;
    final progressFraction =
        (progress != null && duration != null && duration > 0)
            ? (progress / duration).clamp(0.0, 1.0)
            : null;

    final poster = Stack(
      children: [
        Container(
          width: widget.width,
          height: posterHeight,
          clipBehavior: Clip.antiAlias,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(widget.landscape ? 12 : 14),
            border: Border.all(
              color:
                  showActions ? widget.accentColor : TongdonDesignTokens.line,
              width: showActions ? 2 : 1,
            ),
            boxShadow: showActions
                ? [
                    BoxShadow(
                      color: widget.accentColor.withValues(alpha: 0.28),
                      blurRadius: 22,
                      offset: const Offset(0, 10),
                    ),
                  ]
                : const [],
          ),
          child: Stack(
            fit: StackFit.expand,
            children: [
              _PosterPlaceholder.forTitle(
                widget.item,
                landscape: widget.landscape,
              ),
              const DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [
                      Color(0x33000000),
                      Color(0x00000000),
                      Color(0x99000000)
                    ],
                    stops: [0, 0.55, 1],
                  ),
                ),
              ),
              if (widget.rank != null)
                Positioned(
                  left: 10,
                  bottom: 6,
                  child: IgnorePointer(
                    child: Text(
                      '${widget.rank}',
                      key: ValueKey(
                          'desktop-rank-${widget.sectionId}-${widget.item.id}'),
                      style: TextStyle(
                        color: TongdonDesignTokens.headline,
                        fontSize: widget.landscape ? 44 : 56,
                        fontWeight: FontWeight.w900,
                        height: 1,
                        shadows: [
                          const Shadow(color: Colors.black, blurRadius: 10),
                          Shadow(
                            color: widget.accentColor.withValues(alpha: 0.85),
                            blurRadius: 18,
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              Positioned(
                top: 8,
                left: 8,
                right: 8,
                child: IgnorePointer(
                  ignoring: !showActions,
                  child: AnimatedOpacity(
                    key: ValueKey(
                        'desktop-card-actions-${widget.sectionId}-${widget.item.id}'),
                    opacity: showActions ? 1 : 0,
                    duration: const Duration(milliseconds: 160),
                    child: Row(
                      children: [
                        _PosterAction(
                          key: ValueKey(
                              'desktop-card-play-${widget.sectionId}-${widget.item.id}'),
                          icon: Icons.play_arrow_rounded,
                          tooltip: 'Play ${widget.item.title}',
                          onTap: widget.onTap,
                        ),
                        const SizedBox(width: 6),
                        _PosterAction(
                          key: ValueKey(
                              'desktop-card-add-${widget.sectionId}-${widget.item.id}'),
                          icon: inPlaylist
                              ? Icons.check_rounded
                              : Icons.add_rounded,
                          tooltip:
                              inPlaylist ? 'In playlist' : 'Add to playlist',
                          onTap: () {
                            if (playlistScope != null) {
                              unawaited(playlistScope.add(widget.item));
                            } else {
                              setState(() => _inPlaylist = !_inPlaylist);
                            }
                          },
                        ),
                        const SizedBox(width: 6),
                        _PosterAction(
                          key: ValueKey(
                              'desktop-card-info-${widget.sectionId}-${widget.item.id}'),
                          icon: Icons.info_outline_rounded,
                          tooltip: 'Title details',
                          onTap: widget.onTap,
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ],
    );

    final meta = progress != null && duration != null && duration > 0
        ? '${progress}s / ${duration}s'
        : '${widget.item.type} · ${widget.item.maturityRating}';

    return Semantics(
      button: widget.onTap != null,
      label: 'Open ${widget.item.title}',
      child: MouseRegion(
        onEnter: (_) => _setHovered(true),
        onExit: (_) => _setHovered(false),
        child: Focus(
          onFocusChange: (focused) => setState(() => _focused = focused),
          child: GestureDetector(
            key: ValueKey('desktop-card-${widget.sectionId}-${widget.item.id}'),
            behavior: HitTestBehavior.opaque,
            onTap: widget.onTap,
            child: AnimatedScale(
              key: ValueKey(
                  'desktop-zoom-${widget.sectionId}-${widget.item.id}'),
              scale: _hovered || _focused ? 1.06 : 1.0,
              duration: const Duration(milliseconds: 180),
              curve: Curves.easeOutCubic,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  poster,
                  const SizedBox(height: 8),
                  SizedBox(
                    width: widget.width,
                    child: Text(
                      widget.item.title,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: TongdonDesignTokens.headline,
                        fontSize: 13,
                        height: 1.25,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                  const SizedBox(height: 3),
                  SizedBox(
                    width: widget.width,
                    child: Text(
                      meta,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: TongdonDesignTokens.mutedAa,
                        fontSize: 11,
                      ),
                    ),
                  ),
                  if (progressFraction != null) ...[
                    const SizedBox(height: 6),
                    SizedBox(
                      width: widget.width,
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(99),
                        child: LinearProgressIndicator(
                          value: progressFraction,
                          minHeight: 4,
                          backgroundColor: TongdonDesignTokens.surfaceDarkBadge,
                          color: widget.accentColor,
                        ),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _PosterAction extends StatelessWidget {
  const _PosterAction(
      {super.key, required this.icon, required this.tooltip, this.onTap});

  final IconData icon;
  final String tooltip;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: tooltip,
      child: Material(
        color: const Color(0xCC0C0C0C),
        shape: const CircleBorder(),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: SizedBox(
            width: 28,
            height: 28,
            child: Icon(icon, size: 18, color: TongdonDesignTokens.headline),
          ),
        ),
      ),
    );
  }
}

class _PosterPlaceholder extends StatelessWidget {
  const _PosterPlaceholder.forTitle(this.item, {this.landscape = false});

  final TitleSummaryDto? item;
  final bool landscape;

  static const _palettes = [
    [Color(0xFF3A0D16), Color(0xFF12070A)],
    [Color(0xFF102A43), Color(0xFF060B12)],
    [Color(0xFF1B3A2F), Color(0xFF070F0C)],
    [Color(0xFF3B2A12), Color(0xFF120D06)],
    [Color(0xFF2A1840), Color(0xFF0B0712)],
    [Color(0xFF12323A), Color(0xFF061012)],
  ];

  @override
  Widget build(BuildContext context) {
    final seed = (item?.id ?? '').hashCode ^ (item?.title ?? '').hashCode;
    final palette = _palettes[seed.abs() % _palettes.length];
    final initials = initialsFor(item?.title ?? '');
    final placeholder = DecoratedBox(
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
          DecoratedBox(
            decoration: BoxDecoration(
              gradient: RadialGradient(
                center: const Alignment(-0.55, -0.6),
                radius: 1.1,
                colors: [
                  palette.first.withValues(alpha: 0.75),
                  palette.last.withValues(alpha: 0.0),
                ],
              ),
            ),
          ),
          Center(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.movie_creation_outlined,
                    color: Color(0xB3FFFFFF), size: 32),
                const SizedBox(height: 8),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  child: Text(
                    initials,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: Color(0xE6FFFFFF),
                      fontSize: 20,
                      fontWeight: FontWeight.w900,
                      letterSpacing: 2.4,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
    final artworkKey = item == null
        ? null
        : ValueKey('desktop-artwork-${item!.type}-${item!.slug}');
    final realUrl = item == null
        ? null
        : (landscape
            ? DesktopArtworkScope.stillFor(context, item)
            : DesktopArtworkScope.posterFor(context, item));
    final asset = landscape
        ? DesktopMockArtwork.stillFor(item)
        : DesktopMockArtwork.posterFor(item);
    // Real Admin/TMDb artwork wins; the bundled sample and deterministic
    // gradient placeholder stay visible when no URL exists or it fails.
    if (realUrl != null) {
      return Stack(
        fit: StackFit.expand,
        children: [
          placeholder,
          CachedMediaImage(
            realUrl,
            key: artworkKey,
            fit: BoxFit.cover,
            errorBuilder: (_, __, ___) => const SizedBox.shrink(),
          ),
        ],
      );
    }
    if (asset == null) return placeholder;
    return Stack(
      fit: StackFit.expand,
      children: [
        placeholder,
        Image.asset(
          asset,
          key: artworkKey,
          fit: BoxFit.cover,
          errorBuilder: (_, __, ___) => const SizedBox.shrink(),
        ),
      ],
    );
  }
}

class _PersonPlaceholder extends StatelessWidget {
  const _PersonPlaceholder({required this.name});

  final String name;

  @override
  Widget build(BuildContext context) {
    final initials = ColoredBox(
      color: TongdonDesignTokens.surfaceDarkBadge,
      child: Center(
        child: Text(
          initialsFor(name),
          style: const TextStyle(
            color: TongdonDesignTokens.headline,
            fontSize: 20,
            fontWeight: FontWeight.w700,
          ),
        ),
      ),
    );
    final asset = DesktopMockArtwork.castPortraitFor(name);
    if (asset == null) return initials;
    return Stack(
      fit: StackFit.expand,
      children: [
        initials,
        Image.asset(
          asset,
          fit: BoxFit.cover,
          errorBuilder: (_, __, ___) => const SizedBox.shrink(),
        ),
      ],
    );
  }
}

class _DesktopHeroBanner extends StatefulWidget {
  const _DesktopHeroBanner({
    required this.section,
    required this.accentColor,
    required this.compact,
    this.fillViewport = false,
    this.onCtaSelected,
    this.onTitleSelected,
  });

  final ExperienceSectionDto section;
  final Color accentColor;
  final bool compact;
  final bool fillViewport;
  final ValueChanged<String>? onCtaSelected;
  final ValueChanged<TitleSummaryDto>? onTitleSelected;

  @override
  State<_DesktopHeroBanner> createState() => _DesktopHeroBannerState();
}

class _DesktopHeroBannerState extends State<_DesktopHeroBanner> {
  int _activeIndex = 0;
  final ScrollController _railController = ScrollController();

  @override
  void dispose() {
    _railController.dispose();
    super.dispose();
  }

  // Drives the poster rail so it slides to keep the active card in view
  // whenever pagination or a card tap changes the active item.
  void _scrollRailToActive(int index, double cardWidth) {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!_railController.hasClients) return;
      final step = cardWidth + 16;
      final target = (index * step).clamp(
        0.0,
        _railController.position.maxScrollExtent,
      );
      _railController.animateTo(
        target,
        duration: const Duration(milliseconds: 450),
        curve: Curves.easeInOut,
      );
    });
  }

  String _typeLabel(String raw) {
    final value = raw.trim();
    if (value.isEmpty) return '';
    return '${value[0].toUpperCase()}${value.substring(1).toLowerCase()}';
  }

  String _twoDigit(int index) => (index + 1).toString().padLeft(2, '0');

  List<TitleSummaryDto> get _items {
    final maxItems = widget.section.maxItems;
    return maxItems == null
        ? widget.section.items
        : widget.section.items.take(maxItems).toList();
  }

  void _activate(int index) {
    if (index < 0 || index >= _items.length || index == _activeIndex) return;
    setState(() => _activeIndex = index);
    final viewport = MediaQuery.sizeOf(context);
    final heroHeight = widget.fillViewport
        ? viewport.height
        : (viewport.height * 0.5).clamp(320.0, 560.0).toDouble();
    final cardWidth = widget.compact
        ? 150.0
        : (heroHeight * 0.22).clamp(170.0, 240.0).toDouble();
    _scrollRailToActive(index, cardWidth);
  }

  void _step(int delta) {
    final length = _items.length;
    if (length == 0) return;
    _activate((_activeIndex + delta) % length);
  }

  @override
  Widget build(BuildContext context) {
    final section = widget.section;
    final accentColor = widget.accentColor;
    final compact = widget.compact;
    final onCtaSelected = widget.onCtaSelected;
    final onTitleSelected = widget.onTitleSelected;
    final viewport = MediaQuery.sizeOf(context);
    // Leading page banners fit the screen (full window height and width) so
    // the banner and its actions are visible without scrolling.
    final height = widget.fillViewport
        ? viewport.height
        : (viewport.height * 0.5).clamp(320.0, 560.0);
    final items = _items;
    final index = items.isEmpty ? 0 : _activeIndex.clamp(0, items.length - 1);
    final firstItem = items.isEmpty ? null : items[index];
    // The hero is a showcase for the active bound title, so its title,
    // genres and description come from that title. The Admin-authored
    // section copy is only a fallback when the title carries no value.
    final activeTitle = firstItem?.title;
    final headline = (activeTitle != null && activeTitle.trim().isNotEmpty)
        ? activeTitle
        : (section.headline?.isNotEmpty ?? false)
            ? section.headline!
            : section.title;
    final titleSynopsis = DesktopArtworkScope.synopsisOf(context, firstItem);
    final subheadline = (titleSynopsis != null && titleSynopsis.isNotEmpty)
        ? titleSynopsis
        : section.subheadline;
    final adminArtwork = section.artworkUrl?.trim();
    final artwork = (adminArtwork != null && adminArtwork.isNotEmpty)
        ? adminArtwork
        : (firstItem == null
                ? null
                : DesktopArtworkScope.backdropFor(context, firstItem)) ??
            DesktopArtworkScope.featuredBackdrop(context);
    // Canonical widget rules (CR-030): Admin overrides win; otherwise the
    // active bound title drives the CTA (`Watch {title}` → `/watch/{id}`).
    final ctaHref = (section.ctaHref?.trim().isNotEmpty ?? false)
        ? section.ctaHref!.trim()
        : firstItem != null
            ? '/watch/${firstItem.id}'
            : '';
    final ctaLabel = (section.ctaLabel?.trim().isNotEmpty ?? false)
        ? section.ctaLabel!.trim()
        : firstItem != null
            ? 'Watch ${firstItem.title}'
            : '';
    final seedTitle = firstItem?.title ?? headline;
    // Genre line: the active title's hydrated genres win; the section's
    // authored genres are the fallback. Never invent genres.
    final titleGenres = DesktopArtworkScope.genresOf(context, firstItem);
    final heroGenres = titleGenres.isNotEmpty ? titleGenres : section.genres;
    final genreLine =
        heroGenres.isEmpty ? '' : 'Genre: ${heroGenres.join(', ')}';

    Widget backdrop() {
      final placeholder = Stack(
        fit: StackFit.expand,
        children: [
          DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  accentColor.withValues(alpha: 0.45),
                  const Color(0xFF1A0C12),
                  const Color(0xFF07070A),
                ],
              ),
            ),
          ),
          DecoratedBox(
            decoration: BoxDecoration(
              gradient: RadialGradient(
                center: const Alignment(0.62, -0.35),
                radius: 0.85,
                colors: [
                  accentColor.withValues(alpha: 0.34),
                  accentColor.withValues(alpha: 0.0),
                ],
              ),
            ),
          ),
          Positioned(
            right: compact ? -30 : 60,
            top: compact ? 30 : 48,
            child: Icon(
              Icons.movie_filter_outlined,
              size: compact ? 160 : 230,
              color: Colors.white.withValues(alpha: 0.08),
            ),
          ),
          Positioned(
            right: compact ? 18 : 120,
            bottom: compact ? 24 : 44,
            child: IgnorePointer(
              child: Text(
                initialsFor(seedTitle),
                style: TextStyle(
                  color: Colors.white.withValues(alpha: 0.07),
                  fontSize: compact ? 84 : 130,
                  fontWeight: FontWeight.w900,
                  height: 1,
                ),
              ),
            ),
          ),
        ],
      );
      if (artwork != null &&
          artwork.isNotEmpty &&
          (firstItem == null || index == 0)) {
        return CachedMediaImage(
          artwork,
          key: ValueKey('desktop-hero-artwork-${section.id}'),
          fit: BoxFit.cover,
          errorBuilder: (_, __, ___) => placeholder,
          placeholder: placeholder,
        );
      }
      // No Admin artwork URL: dress mock/fallback banners with a bundled
      // sample banner for the active item, keeping the gradient placeholder
      // as the backstop.
      final mockAsset = firstItem != null
          ? DesktopMockArtwork.bannerFor(firstItem)
          : DesktopMockArtwork.bannerForSection(section);
      if (mockAsset == null) return placeholder;
      return Stack(
        fit: StackFit.expand,
        children: [
          placeholder,
          Image.asset(
            mockAsset,
            key: ValueKey(
                'desktop-hero-artwork-${section.id}-${firstItem?.id ?? 'none'}'),
            fit: BoxFit.cover,
            errorBuilder: (_, __, ___) => const SizedBox.shrink(),
          ),
        ],
      );
    }

    // Astral slider (CR-031): numbered portrait cards above the details row,
    // title label overlaid at the card's bottom edge, circular prev/next
    // pagination. No Today/Tomorrow headers and no section top header inside
    // the hero. Cards are sized off the hero height (reference proportions:
    // cards span most of the hero's lower half, titles sit inside them).
    final cardWidth = compact ? 150.0 : (height * 0.22).clamp(170.0, 240.0);
    final cardHeight = cardWidth * 1.42;

    Widget sliderCard(int i) {
      final item = items[i];
      final selected = i == index;
      final poster = DesktopMockArtwork.posterFor(item);
      final art = Stack(
        fit: StackFit.expand,
        children: [
          DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  accentColor.withValues(alpha: 0.35),
                  const Color(0xFF141419),
                ],
              ),
            ),
          ),
          if (poster != null)
            Image.asset(
              poster,
              fit: BoxFit.cover,
              errorBuilder: (_, __, ___) => const SizedBox.shrink(),
            ),
          Positioned.fill(
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: const [
                    Color(0x00000000),
                    Color(0xA6000000),
                  ],
                  stops: const [0.5, 1],
                ),
              ),
            ),
          ),
          Positioned(
            left: 12,
            right: 12,
            bottom: 12,
            child: IgnorePointer(
              child: Text(
                item.title,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: Colors.white.withValues(alpha: selected ? 0.97 : 0.82),
                  fontSize: compact ? 13 : 15,
                  fontWeight: FontWeight.w700,
                  height: 1.2,
                ),
              ),
            ),
          ),
        ],
      );
      return SizedBox(
        width: cardWidth,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              _twoDigit(i),
              key:
                  ValueKey('desktop-hero-card-number-${section.id}-${item.id}'),
              style: TextStyle(
                color: selected
                    ? TongdonDesignTokens.headline
                    : TongdonDesignTokens.mutedAa,
                fontSize: compact ? 14 : 16,
                fontWeight: FontWeight.w600,
                height: 1.2,
              ),
            ),
            const SizedBox(height: 8),
            Semantics(
              key: ValueKey('desktop-hero-card-${section.id}-${item.id}'),
              button: true,
              selected: selected,
              label: item.title,
              child: InkWell(
                borderRadius: BorderRadius.circular(14),
                onTap: () => _activate(i),
                child: Container(
                  height: cardHeight,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(
                      color: selected
                          ? accentColor
                          : TongdonDesignTokens.line.withValues(alpha: 0.6),
                      width: selected ? 2.5 : 1,
                    ),
                    boxShadow: selected
                        ? [
                            BoxShadow(
                              color: accentColor.withValues(alpha: 0.35),
                              blurRadius: 24,
                              offset: const Offset(0, 10),
                            ),
                          ]
                        : null,
                  ),
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(12),
                    child: art,
                  ),
                ),
              ),
            ),
          ],
        ),
      );
    }

    Widget pageButton(String name, IconData icon, VoidCallback onPressed) {
      return IconButton(
        key: ValueKey('desktop-hero-$name-${section.id}'),
        tooltip: name == 'prev' ? 'Previous slide' : 'Next slide',
        onPressed: onPressed,
        icon: Icon(icon),
        color: TongdonDesignTokens.headline,
        style: IconButton.styleFrom(
          backgroundColor: const Color(0x33000000),
          side: const BorderSide(color: Color(0x66FFFFFF)),
          fixedSize: const Size(44, 44),
        ),
      );
    }

    final banner = SizedBox(
      key: ValueKey('desktop-hero-${section.id}'),
      width: double.infinity,
      height: height,
      child: Stack(
        fit: StackFit.expand,
        children: [
          backdrop(),
          const DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.centerLeft,
                end: Alignment.centerRight,
                colors: [
                  Color(0xE60A0A0A),
                  Color(0x990A0A0A),
                  Color(0x140A0A0A)
                ],
                stops: [0, 0.55, 1],
              ),
            ),
          ),
          const DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [
                  Color(0x4D000000),
                  Color(0x00000000),
                  Color(0xCC000000)
                ],
                stops: [0, 0.45, 1],
              ),
            ),
          ),
          Padding(
            padding: EdgeInsets.fromLTRB(
              compact ? 20 : 56,
              compact ? 20 : 36,
              compact ? 20 : 56,
              compact ? 24 : 52,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Spacer(),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Expanded(
                      flex: items.length > 1 ? 6 : 1,
                      child: LayoutBuilder(
                        builder: (context, box) {
                          // The numbered block can be tall; when the hero is
                          // short (e.g. a later in-page banner) it switches to
                          // a denser scale so the copy never overflows.
                          final dense =
                              box.maxHeight.isFinite && box.maxHeight < 330;
                          final numberHeight = compact
                              ? 72.0
                              : (dense
                                  ? 72.0
                                  : (widget.fillViewport ? 150.0 : 104.0));
                          final numberWidth =
                              compact ? 130.0 : (dense ? 130.0 : 250.0);
                          final titleSize = compact
                              ? 30.0
                              : (dense
                                  ? 30.0
                                  : (height * 0.056).clamp(42.0, 60.0));
                          final bodyGap = dense ? 8.0 : (compact ? 12.0 : 14.0);
                          return Column(
                            mainAxisSize: MainAxisSize.min,
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              // Numbered layout (reference design):
                              // oversized outlined numeral at the top, a
                              // hairline rule, then a left-ruled block with a
                              // light-weight title, small paragraph and
                              // icon+caption actions.
                              if (firstItem != null) ...[
                                SizedBox(
                                  key: ValueKey(
                                      'desktop-hero-number-${section.id}'),
                                  width: numberWidth,
                                  height: numberHeight,
                                  child: CustomPaint(
                                    painter: _OutlinedNumberPainter(
                                      _twoDigit(index),
                                      fontSize: numberHeight,
                                    ),
                                  ),
                                ),
                                const SizedBox(height: 8),
                                Container(
                                  height: 1,
                                  width: double.infinity,
                                  color: const Color(0x40FFFFFF),
                                ),
                              ],
                              if (firstItem != null)
                                Container(
                                  margin: EdgeInsets.only(
                                      left: dense ? 14 : 22, top: 0),
                                  padding: EdgeInsets.only(
                                      left: compact ? 16 : 26,
                                      top: dense ? 10 : 16,
                                      bottom: 4),
                                  decoration: const BoxDecoration(
                                    border: Border(
                                      left:
                                          BorderSide(color: Color(0x40FFFFFF)),
                                    ),
                                  ),
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      Text(
                                        headline,
                                        maxLines: compact ? 3 : 2,
                                        overflow: TextOverflow.ellipsis,
                                        style: TextStyle(
                                          fontFamily: 'Montserrat',
                                          color: TongdonDesignTokens.headline,
                                          fontSize: titleSize,
                                          height: 1.1,
                                          fontWeight: FontWeight.w400,
                                          letterSpacing: -0.4,
                                        ),
                                      ),
                                      if (subheadline != null &&
                                          subheadline.isNotEmpty) ...[
                                        SizedBox(height: bodyGap),
                                        ConstrainedBox(
                                          constraints: const BoxConstraints(
                                              maxWidth: 520),
                                          child: Text(
                                            subheadline,
                                            maxLines:
                                                (compact || dense) ? 2 : 3,
                                            overflow: TextOverflow.ellipsis,
                                            style: TextStyle(
                                              fontFamily: 'Inter',
                                              color: TongdonDesignTokens.body
                                                  .withValues(alpha: 0.9),
                                              fontSize: compact ? 12.5 : 13.5,
                                              height: 1.5,
                                            ),
                                          ),
                                        ),
                                      ],
                                      if (!dense) ...[
                                        SizedBox(height: bodyGap + 2),
                                        Wrap(
                                          spacing: 12,
                                          runSpacing: 8,
                                          crossAxisAlignment:
                                              WrapCrossAlignment.center,
                                          children: [
                                            _HeroPill(
                                              label: _typeLabel(firstItem.type),
                                            ),
                                            if (firstItem.maturityRating
                                                .trim()
                                                .isNotEmpty)
                                              _HeroPill(
                                                label: firstItem.maturityRating
                                                    .trim()
                                                    .toUpperCase(),
                                              ),
                                            if (genreLine.isNotEmpty)
                                              Row(
                                                mainAxisSize: MainAxisSize.min,
                                                children: [
                                                  const Text(
                                                    'Genre:',
                                                    style: TextStyle(
                                                      fontFamily: 'Inter',
                                                      color: TongdonDesignTokens
                                                          .headline,
                                                      fontSize: 13,
                                                      fontWeight:
                                                          FontWeight.w600,
                                                    ),
                                                  ),
                                                  const SizedBox(width: 8),
                                                  Flexible(
                                                    child: Text(
                                                      heroGenres.join(', '),
                                                      maxLines: 1,
                                                      overflow:
                                                          TextOverflow.ellipsis,
                                                      style: TextStyle(
                                                        fontFamily: 'Inter',
                                                        color:
                                                            TongdonDesignTokens
                                                                .body
                                                                .withValues(
                                                                    alpha:
                                                                        0.95),
                                                        fontSize:
                                                            compact ? 12 : 13,
                                                        fontWeight:
                                                            FontWeight.w400,
                                                      ),
                                                    ),
                                                  ),
                                                ],
                                              ),
                                          ],
                                        ),
                                      ],
                                      if (ctaLabel.isNotEmpty) ...[
                                        SizedBox(height: dense ? 10 : 18),
                                        Wrap(
                                          spacing: dense ? 24 : 32,
                                          runSpacing: 10,
                                          children: [
                                            _HeroActionCell(
                                              key: ValueKey(
                                                  'desktop-cta-${section.id}'),
                                              icon: Icons
                                                  .play_circle_outline_rounded,
                                              label: ctaLabel,
                                              dense: dense,
                                              onTap: onCtaSelected == null
                                                  ? null
                                                  : () =>
                                                      onCtaSelected(ctaHref),
                                            ),
                                            if (onTitleSelected != null)
                                              _HeroActionCell(
                                                key: ValueKey(
                                                    'desktop-hero-info-${section.id}'),
                                                icon:
                                                    Icons.info_outline_rounded,
                                                label: 'More Info',
                                                dense: dense,
                                                onTap: () =>
                                                    onTitleSelected(firstItem),
                                              ),
                                          ],
                                        ),
                                      ],
                                    ],
                                  ),
                                )
                              else
                                Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Text(
                                      headline,
                                      maxLines: compact ? 3 : 2,
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(
                                        fontFamily: 'Montserrat',
                                        color: TongdonDesignTokens.headline,
                                        fontSize: titleSize,
                                        height: 1.1,
                                        fontWeight: FontWeight.w400,
                                        letterSpacing: -0.4,
                                      ),
                                    ),
                                    if (subheadline != null &&
                                        subheadline.isNotEmpty) ...[
                                      SizedBox(height: bodyGap),
                                      ConstrainedBox(
                                        constraints:
                                            const BoxConstraints(maxWidth: 520),
                                        child: Text(
                                          subheadline,
                                          maxLines: (compact || dense) ? 2 : 3,
                                          overflow: TextOverflow.ellipsis,
                                          style: TextStyle(
                                            fontFamily: 'Inter',
                                            color: TongdonDesignTokens.body
                                                .withValues(alpha: 0.9),
                                            fontSize: compact ? 12.5 : 13.5,
                                            height: 1.5,
                                          ),
                                        ),
                                      ),
                                    ],
                                    if (ctaLabel.isNotEmpty) ...[
                                      SizedBox(height: bodyGap + 6),
                                      Wrap(
                                        spacing: dense ? 24 : 32,
                                        runSpacing: 10,
                                        children: [
                                          _HeroActionCell(
                                            key: ValueKey(
                                                'desktop-cta-${section.id}'),
                                            icon: Icons
                                                .play_circle_outline_rounded,
                                            label: ctaLabel,
                                            dense: dense,
                                            onTap: onCtaSelected == null
                                                ? null
                                                : () => onCtaSelected(ctaHref),
                                          ),
                                        ],
                                      ),
                                    ],
                                  ],
                                ),
                            ],
                          );
                        },
                      ),
                    ),
                    if (items.length > 1) ...[
                      const SizedBox(width: 36),
                      Expanded(
                        flex: 5,
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            SingleChildScrollView(
                              controller: _railController,
                              scrollDirection: Axis.horizontal,
                              key:
                                  ValueKey('desktop-hero-slider-${section.id}'),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  for (var i = 0; i < items.length; i++) ...[
                                    sliderCard(i),
                                    if (i < items.length - 1)
                                      const SizedBox(width: 16),
                                  ],
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ],
                ),
                if (items.length > 1) ...[
                  const SizedBox(height: 22),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      pageButton('prev', Icons.chevron_left, () => _step(-1)),
                      const SizedBox(width: 12),
                      Transform.scale(
                        scale: 1.18,
                        child: pageButton(
                            'next', Icons.chevron_right, () => _step(1)),
                      ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
    if (widget.fillViewport) return banner;
    return ClipRRect(
      borderRadius: const BorderRadius.vertical(bottom: Radius.circular(24)),
      child: banner,
    );
  }
}

/// Paints the large two-digit hero index as a hollow outline (Astral
/// reference), instead of a solid thin-weight glyph that renders too small
/// and filled on Windows. Uses `PaintingStyle.stroke` with a light-weight
/// system font so the digits read as outlined at hero sizes.
class _OutlinedNumberPainter extends CustomPainter {
  _OutlinedNumberPainter(this.text, {required this.fontSize});

  final String text;
  final double fontSize;

  @override
  void paint(Canvas canvas, Size size) {
    final style = TextStyle(
      fontFamily: 'Montserrat',
      fontSize: fontSize,
      fontWeight: FontWeight.w600,
      height: 1,
      foreground: Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.4
        ..color = const Color(0xE6FFFFFF),
    );
    final painter = TextPainter(
      text: TextSpan(text: text, style: style),
      textDirection: TextDirection.ltr,
      maxLines: 1,
    )..layout();
    // Scale down only if the measured digits exceed the box, so the two
    // digits always fit on one line (never wrap/overflow).
    final scale = painter.width > size.width && painter.width > 0
        ? size.width / painter.width
        : 1.0;
    canvas.save();
    if (scale < 1) canvas.scale(scale);
    painter.paint(canvas, const Offset(0, 0));
    canvas.restore();
  }

  @override
  bool shouldRepaint(_OutlinedNumberPainter oldDelegate) =>
      oldDelegate.text != text || oldDelegate.fontSize != fontSize;
}

class _HeroActionCell extends StatelessWidget {
  const _HeroActionCell({
    super.key,
    required this.icon,
    required this.label,
    required this.onTap,
    this.dense = false,
  });

  final IconData icon;
  final String label;
  final VoidCallback? onTap;
  final bool dense;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(8),
      child: Padding(
        padding: EdgeInsets.symmetric(vertical: dense ? 2 : 6, horizontal: 2),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              icon,
              size: dense ? 24 : 28,
              color: TongdonDesignTokens.headline,
            ),
            SizedBox(height: dense ? 5 : 8),
            ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 150),
              child: Text(
                label,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontFamily: 'Inter',
                  color: TongdonDesignTokens.headline,
                  fontSize: dense ? 11.5 : 12.5,
                  fontWeight: FontWeight.w600,
                  height: 1.3,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _HeroPill extends StatelessWidget {
  const _HeroPill({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: const Color(0x4D000000),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: const Color(0x40FFFFFF)),
      ),
      child: Text(
        label,
        style: const TextStyle(
          color: TongdonDesignTokens.headline,
          fontSize: 11,
          fontWeight: FontWeight.w700,
          letterSpacing: 0.6,
        ),
      ),
    );
  }
}

class _DesktopPromoBanner extends StatelessWidget {
  const _DesktopPromoBanner({
    required this.section,
    required this.accentColor,
    required this.compact,
    this.fillViewport = false,
    this.onCtaSelected,
  });

  final ExperienceSectionDto section;
  final Color accentColor;
  final bool compact;
  final bool fillViewport;
  final ValueChanged<String>? onCtaSelected;

  Widget _cta() {
    final ctaLabel = section.ctaLabel;
    if (ctaLabel == null || ctaLabel.isEmpty) return const SizedBox.shrink();
    return FilledButton(
      key: ValueKey('desktop-cta-${section.id}'),
      style: FilledButton.styleFrom(
        backgroundColor: accentColor,
        foregroundColor: TongdonDesignTokens.onAccent,
        padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 14),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(999)),
      ),
      onPressed: onCtaSelected == null
          ? null
          : () => onCtaSelected!(section.ctaHref ?? ''),
      child:
          Text(ctaLabel, style: const TextStyle(fontWeight: FontWeight.w700)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final headline = (section.headline?.isNotEmpty ?? false)
        ? section.headline!
        : section.title;
    final subheadline = section.subheadline;
    final ctaLabel = section.ctaLabel;
    final firstItem = section.items.isEmpty ? null : section.items.first;
    final adminArtwork = section.artworkUrl?.trim();
    final artwork = (adminArtwork != null && adminArtwork.isNotEmpty)
        ? adminArtwork
        : (firstItem == null
                ? null
                : DesktopArtworkScope.backdropFor(context, firstItem)) ??
            DesktopArtworkScope.featuredBackdrop(context);
    if (fillViewport) {
      final viewport = MediaQuery.sizeOf(context);
      // A leading promo banner owns the whole screen, like the hero banner.
      return SizedBox(
        key: ValueKey('desktop-promo-${section.id}'),
        width: double.infinity,
        height: viewport.height,
        child: Stack(
          fit: StackFit.expand,
          children: [
            DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [
                    accentColor.withValues(alpha: 0.45),
                    const Color(0xFF1A0C12),
                    const Color(0xFF07070A),
                  ],
                ),
              ),
            ),
            DecoratedBox(
              decoration: BoxDecoration(
                gradient: RadialGradient(
                  center: const Alignment(0.62, -0.35),
                  radius: 0.85,
                  colors: [
                    accentColor.withValues(alpha: 0.34),
                    accentColor.withValues(alpha: 0.0),
                  ],
                ),
              ),
            ),
            Positioned(
              right: compact ? -30 : 60,
              top: compact ? 30 : 48,
              child: Icon(
                Icons.video_library_outlined,
                size: compact ? 160 : 230,
                color: Colors.white.withValues(alpha: 0.08),
              ),
            ),
            if (artwork != null)
              CachedMediaImage(
                artwork,
                key: ValueKey('desktop-promo-artwork-${section.id}'),
                fit: BoxFit.cover,
                errorBuilder: (_, __, ___) {
                  final mockAsset =
                      DesktopMockArtwork.bannerForSection(section);
                  if (mockAsset == null) return const SizedBox.shrink();
                  return Image.asset(
                    mockAsset,
                    fit: BoxFit.cover,
                    errorBuilder: (_, __, ___) => const SizedBox.shrink(),
                  );
                },
              )
            else if (DesktopMockArtwork.bannerForSection(section)
                case final mockAsset?)
              Image.asset(
                mockAsset,
                key: ValueKey('desktop-promo-artwork-${section.id}'),
                fit: BoxFit.cover,
                errorBuilder: (_, __, ___) => const SizedBox.shrink(),
              ),
            const DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.centerLeft,
                  end: Alignment.centerRight,
                  colors: [
                    Color(0xF20A0A0A),
                    Color(0xA60A0A0A),
                    Color(0x1F0A0A0A),
                  ],
                  stops: [0, 0.52, 1],
                ),
              ),
            ),
            const DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [
                    Color(0x66000000),
                    Color(0x00000000),
                    Color(0xB3000000),
                  ],
                  stops: [0, 0.42, 1],
                ),
              ),
            ),
            Padding(
              padding: EdgeInsets.fromLTRB(
                compact ? 20 : 44,
                compact ? 20 : 32,
                compact ? 20 : 44,
                compact ? 24 : 42,
              ),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.end,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Flexible(
                    child: Text(
                      headline,
                      maxLines: compact ? 3 : 2,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        color: TongdonDesignTokens.headline,
                        fontSize: compact ? 30 : 46,
                        height: 1.05,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                  ),
                  if (subheadline != null && subheadline.isNotEmpty) ...[
                    const SizedBox(height: 10),
                    ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 620),
                      child: Text(
                        subheadline,
                        maxLines: compact ? 2 : 3,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: TongdonDesignTokens.body,
                          fontSize: 14,
                          height: 1.4,
                        ),
                      ),
                    ),
                  ],
                  if (ctaLabel != null && ctaLabel.isNotEmpty) ...[
                    const SizedBox(height: 18),
                    _cta(),
                  ],
                ],
              ),
            ),
          ],
        ),
      );
    }
    return Container(
      key: ValueKey('desktop-promo-${section.id}'),
      padding: EdgeInsets.all(compact ? 20 : 32),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: accentColor.withValues(alpha: 0.55)),
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            accentColor.withValues(alpha: 0.34),
            TongdonDesignTokens.surfaceDarkElevated,
          ],
        ),
      ),
      child: Wrap(
        alignment: WrapAlignment.spaceBetween,
        crossAxisAlignment: WrapCrossAlignment.center,
        spacing: 24,
        runSpacing: 16,
        children: [
          ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 720),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  headline,
                  style: TextStyle(
                    color: TongdonDesignTokens.headline,
                    fontSize: compact ? 22 : 30,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                if (subheadline != null && subheadline.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Text(
                    subheadline,
                    style: const TextStyle(
                      color: TongdonDesignTokens.body,
                      fontSize: 14,
                      height: 1.4,
                    ),
                  ),
                ],
              ],
            ),
          ),
          if (ctaLabel != null && ctaLabel.isNotEmpty) _cta(),
        ],
      ),
    );
  }
}

class _DesktopVerticalThumbnailBanner extends StatefulWidget {
  const _DesktopVerticalThumbnailBanner({
    required this.section,
    required this.accentColor,
    required this.compact,
    this.onCtaSelected,
    this.onTitleSelected,
  });

  final ExperienceSectionDto section;
  final Color accentColor;
  final bool compact;
  final ValueChanged<String>? onCtaSelected;
  final ValueChanged<TitleSummaryDto>? onTitleSelected;

  @override
  State<_DesktopVerticalThumbnailBanner> createState() =>
      _DesktopVerticalThumbnailBannerState();
}

class _DesktopVerticalThumbnailBannerState
    extends State<_DesktopVerticalThumbnailBanner> {
  final ScrollController _railController = ScrollController();
  int _activeIndex = 0;

  @override
  void dispose() {
    _railController.dispose();
    super.dispose();
  }

  List<TitleSummaryDto> get _items {
    final maxItems = widget.section.maxItems;
    return maxItems == null
        ? widget.section.items
        : widget.section.items.take(maxItems).toList();
  }

  String _typeLabel(String raw) {
    final value = raw.trim();
    if (value.isEmpty) return '';
    return '${value[0].toUpperCase()}${value.substring(1).toLowerCase()}';
  }

  void _scrollRailToActive(int index) {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !_railController.hasClients) return;
      final cardHeight = widget.compact ? 84.0 : 112.0;
      const gap = 12.0;
      final step = cardHeight + gap;
      final viewport = _railController.position.viewportDimension;
      final centered = (index * step) - ((viewport - cardHeight) / 2);
      final target = centered.clamp(
        0.0,
        _railController.position.maxScrollExtent,
      );
      _railController.animateTo(
        target,
        duration: const Duration(milliseconds: 420),
        curve: Curves.easeInOutCubic,
      );
    });
  }

  void _activate(int index) {
    if (index < 0 || index >= _items.length || index == _activeIndex) return;
    setState(() => _activeIndex = index);
    _scrollRailToActive(index);
  }

  void _move(int delta) {
    final length = _items.length;
    if (length == 0) return;
    _activate((_activeIndex + delta) % length);
  }

  @override
  Widget build(BuildContext context) {
    final items = _items;
    final section = widget.section;
    if (items.isEmpty) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.only(top: 30, bottom: 14),
            child: SizedBox(
              width: double.infinity,
              child: Text(
                section.title,
                key: ValueKey('desktop-section-title-${section.id}'),
                textAlign: TextAlign.center,
                style: TextStyle(
                  color: TongdonDesignTokens.headline,
                  fontSize: widget.compact ? 20 : 24,
                  fontWeight: FontWeight.w700,
                  letterSpacing: 0.4,
                ),
              ),
            ),
          ),
          const _DesktopEmptyMessage(message: 'No titles available yet.'),
        ],
      );
    }
    final index = _activeIndex.clamp(0, items.length - 1);
    final active = items[index];
    final hasAdminHeadline =
        section.headline != null && section.headline!.isNotEmpty;
    final headline = hasAdminHeadline ? section.headline! : active.title;
    final subheadline =
        (section.subheadline ?? DesktopArtworkScope.synopsisOf(context, active)) ??
            '';
    final ctaLabel = section.ctaLabel?.isNotEmpty ?? false
        ? section.ctaLabel!
        : 'Watch ${active.title}';
    final scopeGenres = DesktopArtworkScope.genresOf(context, active);
    final genres = scopeGenres.isNotEmpty
        ? scopeGenres.take(3).toList()
        : section.genres.isNotEmpty
            ? section.genres.take(3).toList()
            : [_typeLabel(active.type)];
    final adminArtwork = section.artworkUrl?.trim();
    final artwork = adminArtwork;
    final scopeBackdrop = DesktopArtworkScope.backdropFor(context, active) ??
        DesktopArtworkScope.featuredBackdrop(context);
    final mockAsset = DesktopMockArtwork.bannerFor(active);

    final placeholder = Stack(
      fit: StackFit.expand,
      key: ValueKey('desktop-vertical-placeholder-${section.id}'),
      children: [
        DecoratedBox(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [
                widget.accentColor.withValues(alpha: 0.45),
                const Color(0xFF1A0C12),
                const Color(0xFF07070A),
              ],
            ),
          ),
        ),
        Positioned(
          right: widget.compact ? 18 : 120,
          bottom: widget.compact ? 24 : 44,
          child: IgnorePointer(
            child: Text(
              initialsFor(active.title),
              style: TextStyle(
                color: Colors.white.withValues(alpha: 0.07),
                fontSize: widget.compact ? 84 : 130,
                fontWeight: FontWeight.w900,
                height: 1,
              ),
            ),
          ),
        ),
      ],
    );

    Widget mockBackdrop() {
      if (mockAsset == null) return placeholder;
      return Stack(
        fit: StackFit.expand,
        children: [
          placeholder,
          Image.asset(
            mockAsset,
            fit: BoxFit.cover,
            errorBuilder: (_, __, ___) => const SizedBox.shrink(),
          ),
        ],
      );
    }

    Widget backdropArt() {
      final realArt = (artwork != null && artwork.isNotEmpty && index == 0)
          ? artwork
          : scopeBackdrop;
      if (realArt != null) {
        return CachedMediaImage(
          realArt,
          key: ValueKey('desktop-vertical-artwork-${section.id}-${active.id}'),
          fit: BoxFit.cover,
          errorBuilder: (_, __, ___) => mockBackdrop(),
          placeholder: placeholder,
        );
      }
      return mockBackdrop();
    }

    final railWidth = widget.compact ? 196.0 : 264.0;
    final cardHeight = widget.compact ? 84.0 : 112.0;

    Widget thumb(int i) {
      final item = items[i];
      final selected = i == index;
      final realArt = DesktopArtworkScope.backdropFor(context, item) ??
          DesktopArtworkScope.posterFor(context, item);
      final mockThumb = DesktopMockArtwork.bannerFor(item) ??
          DesktopMockArtwork.posterFor(item);
      final thumbArt = Stack(
        fit: StackFit.expand,
        children: [
          DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  widget.accentColor.withValues(alpha: 0.35),
                  const Color(0xFF141419),
                ],
              ),
            ),
          ),
          if (realArt != null)
            CachedMediaImage(
              realArt,
              fit: BoxFit.cover,
              errorBuilder: (_, __, ___) => const SizedBox.shrink(),
            )
          else if (mockThumb != null)
            Image.asset(
              mockThumb,
              fit: BoxFit.cover,
              errorBuilder: (_, __, ___) => const SizedBox.shrink(),
            ),
          const DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [
                  Color(0x1A000000),
                  Color(0x66000000),
                  Color(0xE608080A),
                ],
                stops: [0, 0.45, 1],
              ),
            ),
          ),
          Positioned(
            left: 12,
            right: 12,
            bottom: 10,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  item.title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: selected
                        ? TongdonDesignTokens.headline
                        : TongdonDesignTokens.body,
                    fontSize: widget.compact ? 12.5 : 14,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 3),
                Row(
                  children: [
                    Icon(
                      Icons.movie_outlined,
                      size: 12,
                      color: TongdonDesignTokens.mutedAa,
                    ),
                    const SizedBox(width: 4),
                    Expanded(
                      child: Text(
                        '${_typeLabel(item.type)} · ${item.maturityRating.toUpperCase()}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: TongdonDesignTokens.mutedAa,
                          fontSize: 11,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          Positioned(
            left: 0,
            right: 0,
            bottom: 0,
            height: 3,
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 280),
              curve: Curves.easeOutCubic,
              color: selected ? widget.accentColor : Colors.transparent,
            ),
          ),
        ],
      );
      return Focus(
        onKeyEvent: (node, event) {
          if (event is KeyDownEvent) {
            if (event.logicalKey == LogicalKeyboardKey.arrowDown) {
              _move(1);
              return KeyEventResult.handled;
            }
            if (event.logicalKey == LogicalKeyboardKey.arrowUp) {
              _move(-1);
              return KeyEventResult.handled;
            }
          }
          return KeyEventResult.ignored;
        },
        onFocusChange: (focused) {
          if (focused) _activate(i);
        },
        child: Semantics(
          key: ValueKey('desktop-vertical-thumb-${section.id}-${item.id}'),
          button: true,
          selected: selected,
          label: item.title,
          child: InkWell(
            canRequestFocus: true,
            borderRadius: BorderRadius.circular(8),
            onTap: () => _activate(i),
            child: AnimatedScale(
              scale: selected ? 1.0 : 0.96,
              duration: const Duration(milliseconds: 280),
              curve: Curves.easeOutCubic,
              child: AnimatedOpacity(
                opacity: selected ? 1.0 : 0.78,
                duration: const Duration(milliseconds: 280),
                curve: Curves.easeOutCubic,
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 280),
                  curve: Curves.easeOutCubic,
                  width: railWidth,
                  height: cardHeight,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(
                      color: Colors.white
                          .withValues(alpha: selected ? 0.24 : 0.08),
                      width: 1,
                    ),
                  ),
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(7),
                    child: thumbArt,
                  ),
                ),
              ),
            ),
          ),
        ),
      );
    }

    Widget railNavButton({
      required Key buttonKey,
      required String tooltip,
      required IconData icon,
      required VoidCallback onPressed,
    }) {
      return SizedBox(
        width: 30,
        height: 30,
        child: IconButton(
          key: buttonKey,
          tooltip: tooltip,
          onPressed: onPressed,
          padding: EdgeInsets.zero,
          icon: Icon(icon, size: 18),
          color: TongdonDesignTokens.headline,
          style: IconButton.styleFrom(
            backgroundColor: const Color(0x4D000000),
            shape: const CircleBorder(
              side: BorderSide(color: Color(0x99FFFFFF), width: 1.2),
            ),
          ),
        ),
      );
    }

    final stageHeight = widget.compact ? 380.0 : 520.0;
    final railViewportHeight = widget.compact ? 240.0 : 364.0;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.only(top: 30, bottom: 14),
          child: SizedBox(
            width: double.infinity,
            child: Text(
              section.title,
              key: ValueKey('desktop-section-title-${section.id}'),
              textAlign: TextAlign.center,
              style: TextStyle(
                color: TongdonDesignTokens.headline,
                fontSize: widget.compact ? 20 : 24,
                fontWeight: FontWeight.w700,
                letterSpacing: 0.4,
              ),
            ),
          ),
        ),
        ClipRRect(
          borderRadius: BorderRadius.circular(20),
          child: SizedBox(
            key: ValueKey('desktop-vertical-banner-${section.id}'),
            height: stageHeight,
            child: Stack(
              fit: StackFit.expand,
              children: [
                AnimatedSwitcher(
                  duration: const Duration(milliseconds: 450),
                  switchInCurve: Curves.easeOutCubic,
                  switchOutCurve: Curves.easeInCubic,
                  child: KeyedSubtree(
                    key: ValueKey(
                        'desktop-vertical-art-${section.id}-${active.id}'),
                    child: SizedBox.expand(child: backdropArt()),
                  ),
                ),
                const DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.centerLeft,
                      end: Alignment.centerRight,
                      colors: [
                        Color(0xF508080A),
                        Color(0xCC08080A),
                        Color(0x6608080A),
                        Color(0x1408080A),
                      ],
                      stops: [0, 0.38, 0.65, 1],
                    ),
                  ),
                ),
                const DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topCenter,
                      end: Alignment.bottomCenter,
                      colors: [
                        Color(0x55000000),
                        Color(0x00000000),
                        Color(0x99000000),
                      ],
                      stops: [0, 0.45, 1],
                    ),
                  ),
                ),
                Padding(
                  padding: EdgeInsets.symmetric(
                    horizontal: widget.compact ? 18 : 42,
                    vertical: widget.compact ? 18 : 28,
                  ),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.center,
                    children: [
                      SizedBox(
                        width: railWidth,
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            if (items.length > 1) ...[
                              railNavButton(
                                buttonKey: ValueKey(
                                    'desktop-vertical-prev-${section.id}'),
                                tooltip: 'Previous title',
                                icon: Icons.keyboard_arrow_up_rounded,
                                onPressed: () => _move(-1),
                              ),
                              const SizedBox(height: 12),
                            ],
                            SizedBox(
                              height: railViewportHeight,
                              child: ListView.separated(
                                controller: _railController,
                                key: ValueKey(
                                    'desktop-vertical-rail-${section.id}'),
                                itemCount: items.length,
                                separatorBuilder: (_, __) =>
                                    const SizedBox(height: 12),
                                itemBuilder: (_, i) => thumb(i),
                              ),
                            ),
                            if (items.length > 1) ...[
                              const SizedBox(height: 12),
                              railNavButton(
                                buttonKey: ValueKey(
                                    'desktop-vertical-next-${section.id}'),
                                tooltip: 'Next title',
                                icon: Icons.keyboard_arrow_down_rounded,
                                onPressed: () => _move(1),
                              ),
                            ],
                          ],
                        ),
                      ),
                      SizedBox(width: widget.compact ? 20 : 44),
                      Expanded(
                        child: AnimatedSwitcher(
                          duration: const Duration(milliseconds: 380),
                          switchInCurve: Curves.easeOutCubic,
                          switchOutCurve: Curves.easeInCubic,
                          layoutBuilder: (currentChild, previousChildren) =>
                              Stack(
                            alignment: Alignment.centerLeft,
                            children: [
                              ...previousChildren,
                              if (currentChild != null) currentChild,
                            ],
                          ),
                          transitionBuilder: (child, animation) =>
                              FadeTransition(
                            opacity: animation,
                            child: SlideTransition(
                              position: Tween<Offset>(
                                begin: const Offset(0, 0.04),
                                end: Offset.zero,
                              ).animate(animation),
                              child: child,
                            ),
                          ),
                          child: Column(
                            key: ValueKey(
                                'desktop-vertical-content-${section.id}-${active.id}'),
                            mainAxisAlignment: MainAxisAlignment.center,
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Wrap(
                                spacing: 8,
                                runSpacing: 4,
                                crossAxisAlignment: WrapCrossAlignment.center,
                                children: [
                                  for (var g = 0; g < genres.length; g++) ...[
                                    if (g > 0)
                                      Container(
                                        width: 4,
                                        height: 4,
                                        decoration: BoxDecoration(
                                          color: widget.accentColor,
                                          shape: BoxShape.circle,
                                        ),
                                      ),
                                    Text(
                                      genres[g],
                                      style: const TextStyle(
                                        color: TongdonDesignTokens.mutedAa,
                                        fontSize: 12,
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                  ],
                                ],
                              ),
                              const SizedBox(height: 8),
                              Text(
                                headline,
                                key: ValueKey(
                                    'desktop-vertical-headline-${section.id}'),
                                maxLines: widget.compact ? 3 : 2,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  color: TongdonDesignTokens.headline,
                                  fontSize: widget.compact ? 26 : 42,
                                  height: 1.06,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                              const SizedBox(height: 12),
                              Wrap(
                                spacing: 8,
                                runSpacing: 6,
                                crossAxisAlignment: WrapCrossAlignment.center,
                                children: [
                                  _HeroPill(label: _typeLabel(active.type)),
                                  if (active.maturityRating.trim().isNotEmpty)
                                    _HeroPill(
                                        label: active.maturityRating
                                            .toUpperCase()),
                                ],
                              ),
                              if (subheadline.isNotEmpty) ...[
                                const SizedBox(height: 12),
                                ConstrainedBox(
                                  constraints:
                                      const BoxConstraints(maxWidth: 520),
                                  child: Text(
                                    subheadline,
                                    maxLines: widget.compact ? 2 : 3,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      color: TongdonDesignTokens.body,
                                      fontSize: 13.5,
                                      height: 1.45,
                                    ),
                                  ),
                                ),
                              ],
                              const SizedBox(height: 20),
                              Wrap(
                                spacing: 12,
                                runSpacing: 10,
                                crossAxisAlignment: WrapCrossAlignment.center,
                                children: [
                                  FilledButton(
                                    key: ValueKey(
                                        'desktop-vertical-cta-${section.id}'),
                                    style: FilledButton.styleFrom(
                                      backgroundColor: widget.accentColor,
                                      foregroundColor:
                                          TongdonDesignTokens.onAccent,
                                      padding: const EdgeInsets.symmetric(
                                          horizontal: 20, vertical: 13),
                                      shape: RoundedRectangleBorder(
                                          borderRadius:
                                              BorderRadius.circular(6)),
                                    ),
                                    onPressed: widget.onCtaSelected == null
                                        ? null
                                        : () => widget.onCtaSelected!(
                                            section.ctaHref ?? ''),
                                    child: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Text(
                                          ctaLabel,
                                          style: const TextStyle(
                                              fontWeight: FontWeight.w700),
                                        ),
                                        const SizedBox(width: 6),
                                        const Icon(Icons.play_arrow_rounded,
                                            size: 20),
                                      ],
                                    ),
                                  ),
                                  if (widget.onTitleSelected != null)
                                    OutlinedButton.icon(
                                      key: ValueKey(
                                          'desktop-vertical-info-${section.id}'),
                                      style: OutlinedButton.styleFrom(
                                        foregroundColor:
                                            TongdonDesignTokens.headline,
                                        side: const BorderSide(
                                            color: Color(0x66FFFFFF)),
                                        backgroundColor:
                                            const Color(0x33000000),
                                        padding: const EdgeInsets.symmetric(
                                            horizontal: 18, vertical: 13),
                                        shape: RoundedRectangleBorder(
                                            borderRadius:
                                                BorderRadius.circular(6)),
                                      ),
                                      onPressed: () =>
                                          widget.onTitleSelected!(active),
                                      icon: const Icon(
                                          Icons.info_outline_rounded,
                                          size: 18),
                                      label: const Text(
                                        'More Info',
                                        style: TextStyle(
                                            fontWeight: FontWeight.w600),
                                      ),
                                    ),
                                ],
                              ),
                            ],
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
      ],
    );
  }
}

class _DesktopCardRail extends StatefulWidget {
  const _DesktopCardRail({
    required this.sectionId,
    required this.items,
    required this.accentColor,
    this.landscape = false,
    this.ranked = false,
    this.posterWidth,
    this.progressBySlug = const {},
    this.onTitleSelected,
  });

  final String sectionId;
  final List<TitleSummaryDto> items;
  final Color accentColor;
  final bool landscape;
  final bool ranked;
  final double? posterWidth;
  final Map<String, ContinueWatchingItemDto> progressBySlug;
  final ValueChanged<TitleSummaryDto>? onTitleSelected;

  @override
  State<_DesktopCardRail> createState() => _DesktopCardRailState();
}

class _DesktopCardRailState extends State<_DesktopCardRail> {
  int? _hoveredIndex;

  @override
  Widget build(BuildContext context) {
    final baseWidth = widget.landscape
        ? 300.0
        : widget.posterWidth ?? (widget.ranked ? 170.0 : 172.0);
    return SingleChildScrollView(
      key: ValueKey('desktop-rail-scroll-${widget.sectionId}'),
      scrollDirection: Axis.horizontal,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          for (var i = 0; i < widget.items.length; i++)
            AnimatedContainer(
              key: ValueKey('desktop-rail-slot-${widget.sectionId}-$i'),
              duration: const Duration(milliseconds: 190),
              curve: Curves.easeOutCubic,
              padding:
                  EdgeInsets.symmetric(horizontal: _hoveredIndex == i ? 14 : 5),
              child: Transform.translate(
                offset: _hoveredIndex == null
                    ? Offset.zero
                    : i < _hoveredIndex!
                        ? const Offset(-9, 0)
                        : i > _hoveredIndex!
                            ? const Offset(9, 0)
                            : Offset.zero,
                child: DesktopTitleCard(
                  sectionId: widget.sectionId,
                  item: widget.items[i],
                  width: baseWidth,
                  landscape: widget.landscape,
                  rank: widget.ranked ? i + 1 : null,
                  accentColor: widget.accentColor,
                  progressSeconds: widget
                      .progressBySlug[widget.items[i].slug]?.positionSeconds,
                  durationSeconds: widget
                      .progressBySlug[widget.items[i].slug]?.durationSeconds,
                  onTap: widget.onTitleSelected == null
                      ? null
                      : () => widget.onTitleSelected!(widget.items[i]),
                  onHoverChanged: (hovered) {
                    if (!mounted) return;
                    setState(() {
                      if (hovered) {
                        _hoveredIndex = i;
                      } else if (_hoveredIndex == i) {
                        _hoveredIndex = null;
                      }
                    });
                  },
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _DesktopEmptyMessage extends StatelessWidget {
  const _DesktopEmptyMessage({required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 22),
      child: Text(
        message,
        textAlign: TextAlign.center,
        style:
            const TextStyle(color: TongdonDesignTokens.mutedAa, fontSize: 13),
      ),
    );
  }
}

/// Compact footer driven by Admin appearance data.
class DesktopExperienceFooter extends StatelessWidget {
  const DesktopExperienceFooter(
      {super.key, required this.footer, this.accentColor});

  final ExperienceFooterConfigDto footer;
  final Color? accentColor;

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const Key('desktop-footer'),
      width: double.infinity,
      margin: const EdgeInsets.only(top: 36),
      padding: const EdgeInsets.fromLTRB(32, 28, 32, 24),
      decoration: const BoxDecoration(
        border: Border(top: BorderSide(color: TongdonDesignTokens.line)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: 48,
            runSpacing: 24,
            children: [
              SizedBox(
                width: 260,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      footer.companyName,
                      style: const TextStyle(
                        color: TongdonDesignTokens.headline,
                        fontSize: 18,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      footer.companyDescription,
                      style: const TextStyle(
                        color: TongdonDesignTokens.mutedAa,
                        fontSize: 12,
                        height: 1.45,
                      ),
                    ),
                  ],
                ),
              ),
              for (final column in footer.columns)
                SizedBox(
                  width: 170,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        column.title,
                        style: const TextStyle(
                          color: TongdonDesignTokens.headline,
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: 8),
                      for (final link in column.links)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 4),
                          child: Text(
                            link.label,
                            key: ValueKey('desktop-footer-link-${link.id}'),
                            style: const TextStyle(
                              color: TongdonDesignTokens.mutedAa,
                              fontSize: 12,
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
            ],
          ),
          const SizedBox(height: 20),
          Text(
            footer.copyrightText,
            style:
                const TextStyle(color: TongdonDesignTokens.muted, fontSize: 11),
          ),
        ],
      ),
    );
  }
}

String initialsFor(String name) {
  final parts = name
      .trim()
      .split(RegExp(r'\s+'))
      .where((part) => part.isNotEmpty)
      .toList();
  if (parts.isEmpty) return '?';
  return parts.take(2).map((part) => part.substring(0, 1).toUpperCase()).join();
}
