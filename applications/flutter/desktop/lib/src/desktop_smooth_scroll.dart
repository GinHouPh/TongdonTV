import 'dart:async';

// ignore: deprecated_member_use
import 'package:flutter/gestures.dart';
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

/// A vertical [SingleChildScrollView] whose mouse-wheel scrolling glides to its
/// destination with an ease-in-out curve instead of jumping by the wheel step.
///
/// Trackpads already deliver many small scroll deltas and therefore feel
/// smooth; a mouse wheel delivers coarse steps that Flutter's default
/// [ScrollPosition.pointerScroll] applies as an instant jump. This widget
/// claims the wheel signal before the enclosing scrollable does and animates
/// [controller] towards the accumulated target.
class DesktopSmoothScrollView extends StatefulWidget {
  const DesktopSmoothScrollView({
    super.key,
    this.controller,
    this.padding,
    required this.child,
  });

  /// Scroll controller for this view. When omitted the view owns one.
  final ScrollController? controller;

  /// Padding applied around [child] inside the scrollable area.
  final EdgeInsetsGeometry? padding;

  final Widget child;

  @override
  State<DesktopSmoothScrollView> createState() =>
      _DesktopSmoothScrollViewState();
}

class _DesktopSmoothScrollViewState extends State<DesktopSmoothScrollView> {
  /// Glide speed used to derive the animation duration from the remaining
  /// distance, so short ticks settle quickly and long flicks take longer.
  static const double _pixelsPerMillisecond = 2.8;
  static const int _minDurationMs = 160;
  static const int _maxDurationMs = 460;

  ScrollController? _ownedController;

  /// Where the in-flight wheel glide is heading; `null` when idle.
  double? _targetPixels;

  /// Guards against a superseded animation clearing the current target.
  int _animationToken = 0;

  ScrollController get _controller =>
      widget.controller ?? (_ownedController ??= ScrollController());

  bool get _animating => _targetPixels != null;

  @override
  void dispose() {
    _ownedController?.dispose();
    super.dispose();
  }

  void _handlePointerSignal(PointerSignalEvent event) {
    if (event is! PointerScrollEvent) return;
    final delta = event.scrollDelta.dy;
    if (delta == 0) return;
    final controller = _controller;
    if (!controller.hasClients) return;
    final position = controller.position;
    final base = _targetPixels ?? position.pixels;
    final target = (base + delta)
        .clamp(position.minScrollExtent, position.maxScrollExtent)
        .toDouble();
    // At the edge and not already gliding: let an enclosing scrollable (if
    // any) receive the wheel event natively.
    if (!_animating && (target - position.pixels).abs() < 0.5) return;
    // Claim the signal first so the inner [SingleChildScrollView] does not
    // also apply the wheel delta as an instant jump.
    GestureBinding.instance.pointerSignalResolver.register(event, (_) {
      // Tell the embedder this scrollable handled the event (prevents a parent
      // page from also scrolling when scrollables are nested).
      event.respond(allowPlatformDefault: false);
      if ((target - (_targetPixels ?? position.pixels)).abs() >= 0.5) {
        _scrollTo(target);
      }
    });
  }

  void _scrollTo(double target) {
    if (!mounted) return;
    final controller = _controller;
    if (!controller.hasClients) return;
    final position = controller.position;
    final clamped = target
        .clamp(position.minScrollExtent, position.maxScrollExtent)
        .toDouble();
    final distance = (clamped - position.pixels).abs();
    if (distance < 0.5) {
      _targetPixels = null;
      return;
    }
    final extending = _animating;
    _targetPixels = clamped;
    final token = ++_animationToken;
    // Ease in and out when starting from rest; while the wheel keeps spinning
    // extend the glide with an ease-out curve so successive ticks do not pause
    // to re-accelerate from zero.
    final curve = extending ? Curves.easeOutCubic : Curves.easeInOutCubic;
    final durationMs = (distance / _pixelsPerMillisecond)
        .round()
        .clamp(_minDurationMs, _maxDurationMs)
        .toInt();
    unawaited(
      controller
          .animateTo(
        clamped,
        duration: Duration(milliseconds: durationMs),
        curve: curve,
      )
          .whenComplete(() {
        if (!mounted || token != _animationToken) return;
        _targetPixels = null;
      }),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Stack(
      // Pass the parent constraints through unchanged so the scroll view is
      // laid out exactly as it would be on its own.
      fit: StackFit.passthrough,
      children: [
        SingleChildScrollView(
          controller: _controller,
          padding: widget.padding,
          child: widget.child,
        ),
        // The wheel listener sits above the scroll view: while a glide
        // animation runs the scrollable ignores pointers internally, so an
        // in-content listener would miss successive wheel ticks. Being
        // translucent lets taps, hovers and drags reach the content below.
        Positioned.fill(
          child: Listener(
            behavior: HitTestBehavior.translucent,
            onPointerSignal: _handlePointerSignal,
          ),
        ),
      ],
    );
  }
}
