// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_networking/tongdon_networking.dart';
import 'src/desktop_app.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  MediaCacheRegistry.loader = MediaCacheManager.instance.getBytes;
  runApp(
    const ProviderScope(
      child: TongdonDesktopApp(),
    ),
  );
}
