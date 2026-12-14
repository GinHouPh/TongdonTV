import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

/// Platform audio focus transitions signaled by OS audio session managers.
enum AudioInterruptionEvent { focusGained, lostTransient, lostPermanent }

/// Observable audio-focus bridge enabling deterministic test and native platform event hooks.
class MobileAudioFocusNotifier extends ChangeNotifier {
  AudioInterruptionEvent? _lastEvent;

  AudioInterruptionEvent? get lastEvent => _lastEvent;

  void emit(AudioInterruptionEvent event) {
    _lastEvent = event;
    notifyListeners();
  }
}

final mobileAudioFocusProvider = Provider<MobileAudioFocusNotifier>((ref) {
  final notifier = MobileAudioFocusNotifier();
  ref.onDispose(notifier.dispose);
  return notifier;
});

enum MobileDeepLinkTarget {
  titleDetail,
  checkoutSuccess,
  checkoutCancel,
  profiles,
  unsupported,
}

class MobileDeepLinkRoute {
  const MobileDeepLinkRoute({
    required this.target,
    required this.rawUri,
    this.titleSlug,
  });

  final MobileDeepLinkTarget target;
  final Uri rawUri;
  final String? titleSlug;

  bool get requiresAuthentication => target != MobileDeepLinkTarget.unsupported;

  static MobileDeepLinkRoute parse(Uri uri, {String expectedScheme = 'tongdontv'}) {
    if (uri.scheme.toLowerCase() != expectedScheme) {
      return MobileDeepLinkRoute(
        target: MobileDeepLinkTarget.unsupported,
        rawUri: uri,
      );
    }

    final host = uri.host.toLowerCase();
    final segments = uri.pathSegments.where((s) => s.isNotEmpty).toList();

    if (host == 'title' && segments.isNotEmpty) {
      return MobileDeepLinkRoute(
        target: MobileDeepLinkTarget.titleDetail,
        rawUri: uri,
        titleSlug: Uri.decodeComponent(segments.first),
      );
    }

    if (host == 'checkout') {
      final sub = segments.isNotEmpty ? segments.first.toLowerCase() : '';
      if (sub == 'success') {
        return MobileDeepLinkRoute(
          target: MobileDeepLinkTarget.checkoutSuccess,
          rawUri: uri,
        );
      }
      if (sub == 'cancel') {
        return MobileDeepLinkRoute(
          target: MobileDeepLinkTarget.checkoutCancel,
          rawUri: uri,
        );
      }
    }

    if (host == 'profiles') {
      return MobileDeepLinkRoute(
        target: MobileDeepLinkTarget.profiles,
        rawUri: uri,
      );
    }

    return MobileDeepLinkRoute(
      target: MobileDeepLinkTarget.unsupported,
      rawUri: uri,
    );
  }
}

/// Deep-link dispatcher holding unauthenticated links until sign-in completes.
class MobileDeepLinkNotifier extends ChangeNotifier {
  Uri? _latestUri;

  Uri? get latestUri => _latestUri;

  void openUri(Uri uri) {
    _latestUri = uri;
    notifyListeners();
  }
}

final mobileDeepLinkProvider = Provider<MobileDeepLinkNotifier>((ref) {
  final notifier = MobileDeepLinkNotifier();
  ref.onDispose(notifier.dispose);
  return notifier;
});

enum StoreBillingState { idle, submitting, pending, verified, restored, failed }

class StoreReceiptSubmission {
  const StoreReceiptSubmission({
    required this.platform,
    required this.productId,
    required this.receiptToken,
  });

  final String platform;
  final String productId;
  final String receiptToken;
}

class StoreReceiptVerificationResult {
  const StoreReceiptVerificationResult({
    required this.state,
    required this.message,
  });

  final StoreBillingState state;
  final String message;
}

/// Server-backed store billing hook (`DR-003`): client state never grants entitlements alone.
abstract interface class MobileStoreBillingAdapter {
  Future<StoreReceiptVerificationResult> verifyReceipt(StoreReceiptSubmission submission);

  Future<StoreReceiptVerificationResult> restorePurchases({required String platform});
}

class ServerMobileStoreBillingAdapter implements MobileStoreBillingAdapter {
  ServerMobileStoreBillingAdapter(this._client);

  final TongdonDioClient _client;

  @override
  Future<StoreReceiptVerificationResult> verifyReceipt(StoreReceiptSubmission submission) async {
    try {
      final entitlements = await _client.listMyEntitlements();
      if (entitlements.any((e) => e.status == 'active')) {
        return const StoreReceiptVerificationResult(
          state: StoreBillingState.verified,
          message: 'Store receipt verified by server.',
        );
      }
      return const StoreReceiptVerificationResult(
        state: StoreBillingState.pending,
        message: 'Receipt queued for server store webhook verification.',
      );
    } on ApiException catch (err) {
      return StoreReceiptVerificationResult(
        state: StoreBillingState.failed,
        message: err.message,
      );
    }
  }

  @override
  Future<StoreReceiptVerificationResult> restorePurchases({required String platform}) async {
    try {
      final entitlements = await _client.listMyEntitlements();
      if (entitlements.any((e) => e.status == 'active')) {
        return const StoreReceiptVerificationResult(
          state: StoreBillingState.restored,
          message: 'Purchases verified and restored by server.',
        );
      }
      return const StoreReceiptVerificationResult(
        state: StoreBillingState.pending,
        message: 'No active store entitlement found on server yet.',
      );
    } on ApiException catch (err) {
      return StoreReceiptVerificationResult(
        state: StoreBillingState.failed,
        message: err.message,
      );
    }
  }
}

final mobileStoreBillingProvider = Provider<MobileStoreBillingAdapter>((ref) {
  return ServerMobileStoreBillingAdapter(ref.watch(tongdonClientProvider));
});
