// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

/// Exposes the signed-in shell's playlists to title cards and detail views
/// without threading callbacks through every renderer layer.
class ClientPlaylistScope extends InheritedWidget {
  const ClientPlaylistScope({
    super.key,
    required this.slugs,
    required this.add,
    required super.child,
  });

  /// Slugs already saved in at least one playlist.
  final Set<String> slugs;

  /// Opens the playlist picker for [title], saves it, and returns the playlist
  /// name once persisted (or `null` when dismissed).
  final Future<String?> Function(TitleSummaryDto title) add;

  static ClientPlaylistScope? maybeOf(BuildContext context) {
    return context.dependOnInheritedWidgetOfExactType<ClientPlaylistScope>();
  }

  static ClientPlaylistScope? read(BuildContext context) {
    return context.getInheritedWidgetOfExactType<ClientPlaylistScope>();
  }

  bool contains(String slug) => slugs.contains(slug);

  @override
  bool updateShouldNotify(ClientPlaylistScope oldWidget) {
    if (oldWidget.add != add) return true;
    if (oldWidget.slugs.length != slugs.length) return true;
    for (final slug in slugs) {
      if (!oldWidget.slugs.contains(slug)) return true;
    }
    return false;
  }
}
