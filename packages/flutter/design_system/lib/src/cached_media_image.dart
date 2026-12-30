import 'dart:async';
import 'dart:io';
import 'dart:typed_data' show BytesBuilder;
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

/// Asynchronous byte loader used by [CachedMediaImage] and [CachedMediaImageProvider].
typedef MediaBytesLoader = Future<Uint8List?> Function(String url);

/// Global fallback registry for [MediaBytesLoader], typically configured once at
/// app startup to point to `MediaCacheManager.instance.getBytes`.
class MediaCacheRegistry {
  static MediaBytesLoader? loader;
}

/// Optional [InheritedWidget] to supply or override a [MediaBytesLoader] in a
/// widget subtree (useful for scoped cache managers and widget tests).
class MediaCacheScope extends InheritedWidget {
  const MediaCacheScope({
    super.key,
    required this.loader,
    required super.child,
  });

  final MediaBytesLoader loader;

  static MediaBytesLoader? maybeOf(BuildContext context) {
    return context
        .dependOnInheritedWidgetOfExactType<MediaCacheScope>()
        ?.loader;
  }

  @override
  bool updateShouldNotify(MediaCacheScope oldWidget) =>
      loader != oldWidget.loader;
}

/// [ImageProvider] that resolves image bytes through [MediaCacheRegistry.loader]
/// (or an explicit [loader]) so images are served from the disk cache offline.
@immutable
class CachedMediaImageProvider
    extends ImageProvider<CachedMediaImageProvider> {
  const CachedMediaImageProvider(
    this.url, {
    this.scale = 1.0,
    this.loader,
  });

  final String url;
  final double scale;
  final MediaBytesLoader? loader;

  @override
  Future<CachedMediaImageProvider> obtainKey(
    ImageConfiguration configuration,
  ) {
    return SynchronousFuture<CachedMediaImageProvider>(this);
  }

  @override
  ImageStreamCompleter loadImage(
    CachedMediaImageProvider key,
    ImageDecoderCallback decode,
  ) {
    final chunkEvents = StreamController<ImageChunkEvent>();
    return MultiFrameImageStreamCompleter(
      codec: _loadAsync(key, chunkEvents, decode),
      chunkEvents: chunkEvents.stream,
      scale: key.scale,
      debugLabel: key.url,
      informationCollector: () => <DiagnosticsNode>[
        DiagnosticsProperty<ImageProvider>('Image provider', this),
        DiagnosticsProperty<String>('URL', key.url),
      ],
    );
  }

  Future<ui.Codec> _loadAsync(
    CachedMediaImageProvider key,
    StreamController<ImageChunkEvent> chunkEvents,
    ImageDecoderCallback decode,
  ) async {
    try {
      final effectiveLoader =
          key.loader ?? MediaCacheRegistry.loader ?? _defaultHttpLoader;
      final bytes = await effectiveLoader(key.url);
      if (bytes == null || bytes.isEmpty) {
        throw StateError('Media image unavailable: ${key.url}');
      }
      final buffer = await ui.ImmutableBuffer.fromUint8List(bytes);
      return await decode(buffer);
    } finally {
      await chunkEvents.close();
    }
  }

  static Future<Uint8List?> _defaultHttpLoader(String url) async {
    final uri = Uri.tryParse(url);
    if (uri == null || !(uri.scheme == 'http' || uri.scheme == 'https')) {
      return null;
    }
    final client = HttpClient();
    try {
      final request = await client.getUrl(uri);
      final response = await request.close();
      if (response.statusCode != HttpStatus.ok) return null;
      final builder = BytesBuilder(copy: false);
      await for (final chunk in response) {
        builder.add(chunk);
      }
      return builder.takeBytes();
    } catch (_) {
      return null;
    } finally {
      client.close(force: true);
    }
  }

  @override
  bool operator ==(Object other) {
    if (identical(this, other)) return true;
    return other is CachedMediaImageProvider &&
        other.url == url &&
        other.scale == scale;
  }

  @override
  int get hashCode => Object.hash(url, scale);

  @override
  String toString() =>
      '${objectRuntimeType(this, 'CachedMediaImageProvider')}("$url", scale: $scale)';
}

/// Drop-in replacement for `Image.network` backed by [CachedMediaImageProvider].
class CachedMediaImage extends StatelessWidget {
  const CachedMediaImage(
    this.url, {
    super.key,
    this.width,
    this.height,
    this.fit,
    this.alignment = Alignment.center,
    this.placeholder,
    this.errorBuilder,
    this.semanticLabel,
    this.excludeFromSemantics = false,
    this.loader,
    this.filterQuality = FilterQuality.low,
  });

  final String url;
  final double? width;
  final double? height;
  final BoxFit? fit;
  final AlignmentGeometry alignment;
  final Widget? placeholder;
  final ImageErrorWidgetBuilder? errorBuilder;
  final String? semanticLabel;
  final bool excludeFromSemantics;
  final MediaBytesLoader? loader;
  final FilterQuality filterQuality;

  @override
  Widget build(BuildContext context) {
    final effectiveLoader = loader ?? MediaCacheScope.maybeOf(context);
    return Image(
      image: CachedMediaImageProvider(
        url,
        loader: effectiveLoader,
      ),
      width: width,
      height: height,
      fit: fit,
      alignment: alignment,
      semanticLabel: semanticLabel,
      excludeFromSemantics: excludeFromSemantics,
      filterQuality: filterQuality,
      frameBuilder: placeholder == null
          ? null
          : (context, child, frame, wasSynchronouslyLoaded) {
              if (wasSynchronouslyLoaded || frame != null) {
                return child;
              }
              return placeholder!;
            },
      errorBuilder: errorBuilder,
    );
  }
}
