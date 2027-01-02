// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tongdon_client_core/tongdon_client_core.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

import 'src/flavor_config.dart';
import 'src/mobile_app.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  MediaCacheRegistry.loader = MediaCacheManager.instance.getBytes;
  final config = MobileAppConfig.fromEnvironment();
  runApp(
    ProviderScope(
      overrides: [
        mobileAppConfigProvider.overrideWithValue(config),
        tongdonClientProvider.overrideWithValue(
          TongdonDioClient(baseUrl: config.apiBaseUrl),
        ),
        tongdonCatalogSourceProvider.overrideWithValue(
          TongdonHttpCatalogSource(baseUrl: config.apiBaseUrl),
        ),
        tongdonTitleExtrasSourceProvider.overrideWithValue(
          TongdonHttpTitleExtrasSource(baseUrl: config.apiBaseUrl),
        ),
      ],
      child: const TongdonMobileApp(),
    ),
  );
}
