import 'dart:math' as math;

// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

import 'desktop_experience.dart';

/// Three-area Desktop header made of three independent rounded capsules:
/// logo (left), Admin-driven icon navigation (middle), header actions and
/// window controls (right). The header is the drag region for the frameless
/// rounded window.
class DesktopHeader extends StatelessWidget {
  const DesktopHeader({
    super.key,
    required this.header,
    required this.navigation,
    required this.activeTarget,
    required this.accentColor,
    required this.maximized,
    required this.onHome,
    required this.onNavSelected,
    required this.onActionSelected,
    required this.onMinimize,
    required this.onToggleMaximize,
    required this.onClose,
    required this.onDragStart,
  });

  final ExperienceHeaderConfigDto? header;
  final List<DesktopNavEntry> navigation;
  final DesktopPageTarget activeTarget;
  final Color accentColor;
  final bool maximized;
  final VoidCallback onHome;
  final ValueChanged<DesktopNavEntry> onNavSelected;
  final ValueChanged<String> onActionSelected;
  final VoidCallback onMinimize;
  final VoidCallback onToggleMaximize;
  final VoidCallback onClose;
  final VoidCallback onDragStart;

  static const _legacyActionKeys = <String, Key>{
    'library': Key('desktop-nav-browse'),
    'playlist': Key('desktop-nav-plans'),
    'account': Key('desktop-nav-account'),
  };

  static IconData _actionIcon(String kind) {
    switch (kind) {
      case 'search':
        return Icons.search_rounded;
      case 'library':
        return Icons.video_library_outlined;
      case 'playlist':
        return Icons.playlist_play_rounded;
      case 'account':
        return Icons.account_circle_outlined;
      default:
        return Icons.widgets_outlined;
    }
  }

  @override
  Widget build(BuildContext context) {
    final logoText = (header != null && header!.logoText.isNotEmpty)
        ? header!.logoText
        : 'TongdonTV';
    final logoUrl = header?.logoUrl;
    final showLogoText =
        desktopLogoShowsText(header) && logoText.trim().isNotEmpty;
    final actions = desktopHeaderActions(header);
    return LayoutBuilder(
      builder: (context, constraints) {
        final compact = constraints.maxWidth < 900;
        // About 20% shorter than the previous 56/62dp bar.
        final headerHeight = compact ? 42.0 : 48.0;
        final controlGap = compact ? 6.0 : 10.0;
        return GestureDetector(
          key: const Key('desktop-header'),
          behavior: HitTestBehavior.translucent,
          onPanStart: (_) => onDragStart(),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(12, 8, 12, 0),
            child: SizedBox(
              height: headerHeight,
              // Custom layout so the navigation capsule is centred on the
              // whole window (not merely between the differently sized logo
              // and actions capsules), matching the screen-centred Mega Menu.
              child: CustomMultiChildLayout(
                delegate: _DesktopHeaderLayout(gap: controlGap),
                children: [
                  // Area 1: independent logo capsule.
                  LayoutId(
                    id: _DesktopHeaderSlot.logo,
                    child: _HeaderPill(
                      key: const Key('desktop-header-logo-pill'),
                      child: InkWell(
                        key: const Key('desktop-header-logo'),
                        onTap: onHome,
                        borderRadius: BorderRadius.circular(999),
                        hoverColor: TongdonDesignTokens.surfaceDarkBadge
                            .withValues(alpha: 0.6),
                        child: Padding(
                          padding: EdgeInsets.symmetric(
                            horizontal: showLogoText ? (compact ? 12 : 14) : 9,
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              _DesktopLogoMark(
                                logoUrl: logoUrl,
                                accentColor: accentColor,
                                compact: compact,
                              ),
                              if (showLogoText) ...[
                                const SizedBox(width: 8),
                                ConstrainedBox(
                                  constraints:
                                      const BoxConstraints(maxWidth: 170),
                                  child: Text(
                                    logoText,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      color: TongdonDesignTokens.headline,
                                      fontSize: compact ? 14 : 16,
                                      fontWeight: FontWeight.w900,
                                      letterSpacing: 0.3,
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
                  // Area 2: independent navigation capsule, screen-centred.
                  LayoutId(
                    id: _DesktopHeaderSlot.nav,
                    child: _HeaderPill(
                      key: const Key('desktop-header-nav-pill'),
                      padding: EdgeInsets.symmetric(
                        horizontal: compact ? 4 : 6,
                      ),
                      child: SingleChildScrollView(
                        key: const Key('desktop-header-nav'),
                        scrollDirection: Axis.horizontal,
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            for (final entry in navigation)
                              _DesktopNavButton(
                                entry: entry,
                                activeTarget: activeTarget,
                                accentColor: accentColor,
                                compact: compact,
                                onSelected: onNavSelected,
                              ),
                          ],
                        ),
                      ),
                    ),
                  ),
                  // Area 3: independent actions + window controls capsule.
                  LayoutId(
                    id: _DesktopHeaderSlot.actions,
                    child: _HeaderPill(
                      key: const Key('desktop-header-actions-pill'),
                      padding:
                          EdgeInsets.symmetric(horizontal: compact ? 3 : 4),
                      child: Row(
                        key: const Key('desktop-header-actions'),
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          for (final action in actions)
                            _HeaderActionButton(
                              key: _legacyActionKeys[action.kind] ??
                                  ValueKey('desktop-action-${action.kind}'),
                              icon: _actionIcon(action.kind),
                              label: action.label,
                              compact: compact,
                              onTap: () => onActionSelected(action.kind),
                            ),
                          Container(
                            width: 1,
                            height: 18,
                            margin: EdgeInsets.symmetric(
                                horizontal: compact ? 3 : 5),
                            color: TongdonDesignTokens.line,
                          ),
                          DesktopWindowControls(
                            maximized: maximized,
                            compact: compact,
                            onMinimize: onMinimize,
                            onToggleMaximize: onToggleMaximize,
                            onClose: onClose,
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}

enum _DesktopHeaderSlot { logo, nav, actions }

/// Places the logo capsule left, the actions capsule right and the navigation
/// capsule at the horizontal centre of the whole header. The navigation
/// capsule shrinks (and scrolls horizontally) only if the centred position
/// would collide with either side capsule.
class _DesktopHeaderLayout extends MultiChildLayoutDelegate {
  _DesktopHeaderLayout({required this.gap});

  final double gap;

  @override
  void performLayout(Size size) {
    // All three capsules share the header height, matching the earlier
    // stretched Row schema, so the logo, navigation and actions areas always
    // have the same height.
    final pillHeight = BoxConstraints(
      minHeight: size.height,
      maxHeight: size.height,
    );
    final logo = layoutChild(_DesktopHeaderSlot.logo, pillHeight);
    final actions = layoutChild(_DesktopHeaderSlot.actions, pillHeight);
    final sideInset = math.max(logo.width, actions.width) + gap;
    final maxNavWidth = math.max(0.0, size.width - sideInset * 2);
    final nav = layoutChild(
      _DesktopHeaderSlot.nav,
      pillHeight.copyWith(maxWidth: maxNavWidth),
    );
    var navX = (size.width - nav.width) / 2;
    final minX = logo.width + gap;
    final maxX = size.width - actions.width - gap - nav.width;
    if (maxX >= minX) {
      navX = navX.clamp(minX, maxX);
    } else {
      navX = minX;
    }
    positionChild(_DesktopHeaderSlot.logo, Offset.zero);
    positionChild(
      _DesktopHeaderSlot.actions,
      Offset(size.width - actions.width, 0),
    );
    positionChild(_DesktopHeaderSlot.nav, Offset(navX, 0));
  }

  @override
  bool shouldRelayout(_DesktopHeaderLayout oldDelegate) =>
      oldDelegate.gap != gap;
}

/// Fully rounded capsule used for each of the three header areas.
class _HeaderPill extends StatelessWidget {
  const _HeaderPill({
    super.key,
    required this.child,
    this.padding,
    this.bare = false,
  });

  final Widget child;
  final EdgeInsetsGeometry? padding;

  /// When true, draws no fill, border or shadow (only the child and padding).
  final bool bare;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: padding,
      decoration: bare
          ? null
          : BoxDecoration(
              // 90% transparent capsule fill so page artwork shows through
              // behind the header; the logo, navigation labels and action
              // items stay opaque.
              color: const Color(0x1A0C0C0C),
              borderRadius: BorderRadius.circular(999),
              border: Border.all(
                color: TongdonDesignTokens.line.withValues(alpha: 0.85),
              ),
              boxShadow: const [
                BoxShadow(
                  color: Color(0x59000000),
                  blurRadius: 16,
                  offset: Offset(0, 5),
                ),
              ],
            ),
      child: Material(type: MaterialType.transparency, child: child),
    );
  }
}

class _DesktopLogoMark extends StatelessWidget {
  const _DesktopLogoMark({
    required this.logoUrl,
    required this.accentColor,
    required this.compact,
  });

  final String? logoUrl;
  final Color accentColor;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final size = compact ? 26.0 : 30.0;
    final fallback = Container(
      key: const Key('desktop-header-logo-mark'),
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: accentColor,
        boxShadow: [
          BoxShadow(
            color: accentColor.withValues(alpha: 0.45),
            blurRadius: 10,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Icon(
        Icons.play_arrow_rounded,
        size: compact ? 18 : 21,
        color: TongdonDesignTokens.onAccent,
      ),
    );
    if (logoUrl == null || logoUrl!.isEmpty) return fallback;
    return ClipOval(
      key: const Key('desktop-header-logo-mark'),
      child: CachedMediaImage(
        logoUrl!,
        width: size,
        height: size,
        fit: BoxFit.cover,
        errorBuilder: (_, __, ___) => fallback,
      ),
    );
  }
}

bool _isChildActive(DesktopNavEntry child, DesktopPageTarget activeTarget) {
  final target = DesktopPageTarget.parse(child.targetPageSlug);
  if (target.pageSlug != activeTarget.pageSlug) return false;
  final childRegion = target.region;
  if (childRegion == null) return true;
  return childRegion.toLowerCase() == (activeTarget.region ?? '').toLowerCase();
}

bool _isEntryActive(DesktopNavEntry entry, DesktopPageTarget activeTarget) {
  if (entry.children.any((c) => _isChildActive(c, activeTarget))) return true;
  final target = DesktopPageTarget.parse(entry.targetPageSlug);
  if (target.pageSlug != activeTarget.pageSlug) return false;
  final entryRegion = target.region;
  if (entryRegion == null) return true;
  return entryRegion.toLowerCase() == (activeTarget.region ?? '').toLowerCase();
}

IconData? _explicitNavIcon(String? rawIcon) {
  final key = rawIcon?.trim().toLowerCase();
  if (key == null || key.isEmpty) return null;
  switch (key) {
    case 'home':
    case 'mix':
      return Icons.home_rounded;
    case 'movies':
    case 'movie':
      return Icons.movie_creation_outlined;
    case 'tv':
    case 'tv-shows':
    case 'tv_shows':
    case 'series':
      return Icons.tv_rounded;
    case 'videos':
    case 'video':
      return Icons.smart_display_outlined;
    case 'shorts':
    case 'short':
      return Icons.bolt_rounded;
    case 'live':
    case 'live-tv':
    case 'live_tv':
      return Icons.live_tv_rounded;
    case 'genres':
    case 'genre':
      return Icons.category_rounded;
    case 'dramas':
    case 'drama':
      return Icons.theater_comedy_rounded;
    case 'kids':
      return Icons.child_care_rounded;
    case 'sports':
      return Icons.sports_soccer_rounded;
    case 'news':
      return Icons.newspaper_rounded;
    case 'music':
      return Icons.music_note_rounded;
    case 'trending':
      return Icons.local_fire_department_rounded;
    case 'playlist':
      return Icons.playlist_play_rounded;
    case 'documentary':
      return Icons.public_rounded;
    case 'anime':
      return Icons.auto_awesome_rounded;
    case 'search':
      return Icons.search_rounded;
    case 'profile':
    case 'account':
      return Icons.person_rounded;
    case 'apps':
      return Icons.apps_rounded;
    case 'star':
      return Icons.star_rounded;
    case 'heart':
      return Icons.favorite_rounded;
    case 'bookmark':
      return Icons.bookmark_rounded;
    case 'bolt':
      return Icons.bolt_rounded;
    case 'fire':
      return Icons.whatshot_rounded;
    case 'trophy':
      return Icons.emoji_events_rounded;
    case 'gamepad':
      return Icons.sports_esports_rounded;
    case 'podcasts':
      return Icons.podcasts_rounded;
    case 'radio':
      return Icons.radio_rounded;
    case 'camera':
      return Icons.videocam_rounded;
    case 'ticket':
      return Icons.confirmation_number_rounded;
    case 'clock':
      return Icons.schedule_rounded;
    case 'history':
      return Icons.history_rounded;
    case 'download':
      return Icons.download_rounded;
    case 'globe':
      return Icons.language_rounded;
    case 'compass':
      return Icons.explore_rounded;
    case 'sparkles':
      return Icons.auto_awesome_rounded;
    case 'crown':
      return Icons.workspace_premium_rounded;
    case 'gift':
      return Icons.card_giftcard_rounded;
    case 'shop':
      return Icons.storefront_rounded;
    case 'bell':
      return Icons.notifications_rounded;
    case 'settings':
      return Icons.settings_rounded;
    case 'info':
      return Icons.info_outline_rounded;
    case 'help':
      return Icons.help_outline_rounded;
    case 'lock':
      return Icons.lock_rounded;
    case 'shield':
      return Icons.verified_user_rounded;
    case 'users':
      return Icons.groups_rounded;
    case 'layers':
      return Icons.layers_rounded;
    case 'grid':
      return Icons.grid_view_rounded;
    default:
      return null;
  }
}

/// Renders either a custom `http(s)://` icon URL or the resolved Material [Icon].
Widget desktopNavIconWidget(
  DesktopNavEntry entry, {
  required double size,
  required Color color,
}) {
  final raw = entry.icon?.trim();
  if (raw != null && raw.isNotEmpty) {
    final uri = Uri.tryParse(raw);
    if (uri != null &&
        uri.hasScheme &&
        (uri.scheme == 'http' || uri.scheme == 'https') &&
        uri.host.isNotEmpty) {
      return ClipRRect(
        borderRadius: BorderRadius.circular(4),
        child: CachedMediaImage(
          raw,
          width: size,
          height: size,
          fit: BoxFit.contain,
          errorBuilder: (_, __, ___) => Icon(
            desktopNavIconFor(entry),
            size: size,
            color: color,
          ),
        ),
      );
    }
  }
  return Icon(
    desktopNavIconFor(entry),
    size: size,
    color: color,
  );
}

/// Resolves the Desktop navigation icon: uses the Admin-selected [entry.icon]
/// when provided, and otherwise infers from [entry.targetPageSlug] and [entry.label].
IconData desktopNavIconFor(DesktopNavEntry entry) {
  final explicit = _explicitNavIcon(entry.icon);
  if (explicit != null) return explicit;

  final target = DesktopPageTarget.parse(entry.targetPageSlug);
  switch (desktopPageKindFor(target.pageSlug)) {
    case DesktopPageKind.mix:
      return Icons.home_rounded;
    case DesktopPageKind.movies:
      return Icons.movie_creation_outlined;
    case DesktopPageKind.tvShows:
      return Icons.tv_rounded;
    case DesktopPageKind.videos:
      return Icons.smart_display_outlined;
    case DesktopPageKind.shorts:
      return Icons.bolt_rounded;
    case DesktopPageKind.liveTv:
      return Icons.live_tv_rounded;
    case DesktopPageKind.genres:
      return Icons.category_rounded;
    case DesktopPageKind.dramas:
      return Icons.theater_comedy_rounded;
    case DesktopPageKind.custom:
      final label = entry.label.toLowerCase();
      if (label.contains('home') || label.contains('mix')) {
        return Icons.home_rounded;
      }
      if (label.contains('movie') || label.contains('film')) {
        return Icons.movie_creation_outlined;
      }
      if (label.contains('tv') ||
          label.contains('series') ||
          label.contains('show')) {
        return Icons.tv_rounded;
      }
      if (label.contains('short') || label.contains('reel')) {
        return Icons.bolt_rounded;
      }
      if (label.contains('live') || label.contains('channel')) {
        return Icons.live_tv_rounded;
      }
      if (label.contains('video') || label.contains('clip')) {
        return Icons.smart_display_outlined;
      }
      if (label.contains('genre') || label.contains('categor')) {
        return Icons.category_rounded;
      }
      if (label.contains('drama')) return Icons.theater_comedy_rounded;
      if (label.contains('kid')) return Icons.child_care_rounded;
      if (label.contains('sport')) return Icons.sports_soccer_rounded;
      if (label.contains('news')) return Icons.newspaper_rounded;
      if (label.contains('music')) return Icons.music_note_rounded;
      if (label.contains('trend') || label.contains('popular')) {
        return Icons.local_fire_department_rounded;
      }
      if (label.contains('playlist') ||
          label.contains('watchlist') ||
          label.contains('favorite')) {
        return Icons.playlist_play_rounded;
      }
      if (label.contains('doc')) return Icons.public_rounded;
      if (label.contains('anime')) return Icons.auto_awesome_rounded;
      if (label.contains('search')) return Icons.search_rounded;
      if (label.contains('profile') || label.contains('account')) {
        return Icons.person_rounded;
      }
      return Icons.apps_rounded;
  }
}

class _DesktopNavButton extends StatefulWidget {
  const _DesktopNavButton({
    required this.entry,
    required this.activeTarget,
    required this.accentColor,
    required this.compact,
    required this.onSelected,
  });

  final DesktopNavEntry entry;
  final DesktopPageTarget activeTarget;
  final Color accentColor;
  final bool compact;
  final ValueChanged<DesktopNavEntry> onSelected;

  @override
  State<_DesktopNavButton> createState() => _DesktopNavButtonState();
}

class _DesktopNavButtonState extends State<_DesktopNavButton> {
  bool _hovered = false;

  void _setHovered(bool value) {
    if (_hovered == value) return;
    setState(() => _hovered = value);
  }

  @override
  Widget build(BuildContext context) {
    final entry = widget.entry;
    final active = _isEntryActive(entry, widget.activeTarget);
    final accent = widget.accentColor;
    final compact = widget.compact;
    final icon = desktopNavIconWidget(
      entry,
      size: compact ? 17 : 19,
      color: active
          ? accent
          : (_hovered
              ? TongdonDesignTokens.headline
              : TongdonDesignTokens.body),
    );

    final Widget pill;
    if (active) {
      // Active: icon + label inside a rounded accent-tinted box.
      pill = Container(
        height: compact ? 30 : 34,
        padding: EdgeInsets.symmetric(horizontal: compact ? 10 : 13),
        decoration: BoxDecoration(
          color: accent.withValues(alpha: 0.18),
          borderRadius: BorderRadius.circular(999),
          border: Border.all(color: accent.withValues(alpha: 0.45)),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            icon,
            SizedBox(width: compact ? 5 : 6),
            Text(
              entry.label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                color: TongdonDesignTokens.headline,
                fontSize: compact ? 12 : 13,
                fontWeight: FontWeight.w700,
              ),
            ),
          ],
        ),
      );
    } else {
      // Inactive: icon only; hover reveals a round box around the icon.
      pill = Container(
        width: compact ? 32 : 36,
        height: compact ? 32 : 36,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: _hovered
              ? TongdonDesignTokens.surfaceDarkBadge.withValues(alpha: 0.9)
              : Colors.transparent,
          border: Border.all(
            color: _hovered
                ? TongdonDesignTokens.line.withValues(alpha: 0.9)
                : Colors.transparent,
          ),
        ),
        child: Center(child: icon),
      );
    }

    final button = Tooltip(
      message: entry.label,
      child: Semantics(
        button: true,
        selected: active,
        label: entry.label,
        child: MouseRegion(
          cursor: SystemMouseCursors.click,
          onEnter: (_) => _setHovered(true),
          onExit: (_) => _setHovered(false),
          child: GestureDetector(
            key: ValueKey('desktop-nav-item-${entry.id}'),
            behavior: HitTestBehavior.opaque,
            onTap: entry.hasChildren ? null : () => widget.onSelected(entry),
            child: Padding(
              padding: EdgeInsets.symmetric(horizontal: compact ? 2 : 3),
              child: Center(
                child: AnimatedScale(
                  scale: _hovered && !active ? 1.08 : 1.0,
                  duration: const Duration(milliseconds: 140),
                  curve: Curves.easeOutCubic,
                  child: AnimatedSize(
                    duration: const Duration(milliseconds: 200),
                    curve: Curves.easeOutCubic,
                    alignment: Alignment.center,
                    child: pill,
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );

    if (!entry.hasChildren) return button;
    return _DesktopNavMenu(
      entry: entry,
      activeTarget: widget.activeTarget,
      accentColor: accent,
      compact: compact,
      button: button,
      childBuilder: _setHovered,
      onSelected: widget.onSelected,
      onTapButton: () {},
    );
  }
}

/// Mega menu host for navigation entries that have children.
class _DesktopNavMenu extends StatefulWidget {
  const _DesktopNavMenu({
    required this.entry,
    required this.activeTarget,
    required this.accentColor,
    required this.compact,
    required this.button,
    required this.childBuilder,
    required this.onSelected,
    required this.onTapButton,
  });

  final DesktopNavEntry entry;
  final DesktopPageTarget activeTarget;
  final Color accentColor;
  final bool compact;
  final Widget button;
  final ValueChanged<bool> childBuilder;
  final ValueChanged<DesktopNavEntry> onSelected;
  final VoidCallback onTapButton;

  @override
  State<_DesktopNavMenu> createState() => _DesktopNavMenuState();
}

class _DesktopNavMenuState extends State<_DesktopNavMenu> {
  final MenuController _menuController = MenuController();
  final GlobalKey _anchorKey = GlobalKey();
  Offset? _anchorCenter;

  /// The whole-screen centred position depends on where the nav button sits,
  /// which is only known after layout. Capture it after each frame and only
  /// rebuild when it actually moved (e.g. first layout or window resize).
  void _captureAnchorCenter(Duration _) {
    if (!mounted) return;
    final box = _anchorKey.currentContext?.findRenderObject() as RenderBox?;
    if (box == null || !box.hasSize) return;
    final center = box.localToGlobal(box.size.center(Offset.zero));
    final previous = _anchorCenter;
    if (previous == null || (previous - center).distance > 0.5) {
      setState(() => _anchorCenter = center);
    }
  }

  @override
  Widget build(BuildContext context) {
    WidgetsBinding.instance.addPostFrameCallback(_captureAnchorCenter);
    final viewportWidth = MediaQuery.sizeOf(context).width;
    final panelWidth = desktopMegaMenuWidth(
      viewportWidth: viewportWidth,
      count: widget.entry.children.length,
    );
    // MenuAnchor wraps the panel in 12px horizontal padding for the shadow;
    // centre that padded panel horizontally on the whole screen, not under
    // the navigation item. With `Alignment.bottomCenter` the offset origin is
    // the anchor's horizontal centre.
    const menuSidePadding = 12.0;
    final paddedWidth = panelWidth + menuSidePadding * 2;
    final desiredLeft = (viewportWidth - paddedWidth) / 2;
    final anchorCenterX = _anchorCenter?.dx;
    final offset = Offset(
      anchorCenterX == null ? 0 : desiredLeft - anchorCenterX,
      8,
    );
    return MenuAnchor(
      controller: _menuController,
      alignmentOffset: offset,
      consumeOutsideTap: true,
      style: const MenuStyle(
        alignment: Alignment.bottomCenter,
        backgroundColor: WidgetStatePropertyAll<Color?>(Colors.transparent),
        elevation: WidgetStatePropertyAll<double>(0),
        padding: WidgetStatePropertyAll<EdgeInsetsGeometry>(EdgeInsets.zero),
        shape: WidgetStatePropertyAll<OutlinedBorder>(
          RoundedRectangleBorder(
              borderRadius: BorderRadius.all(Radius.circular(20))),
        ),
      ),
      menuChildren: [
        Padding(
          padding: const EdgeInsets.only(left: 12, right: 12, bottom: 12),
          child: _DesktopMegaMenu(
            entry: widget.entry,
            activeTarget: widget.activeTarget,
            accentColor: widget.accentColor,
            onSelected: (child) {
              _menuController.close();
              widget.onSelected(child);
            },
          ),
        ),
      ],
      builder: (context, controller, child) {
        return MouseRegion(
          onEnter: (_) => widget.childBuilder(true),
          onExit: (_) => widget.childBuilder(false),
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: () {
              if (controller.isOpen) {
                controller.close();
              } else {
                controller.open();
              }
            },
            child: KeyedSubtree(key: _anchorKey, child: widget.button),
          ),
        );
      },
    );
  }
}

/// Visual style of a Mega Menu. The frozen navigation DTO has no style field,
/// so Desktop supports all three Admin-style variants and picks by content:
/// region/country submenus get thumbnail-image tiles, compact lists get a
/// solid surface, and larger submenus get the gradient surface.
enum DesktopMegaMenuStyle { gradient, solid, thumbnailImage }

DesktopMegaMenuStyle desktopMegaMenuStyleFor(DesktopNavEntry entry) {
  final hasRegionCodes = entry.children
      .any((child) => RegExp(r'\([A-Za-z]{2}\)$').hasMatch(child.label.trim()));
  if (hasRegionCodes) return DesktopMegaMenuStyle.thumbnailImage;
  if (entry.children.length <= 4) return DesktopMegaMenuStyle.solid;
  return DesktopMegaMenuStyle.gradient;
}

/// Shared measurements for the Mega Menu grid: minimum tile width, gaps and
/// panel padding. Tiles stretch to fill the panel width row by row.
const double _megaTileMinWidth = 136;
const double _megaGap = 12;
const double _megaPadding = 16;

/// Number of columns for a Mega Menu with [count] entries in a viewport of
/// [viewportWidth]. More entries may widen the panel (up to 5 columns on wide
/// screens); additional entries wrap onto new rows and expand the panel down.
int _megaMenuColumns(double viewportWidth, int count) {
  final safeCount = count < 1 ? 1 : count;
  int maxColumns;
  if (viewportWidth < 700) {
    maxColumns = 2;
  } else if (viewportWidth < 1000) {
    maxColumns = 3;
  } else if (safeCount > 8 && viewportWidth >= 1400) {
    maxColumns = 5;
  } else {
    maxColumns = 4;
  }
  return math.min(maxColumns, safeCount);
}

/// Panel width of a Mega Menu: columns of minimum-width tiles, gaps and
/// padding. Cards then stretch so every row spans the full panel width.
double desktopMegaMenuWidth({
  required double viewportWidth,
  required int count,
}) {
  final columns = _megaMenuColumns(viewportWidth, count);
  return columns * (_megaTileMinWidth + _megaGap) - _megaGap + _megaPadding * 2;
}

/// Wide mega menu panel with gradient/solid/thumbnail-image surface and
/// thumbnail-style child tiles.
class _DesktopMegaMenu extends StatelessWidget {
  const _DesktopMegaMenu({
    required this.entry,
    required this.activeTarget,
    required this.accentColor,
    required this.onSelected,
  });

  final DesktopNavEntry entry;
  final DesktopPageTarget activeTarget;
  final Color accentColor;
  final ValueChanged<DesktopNavEntry> onSelected;

  @override
  Widget build(BuildContext context) {
    final count = entry.children.length;
    final viewportWidth = MediaQuery.sizeOf(context).width;
    final columns = _megaMenuColumns(viewportWidth, count);
    const gap = _megaGap;
    const padding = _megaPadding;
    final width = desktopMegaMenuWidth(
      viewportWidth: viewportWidth,
      count: count,
    );
    final target = DesktopPageTarget.parse(entry.targetPageSlug);
    final kind = desktopPageKindFor(target.pageSlug);
    final noun = kind == DesktopPageKind.dramas
        ? (count == 1 ? 'region' : 'regions')
        : (count == 1 ? 'page' : 'pages');
    final style = desktopMegaMenuStyleFor(entry);
    final isSolid = style == DesktopMegaMenuStyle.solid;
    return Material(
      type: MaterialType.transparency,
      child: TweenAnimationBuilder<double>(
        tween: Tween<double>(begin: 0, end: 1),
        duration: const Duration(milliseconds: 180),
        curve: Curves.easeOutCubic,
        builder: (context, t, child) => Opacity(
          opacity: t,
          child: Transform.translate(
            offset: Offset(0, -10 * (1 - t)),
            child: Transform.scale(
              scale: 0.97 + 0.03 * t,
              alignment: Alignment.topCenter,
              child: child,
            ),
          ),
        ),
        child: Container(
          key: ValueKey('desktop-mega-menu-${entry.id}'),
          width: width,
          padding: const EdgeInsets.all(padding),
          decoration: BoxDecoration(
            color: isSolid ? TongdonDesignTokens.surfaceDarkElevated : null,
            gradient: isSolid
                ? null
                : LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: [
                      const Color(0xFF17171E),
                      Color.alphaBlend(
                        accentColor.withValues(
                          alpha: style == DesktopMegaMenuStyle.thumbnailImage
                              ? 0.30
                              : 0.22,
                        ),
                        const Color(0xFF120F15),
                      ),
                    ],
                  ),
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: TongdonDesignTokens.line),
            boxShadow: const [
              BoxShadow(
                color: Color(0x99000000),
                blurRadius: 32,
                offset: Offset(0, 16),
              ),
            ],
          ),
          clipBehavior: Clip.antiAlias,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 32,
                    height: 32,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: accentColor.withValues(alpha: 0.18),
                      border: Border.all(
                          color: accentColor.withValues(alpha: 0.45)),
                    ),
                    child: Icon(
                      desktopNavIconFor(entry),
                      size: 17,
                      color: accentColor,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          entry.label,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            color: TongdonDesignTokens.headline,
                            fontSize: 14,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        const SizedBox(height: 1),
                        Text(
                          '$count $noun',
                          style: const TextStyle(
                            color: TongdonDesignTokens.mutedAa,
                            fontSize: 11.5,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              // Rows of equally stretched cards: every item shares the row
              // width, so cards spread across the full panel width. More
              // items wrap onto new rows and expand the panel downward; a
              // partially filled last row still stretches to full width.
              for (var start = 0; start < count; start += columns)
                Padding(
                  padding: EdgeInsets.only(top: start == 0 ? 0 : gap),
                  child: Row(
                    children: [
                      for (var index = start;
                          index < math.min(start + columns, count);
                          index++) ...[
                        if (index > start) SizedBox(width: gap),
                        Expanded(
                          child: _MegaMenuTile(
                            key: ValueKey(
                                'desktop-nav-child-${entry.children[index].id}'),
                            entry: entry.children[index],
                            active: _isChildActive(
                                entry.children[index], activeTarget),
                            accentColor: accentColor,
                            style: style,
                            onTap: () => onSelected(entry.children[index]),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _MegaMenuTile extends StatefulWidget {
  const _MegaMenuTile({
    super.key,
    required this.entry,
    required this.active,
    required this.accentColor,
    required this.style,
    required this.onTap,
  });

  final DesktopNavEntry entry;
  final bool active;
  final Color accentColor;
  final DesktopMegaMenuStyle style;
  final VoidCallback onTap;

  @override
  State<_MegaMenuTile> createState() => _MegaMenuTileState();
}

class _MegaMenuTileState extends State<_MegaMenuTile> {
  bool _hovered = false;

  static const _palettes = <List<Color>>[
    [Color(0xFF3A1C36), Color(0xFF16121E)],
    [Color(0xFF1E3350), Color(0xFF10141F)],
    [Color(0xFF173B3A), Color(0xFF0E1618)],
    [Color(0xFF4A2416), Color(0xFF1A1110)],
    [Color(0xFF2C2552), Color(0xFF12101D)],
    [Color(0xFF4A1B28), Color(0xFF190F13)],
  ];

  @override
  Widget build(BuildContext context) {
    final entry = widget.entry;
    final label = entry.label;
    final codeMatch = RegExp(r'\(([A-Za-z]{2})\)$').firstMatch(label.trim());
    final countryCode = codeMatch?.group(1)?.toUpperCase();
    final seed = (entry.id + label).hashCode.abs();
    final palette = _palettes[seed % _palettes.length];
    final accent = widget.accentColor;
    final hovered = _hovered || widget.active;
    final isSolid = widget.style == DesktopMegaMenuStyle.solid;
    return MouseRegion(
      cursor: SystemMouseCursors.click,
      onEnter: (_) => setState(() => _hovered = true),
      onExit: (_) => setState(() => _hovered = false),
      child: Semantics(
        button: true,
        label: label,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: widget.onTap,
          child: AnimatedScale(
            scale: _hovered && !widget.active ? 1.04 : 1.0,
            duration: const Duration(milliseconds: 150),
            curve: Curves.easeOutCubic,
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 140),
              height: 88,
              decoration: BoxDecoration(
                color: isSolid
                    ? (hovered
                        ? TongdonDesignTokens.surfaceDarkBadge
                        : TongdonDesignTokens.surfaceDarkElevated)
                    : null,
                gradient: isSolid
                    ? null
                    : LinearGradient(
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                        colors: palette,
                      ),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(
                  color: hovered
                      ? accent.withValues(alpha: 0.85)
                      : TongdonDesignTokens.line.withValues(alpha: 0.7),
                  width: hovered ? 1.5 : 1,
                ),
                boxShadow: hovered
                    ? [
                        BoxShadow(
                          color: accent.withValues(alpha: 0.28),
                          blurRadius: 16,
                          offset: const Offset(0, 6),
                        ),
                      ]
                    : null,
              ),
              clipBehavior: Clip.antiAlias,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  Positioned(
                    right: -8,
                    top: -10,
                    child: Icon(
                      countryCode != null
                          ? Icons.public_rounded
                          : desktopNavIconFor(entry),
                      size: 64,
                      color: Colors.white.withValues(alpha: 0.10),
                    ),
                  ),
                  if (countryCode != null)
                    Positioned(
                      right: 10,
                      top: 8,
                      child: Text(
                        countryCode,
                        style: TextStyle(
                          color: Colors.white.withValues(alpha: 0.92),
                          fontSize: 24,
                          fontWeight: FontWeight.w900,
                          letterSpacing: 1.2,
                          height: 1,
                        ),
                      ),
                    ),
                  Positioned(
                    left: 0,
                    right: 0,
                    bottom: 0,
                    child: Container(
                      padding: const EdgeInsets.fromLTRB(10, 18, 10, 8),
                      decoration: const BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.topCenter,
                          end: Alignment.bottomCenter,
                          colors: [Color(0x00000000), Color(0xCC000000)],
                        ),
                      ),
                      child: Text(
                        label,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: TongdonDesignTokens.headline,
                          fontSize: 12.5,
                          fontWeight: FontWeight.w700,
                          height: 1.15,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _HeaderActionButton extends StatefulWidget {
  const _HeaderActionButton({
    super.key,
    required this.icon,
    required this.label,
    required this.compact,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final bool compact;
  final VoidCallback onTap;

  @override
  State<_HeaderActionButton> createState() => _HeaderActionButtonState();
}

class _HeaderActionButtonState extends State<_HeaderActionButton> {
  bool _hovered = false;

  @override
  Widget build(BuildContext context) {
    final size = widget.compact ? 30.0 : 34.0;
    return Tooltip(
      message: widget.label,
      child: Semantics(
        button: true,
        label: widget.label,
        child: MouseRegion(
          cursor: SystemMouseCursors.click,
          onEnter: (_) => setState(() => _hovered = true),
          onExit: (_) => setState(() => _hovered = false),
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: widget.onTap,
            child: AnimatedScale(
              scale: _hovered ? 1.08 : 1.0,
              duration: const Duration(milliseconds: 130),
              curve: Curves.easeOutCubic,
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 120),
                width: size,
                height: size,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: _hovered
                      ? TongdonDesignTokens.surfaceDarkBadge
                          .withValues(alpha: 0.9)
                      : Colors.transparent,
                ),
                child: Icon(
                  widget.icon,
                  size: widget.compact ? 17 : 19,
                  color: _hovered
                      ? TongdonDesignTokens.headline
                      : TongdonDesignTokens.body,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Minimize / maximize-restore / close buttons for the frameless window shell.
///
/// Shared by the authenticated header's actions capsule and by the floating
/// capsule on the sign-in screen (which has no header).
class DesktopWindowControls extends StatelessWidget {
  const DesktopWindowControls({
    super.key,
    required this.maximized,
    required this.compact,
    required this.onMinimize,
    required this.onToggleMaximize,
    required this.onClose,
  });

  final bool maximized;
  final bool compact;
  final VoidCallback onMinimize;
  final VoidCallback onToggleMaximize;
  final VoidCallback onClose;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        _WindowControlButton(
          key: const Key('desktop-window-minimize'),
          icon: Icons.remove_rounded,
          tooltip: 'Minimize',
          compact: compact,
          onTap: onMinimize,
        ),
        _WindowControlButton(
          key: const Key('desktop-window-maximize'),
          icon:
              maximized ? Icons.filter_none_rounded : Icons.crop_square_rounded,
          tooltip: maximized ? 'Restore' : 'Maximize',
          compact: compact,
          onTap: onToggleMaximize,
        ),
        _WindowControlButton(
          key: const Key('desktop-window-close'),
          icon: Icons.close_rounded,
          tooltip: 'Close',
          compact: compact,
          danger: true,
          onTap: onClose,
        ),
      ],
    );
  }
}

/// Floating window controls for surfaces without the main header (the sign-in
/// screen). Borderless and transparent so only the buttons themselves show.
class DesktopWindowControlsPill extends StatelessWidget {
  const DesktopWindowControlsPill({
    super.key,
    required this.maximized,
    required this.compact,
    required this.onMinimize,
    required this.onToggleMaximize,
    required this.onClose,
  });

  final bool maximized;
  final bool compact;
  final VoidCallback onMinimize;
  final VoidCallback onToggleMaximize;
  final VoidCallback onClose;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      // Same height as the header capsules so the buttons line up with the
      // header's controls on the authenticated screens.
      height: compact ? 42 : 48,
      child: _HeaderPill(
        key: const Key('desktop-window-controls-pill'),
        bare: true,
        padding: EdgeInsets.symmetric(horizontal: compact ? 5 : 8),
        child: DesktopWindowControls(
          maximized: maximized,
          compact: compact,
          onMinimize: onMinimize,
          onToggleMaximize: onToggleMaximize,
          onClose: onClose,
        ),
      ),
    );
  }
}

class _WindowControlButton extends StatefulWidget {
  const _WindowControlButton({
    super.key,
    required this.icon,
    required this.tooltip,
    required this.compact,
    required this.onTap,
    this.danger = false,
  });

  final IconData icon;
  final String tooltip;
  final bool compact;
  final bool danger;
  final VoidCallback onTap;

  @override
  State<_WindowControlButton> createState() => _WindowControlButtonState();
}

class _WindowControlButtonState extends State<_WindowControlButton> {
  bool _hovered = false;

  @override
  Widget build(BuildContext context) {
    final size = widget.compact ? 26.0 : 28.0;
    final hoverColor = widget.danger
        ? TongdonDesignTokens.accent.withValues(alpha: 0.9)
        : TongdonDesignTokens.surfaceDarkBadge.withValues(alpha: 0.9);
    return Tooltip(
      message: widget.tooltip,
      child: Semantics(
        button: true,
        label: widget.tooltip,
        child: MouseRegion(
          cursor: SystemMouseCursors.click,
          onEnter: (_) => setState(() => _hovered = true),
          onExit: (_) => setState(() => _hovered = false),
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: widget.onTap,
            child: AnimatedScale(
              scale: _hovered ? 1.08 : 1.0,
              duration: const Duration(milliseconds: 130),
              curve: Curves.easeOutCubic,
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 120),
                width: size,
                height: size,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: _hovered ? hoverColor : Colors.transparent,
                ),
                child: Icon(
                  widget.icon,
                  size: widget.compact ? 13 : 15,
                  color: _hovered && widget.danger
                      ? TongdonDesignTokens.onAccent
                      : (_hovered
                          ? TongdonDesignTokens.headline
                          : TongdonDesignTokens.body),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Optional Admin appearance announcement strip below the header.
class DesktopAnnouncementBar extends StatelessWidget {
  const DesktopAnnouncementBar({
    super.key,
    required this.text,
    required this.accentColor,
    required this.onDismiss,
  });

  final String text;
  final Color accentColor;
  final VoidCallback onDismiss;

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const Key('desktop-theme-banner'),
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 8),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [
            accentColor.withValues(alpha: 0.35),
            TongdonDesignTokens.surfaceDarkBadge.withValues(alpha: 0.5),
          ],
        ),
        border:
            const Border(bottom: BorderSide(color: TongdonDesignTokens.line)),
      ),
      child: Row(
        children: [
          Icon(Icons.campaign_outlined, size: 16, color: accentColor),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              text,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                color: TongdonDesignTokens.body,
                fontSize: 12.5,
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
          IconButton(
            key: const Key('desktop-theme-banner-dismiss'),
            tooltip: 'Dismiss announcement',
            iconSize: 16,
            padding: EdgeInsets.zero,
            constraints: const BoxConstraints(minWidth: 28, minHeight: 28),
            onPressed: onDismiss,
            icon: const Icon(Icons.close_rounded,
                color: TongdonDesignTokens.mutedAa),
          ),
        ],
      ),
    );
  }
}
