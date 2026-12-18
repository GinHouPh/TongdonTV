// ignore: deprecated_member_use
import 'package:flutter/gestures.dart';
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart' show Ticker;

/// A vertical [SingleChildScrollView] whose mouse-wheel scrolling slides smoothly
/// to its destination instead of jumping by the wheel step.
///
/// Trackpads already deliver many small scroll deltas and therefore feel
/// smooth; a mouse wheel delivers coarse steps that Flutter's default
/// [ScrollPosition.pointerScroll] applies as an instant jump. This widget
/// claims the wheel signal before the enclosing scrollable does and drives
/// [controller] with a single critically damped spring follower: it eases in
/// from rest, eases out as it lands, and successive wheel ticks simply move the
/// target while the follower keeps its momentum (no restart jerk between ticks).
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

class _DesktopSmoothScrollViewState extends State<DesktopSmoothScrollView>
    with SingleTickerProviderStateMixin {
  /// Spring response time. Larger values feel heavier/slower; this settles a
  /// single wheel notch in roughly 0.4s with a soft ease-in and ease-out.
  static const double _smoothTime = 0.14;

  /// When within these bounds the follower snaps to the target and stops.
  static const double _settleDistance = 0.35;
  static const double _settleVelocity = 20;

  late final Ticker _ticker = createTicker(_onTick);

  ScrollController? _ownedController;

  /// Where the in-flight slide is heading; `null` when idle.
  double? _targetPixels;

  /// Current follower velocity in logical pixels per second.
  double _velocity = 0;

  Duration _lastElapsed = Duration.zero;

  ScrollController get _controller =>
      widget.controller ?? (_ownedController ??= ScrollController());

  @override
  void dispose() {
    _ticker.dispose();
    _ownedController?.dispose();
    super.dispose();
  }

  void _stop() {
    _targetPixels = null;
    _velocity = 0;
    _lastElapsed = Duration.zero;
    if (_ticker.isActive) _ticker.stop();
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
    // At the edge and not already sliding: let an enclosing scrollable (if
    // any) receive the wheel event natively.
    if (_targetPixels == null && (target - position.pixels).abs() < 0.5) {
      return;
    }
    // Claim the signal first so the inner [SingleChildScrollView] does not
    // also apply the wheel delta as an instant jump.
    GestureBinding.instance.pointerSignalResolver.register(event, (_) {
      // Tell the embedder this scrollable handled the event (prevents a parent
      // page from also scrolling when scrollables are nested).
      event.respond(allowPlatformDefault: false);
      if (!mounted) return;
      final current = _controller;
      if (!current.hasClients) return;
      final live = current.position;
      final from = _targetPixels ?? live.pixels;
      final next = (from + delta)
          .clamp(live.minScrollExtent, live.maxScrollExtent)
          .toDouble();
      if (_targetPixels == null && (next - live.pixels).abs() < 0.5) return;
      _targetPixels = next;
      if (!_ticker.isActive) {
        _velocity = 0;
        _lastElapsed = Duration.zero;
        _ticker.start();
      }
    });
  }

  void _onTick(Duration elapsed) {
    if (!mounted) {
      _stop();
      return;
    }
    final controller = _controller;
    if (!controller.hasClients) {
      _stop();
      return;
    }
    final dt = (elapsed - _lastElapsed).inMicroseconds / 1e6;
    _lastElapsed = elapsed;
    if (dt <= 0) return;
    // Clamp long frames (e.g. app resumed after a stall) so the spring never
    // jumps ahead in one step.
    final stepDt = dt.clamp(0.0, 0.05);

    final position = controller.position;
    final minExtent = position.minScrollExtent;
    final maxExtent = position.maxScrollExtent;
    final target = (_targetPixels ?? position.pixels)
        .clamp(minExtent, maxExtent)
        .toDouble();
    final current = position.pixels;

    // Critically damped spring step (SmoothDamp): continuous velocity across
    // frames and across target updates, so moving the target while sliding
    // never produces a kink.
    final omega = 2 / _smoothTime;
    final x = omega * stepDt;
    final decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    final change = current - target;
    final temp = (_velocity + omega * change) * stepDt;
    _velocity = (_velocity - omega * temp) * decay;
    final output = (target + (change + temp) * decay)
        .clamp(minExtent, maxExtent)
        .toDouble();

    final settled = (target - output).abs() < _settleDistance &&
        _velocity.abs() < _settleVelocity;
    if (settled) {
      if ((target - current).abs() > 0.0001) controller.jumpTo(target);
      _stop();
      return;
    }
    if ((output - current).abs() > 0.0001) controller.jumpTo(output);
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
        // The listeners sit above the scroll view so wheel ticks are seen even
        // while a slide is running. Being translucent lets taps, hovers,
        // drags, touchpad gestures and horizontal rails reach the content
        // below unchanged.
        Positioned.fill(
          child: Listener(
            behavior: HitTestBehavior.translucent,
            onPointerSignal: _handlePointerSignal,
            // Any direct pointer press (dragging content, grabbing the
            // scrollbar, touch/trackpad input) hands control back to the user.
            onPointerDown: (_) {
              if (_targetPixels != null) _stop();
            },
            onPointerPanZoomStart: (_) {
              if (_targetPixels != null) _stop();
            },
          ),
        ),
      ],
    );
  }
}
