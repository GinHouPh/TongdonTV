import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Bridge between the custom Flutter title-less shell and the native window.
///
/// Implementations must be safe to call in widget tests and on platforms where
/// the native channel is unavailable (calls become no-ops).
abstract class DesktopWindowBridge {
  Future<void> minimize();
  Future<void> toggleMaximize();
  Future<void> close();
  Future<void> startDrag();

  /// Returns `true` when the window is maximized, or `null` when unsupported.
  Future<bool?> isMaximized();

  /// Emits the maximized state whenever Windows itself maximizes or restores
  /// the window (double-click caption, Win+Up, snap, taskbar menu).
  Stream<bool> get maximizedChanges;
}

class MethodChannelDesktopWindowBridge implements DesktopWindowBridge {
  const MethodChannelDesktopWindowBridge();

  static const MethodChannel _channel = MethodChannel('tongdon/window');
  static const EventChannel _stateChannel =
      EventChannel('tongdon/window/state');

  Future<T?> _invoke<T>(String method) async {
    try {
      return await _channel.invokeMethod<T>(method);
    } on MissingPluginException {
      return null;
    } on PlatformException {
      return null;
    } on UnsupportedError {
      return null;
    }
  }

  @override
  Future<void> minimize() async {
    await _invoke<void>('minimize');
  }

  @override
  Future<void> toggleMaximize() async {
    await _invoke<bool>('toggleMaximize');
  }

  @override
  Future<void> close() async {
    await _invoke<void>('close');
  }

  @override
  Future<void> startDrag() async {
    await _invoke<void>('startDrag');
  }

  @override
  Future<bool?> isMaximized() async {
    if (kIsWeb) return null;
    return _invoke<bool>('isMaximized');
  }

  @override
  Stream<bool> get maximizedChanges {
    if (kIsWeb) return const Stream<bool>.empty();
    return _stateChannel
        .receiveBroadcastStream()
        .handleError((Object _) {})
        .where((event) =>
            event is Map &&
            (event['maximized'] == true || event['maximized'] == false))
        .map((event) => (event as Map)['maximized'] as bool);
  }
}

final desktopWindowBridgeProvider = Provider<DesktopWindowBridge>((ref) {
  return const MethodChannelDesktopWindowBridge();
});
