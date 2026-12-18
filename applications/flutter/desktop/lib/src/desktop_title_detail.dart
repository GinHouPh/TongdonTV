import 'dart:async';

// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_networking/tongdon_networking.dart';
import 'package:tongdon_playback/tongdon_playback.dart';

import 'desktop_renderer.dart';
import 'desktop_title_extras.dart';

/// Tabs shown in the detail panel.
enum DesktopDetailTab { overview, casts, reviews, related }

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

/// Formats a release date like the detail mockup ("16 December 2026").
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

/// Universal Movie/Video detail page for the Desktop app.
///
/// Layout mirrors the reference mockup: large rounded artwork on the left with
/// a rating badge, title plate, type tag and watch/trailer/save/share actions;
/// a rounded dark panel on the right with Overview/Casts/Reviews/Related tabs
/// and metadata rows. TV Shows and Live TV detail pages can reuse this shell
/// with their own data wiring later.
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
    this.onOpenRelated,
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
  final ValueChanged<TitleSummaryDto>? onOpenRelated;

  @override
  State<DesktopTitleDetailPage> createState() => _DesktopTitleDetailPageState();
}

class _DesktopTitleDetailPageState extends State<DesktopTitleDetailPage> {
  DesktopDetailTab _tab = DesktopDetailTab.overview;
  bool _saved = false;
  String? _notice;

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

  void _onTrailer() {
    setState(() {
      _notice = 'Trailer is not available for this title yet.';
    });
  }

  Future<void> _onShare() async {
    final text =
        '${widget.title.title} on TongdonTV - /titles/${widget.title.slug}';
    setState(() => _notice = 'Share link copied to clipboard.');
    try {
      await Clipboard.setData(ClipboardData(text: text));
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _notice = 'Unable to copy share link on this device.';
      });
    }
  }

  void _toggleSaved() {
    setState(() {
      _saved = !_saved;
      _notice = _saved
          ? '${widget.title.title} saved to your playlist.'
          : '${widget.title.title} removed from your playlist.';
    });
  }

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        // Artwork takes 80% of the width and the detail panel 20%; below a
        // width where that would squeeze the panel, stack the two instead.
        final wide = constraints.maxWidth >= 1180;
        if (wide) {
          return Padding(
            padding: const EdgeInsets.fromLTRB(24, 10, 24, 20),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Expanded(flex: 4, child: _buildArtwork(compact: false)),
                const SizedBox(width: 18),
                Expanded(
                  flex: 1,
                  child: _buildPanel(
                    scrollable: true,
                    padding: const EdgeInsets.fromLTRB(20, 16, 20, 24),
                  ),
                ),
              ],
            ),
          );
        }
        return SingleChildScrollView(
          key: const Key('desktop-title-scroll'),
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              SizedBox(height: 420, child: _buildArtwork(compact: true)),
              const SizedBox(height: 16),
              _buildPanel(
                scrollable: false,
                padding: const EdgeInsets.fromLTRB(20, 14, 20, 22),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildArtwork({required bool compact}) {
    final title = widget.title;
    final seed = title.id.hashCode ^ title.title.hashCode;
    final palette = _palettes[seed.abs() % _palettes.length];
    final initials = _initialsFor(title.title);
    return ClipRRect(
      borderRadius: BorderRadius.circular(24),
      child: DecoratedBox(
        key: const Key('desktop-detail-artwork'),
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
              right: -18,
              top: compact ? 10 : 30,
              child: IgnorePointer(
                child: Text(
                  initials,
                  style: TextStyle(
                    color: Colors.white.withValues(alpha: 0.07),
                    fontSize: compact ? 180 : 230,
                    fontWeight: FontWeight.w900,
                    height: 1,
                  ),
                ),
              ),
            ),
            DecoratedBox(
              decoration: BoxDecoration(
                gradient: RadialGradient(
                  center: const Alignment(-0.5, -0.45),
                  radius: 1.15,
                  colors: [
                    widget.accentColor.withValues(alpha: 0.38),
                    Colors.transparent,
                  ],
                ),
              ),
            ),
            DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [
                    Colors.black.withValues(alpha: 0.18),
                    Colors.transparent,
                    Colors.black.withValues(alpha: 0.88),
                  ],
                  stops: const [0, 0.42, 1],
                ),
              ),
            ),
            Padding(
              padding: EdgeInsets.all(compact ? 18 : 22),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      _RatingBadge(label: title.maturityRating),
                      const Spacer(),
                      _CircleAction(
                        key: const Key('desktop-title-back'),
                        icon: Icons.arrow_back_rounded,
                        tooltip: 'Back to Browse',
                        onTap: widget.onBack,
                      ),
                    ],
                  ),
                  const Spacer(),
                  Text(
                    title.title,
                    key: const Key('desktop-detail-title'),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: TongdonDesignTokens.pureWhite,
                      fontSize: compact ? 30 : 38,
                      fontWeight: FontWeight.w900,
                      height: 1.05,
                      shadows: const [
                        Shadow(color: Colors.black54, blurRadius: 12),
                      ],
                    ),
                  ),
                  const SizedBox(height: 10),
                  _TypeTag(label: desktopDetailTypeLabel(title.type)),
                  const SizedBox(height: 18),
                  Wrap(
                    spacing: 10,
                    runSpacing: 10,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      _PrimaryAction(
                        key: const Key('desktop-watch-now'),
                        label: 'Watch',
                        icon: Icons.play_arrow_rounded,
                        loading: widget.loadingFlow,
                        onTap: widget.loadingFlow ? null : widget.onWatch,
                      ),
                      _SecondaryAction(
                        key: const Key('desktop-title-trailer'),
                        label: 'Trailer',
                        icon: Icons.smart_display_outlined,
                        onTap: _onTrailer,
                      ),
                      _CircleAction(
                        key: const Key('desktop-title-save'),
                        icon: _saved
                            ? Icons.bookmark_rounded
                            : Icons.bookmark_border_rounded,
                        tooltip:
                            _saved ? 'Saved to playlist' : 'Save to playlist',
                        active: _saved,
                        onTap: _toggleSaved,
                      ),
                      _CircleAction(
                        key: const Key('desktop-title-share'),
                        icon: Icons.share_rounded,
                        tooltip: 'Share',
                        onTap: () => unawaited(_onShare()),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildPanel({
    required bool scrollable,
    required EdgeInsets padding,
  }) {
    final content = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: _panelChildren(),
    );
    final decorated = Container(
      key: const Key('desktop-detail-panel'),
      decoration: BoxDecoration(
        color: TongdonDesignTokens.surface,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(
          color: TongdonDesignTokens.line.withValues(alpha: 0.8),
        ),
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(24),
        child: scrollable
            ? SingleChildScrollView(
                key: const Key('desktop-title-scroll'),
                padding: padding,
                child: content,
              )
            : Padding(padding: padding, child: content),
      ),
    );
    return decorated;
  }

  List<Widget> _panelChildren() {
    return [
      _buildTabBar(),
      const SizedBox(height: 18),
      _buildPlaybackStatus(),
      if (widget.savedResumeSeconds != null) ...[
        TongdonStateBanner(
          key: const Key('desktop-resume-banner'),
          message:
              'Saved progress from previous session: ${widget.savedResumeSeconds}s.',
        ),
        const SizedBox(height: 12),
      ],
      if (widget.flowError != null) ...[
        TongdonStateBanner(message: widget.flowError!, isError: true),
        const SizedBox(height: 12),
      ],
      if (_notice != null) ...[
        Text(
          _notice!,
          key: const Key('desktop-detail-notice'),
          style: const TextStyle(
            color: TongdonDesignTokens.infoBlue,
            fontSize: 12.5,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 12),
      ],
      switch (_tab) {
        DesktopDetailTab.overview => _buildOverview(),
        DesktopDetailTab.casts => _buildCasts(),
        DesktopDetailTab.reviews => const _EmptyTabState(
            icon: Icons.rate_review_outlined,
            title: 'No reviews yet.',
            message: 'Viewer reviews for this title will appear here.',
          ),
        DesktopDetailTab.related => _buildRelated(),
      },
    ];
  }

  Widget _buildTabBar() {
    const labels = {
      DesktopDetailTab.overview: 'Overview',
      DesktopDetailTab.casts: 'Casts',
      DesktopDetailTab.reviews: 'Reviews',
      DesktopDetailTab.related: 'Related',
    };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        LayoutBuilder(
          builder: (context, constraints) {
            // The 20% side panel can be narrow; let tabs wrap onto a second
            // row instead of scrolling out of reach.
            final compactBar = constraints.maxWidth < 340;
            final gap = compactBar ? 12.0 : 20.0;
            final fontSize = compactBar ? 12.5 : 14.5;
            return Wrap(
              spacing: gap,
              runSpacing: 4,
              children: [
                for (final tab in DesktopDetailTab.values)
                  InkWell(
                    key: ValueKey('desktop-detail-tab-${tab.name}'),
                    borderRadius: BorderRadius.circular(8),
                    onTap: () => setState(() => _tab = tab),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(
                        vertical: 6,
                        horizontal: 2,
                      ),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            labels[tab]!,
                            style: TextStyle(
                              color: _tab == tab
                                  ? TongdonDesignTokens.pureWhite
                                  : TongdonDesignTokens.mutedAa,
                              fontSize: fontSize,
                              fontWeight: _tab == tab
                                  ? FontWeight.w800
                                  : FontWeight.w600,
                            ),
                          ),
                          const SizedBox(height: 7),
                          AnimatedContainer(
                            duration: const Duration(milliseconds: 160),
                            height: 3,
                            width: _tab == tab ? 34 : 0,
                            decoration: BoxDecoration(
                              color: TongdonDesignTokens.infoBlue,
                              borderRadius: BorderRadius.circular(999),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
              ],
            );
          },
        ),
        Container(
          height: 1,
          color: TongdonDesignTokens.line.withValues(alpha: 0.6),
        ),
      ],
    );
  }

  Widget _buildPlaybackStatus() {
    return ValueListenableBuilder<PlaybackState>(
      valueListenable: widget.playbackController,
      builder: (context, state, _) {
        if (state.sessionId == null) return const SizedBox.shrink();
        return Padding(
          padding: const EdgeInsets.only(bottom: 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(16),
                child:
                    TongdonVideoPlayer(controller: widget.playbackController),
              ),
              const SizedBox(height: 12),
              Align(
                alignment: Alignment.centerLeft,
                child: TongdonButton(
                  key: const Key('desktop-stop-playback'),
                  label: 'Stop Playback',
                  onPressed: widget.onStopPlayback,
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildOverview() {
    final synopsis = widget.title.synopsis?.trim();
    final extras = widget.extras;
    final rows = <Widget>[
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
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (extras.tagline != null) ...[
          Text(
            '"${extras.tagline}"',
            key: const Key('desktop-detail-tagline'),
            style: const TextStyle(
              color: TongdonDesignTokens.pureWhite,
              fontSize: 20,
              fontStyle: FontStyle.italic,
              fontWeight: FontWeight.w700,
              height: 1.35,
            ),
          ),
          const SizedBox(height: 16),
        ],
        Text(
          (synopsis != null && synopsis.isNotEmpty)
              ? synopsis
              : 'No synopsis available for this title.',
          key: const Key('desktop-detail-synopsis'),
          style: TextStyle(
            color: synopsis != null && synopsis.isNotEmpty
                ? TongdonDesignTokens.body
                : TongdonDesignTokens.mutedAa,
            fontSize: 15,
            height: 1.6,
          ),
        ),
        const SizedBox(height: 22),
        ...rows,
        const SizedBox(height: 16),
        const Text(
          'Space/K Play or Pause | Left/Right Seek | C Captions | A Audio | Esc Back.',
          style: TextStyle(
            color: TongdonDesignTokens.mutedAa,
            fontSize: 12,
            height: 1.4,
          ),
        ),
      ],
    );
  }

  Widget _buildCasts() {
    final cast = widget.extras.cast;
    if (cast.isEmpty) {
      return const _EmptyTabState(
        icon: Icons.person_outline_rounded,
        title: 'No cast information yet.',
        message: 'Cast and crew credits for this title will appear here.',
      );
    }
    return Column(
      children: [
        for (var i = 0; i < cast.length; i++)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: Row(
              key: ValueKey('desktop-detail-cast-$i'),
              children: [
                CircleAvatar(
                  radius: 20,
                  backgroundColor: TongdonDesignTokens.box,
                  child: Text(
                    _initialsFor(cast[i].name),
                    style: const TextStyle(
                      color: TongdonDesignTokens.pureWhite,
                      fontSize: 12,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        cast[i].name,
                        style: const TextStyle(
                          color: TongdonDesignTokens.pureWhite,
                          fontSize: 14.5,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      if (cast[i].role.isNotEmpty) ...[
                        const SizedBox(height: 2),
                        Text(
                          cast[i].role,
                          style: const TextStyle(
                            color: TongdonDesignTokens.mutedAa,
                            fontSize: 12.5,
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

  Widget _buildRelated() {
    final related = widget.relatedTitles;
    if (related.isEmpty) {
      return const _EmptyTabState(
        icon: Icons.playlist_play_rounded,
        title: 'No related titles yet.',
        message: 'Titles related to this one will appear here.',
      );
    }
    return Wrap(
      spacing: 14,
      runSpacing: 16,
      children: [
        for (final item in related)
          DesktopTitleCard(
            sectionId: 'related',
            item: item,
            width: 156,
            accentColor: widget.accentColor,
            onTap: widget.onOpenRelated == null
                ? null
                : () => widget.onOpenRelated!(item),
          ),
      ],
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
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
      decoration: BoxDecoration(
        color: Colors.black.withValues(alpha: 0.55),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: Colors.white24),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(
            Icons.star_rounded,
            size: 16,
            color: TongdonDesignTokens.semanticDarkWarning,
          ),
          const SizedBox(width: 6),
          Text(
            text.isEmpty ? 'NR' : text,
            style: const TextStyle(
              color: TongdonDesignTokens.pureWhite,
              fontSize: 14,
              fontWeight: FontWeight.w800,
              letterSpacing: 0.4,
            ),
          ),
        ],
      ),
    );
  }
}

class _TypeTag extends StatelessWidget {
  const _TypeTag({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const Key('desktop-detail-type-tag'),
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(6),
        border: Border.all(color: Colors.white24),
      ),
      child: Text(
        label,
        style: const TextStyle(
          color: TongdonDesignTokens.pureWhite,
          fontSize: 11,
          fontWeight: FontWeight.w800,
          letterSpacing: 1.2,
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
    this.loading = false,
  });

  final String label;
  final IconData icon;
  final VoidCallback? onTap;
  final bool loading;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: TongdonDesignTokens.semanticDarkWarning,
      borderRadius: BorderRadius.circular(999),
      child: InkWell(
        borderRadius: BorderRadius.circular(999),
        onTap: onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 44, minWidth: 110),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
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
                      color: TongdonDesignTokens.ink,
                    ),
                  )
                else
                  Icon(icon, size: 22, color: TongdonDesignTokens.ink),
                const SizedBox(width: 6),
                Text(
                  label,
                  style: const TextStyle(
                    color: TongdonDesignTokens.ink,
                    fontSize: 15,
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
      color: Colors.black.withValues(alpha: 0.45),
      shape: const StadiumBorder(side: BorderSide(color: Colors.white24)),
      child: InkWell(
        customBorder: const StadiumBorder(),
        onTap: onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 44),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 10),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(icon, size: 20, color: TongdonDesignTokens.pureWhite),
                const SizedBox(width: 7),
                Text(
                  label,
                  style: const TextStyle(
                    color: TongdonDesignTokens.pureWhite,
                    fontSize: 14.5,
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
            ? TongdonDesignTokens.semanticDarkWarning.withValues(alpha: 0.9)
            : Colors.black.withValues(alpha: 0.45),
        shape: const CircleBorder(side: BorderSide(color: Colors.white24)),
        child: InkWell(
          customBorder: const CircleBorder(),
          onTap: onTap,
          child: SizedBox(
            width: 44,
            height: 44,
            child: Icon(
              icon,
              size: 20,
              color: active
                  ? TongdonDesignTokens.ink
                  : TongdonDesignTokens.pureWhite,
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
    final labelText = Text(
      label,
      style: const TextStyle(
        color: TongdonDesignTokens.mutedAa,
        fontSize: 13.5,
        fontWeight: FontWeight.w600,
      ),
    );
    final valueText = Text(
      value,
      style: const TextStyle(
        color: TongdonDesignTokens.pureWhite,
        fontSize: 14.5,
        fontWeight: FontWeight.w600,
        height: 1.4,
      ),
    );
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 9),
      child: LayoutBuilder(
        builder: (context, constraints) {
          if (constraints.maxWidth >= 430) {
            return Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SizedBox(width: 176, child: labelText),
                Expanded(child: valueText),
              ],
            );
          }
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              labelText,
              const SizedBox(height: 3),
              valueText,
            ],
          );
        },
      ),
    );
  }
}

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
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 34),
      decoration: BoxDecoration(
        color: TongdonDesignTokens.surfaceDarkElevated.withValues(alpha: 0.5),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: TongdonDesignTokens.line.withValues(alpha: 0.6),
        ),
      ),
      child: Column(
        children: [
          Icon(icon, size: 32, color: TongdonDesignTokens.mutedAa),
          const SizedBox(height: 10),
          Text(
            title,
            textAlign: TextAlign.center,
            style: const TextStyle(
              color: TongdonDesignTokens.headline,
              fontSize: 15,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            message,
            textAlign: TextAlign.center,
            style: const TextStyle(
              color: TongdonDesignTokens.mutedAa,
              fontSize: 13,
              height: 1.4,
            ),
          ),
        ],
      ),
    );
  }
}
