import 'dart:async';

// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_networking/tongdon_networking.dart';
import 'package:tongdon_playback/tongdon_playback.dart';

import 'desktop_artwork.dart';
import 'desktop_mock_artwork.dart';
import 'desktop_playlist_scope.dart';
import 'desktop_smooth_scroll.dart';
import 'desktop_title_extras.dart';

/// Sections shown in the transparent detail panel.
enum DesktopDetailTab {
  overview,
  episodes,
  casts,
  crew,
  recommendedMenu,
  relatedMovies,
  reviews,
}

/// Whether a title type is TV-like (series, season, episode, show) and should
/// offer episodes and a season picker.
bool desktopIsTvLikeType(String type) {
  final normalized = type.toLowerCase();
  return normalized.contains('series') ||
      normalized.contains('season') ||
      normalized.contains('episode') ||
      normalized.contains('tv') ||
      normalized.contains('show');
}

/// Tab order for a title type. TV-style titles add an Episodes section; movies
/// and other videos use the shorter list.
List<DesktopDetailTab> desktopDetailTabsForType(String type) {
  if (desktopIsTvLikeType(type)) {
    return const [
      DesktopDetailTab.overview,
      DesktopDetailTab.episodes,
      DesktopDetailTab.casts,
      DesktopDetailTab.crew,
      DesktopDetailTab.recommendedMenu,
      DesktopDetailTab.relatedMovies,
      DesktopDetailTab.reviews,
    ];
  }
  return const [
    DesktopDetailTab.overview,
    DesktopDetailTab.casts,
    DesktopDetailTab.crew,
    DesktopDetailTab.recommendedMenu,
    DesktopDetailTab.relatedMovies,
    DesktopDetailTab.reviews,
  ];
}

String desktopDetailTabLabel(DesktopDetailTab tab) {
  switch (tab) {
    case DesktopDetailTab.overview:
      return 'Overview';
    case DesktopDetailTab.episodes:
      return 'Episodes';
    case DesktopDetailTab.casts:
      return 'Casts';
    case DesktopDetailTab.crew:
      return 'Crew';
    case DesktopDetailTab.recommendedMenu:
      return 'Recommended Menu';
    case DesktopDetailTab.relatedMovies:
      return 'Related Movies';
    case DesktopDetailTab.reviews:
      return 'Reviews';
  }
}

/// Uppercase type tag shown on the title plate (MOVIE, SERIES, EPISODE...).
String desktopDetailTypeLabel(String type) {
  final normalized = type.replaceAll(RegExp(r'[_\-\s]+'), ' ').trim();
  if (normalized.isEmpty) return 'VIDEO';
  return normalized.toUpperCase();
}

const _monthNames = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/// Formats a release date like "16 December 2026".
String desktopFormatReleaseDate(DateTime? date) {
  if (date == null) return 'Not announced';
  return '${date.day} ${_monthNames[date.month - 1]} ${date.year}';
}

/// Formats a runtime in minutes ("2hr 32min"). Returns a fallback when absent.
String desktopFormatRuntime(int? minutes) {
  if (minutes == null || minutes <= 0) return 'Not specified';
  final hours = minutes ~/ 60;
  final remainder = minutes % 60;
  if (hours == 0) return '${remainder}min';
  if (remainder == 0) return '${hours}hr';
  return '${hours}hr ${remainder}min';
}

/// Joins metadata values with commas, or returns [fallback] when empty.
String desktopJoinMetadata(List<String> values,
    {String fallback = 'Not specified'}) {
  if (values.isEmpty) return fallback;
  return values.join(', ');
}

/// Formats a view count like "284 views" / "1.2K views".
String desktopFormatViews(int views) {
  if (views >= 1000000) {
    return '${(views / 1000000).toStringAsFixed(1)}M views';
  }
  if (views >= 1000) {
    return '${(views / 1000).toStringAsFixed(1)}K views';
  }
  return '$views views';
}

const _textShadow = [
  Shadow(color: Color(0xCC000000), blurRadius: 12, offset: Offset(0, 1)),
];

/// Universal Movie/Video detail page for the Desktop app.
///
/// Full-bleed banner artwork fills the window. The title block (genres,
/// uppercase title, synopsis with Read More, meta row, language, actions) sits
/// bottom-left over the banner. On the right, a transparent panel (~30% width)
/// holds a vertical, borderless text-only menu; selecting a section slides its
/// content open with a smooth animation. TV titles swap in an Episodes section.
class DesktopTitleDetailPage extends StatefulWidget {
  const DesktopTitleDetailPage({
    super.key,
    required this.title,
    required this.extras,
    required this.accentColor,
    required this.loadingFlow,
    required this.flowError,
    required this.playbackController,
    required this.onBack,
    required this.onWatch,
    required this.onStopPlayback,
    this.savedResumeSeconds,
    this.relatedTitles = const [],
    this.recommendedTitles = const [],
    this.seasons = const [],
    this.episodesBySeason = const {},
    this.episodes = const [],
    this.onOpenRelated,
    this.onOpenRecommended,
    this.onOpenEpisode,
    this.indexInCollection,
  });

  final TitleDetailDto title;
  final DesktopTitleExtras extras;
  final Color accentColor;
  final bool loadingFlow;
  final String? flowError;
  final int? savedResumeSeconds;
  final PlaybackController playbackController;
  final VoidCallback onBack;
  final VoidCallback onWatch;
  final VoidCallback onStopPlayback;
  final List<TitleSummaryDto> relatedTitles;
  final List<TitleSummaryDto> recommendedTitles;

  /// Seasons of a TV title, offered in the banner and Episodes pickers.
  final List<TitleSummaryDto> seasons;

  /// Episodes keyed by season id; the selected season's episodes are shown
  /// inline on the same screen.
  final Map<String, List<TitleSummaryDto>> episodesBySeason;

  /// Episodes when no season information is available.
  final List<TitleSummaryDto> episodes;
  final ValueChanged<TitleSummaryDto>? onOpenRelated;
  final ValueChanged<TitleSummaryDto>? onOpenRecommended;
  final ValueChanged<TitleSummaryDto>? onOpenEpisode;

  /// 1-based position of this title in the collection it was opened from
  /// (e.g. its rail). Drives the oversized ghost numeral behind the title
  /// block, mirroring the numbered layout of the reference design. When null
  /// the page derives a stable position from the title id.
  final int? indexInCollection;

  @override
  State<DesktopTitleDetailPage> createState() => _DesktopTitleDetailPageState();
}

class _DesktopTitleDetailPageState extends State<DesktopTitleDetailPage> {
  DesktopDetailTab _tab = DesktopDetailTab.overview;
  bool _saved = false;
  bool _favorite = false;
  bool _synopsisExpanded = false;
  String? _notice;
  String? _selectedSeasonId;

  @override
  void initState() {
    super.initState();
    _syncSelectedSeason();
  }

  @override
  void didUpdateWidget(covariant DesktopTitleDetailPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.seasons != widget.seasons ||
        oldWidget.title.id != widget.title.id) {
      _selectedSeasonId = null;
      _syncSelectedSeason();
    }
  }

  void _syncSelectedSeason() {
    if (widget.seasons.isEmpty) {
      _selectedSeasonId = null;
      return;
    }
    final current = _selectedSeasonId;
    if (current != null && widget.seasons.any((s) => s.id == current)) {
      return;
    }
    // On a season's own page, preselect that season.
    if (widget.title.type.toLowerCase().contains('season')) {
      for (final season in widget.seasons) {
        if (season.id == widget.title.id) {
          _selectedSeasonId = season.id;
          return;
        }
      }
    }
    _selectedSeasonId = widget.seasons.first.id;
  }

  TitleSummaryDto? get _selectedSeason {
    if (widget.seasons.isEmpty) return null;
    final id = _selectedSeasonId;
    for (final season in widget.seasons) {
      if (season.id == id) return season;
    }
    return widget.seasons.first;
  }

  /// Episodes shown for the chosen season (inline, same screen). Falls back
  /// to the ungrouped episode list when season information is unavailable.
  List<TitleSummaryDto> get _visibleEpisodes {
    final season = _selectedSeason;
    if (season != null) {
      return widget.episodesBySeason[season.id] ?? const [];
    }
    return widget.episodes;
  }

  void _selectSeason(String seasonId) {
    if (_selectedSeasonId == seasonId) return;
    setState(() => _selectedSeasonId = seasonId);
  }

  static const _palettes = [
    [Color(0xFF3A0D16), Color(0xFF12070A)],
    [Color(0xFF102A43), Color(0xFF060B12)],
    [Color(0xFF1B3A2F), Color(0xFF070F0C)],
    [Color(0xFF3B2A12), Color(0xFF120D06)],
    [Color(0xFF2A1840), Color(0xFF0B0712)],
    [Color(0xFF12323A), Color(0xFF061012)],
  ];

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

  void _setNotice(String message) => setState(() => _notice = message);

  Future<void> _onShare() async {
    final text =
        '${widget.title.title} on TongdonTV - /titles/${widget.title.slug}';
    _setNotice('Share link copied to clipboard.');
    try {
      await Clipboard.setData(ClipboardData(text: text));
    } catch (_) {
      if (!mounted) return;
      _setNotice('Unable to copy share link on this device.');
    }
  }

  void _toggleSaved() {
    setState(() {
      _saved = !_saved;
      _notice = _saved
          ? '${widget.title.title} added to your watch list.'
          : '${widget.title.title} removed from your watch list.';
    });
  }

  void _toggleFavorite() {
    setState(() {
      _favorite = !_favorite;
      _notice = _favorite
          ? 'Added ${widget.title.title} to favourites.'
          : 'Removed ${widget.title.title} from favourites.';
    });
  }

  Future<void> _onAddToQueue() async {
    final scope = DesktopPlaylistScope.read(context);
    if (scope == null) {
      // Standalone rendering (no shell): keep the local confirmation notice.
      _setNotice('${widget.title.title} added to your playlist.');
      return;
    }
    final playlistName = await scope.add(widget.title);
    if (!mounted || playlistName == null) return;
    _setNotice('${widget.title.title} added to $playlistName.');
  }

  void _onDownload() {
    _setNotice('Downloads are not available for this title yet.');
  }

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        // The right panel covers ~30% of the window; below 900px the layout
        // stacks the banner content above the panel in one scroll view.
        final compact = constraints.maxWidth < 900;
        final panelWidth =
            (constraints.maxWidth * 0.30).clamp(300.0, 430.0).toDouble();
        final body = compact
            ? DesktopSmoothScrollView(
                key: const Key('desktop-title-scroll'),
                padding: const EdgeInsets.only(top: 74, bottom: 24),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Padding(
                      padding: const EdgeInsets.fromLTRB(20, 24, 20, 20),
                      child: _buildBannerContent(compact: true),
                    ),
                    Padding(
                      padding: const EdgeInsets.fromLTRB(20, 0, 20, 0),
                      child: _buildPanel(scrollable: false),
                    ),
                  ],
                ),
              )
            : Padding(
                padding: const EdgeInsets.only(top: 72),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Expanded(
                      child: LayoutBuilder(
                        builder: (context, left) {
                          return DesktopSmoothScrollView(
                            padding: const EdgeInsets.fromLTRB(56, 16, 28, 36),
                            child: ConstrainedBox(
                              constraints: BoxConstraints(
                                minHeight: (left.maxHeight - 52).clamp(
                                  0.0,
                                  double.infinity,
                                ),
                              ),
                              child: Column(
                                mainAxisAlignment: MainAxisAlignment.end,
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [_buildBannerContent(compact: false)],
                              ),
                            ),
                          );
                        },
                      ),
                    ),
                    SizedBox(
                      width: panelWidth,
                      child: _buildPanel(scrollable: true),
                    ),
                  ],
                ),
              );

        return Stack(
          key: const Key('desktop-detail-artwork'),
          fit: StackFit.expand,
          children: [
            _buildBannerBackground(context),
            body,
            Positioned(
              top: 76,
              left: compact ? 12 : 28,
              child: _CircleAction(
                key: const Key('desktop-title-back'),
                icon: Icons.arrow_back_rounded,
                tooltip: 'Back to Browse',
                onTap: widget.onBack,
              ),
            ),
          ],
        );
      },
    );
  }

  Widget _buildBannerBackground(BuildContext context) {
    final title = widget.title;
    final seed = title.id.hashCode ^ title.title.hashCode;
    final palette = _palettes[seed.abs() % _palettes.length];
    final initials = _initialsFor(title.title);
    final bannerAsset = DesktopMockArtwork.bannerFor(title);
    final realUrl = widget.extras.backdropUrl ??
        DesktopArtworkScope.backdropFor(context, title) ??
        widget.extras.posterUrl ??
        DesktopArtworkScope.posterFor(context, title);
    return DecoratedBox(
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
          DecoratedBox(
            decoration: BoxDecoration(
              gradient: RadialGradient(
                center: const Alignment(-0.45, -0.4),
                radius: 1.2,
                colors: [
                  widget.accentColor.withValues(alpha: 0.36),
                  Colors.transparent,
                ],
              ),
            ),
          ),
          if (realUrl != null)
            Image.network(
              realUrl,
              key: const Key('desktop-detail-banner-artwork'),
              fit: BoxFit.cover,
              errorBuilder: (_, __, ___) => bannerAsset == null
                  ? const SizedBox.shrink()
                  : Image.asset(
                      bannerAsset,
                      fit: BoxFit.cover,
                      errorBuilder: (_, __, ___) => const SizedBox.shrink(),
                    ),
              loadingBuilder: (context, child, progress) {
                if (progress == null) return child;
                if (bannerAsset == null) return const SizedBox.shrink();
                return Image.asset(
                  bannerAsset,
                  fit: BoxFit.cover,
                  errorBuilder: (_, __, ___) => const SizedBox.shrink(),
                );
              },
            )
          else if (bannerAsset != null)
            Image.asset(
              bannerAsset,
              key: const Key('desktop-detail-banner-artwork'),
              fit: BoxFit.cover,
              errorBuilder: (_, __, ___) => const SizedBox.shrink(),
            ),
          // Bottom + left scrims keep the title block legible; the right side
          // gets a gentle darkening so the transparent panel's text reads over
          // the banner artwork.
          DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [
                  Colors.black.withValues(alpha: 0.2),
                  Colors.transparent,
                  Colors.black.withValues(alpha: 0.92),
                ],
                stops: const [0, 0.38, 1],
              ),
            ),
          ),
          DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.centerLeft,
                end: Alignment.centerRight,
                colors: [
                  Colors.black.withValues(alpha: 0.35),
                  Colors.black.withValues(alpha: 0.05),
                  Colors.black.withValues(alpha: 0.55),
                ],
                stops: const [0, 0.55, 1],
              ),
            ),
          ),
        ],
      ),
    );
  }

  /// Oversized ghost numeral behind the title block, mirroring the numbered
  /// headings of the reference layout. Uses the caller-supplied collection
  /// index when available; otherwise derives a stable position from the id.
  String get _ghostNumber {
    final index = widget.indexInCollection;
    final value = (index != null && index > 0)
        ? index
        : 1 + (widget.title.id.hashCode.abs() % 99);
    return value.toString().padLeft(2, '0');
  }

  Widget _buildBannerContent({required bool compact}) {
    final title = widget.title;
    final extras = widget.extras;
    final inPlaylist =
        DesktopPlaylistScope.maybeOf(context)?.contains(title.slug) ?? false;
    final synopsis = title.synopsis?.trim();
    final hasSynopsis = synopsis != null && synopsis.isNotEmpty;
    final showReadMore = hasSynopsis && synopsis.length > 150;
    final releaseYear = extras.publishAt?.year;
    final rating = extras.rating;
    final runtimeLabel = extras.runtimeMinutes == null
        ? null
        : desktopFormatRuntime(extras.runtimeMinutes)
            .replaceAll('min', 'mins');

    return Stack(
      clipBehavior: Clip.none,
      children: [
        // Oversized ghost numeral (reference layout: huge 01/02/03 heading
        // cropped by the frame edge), sitting behind the title block.
        Positioned(
          left: -6,
          top: compact ? -118 : -148,
          child: IgnorePointer(
            child: Text(
              _ghostNumber,
              key: const Key('desktop-detail-number'),
              style: TextStyle(
                color: TongdonDesignTokens.pureWhite.withValues(alpha: 0.16),
                fontSize: compact ? 150 : 190,
                fontWeight: FontWeight.w800,
                height: 0.95,
                letterSpacing: -2,
                shadows: _textShadow,
              ),
            ),
          ),
        ),
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            SizedBox(height: compact ? 54 : 74),
            Text(
              title.title,
              key: const Key('desktop-detail-title'),
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                color: TongdonDesignTokens.pureWhite,
                fontSize: compact ? 34 : 52,
                fontWeight: FontWeight.w300,
                height: 1.04,
                shadows: _textShadow,
              ),
            ),
            const SizedBox(height: 12),
            ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 560),
              child: Text(
                _detailSubtitleLines(extras).join('  •  '),
                key: const Key('desktop-detail-genres'),
                style: const TextStyle(
                  color: TongdonDesignTokens.pureWhite,
                  fontSize: 13,
                  fontWeight: FontWeight.w500,
                  height: 1.45,
                  shadows: _textShadow,
                ),
              ),
            ),
            if (hasSynopsis) ...[
              const SizedBox(height: 14),
              ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 560),
                child: Text(
                  synopsis,
                  key: const Key('desktop-detail-synopsis'),
                  maxLines: (!showReadMore || _synopsisExpanded) ? null : 3,
                  overflow: (!showReadMore || _synopsisExpanded)
                      ? TextOverflow.visible
                      : TextOverflow.ellipsis,
                  style: TextStyle(
                    color: TongdonDesignTokens.pureWhite.withValues(alpha: 0.82),
                    fontSize: 13.5,
                    height: 1.55,
                    shadows: _textShadow,
                  ),
                ),
              ),
              if (showReadMore) ...[
                const SizedBox(height: 6),
                _TextButton(
                  key: const Key('desktop-detail-read-more'),
                  label: _synopsisExpanded ? 'Read Less' : 'Read More',
                  onTap: () =>
                      setState(() => _synopsisExpanded = !_synopsisExpanded),
                ),
              ],
            ] else
              Text(
                'No synopsis available for this title.',
                key: const Key('desktop-detail-synopsis'),
                style: TextStyle(
                  color: TongdonDesignTokens.mutedAa,
                  fontSize: 13.5,
                  height: 1.55,
                  shadows: _textShadow,
                ),
              ),
            // Hairline credit rule (reference: thin divider above the
            // "Group Project" / "Individual Project" credit line). Here it
            // carries the production credits when known.
            if (_creditLine(extras) != null) ...[
              const SizedBox(height: 16),
              Container(
                height: 1,
                width: 520,
                color: TongdonDesignTokens.pureWhite.withValues(alpha: 0.22),
              ),
              const SizedBox(height: 10),
              Text(
                _creditLine(extras)!,
                key: const Key('desktop-detail-credit'),
                style: TextStyle(
                  color: TongdonDesignTokens.pureWhite.withValues(alpha: 0.78),
                  fontSize: 12.5,
                  fontWeight: FontWeight.w500,
                  shadows: _textShadow,
                ),
              ),
            ],
            const SizedBox(height: 18),
            Wrap(
              spacing: 18,
              runSpacing: 10,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                if (runtimeLabel != null)
                  _MetaText(
                    key: const Key('desktop-detail-runtime'),
                    icon: Icons.schedule_rounded,
                    text: runtimeLabel,
                  ),
                if (extras.viewCount != null)
                  _MetaText(
                    key: const Key('desktop-detail-views'),
                    icon: Icons.visibility_outlined,
                    text: desktopFormatViews(extras.viewCount!),
                  ),
                if (rating != null) ...[
                  _MetaText(
                    key: const Key('desktop-detail-score'),
                    text: rating.toStringAsFixed(1),
                  ),
                  const _ImdbBadge(),
                ],
                _RatingBadge(label: title.maturityRating),
                if (_selectedSeason != null)
                  _SeasonSelector(
                    key: const Key('desktop-detail-season-selector'),
                    seasons: widget.seasons,
                    selected: _selectedSeason!,
                    onSelected: _selectSeason,
                  ),
              ],
            ),
            if (widget.savedResumeSeconds != null) ...[
              const SizedBox(height: 14),
              TongdonStateBanner(
                key: const Key('desktop-resume-banner'),
                message:
                    'Saved progress from previous session: ${widget.savedResumeSeconds}s.',
              ),
            ],
            if (widget.flowError != null) ...[
              const SizedBox(height: 12),
              TongdonStateBanner(message: widget.flowError!, isError: true),
            ],
            if (_notice != null) ...[
              const SizedBox(height: 12),
              Text(
                _notice!,
                key: const Key('desktop-detail-notice'),
                style: const TextStyle(
                  color: TongdonDesignTokens.infoBlue,
                  fontSize: 12.5,
                  fontWeight: FontWeight.w600,
                  shadows: _textShadow,
                ),
              ),
            ],
            ValueListenableBuilder<PlaybackState>(
              valueListenable: widget.playbackController,
              builder: (context, state, _) {
                if (state.sessionId == null) return const SizedBox.shrink();
                return Padding(
                  padding: const EdgeInsets.only(top: 14),
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 520),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        ClipRRect(
                          borderRadius: BorderRadius.circular(14),
                          child: TongdonVideoPlayer(
                            controller: widget.playbackController,
                          ),
                        ),
                        const SizedBox(height: 10),
                        TongdonButton(
                          key: const Key('desktop-stop-playback'),
                          label: 'Stop Playback',
                          onPressed: widget.onStopPlayback,
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
            const SizedBox(height: 20),
            Wrap(
              spacing: 12,
              runSpacing: 12,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                _PrimaryAction(
                  key: const Key('desktop-watch-now'),
                  label: 'Start Watching',
                  icon: Icons.play_arrow_rounded,
                  color: TongdonDesignTokens.accent,
                  loading: widget.loadingFlow,
                  onTap: widget.loadingFlow ? null : widget.onWatch,
                ),
                _SecondaryAction(
                  key: const Key('desktop-title-save'),
                  label: _saved ? 'In Watch List' : 'Watch List',
                  icon: _saved ? Icons.check_rounded : Icons.add_rounded,
                  onTap: _toggleSaved,
                ),
                _CircleAction(
                  key: const Key('desktop-title-favorite'),
                  icon: _favorite
                      ? Icons.favorite_rounded
                      : Icons.favorite_border_rounded,
                  tooltip:
                      _favorite ? 'Remove from favourites' : 'Add to favourites',
                  active: _favorite,
                  onTap: _toggleFavorite,
                ),
                _CircleAction(
                  key: const Key('desktop-title-share'),
                  icon: Icons.share_rounded,
                  tooltip: 'Share',
                  onTap: () => unawaited(_onShare()),
                ),
                _CircleAction(
                  key: const Key('desktop-title-add'),
                  icon: inPlaylist
                      ? Icons.playlist_add_check_rounded
                      : Icons.playlist_add_rounded,
                  tooltip: inPlaylist ? 'In playlist' : 'Add to playlist',
                  active: inPlaylist,
                  onTap: () => unawaited(_onAddToQueue()),
                ),
                _CircleAction(
                  key: const Key('desktop-title-download'),
                  icon: Icons.file_download_outlined,
                  tooltip: 'Download',
                  onTap: _onDownload,
                ),
              ],
            ),
            // Icon + caption strip (reference bottom row): each cell pairs an
            // icon with a two-line label, echoing the meta row above.
            const SizedBox(height: 18),
            Container(
              height: 1,
              width: 520,
              color: TongdonDesignTokens.pureWhite.withValues(alpha: 0.22),
            ),
            const SizedBox(height: 14),
            Wrap(
              spacing: 28,
              runSpacing: 14,
              children: [
                if (extras.spokenLanguages.isNotEmpty)
                  _DetailFactCell(
                    key: const Key('desktop-detail-fact-language'),
                    icon: Icons.translate_rounded,
                    caption: 'Language',
                    value: extras.spokenLanguages.take(2).join(', '),
                  ),
                if (releaseYear != null)
                  _DetailFactCell(
                    key: const Key('desktop-detail-fact-release'),
                    icon: Icons.calendar_month_outlined,
                    caption: 'Release',
                    value: '$releaseYear',
                  ),
                if (runtimeLabel != null)
                  _DetailFactCell(
                    key: const Key('desktop-detail-fact-runtime'),
                    icon: Icons.schedule_rounded,
                    caption: 'Runtime',
                    value: runtimeLabel,
                  ),
                if (extras.productionCountries.isNotEmpty)
                  _DetailFactCell(
                    key: const Key('desktop-detail-fact-country'),
                    icon: Icons.public_rounded,
                    caption: 'Country',
                    value: extras.productionCountries.first,
                  ),
                if (extras.genres.isNotEmpty)
                  _DetailFactCell(
                    key: const Key('desktop-detail-fact-genre'),
                    icon: Icons.category_outlined,
                    caption: 'Genre',
                    value: extras.genres.first,
                  ),
              ],
            ),
          ],
        ),
      ],
    );
  }

  /// Subtitle/meta line under the title: type, release year, genres and
  /// rating — mirroring the small stacked caption of the reference layout.
  List<String> _detailSubtitleLines(DesktopTitleExtras extras) {
    final parts = <String>[desktopDetailTypeLabel(widget.title.type)];
    final year = extras.publishAt?.year;
    if (year != null) parts.add('$year');
    if (extras.genres.isNotEmpty) parts.addAll(extras.genres);
    if (widget.extras.rating != null) {
      parts.add('${widget.extras.rating!.toStringAsFixed(1)} / 10');
    }
    return parts;
  }

  /// Hairline credit line under the synopsis: production companies (or
  /// country when no company is known), e.g. "Group Project · Marvel Studios".
  String? _creditLine(DesktopTitleExtras extras) {
    final companies = extras.productionCompanies;
    if (companies.isNotEmpty) {
      final shown = companies.take(2).join(', ');
      return 'Production · $shown';
    }
    if (extras.productionCountries.isNotEmpty) {
      return 'Production · ${extras.productionCountries.join(', ')}';
    }
    return null;
  }

  /// Transparent right-hand panel: no background, no borders or boxes; only a
  /// vertical list of text-only section labels with the active section's
  /// content sliding open beneath its label.
  Widget _buildPanel({required bool scrollable}) {
    final tabs = desktopDetailTabsForType(widget.title.type);
    final content = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final tab in tabs) _buildTabSection(tab),
      ],
    );
    final padded = Padding(
      padding: const EdgeInsets.only(right: 24, left: 8, bottom: 24),
      child: content,
    );
    return KeyedSubtree(
      key: const Key('desktop-detail-panel'),
      child: scrollable
          ? DesktopSmoothScrollView(
              key: const Key('desktop-title-scroll'),
              padding: const EdgeInsets.only(top: 0),
              child: padded,
            )
          : padded,
    );
  }

  Widget _buildTabSection(DesktopDetailTab tab) {
    final active = _tab == tab;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        InkWell(
          key: ValueKey('desktop-detail-tab-${tab.name}'),
          borderRadius: BorderRadius.circular(6),
          onTap: () {
            if (_tab != tab) setState(() => _tab = tab);
          },
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 7, horizontal: 2),
            child: Text(
              desktopDetailTabLabel(tab),
              style: TextStyle(
                color: active
                    ? TongdonDesignTokens.pureWhite
                    : TongdonDesignTokens.pureWhite.withValues(alpha: 0.62),
                fontSize: 15,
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
                  padding: const EdgeInsets.fromLTRB(2, 4, 0, 14),
                  child: TweenAnimationBuilder<double>(
                    key: ValueKey('desktop-detail-reveal-${tab.name}'),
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
                    child: _buildTabContent(tab),
                  ),
                )
              : const SizedBox(width: double.infinity, height: 0),
        ),
      ],
    );
  }

  Widget _buildTabContent(DesktopDetailTab tab) {
    switch (tab) {
      case DesktopDetailTab.overview:
        return _buildOverview();
      case DesktopDetailTab.episodes:
        return _buildEpisodes();
      case DesktopDetailTab.casts:
        return _buildCredits(
            widget.extras.castMembers,
            'cast',
            'desktop-detail-cast',
            'No cast information yet.',
            'Cast credits for this title will appear here.');
      case DesktopDetailTab.crew:
        return _buildCredits(
            widget.extras.crewMembers,
            'crew',
            'desktop-detail-crew',
            'No crew information yet.',
            'Crew credits for this title will appear here.');
      case DesktopDetailTab.recommendedMenu:
        return _buildTitleList(
          widget.recommendedTitles,
          itemKeyPrefix: 'desktop-detail-recommended',
          emptyTitle: 'No recommendations yet.',
          emptyMessage: 'Recommended titles will appear here.',
          onTap: widget.onOpenRecommended ?? widget.onOpenRelated,
        );
      case DesktopDetailTab.relatedMovies:
        return _buildTitleList(
          widget.relatedTitles,
          itemKeyPrefix: 'desktop-detail-related',
          emptyTitle: 'No related titles yet.',
          emptyMessage: 'Titles related to this one will appear here.',
          onTap: widget.onOpenRelated,
        );
      case DesktopDetailTab.reviews:
        return const _EmptyTabState(
          icon: Icons.rate_review_outlined,
          title: 'No reviews yet.',
          message: 'Viewer reviews for this title will appear here.',
        );
    }
  }

  Widget _buildOverview() {
    final extras = widget.extras;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (extras.tagline != null) ...[
          Text(
            '"${extras.tagline}"',
            key: const Key('desktop-detail-tagline'),
            style: const TextStyle(
              color: TongdonDesignTokens.pureWhite,
              fontSize: 16,
              fontStyle: FontStyle.italic,
              fontWeight: FontWeight.w700,
              height: 1.35,
              shadows: _textShadow,
            ),
          ),
          const SizedBox(height: 12),
        ],
        _DetailMetaRow(
          key: const Key('desktop-detail-meta-type'),
          label: 'Type',
          value: desktopDetailTypeLabel(widget.title.type),
        ),
        _DetailMetaRow(
          key: const Key('desktop-detail-meta-release'),
          label: 'Release',
          value: desktopFormatReleaseDate(extras.publishAt),
        ),
        _DetailMetaRow(
          key: const Key('desktop-detail-meta-runtime'),
          label: 'Runtime',
          value: desktopFormatRuntime(extras.runtimeMinutes),
        ),
        _DetailMetaRow(
          key: const Key('desktop-detail-meta-genre'),
          label: 'Genre',
          value: desktopJoinMetadata(extras.genres),
        ),
        _DetailMetaRow(
          key: const Key('desktop-detail-meta-languages'),
          label: 'Spoken Languages',
          value: desktopJoinMetadata(extras.spokenLanguages),
        ),
        _DetailMetaRow(
          key: const Key('desktop-detail-meta-countries'),
          label: 'Production Countries',
          value: desktopJoinMetadata(extras.productionCountries),
        ),
        _DetailMetaRow(
          key: const Key('desktop-detail-meta-companies'),
          label: 'Production Companies',
          value: desktopJoinMetadata(extras.productionCompanies),
        ),
        const SizedBox(height: 8),
        const Text(
          'Space/K Play or Pause | Left/Right Seek | C Captions | A Audio | Esc Back.',
          style: TextStyle(
            color: TongdonDesignTokens.mutedAa,
            fontSize: 11.5,
            height: 1.4,
            shadows: _textShadow,
          ),
        ),
      ],
    );
  }

  Widget _buildEpisodes() {
    final season = _selectedSeason;
    final synopsis = season?.synopsis?.trim();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (season != null) ...[
          _SeasonSelector(
            key: const Key('desktop-detail-episodes-season-selector'),
            seasons: widget.seasons,
            selected: season,
            onSelected: _selectSeason,
          ),
          if (synopsis != null && synopsis.isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(
              synopsis,
              key: const Key('desktop-detail-season-synopsis'),
              style: TextStyle(
                color: TongdonDesignTokens.body.withValues(alpha: 0.85),
                fontSize: 12.5,
                height: 1.45,
                shadows: _textShadow,
              ),
            ),
          ],
          const SizedBox(height: 8),
        ],
        _buildTitleList(
          _visibleEpisodes,
          itemKeyPrefix: 'desktop-detail-episode',
          emptyTitle: 'No episodes listed yet.',
          emptyMessage: 'Episodes for this title will appear here.',
          onTap: widget.onOpenEpisode ?? widget.onOpenRelated,
          leadingIcon: Icons.play_circle_outline_rounded,
        ),
      ],
    );
  }

  Widget _buildCredits(
    List<DesktopCastMember> members,
    String keyPrefix,
    String elementPrefix,
    String emptyTitle,
    String emptyMessage,
  ) {
    if (members.isEmpty) {
      return _EmptyTabState(
        icon: Icons.person_outline_rounded,
        title: emptyTitle,
        message: emptyMessage,
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (var i = 0; i < members.length; i++)
          Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Row(
              key: ValueKey('$elementPrefix-$i'),
              children: [
                Container(
                  width: 36,
                  height: 36,
                  clipBehavior: Clip.antiAlias,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: Colors.black.withValues(alpha: 0.5),
                    border: Border.all(color: Colors.white24),
                  ),
                  alignment: Alignment.center,
                  child: Stack(
                    alignment: Alignment.center,
                    children: [
                      Text(
                        _initialsFor(members[i].name),
                        style: const TextStyle(
                          color: TongdonDesignTokens.pureWhite,
                          fontSize: 11.5,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      if (members[i].avatarUrl case final avatarUrl?)
                        Positioned.fill(
                          child: Image.network(
                            avatarUrl,
                            fit: BoxFit.cover,
                            errorBuilder: (_, __, ___) =>
                                const SizedBox.shrink(),
                            loadingBuilder: (context, child, progress) =>
                                progress == null
                                    ? child
                                    : const SizedBox.shrink(),
                          ),
                        )
                      else if (DesktopMockArtwork.castPortraitFor(
                              members[i].name)
                          case final portrait?)
                        Positioned.fill(
                          child: Image.asset(
                            portrait,
                            fit: BoxFit.cover,
                            errorBuilder: (_, __, ___) =>
                                const SizedBox.shrink(),
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        members[i].name,
                        style: const TextStyle(
                          color: TongdonDesignTokens.pureWhite,
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                          shadows: _textShadow,
                        ),
                      ),
                      if (members[i].role.isNotEmpty) ...[
                        const SizedBox(height: 1),
                        Text(
                          members[i].role,
                          style: TextStyle(
                            color: TongdonDesignTokens.body
                                .withValues(alpha: 0.85),
                            fontSize: 12,
                            shadows: _textShadow,
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }

  String? _realThumbUrl(BuildContext context, TitleSummaryDto item) {
    final isEpisode = item.type.toLowerCase().contains('episode');
    return isEpisode
        ? DesktopArtworkScope.stillFor(context, item)
        : DesktopArtworkScope.posterFor(context, item);
  }

  Widget _buildTitleList(
    List<TitleSummaryDto> items, {
    required String itemKeyPrefix,
    required String emptyTitle,
    required String emptyMessage,
    ValueChanged<TitleSummaryDto>? onTap,
    IconData? leadingIcon,
  }) {
    if (items.isEmpty) {
      return _EmptyTabState(
        icon: leadingIcon ?? Icons.playlist_play_rounded,
        title: emptyTitle,
        message: emptyMessage,
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (var i = 0; i < items.length; i++)
          InkWell(
            key: ValueKey('$itemKeyPrefix-$i'),
            borderRadius: BorderRadius.circular(8),
            onTap: onTap == null ? null : () => onTap(items[i]),
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 6),
              child: Row(
                children: [
                  Container(
                    width: 46,
                    height: 62,
                    clipBehavior: Clip.antiAlias,
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(8),
                      gradient: LinearGradient(
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                        colors: _palettes[
                            (items[i].id.hashCode ^ items[i].title.hashCode)
                                    .abs() %
                                _palettes.length],
                      ),
                      border: Border.all(color: Colors.white12),
                    ),
                    alignment: Alignment.center,
                    child: Stack(
                      fit: StackFit.expand,
                      children: [
                        Center(
                          child: Text(
                            _initialsFor(items[i].title),
                            style: const TextStyle(
                              color: TongdonDesignTokens.pureWhite,
                              fontSize: 13,
                              fontWeight: FontWeight.w900,
                            ),
                          ),
                        ),
                        if (_realThumbUrl(context, items[i])
                            case final realUrl?)
                          Image.network(
                            realUrl,
                            fit: BoxFit.cover,
                            errorBuilder: (_, __, ___) =>
                                const SizedBox.shrink(),
                            loadingBuilder: (context, child, progress) =>
                                progress == null
                                    ? child
                                    : const SizedBox.shrink(),
                          )
                        else if (DesktopMockArtwork.listThumbFor(items[i])
                            case final thumb?)
                          Image.asset(
                            thumb,
                            fit: BoxFit.cover,
                            errorBuilder: (_, __, ___) =>
                                const SizedBox.shrink(),
                          ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          items[i].title,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            color: TongdonDesignTokens.pureWhite,
                            fontSize: 14,
                            fontWeight: FontWeight.w700,
                            shadows: _textShadow,
                          ),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          '${desktopDetailTypeLabel(items[i].type)}  •  ${items[i].maturityRating.toUpperCase()}',
                          style: TextStyle(
                            color:
                                TongdonDesignTokens.body.withValues(alpha: 0.8),
                            fontSize: 11.5,
                            fontWeight: FontWeight.w600,
                            shadows: _textShadow,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const Icon(
                    Icons.chevron_right_rounded,
                    size: 20,
                    color: TongdonDesignTokens.pureWhite,
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }
}

/// Borderless pill listing the seasons of a TV title. Choosing a season swaps
/// the episode details inline on the same screen.
class _SeasonSelector extends StatelessWidget {
  const _SeasonSelector({
    super.key,
    required this.seasons,
    required this.selected,
    required this.onSelected,
  });

  final List<TitleSummaryDto> seasons;
  final TitleSummaryDto selected;
  final ValueChanged<String> onSelected;

  @override
  Widget build(BuildContext context) {
    return PopupMenuButton<String>(
      tooltip: 'Choose season',
      position: PopupMenuPosition.over,
      color: const Color(0xF21A1A1A),
      onSelected: onSelected,
      itemBuilder: (context) => [
        for (final season in seasons)
          PopupMenuItem<String>(
            key: ValueKey('desktop-detail-season-option-${season.id}'),
            value: season.id,
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  season.id == selected.id
                      ? Icons.check_rounded
                      : Icons.circle_outlined,
                  size: 16,
                  color: season.id == selected.id
                      ? TongdonDesignTokens.infoBlue
                      : TongdonDesignTokens.mutedAa,
                ),
                const SizedBox(width: 10),
                Text(
                  season.title,
                  style: TextStyle(
                    color: TongdonDesignTokens.pureWhite,
                    fontSize: 13.5,
                    fontWeight: season.id == selected.id
                        ? FontWeight.w800
                        : FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
      ],
      child: Container(
        padding: const EdgeInsets.fromLTRB(10, 10, 6, 10),
        decoration: BoxDecoration(
          color: Colors.black.withValues(alpha: 0.5),
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: Colors.white24),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.video_library_outlined,
              size: 16,
              color: TongdonDesignTokens.pureWhite,
            ),
            const SizedBox(width: 6),
            ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 190),
              child: Text(
                selected.title,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  color: TongdonDesignTokens.pureWhite,
                  fontSize: 13,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
            const Icon(
              Icons.arrow_drop_down_rounded,
              size: 20,
              color: TongdonDesignTokens.pureWhite,
            ),
          ],
        ),
      ),
    );
  }
}

class _MetaText extends StatelessWidget {
  const _MetaText({super.key, required this.text, this.icon});

  final String text;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (icon != null) ...[
          Icon(
            icon,
            size: 17,
            color: TongdonDesignTokens.pureWhite,
            shadows: _textShadow,
          ),
          const SizedBox(width: 6),
        ],
        Text(
          text,
          style: const TextStyle(
            color: TongdonDesignTokens.pureWhite,
            fontSize: 14,
            fontWeight: FontWeight.w600,
            shadows: _textShadow,
          ),
        ),
      ],
    );
  }
}

class _ImdbBadge extends StatelessWidget {
  const _ImdbBadge();

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const Key('desktop-detail-imdb'),
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
      decoration: BoxDecoration(
        color: const Color(0xFFF5C518),
        borderRadius: BorderRadius.circular(3),
      ),
      child: const Text(
        'IMDb',
        style: TextStyle(
          color: Colors.black,
          fontSize: 11.5,
          fontWeight: FontWeight.w900,
          letterSpacing: 0.2,
        ),
      ),
    );
  }
}

class _RatingBadge extends StatelessWidget {
  const _RatingBadge({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    final text = label.trim().toUpperCase();
    return Container(
      key: const Key('desktop-detail-rating'),
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: Colors.black.withValues(alpha: 0.55),
        borderRadius: BorderRadius.circular(4),
        border: Border.all(color: Colors.white24),
      ),
      child: Text(
        text.isEmpty ? 'NR' : text,
        style: const TextStyle(
          color: TongdonDesignTokens.pureWhite,
          fontSize: 12.5,
          fontWeight: FontWeight.w800,
          letterSpacing: 0.4,
        ),
      ),
    );
  }
}

class _TextButton extends StatelessWidget {
  const _TextButton({super.key, required this.label, required this.onTap});

  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(8),
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
        child: Text(
          label,
          style: const TextStyle(
            color: TongdonDesignTokens.pureWhite,
            fontSize: 12.5,
            fontWeight: FontWeight.w800,
            shadows: _textShadow,
          ),
        ),
      ),
    );
  }
}

class _PrimaryAction extends StatelessWidget {
  const _PrimaryAction({
    super.key,
    required this.label,
    required this.icon,
    required this.onTap,
    required this.color,
    this.loading = false,
  });

  final String label;
  final IconData icon;
  final VoidCallback? onTap;
  final Color color;
  final bool loading;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: color,
      borderRadius: BorderRadius.circular(4),
      child: InkWell(
        borderRadius: BorderRadius.circular(4),
        onTap: onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 46, minWidth: 150),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 11),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                if (loading)
                  const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(
                      strokeWidth: 2.2,
                      color: TongdonDesignTokens.pureWhite,
                    ),
                  )
                else
                  Icon(icon, size: 22, color: TongdonDesignTokens.pureWhite),
                const SizedBox(width: 8),
                Text(
                  label,
                  style: const TextStyle(
                    color: TongdonDesignTokens.pureWhite,
                    fontSize: 14.5,
                    fontWeight: FontWeight.w800,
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

class _SecondaryAction extends StatelessWidget {
  const _SecondaryAction({
    super.key,
    required this.label,
    required this.icon,
    required this.onTap,
  });

  final String label;
  final IconData icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: const Color(0xCC1C1C1C),
      borderRadius: BorderRadius.circular(4),
      child: InkWell(
        borderRadius: BorderRadius.circular(4),
        onTap: onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 46),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 11),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(icon, size: 20, color: TongdonDesignTokens.pureWhite),
                const SizedBox(width: 8),
                Text(
                  label,
                  style: const TextStyle(
                    color: TongdonDesignTokens.pureWhite,
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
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

class _CircleAction extends StatelessWidget {
  const _CircleAction({
    super.key,
    required this.icon,
    required this.tooltip,
    required this.onTap,
    this.active = false,
  });

  final IconData icon;
  final String tooltip;
  final VoidCallback onTap;
  final bool active;

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: tooltip,
      child: Material(
        color: active
            ? TongdonDesignTokens.accent
            : Colors.black.withValues(alpha: 0.5),
        shape: const CircleBorder(),
        child: InkWell(
          customBorder: const CircleBorder(),
          onTap: onTap,
          child: SizedBox(
            width: 46,
            height: 46,
            child: Icon(
              icon,
              size: 20,
              color: TongdonDesignTokens.pureWhite,
            ),
          ),
        ),
      ),
    );
  }
}

class _DetailMetaRow extends StatelessWidget {
  const _DetailMetaRow({
    super.key,
    required this.label,
    required this.value,
  });

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: TextStyle(
              color: TongdonDesignTokens.body.withValues(alpha: 0.75),
              fontSize: 11.5,
              fontWeight: FontWeight.w700,
              letterSpacing: 0.4,
              shadows: _textShadow,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            value,
            style: const TextStyle(
              color: TongdonDesignTokens.pureWhite,
              fontSize: 14,
              fontWeight: FontWeight.w600,
              height: 1.4,
              shadows: _textShadow,
            ),
          ),
        ],
      ),
    );
  }
}

/// One cell of the reference-style fact strip: a line icon above a two-line
/// caption (small label over value), e.g. Language / English, Runtime / 2hr.
class _DetailFactCell extends StatelessWidget {
  const _DetailFactCell({
    super.key,
    required this.icon,
    required this.caption,
    required this.value,
  });

  final IconData icon;
  final String caption;
  final String value;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 120,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            icon,
            size: 22,
            color: TongdonDesignTokens.pureWhite,
            shadows: _textShadow,
          ),
          const SizedBox(height: 6),
          Text(
            caption,
            style: TextStyle(
              color: TongdonDesignTokens.pureWhite.withValues(alpha: 0.72),
              fontSize: 11,
              fontWeight: FontWeight.w600,
              letterSpacing: 0.3,
              shadows: _textShadow,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            value,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: TongdonDesignTokens.pureWhite,
              fontSize: 13,
              fontWeight: FontWeight.w600,
              height: 1.35,
              shadows: _textShadow,
            ),
          ),
        ],
      ),
    );
  }
}

/// Borderless, background-free empty state for panel sections.
class _EmptyTabState extends StatelessWidget {
  const _EmptyTabState({
    required this.icon,
    required this.title,
    required this.message,
  });

  final IconData icon;
  final String title;
  final String message;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 24, color: TongdonDesignTokens.body),
          const SizedBox(height: 8),
          Text(
            title,
            style: const TextStyle(
              color: TongdonDesignTokens.pureWhite,
              fontSize: 14,
              fontWeight: FontWeight.w700,
              shadows: _textShadow,
            ),
          ),
          const SizedBox(height: 3),
          Text(
            message,
            style: TextStyle(
              color: TongdonDesignTokens.body.withValues(alpha: 0.8),
              fontSize: 12.5,
              height: 1.4,
              shadows: _textShadow,
            ),
          ),
        ],
      ),
    );
  }
}
