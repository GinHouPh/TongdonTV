import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Deployment flavor for Consumer Mobile builds (`dev`, `staging`, `prod`).
enum MobileFlavor { dev, staging, prod }

/// Immutable environment configuration resolved from compile-time defines or flavor preset.
class MobileAppConfig {
  const MobileAppConfig({
    required this.flavor,
    required this.appId,
    required this.appName,
    required this.apiBaseUrl,
    required this.deepLinkScheme,
  });

  final MobileFlavor flavor;
  final String appId;
  final String appName;
  final String apiBaseUrl;
  final String deepLinkScheme;

  bool get isProduction => flavor == MobileFlavor.prod;

  static MobileFlavor parseFlavor(String raw) {
    switch (raw.trim().toLowerCase()) {
      case 'staging':
        return MobileFlavor.staging;
      case 'prod':
      case 'production':
        return MobileFlavor.prod;
      case 'dev':
      default:
        return MobileFlavor.dev;
    }
  }

  factory MobileAppConfig.forFlavor(
    MobileFlavor flavor, {
    String? apiBaseUrlOverride,
  }) {
    switch (flavor) {
      case MobileFlavor.dev:
        return MobileAppConfig(
          flavor: MobileFlavor.dev,
          appId: 'com.tongdontv.mobile.dev',
          appName: 'TongdonTV Dev',
          apiBaseUrl: apiBaseUrlOverride ?? 'http://10.0.2.2:4000',
          deepLinkScheme: 'tongdontv',
        );
      case MobileFlavor.staging:
        return MobileAppConfig(
          flavor: MobileFlavor.staging,
          appId: 'com.tongdontv.mobile.staging',
          appName: 'TongdonTV Staging',
          apiBaseUrl: apiBaseUrlOverride ?? 'https://staging-api.tongdontv.local',
          deepLinkScheme: 'tongdontv',
        );
      case MobileFlavor.prod:
        return MobileAppConfig(
          flavor: MobileFlavor.prod,
          appId: 'com.tongdontv.mobile',
          appName: 'TongdonTV',
          apiBaseUrl: apiBaseUrlOverride ?? 'https://api.tongdontv.local',
          deepLinkScheme: 'tongdontv',
        );
    }
  }

  factory MobileAppConfig.fromEnvironment() {
    const rawFlavor = String.fromEnvironment('TONGDON_FLAVOR', defaultValue: 'dev');
    const rawApiBase = String.fromEnvironment('TONGDON_API_BASE_URL', defaultValue: '');
    final flavor = parseFlavor(rawFlavor);
    return MobileAppConfig.forFlavor(
      flavor,
      apiBaseUrlOverride: rawApiBase.isEmpty ? null : rawApiBase,
    );
  }
}

final mobileAppConfigProvider = Provider<MobileAppConfig>((ref) {
  return MobileAppConfig.fromEnvironment();
});
