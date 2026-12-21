// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

/// Exposes the signed-in shell's playlists to title cards and the title detail
/// page without threading callbacks through every renderer layer.
///
/// [add] resolves to the name of the playlist that received the title, or
/// `null` when the user dismissed the picker. Widgets rendered without a scope
/// (for example standalone widget tests) keep their local fallback behaviour.
class DesktopPlaylistScope extends InheritedWidget {
  const DesktopPlaylistScope({
    super.key,
    required this.slugs,
    required this.add,
    required super.child,
  });

  /// Slugs already saved in at least one playlist.
  final Set<String> slugs;

  /// Opens the playlist picker for [title], saves it, and returns the playlist
  /// name once persisted.
  final Future<String?> Function(TitleSummaryDto title) add;

  /// Subscribes to playlist membership changes when called from `build`.
  static DesktopPlaylistScope? maybeOf(BuildContext context) {
    return context.dependOnInheritedWidgetOfExactType<DesktopPlaylistScope>();
  }

  /// Reads the scope without registering a dependency (safe in callbacks).
  static DesktopPlaylistScope? read(BuildContext context) {
    return context.getInheritedWidgetOfExactType<DesktopPlaylistScope>();
  }

  bool contains(String slug) => slugs.contains(slug);

  @override
  bool updateShouldNotify(DesktopPlaylistScope oldWidget) {
    if (oldWidget.add != add) return true;
    if (oldWidget.slugs.length != slugs.length) return true;
    for (final slug in slugs) {
      if (!oldWidget.slugs.contains(slug)) return true;
    }
    return false;
  }
}
