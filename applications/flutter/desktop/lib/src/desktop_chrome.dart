// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

import 'desktop_experience.dart';

/// Three-area Desktop header: logo (left), Admin-driven navigation (middle),
/// header actions and window controls (right). The whole bar is a drag region
/// for the frameless rounded window.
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
    final actions = desktopHeaderActions(header);
    return LayoutBuilder(
      builder: (context, constraints) {
        final compact = constraints.maxWidth < 900;
        final logoWidth = compact ? 120.0 : 232.0;
        return GestureDetector(
          key: const Key('desktop-header'),
          behavior: HitTestBehavior.translucent,
          onPanStart: (_) => onDragStart(),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(10, 10, 10, 0),
            child: Container(
              height: compact ? 56 : 62,
              decoration: BoxDecoration(
                color: TongdonDesignTokens.surfaceDarkElevated
                    .withValues(alpha: 0.94),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: TongdonDesignTokens.line.withValues(alpha: 0.9),
                ),
                boxShadow: const [
                  BoxShadow(
                    color: Color(0x66000000),
                    blurRadius: 18,
                    offset: Offset(0, 6),
                  ),
                ],
              ),
              clipBehavior: Clip.antiAlias,
              child: Row(
                children: [
                  SizedBox(
                    width: logoWidth,
                    child: InkWell(
                      key: const Key('desktop-header-logo'),
                      onTap: onHome,
                      child: Padding(
                        padding:
                            EdgeInsets.symmetric(horizontal: compact ? 10 : 18),
                        child: Row(
                          children: [
                            _DesktopLogoMark(
                              logoUrl: logoUrl,
                              logoShape: header?.logoShape ?? 'rectangle',
                              accentColor: accentColor,
                              compact: compact,
                            ),
                            if (!compact || constraints.maxWidth >= 560) ...[
                              const SizedBox(width: 10),
                              Expanded(
                                child: Text(
                                  logoText,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                    color: TongdonDesignTokens.headline,
                                    fontSize: compact ? 15 : 19,
                                    fontWeight: FontWeight.w900,
                                    letterSpacing: 0.4,
                                  ),
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ),
                  ),
                  Expanded(
                    child: Center(
                      child: SingleChildScrollView(
                        key: const Key('desktop-header-nav'),
                        scrollDirection: Axis.horizontal,
                        padding: const EdgeInsets.symmetric(horizontal: 6),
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
                  Row(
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
                        height: 24,
                        margin:
                            EdgeInsets.symmetric(horizontal: compact ? 4 : 8),
                        color: TongdonDesignTokens.line,
                      ),
                      _WindowControlButton(
                        key: const Key('desktop-window-minimize'),
                        icon: Icons.remove_rounded,
                        tooltip: 'Minimize',
                        compact: compact,
                        onTap: onMinimize,
                      ),
                      _WindowControlButton(
                        key: const Key('desktop-window-maximize'),
                        icon: maximized
                            ? Icons.filter_none_rounded
                            : Icons.crop_square_rounded,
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
                      SizedBox(width: compact ? 4 : 8),
                    ],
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

class _DesktopLogoMark extends StatelessWidget {
  const _DesktopLogoMark({
    required this.logoUrl,
    required this.logoShape,
    required this.accentColor,
    required this.compact,
  });

  final String? logoUrl;
  final String logoShape;
  final Color accentColor;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final size = compact ? 28.0 : 34.0;
    final radius = logoShape == 'circle' ? size : 9.0;
    final fallback = Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: accentColor,
        borderRadius: BorderRadius.circular(radius),
      ),
      child: Icon(
        Icons.play_arrow_rounded,
        size: compact ? 20 : 24,
        color: TongdonDesignTokens.onAccent,
      ),
    );
    if (logoUrl == null || logoUrl!.isEmpty) return fallback;
    return ClipRRect(
      borderRadius: BorderRadius.circular(radius),
      child: Image.network(
        logoUrl!,
        width: size,
        height: size,
        fit: BoxFit.cover,
        errorBuilder: (_, __, ___) => fallback,
      ),
    );
  }
}

class _DesktopNavButton extends StatelessWidget {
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

  bool _childActive(DesktopNavEntry child) {
    final target = DesktopPageTarget.parse(child.targetPageSlug);
    if (target.pageSlug != activeTarget.pageSlug) return false;
    final childRegion = target.region;
    if (childRegion == null) return true;
    return childRegion.toLowerCase() ==
        (activeTarget.region ?? '').toLowerCase();
  }

  bool get _active {
    if (entry.children.any(_childActive)) return true;
    final target = DesktopPageTarget.parse(entry.targetPageSlug);
    if (target.pageSlug != activeTarget.pageSlug) return false;
    final entryRegion = target.region;
    if (entryRegion == null) return true;
    return entryRegion.toLowerCase() ==
        (activeTarget.region ?? '').toLowerCase();
  }

  @override
  Widget build(BuildContext context) {
    final active = _active;
    final label = AnimatedContainer(
      duration: const Duration(milliseconds: 160),
      padding: EdgeInsets.symmetric(
        horizontal: compact ? 10 : 14,
        vertical: 7,
      ),
      decoration: BoxDecoration(
        color:
            active ? accentColor.withValues(alpha: 0.12) : Colors.transparent,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            entry.label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              color: active
                  ? TongdonDesignTokens.headline
                  : TongdonDesignTokens.body,
              fontSize: compact ? 12.5 : 14,
              fontWeight: active ? FontWeight.w700 : FontWeight.w500,
            ),
          ),
          const SizedBox(height: 3),
          AnimatedContainer(
            duration: const Duration(milliseconds: 160),
            width: active ? 18 : 0,
            height: 2.5,
            decoration: BoxDecoration(
              color: accentColor,
              borderRadius: BorderRadius.circular(99),
            ),
          ),
        ],
      ),
    );

    if (!entry.hasChildren) {
      return InkWell(
        key: ValueKey('desktop-nav-item-${entry.id}'),
        onTap: () => onSelected(entry),
        borderRadius: BorderRadius.circular(10),
        hoverColor: TongdonDesignTokens.surfaceDarkBadge.withValues(alpha: 0.7),
        child: label,
      );
    }

    return PopupMenuButton<DesktopNavEntry>(
      key: ValueKey('desktop-nav-item-${entry.id}'),
      tooltip: entry.label,
      color: TongdonDesignTokens.surfaceDarkCanvas,
      elevation: 16,
      offset: const Offset(0, 8),
      position: PopupMenuPosition.under,
      constraints: const BoxConstraints(minWidth: 220),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: const BorderSide(color: TongdonDesignTokens.line),
      ),
      onSelected: onSelected,
      itemBuilder: (context) => [
        for (final child in entry.children)
          PopupMenuItem<DesktopNavEntry>(
            key: ValueKey('desktop-nav-child-${child.id}'),
            value: child,
            child: Row(
              children: [
                Icon(
                  Icons.public_rounded,
                  size: 16,
                  color: _childActive(child)
                      ? accentColor
                      : TongdonDesignTokens.mutedAa,
                ),
                const SizedBox(width: 10),
                Text(
                  child.label,
                  style: TextStyle(
                    color: _childActive(child)
                        ? TongdonDesignTokens.headline
                        : TongdonDesignTokens.body,
                    fontWeight:
                        _childActive(child) ? FontWeight.w700 : FontWeight.w500,
                  ),
                ),
              ],
            ),
          ),
      ],
      child: label,
    );
  }
}

class _HeaderActionButton extends StatelessWidget {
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
  Widget build(BuildContext context) {
    final size = compact ? 34.0 : 40.0;
    return Tooltip(
      message: label,
      child: Semantics(
        button: true,
        label: label,
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(10),
          hoverColor:
              TongdonDesignTokens.surfaceDarkBadge.withValues(alpha: 0.8),
          child: SizedBox(
            width: size,
            height: size,
            child: Icon(
              icon,
              size: compact ? 19 : 21,
              color: TongdonDesignTokens.body,
            ),
          ),
        ),
      ),
    );
  }
}

class _WindowControlButton extends StatelessWidget {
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
  Widget build(BuildContext context) {
    final size = compact ? 30.0 : 34.0;
    return Tooltip(
      message: tooltip,
      child: Semantics(
        button: true,
        label: tooltip,
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            onTap: onTap,
            hoverColor: danger
                ? TongdonDesignTokens.accent.withValues(alpha: 0.85)
                : TongdonDesignTokens.surfaceDarkBadge,
            child: SizedBox(
              width: size,
              height: size,
              child: Icon(
                icon,
                size: compact ? 15 : 17,
                color: TongdonDesignTokens.body,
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
