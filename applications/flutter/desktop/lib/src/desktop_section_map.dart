import 'dart:async';

// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';

/// One rendered content section listed in the Desktop Section Map.
class DesktopSectionMapEntry {
  const DesktopSectionMapEntry({
    required this.id,
    required this.title,
    this.type,
  });

  final String id;
  final String title;
  final String? type;
}

/// Hidden, edge-revealed Section Map for the currently selected Desktop page.
///
/// It is intentionally NOT a navigation menu: it lists only the content
/// sections rendered on the active page. Hovering the right screen edge slides
/// the panel into view; leaving collapses it unless the user pinned it open.
class DesktopSectionMap extends StatefulWidget {
  const DesktopSectionMap({
    super.key,
    required this.sections,
    required this.activeSectionId,
    required this.onSectionSelected,
    this.initialPinned = false,
  });

  final List<DesktopSectionMapEntry> sections;
  final String? activeSectionId;
  final ValueChanged<String> onSectionSelected;
  final bool initialPinned;

  @override
  State<DesktopSectionMap> createState() => _DesktopSectionMapState();
}

class _DesktopSectionMapState extends State<DesktopSectionMap> {
  static const Duration _slideDuration = Duration(milliseconds: 220);
  static const double _panelWidth = 276;
  static const double _edgeWidth = 18;

  bool _visible = false;
  // While collapsed the panel is not built at all, so page text is never
  // duplicated in the widget tree or exposed to semantics.
  bool _panelMounted = false;
  bool _showPending = false;
  bool _pinned = false;
  bool _pointerInPanel = false;
  Timer? _hideTimer;

  @override
  void initState() {
    super.initState();
    _pinned = widget.initialPinned;
    _visible = widget.initialPinned;
    _panelMounted = widget.initialPinned;
  }

  @override
  void didUpdateWidget(covariant DesktopSectionMap oldWidget) {
    super.didUpdateWidget(oldWidget);
    // A page with no sections has nothing to map; collapse the panel.
    if (widget.sections.isEmpty && _visible && !_pinned) {
      _visible = false;
      _panelMounted = false;
    }
  }

  @override
  void dispose() {
    _hideTimer?.cancel();
    super.dispose();
  }

  void _cancelHide() {
    _hideTimer?.cancel();
    _hideTimer = null;
  }

  /// Mounts the panel off-slide first, then animates it in on the next frame.
  void _show() {
    _cancelHide();
    if (_visible || _showPending || !mounted) return;
    if (!_panelMounted) {
      _showPending = true;
      setState(() => _panelMounted = true);
      WidgetsBinding.instance.addPostFrameCallback((_) {
        _showPending = false;
        if (!mounted || _visible) return;
        if (!_panelMounted || _pinned || _pointerInPanel) return;
        // Hovering the edge keeps the panel open; only bail if the pointer is
        // no longer anywhere near the map.
        setState(() => _visible = true);
      });
    } else {
      setState(() => _visible = true);
    }
  }

  void _scheduleHide() {
    if (_pinned || _pointerInPanel) return;
    _cancelHide();
    _hideTimer = Timer(const Duration(milliseconds: 260), () {
      if (!mounted || _pinned || _pointerInPanel) return;
      setState(() => _visible = false);
      // Safety net: unmount even if the slide animation never reports onEnd.
      _hideTimer = Timer(_slideDuration + const Duration(milliseconds: 60), () {
        if (mounted && !_visible && _panelMounted) {
          setState(() => _panelMounted = false);
        }
      });
    });
  }

  void _finishHideIfNeeded() {
    if (!_visible && _panelMounted && mounted) {
      setState(() => _panelMounted = false);
    }
  }

  void _togglePinned() {
    setState(() {
      _pinned = !_pinned;
      if (_pinned) {
        _visible = true;
        _panelMounted = true;
      }
    });
    if (!_pinned) _scheduleHide();
  }

  @override
  Widget build(BuildContext context) {
    if (widget.sections.isEmpty && !_pinned) {
      return const SizedBox.shrink();
    }
    return Stack(
      children: [
        // Invisible edge hotspot. It only receives pointer events when the
        // panel is collapsed (the open panel paints above it).
        Positioned(
          top: 0,
          bottom: 0,
          right: 0,
          width: _edgeWidth,
          child: MouseRegion(
            key: const Key('desktop-section-map-edge'),
            opaque: false,
            onEnter: (_) => _show(),
            onHover: (_) => _show(),
            onExit: (_) => _scheduleHide(),
            child: const SizedBox.expand(),
          ),
        ),
        if (_panelMounted)
          IgnorePointer(
            ignoring: !_visible,
            child: ExcludeSemantics(
              excluding: !_visible,
              child: AnimatedSlide(
                offset: _visible ? Offset.zero : const Offset(0.35, 0),
                duration: _slideDuration,
                curve: Curves.easeOutCubic,
                onEnd: _finishHideIfNeeded,
                child: AnimatedOpacity(
                  opacity: _visible ? 1 : 0,
                  duration: const Duration(milliseconds: 170),
                  child: Align(
                    alignment: Alignment.centerRight,
                    child: MouseRegion(
                      key: const Key('desktop-section-map-panel'),
                      onEnter: (_) {
                        _pointerInPanel = true;
                        _cancelHide();
                      },
                      onExit: (_) {
                        _pointerInPanel = false;
                        _scheduleHide();
                      },
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(0, 16, 14, 16),
                        child: _SectionMapPanel(
                          key: const Key('desktop-section-map'),
                          sections: widget.sections,
                          activeSectionId: widget.activeSectionId,
                          pinned: _pinned,
                          onTogglePin: _togglePinned,
                          onSectionSelected: widget.onSectionSelected,
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
      ],
    );
  }
}

class _SectionMapPanel extends StatelessWidget {
  const _SectionMapPanel({
    super.key,
    required this.sections,
    required this.activeSectionId,
    required this.pinned,
    required this.onTogglePin,
    required this.onSectionSelected,
  });

  final List<DesktopSectionMapEntry> sections;
  final String? activeSectionId;
  final bool pinned;
  final VoidCallback onTogglePin;
  final ValueChanged<String> onSectionSelected;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: _DesktopSectionMapState._panelWidth,
      constraints: const BoxConstraints(maxHeight: 620),
      decoration: BoxDecoration(
        color: const Color(0xF2101014),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0x33FFFFFF)),
        boxShadow: const [
          BoxShadow(
            color: Color(0x99000000),
            blurRadius: 32,
            offset: Offset(0, 14),
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 13, 8, 10),
              child: Row(
                children: [
                  const Icon(
                    Icons.view_agenda_outlined,
                    size: 16,
                    color: TongdonDesignTokens.accentText,
                  ),
                  const SizedBox(width: 8),
                  const Expanded(
                    child: Text(
                      'SECTION MAP',
                      style: TextStyle(
                        color: TongdonDesignTokens.headline,
                        fontSize: 11,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 1.4,
                      ),
                    ),
                  ),
                  Tooltip(
                    message: pinned ? 'Unpin section map' : 'Pin section map',
                    child: InkWell(
                      key: const Key('desktop-section-map-pin'),
                      onTap: onTogglePin,
                      borderRadius: BorderRadius.circular(999),
                      child: Padding(
                        padding: const EdgeInsets.all(6),
                        child: Icon(
                          pinned
                              ? Icons.push_pin_rounded
                              : Icons.push_pin_outlined,
                          size: 16,
                          color: pinned
                              ? TongdonDesignTokens.accentText
                              : TongdonDesignTokens.mutedAa,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const Divider(height: 1, color: Color(0x1FFFFFFF)),
            Flexible(
              child: sections.isEmpty
                  ? const Padding(
                      padding: EdgeInsets.all(16),
                      child: Text(
                        'No sections on this page.',
                        style: TextStyle(
                          color: TongdonDesignTokens.mutedAa,
                          fontSize: 12,
                        ),
                      ),
                    )
                  : ListView.builder(
                      shrinkWrap: true,
                      padding: const EdgeInsets.symmetric(vertical: 8),
                      itemCount: sections.length,
                      itemBuilder: (context, index) {
                        final section = sections[index];
                        final active = section.id == activeSectionId;
                        return _SectionMapRow(
                          key: ValueKey(
                              'desktop-section-map-item-${section.id}'),
                          section: section,
                          index: index,
                          active: active,
                          onTap: () => onSectionSelected(section.id),
                        );
                      },
                    ),
            ),
          ],
        ),
      ),
    );
  }
}

class _SectionMapRow extends StatefulWidget {
  const _SectionMapRow({
    super.key,
    required this.section,
    required this.index,
    required this.active,
    required this.onTap,
  });

  final DesktopSectionMapEntry section;
  final int index;
  final bool active;
  final VoidCallback onTap;

  @override
  State<_SectionMapRow> createState() => _SectionMapRowState();
}

class _SectionMapRowState extends State<_SectionMapRow> {
  bool _hover = false;

  @override
  Widget build(BuildContext context) {
    final active = widget.active;
    return MouseRegion(
      onEnter: (_) => setState(() => _hover = true),
      onExit: (_) => setState(() => _hover = false),
      child: InkWell(
        onTap: widget.onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
          decoration: BoxDecoration(
            color: active
                ? TongdonDesignTokens.accent.withValues(alpha: 0.16)
                : _hover
                    ? Colors.white.withValues(alpha: 0.05)
                    : Colors.transparent,
            border: Border(
              left: BorderSide(
                color: active ? TongdonDesignTokens.accent : Colors.transparent,
                width: 2,
              ),
            ),
          ),
          child: Row(
            children: [
              SizedBox(
                width: 22,
                child: Text(
                  '${widget.index + 1}'.padLeft(2, '0'),
                  style: TextStyle(
                    color: active
                        ? TongdonDesignTokens.accentText
                        : TongdonDesignTokens.muted,
                    fontSize: 10,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 0.8,
                  ),
                ),
              ),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  widget.section.title,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: active
                        ? TongdonDesignTokens.headline
                        : (_hover
                            ? TongdonDesignTokens.body
                            : TongdonDesignTokens.body.withValues(alpha: 0.82)),
                    fontSize: 12.5,
                    fontWeight: active ? FontWeight.w700 : FontWeight.w500,
                    height: 1.25,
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
