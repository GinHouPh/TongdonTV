import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

enum PlaybackPhase { idle, loading, playing, paused, buffering, error, ended }

abstract interface class PlaybackEngineAdapter {
  Future<void> open(String streamUrl);
  Future<void> play();
  Future<void> pause();
  Future<void> seekTo(Duration position);
  Future<void> setCaptionTrack(String? language);
  Future<void> setAudioTrack(String language);
  Future<void> dispose();
}

/// Default clear HLS/DASH adapter hook for headless/widget environments.
class InMemoryPlaybackEngine implements PlaybackEngineAdapter {
  @override
  Future<void> open(String streamUrl) async {}
  @override
  Future<void> play() async {}
  @override
  Future<void> pause() async {}
  @override
  Future<void> seekTo(Duration position) async {}
  @override
  Future<void> setCaptionTrack(String? language) async {}
  @override
  Future<void> setAudioTrack(String language) async {}
  @override
  Future<void> dispose() async {}
}

class PlaybackState {
  const PlaybackState({
    this.phase = PlaybackPhase.idle,
    this.sessionId,
    this.protocol,
    this.positionSeconds = 0,
    this.durationSeconds = 0,
    this.captions = const [],
    this.activeCaptionLanguage,
    this.audioLanguages = const ['en'],
    this.activeAudioLanguage = 'en',
    this.errorMessage,
  });

  final PlaybackPhase phase;
  final String? sessionId;
  final String? protocol;
  final int positionSeconds;
  final int durationSeconds;
  final List<SubtitleTrackDto> captions;
  final String? activeCaptionLanguage;
  final List<String> audioLanguages;
  final String activeAudioLanguage;
  final String? errorMessage;

  PlaybackState copyWith({
    PlaybackPhase? phase,
    String? sessionId,
    String? protocol,
    int? positionSeconds,
    int? durationSeconds,
    List<SubtitleTrackDto>? captions,
    String? Function()? activeCaptionLanguage,
    List<String>? audioLanguages,
    String? activeAudioLanguage,
    String? Function()? errorMessage,
  }) {
    return PlaybackState(
      phase: phase ?? this.phase,
      sessionId: sessionId ?? this.sessionId,
      protocol: protocol ?? this.protocol,
      positionSeconds: positionSeconds ?? this.positionSeconds,
      durationSeconds: durationSeconds ?? this.durationSeconds,
      captions: captions ?? this.captions,
      activeCaptionLanguage:
          activeCaptionLanguage != null ? activeCaptionLanguage() : this.activeCaptionLanguage,
      audioLanguages: audioLanguages ?? this.audioLanguages,
      activeAudioLanguage: activeAudioLanguage ?? this.activeAudioLanguage,
      errorMessage: errorMessage != null ? errorMessage() : this.errorMessage,
    );
  }
}

/// Strips signed playback URLs and query secrets before displaying or logging errors (DR-005).
String redactPlaybackError(Object error) {
  final raw = error.toString();
  final scrubbedUrls = raw.replaceAll(RegExp(r'https?://\S+', caseSensitive: false), '[STREAM_URL_REDACTED]');
  return scrubbedUrls.replaceAll(
    RegExp(r'(?:token|sig|signature|secret|key)=[^&\s]+', caseSensitive: false),
    '[REDACTED]',
  );
}

typedef HeartbeatCallback = Future<void> Function({
  required String sessionId,
  required int positionSeconds,
  required int durationSeconds,
});

typedef StopCallback = Future<void> Function({
  required String sessionId,
  required int positionSeconds,
});

class PlaybackController extends ValueNotifier<PlaybackState> {
  PlaybackController({
    PlaybackEngineAdapter? engine,
    this.onHeartbeat,
    this.onStop,
  })  : _engine = engine ?? InMemoryPlaybackEngine(),
        super(const PlaybackState());

  final PlaybackEngineAdapter _engine;
  final HeartbeatCallback? onHeartbeat;
  final StopCallback? onStop;
  Timer? _heartbeatTimer;

  Future<void> startSession(
    PlaybackAuthorizationDto auth, {
    int durationSeconds = 0,
  }) async {
    _heartbeatTimer?.cancel();
    value = PlaybackState(
      phase: PlaybackPhase.loading,
      sessionId: auth.sessionId,
      protocol: auth.protocol,
      durationSeconds: durationSeconds,
      captions: auth.captions,
    );

    try {
      await _engine.open(auth.streamUrl);
      value = value.copyWith(phase: PlaybackPhase.playing, errorMessage: () => null);
      _heartbeatTimer = Timer.periodic(
        Duration(seconds: auth.heartbeatIntervalSec),
        (_) => unawaited(emitHeartbeatForTick()),
      );
    } catch (err) {
      value = value.copyWith(
        phase: PlaybackPhase.error,
        errorMessage: () => 'Playback failed: ${redactPlaybackError(err)}',
      );
    }
  }

  Future<void> emitHeartbeatForTick() async {
    final sessionId = value.sessionId;
    if (sessionId == null || value.phase == PlaybackPhase.ended || value.phase == PlaybackPhase.error) {
      return;
    }
    if (onHeartbeat != null) {
      await onHeartbeat!(
        sessionId: sessionId,
        positionSeconds: value.positionSeconds,
        durationSeconds: value.durationSeconds,
      );
    }
  }

  Future<void> play() async {
    await _engine.play();
    value = value.copyWith(phase: PlaybackPhase.playing);
  }

  Future<void> pause() async {
    await _engine.pause();
    value = value.copyWith(phase: PlaybackPhase.paused);
  }

  Future<void> seekSeconds(int seconds) async {
    final clamped = seconds < 0 ? 0 : seconds;
    await _engine.seekTo(Duration(seconds: clamped));
    value = value.copyWith(positionSeconds: clamped);
  }

  Future<void> selectCaption(String? language) async {
    await _engine.setCaptionTrack(language);
    value = value.copyWith(activeCaptionLanguage: () => language);
  }

  Future<void> selectAudio(String language) async {
    await _engine.setAudioTrack(language);
    value = value.copyWith(activeAudioLanguage: language);
  }

  Future<void> stop() async {
    _heartbeatTimer?.cancel();
    _heartbeatTimer = null;
    await _engine.pause();
    final sessionId = value.sessionId;
    if (sessionId != null && onStop != null) {
      await onStop!(sessionId: sessionId, positionSeconds: value.positionSeconds);
    }
    value = value.copyWith(phase: PlaybackPhase.ended);
  }

  @override
  void dispose() {
    _heartbeatTimer?.cancel();
    unawaited(_engine.dispose());
    super.dispose();
  }
}
