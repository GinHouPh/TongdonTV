import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_networking/tongdon_networking.dart';
import 'package:tongdon_playback/tongdon_playback.dart';

class _FakePlaybackEngine implements PlaybackEngineAdapter {
  bool opened = false;
  bool playing = false;
  bool disposed = false;
  String? selectedCaption;
  String? selectedAudio;
  bool shouldThrowOnOpen = false;

  @override
  Future<void> open(String streamUrl) async {
    if (shouldThrowOnOpen) {
      throw Exception('Failed to load $streamUrl?token=secret_sig_123');
    }
    opened = true;
    playing = true;
  }

  @override
  Future<void> play() async {
    playing = true;
  }

  @override
  Future<void> pause() async {
    playing = false;
  }

  @override
  Future<void> seekTo(Duration position) async {}

  @override
  Future<void> setCaptionTrack(String? language) async {
    selectedCaption = language;
  }

  @override
  Future<void> setAudioTrack(String language) async {
    selectedAudio = language;
  }

  @override
  Future<void> dispose() async {
    disposed = true;
  }
}

void main() {
  test('PlaybackController runs state machine, 30s heartbeat, caption toggle, and redacts signed URLs', () async {
    final engine = _FakePlaybackEngine();
    final heartbeats = <int>[];
    var stopped = false;

    final controller = PlaybackController(
      engine: engine,
      onHeartbeat: ({required sessionId, required positionSeconds, required durationSeconds}) async {
        heartbeats.add(positionSeconds);
      },
      onStop: ({required sessionId, required positionSeconds}) async {
        stopped = true;
      },
    );

    await controller.startSession(
      const PlaybackAuthorizationDto(
        sessionId: 'sess-1',
        protocol: 'hls',
        streamUrl: 'https://cdn.local/hls/master.m3u8?token=topsecret&sig=abc',
        expiresAt: '2026-12-12T20:00:00Z',
        heartbeatIntervalSec: 30,
        captions: [
          SubtitleTrackDto(language: 'en', label: 'English', url: 'https://cdn.local/en.vtt'),
        ],
      ),
      durationSeconds: 1200,
    );

    expect(controller.value.phase, PlaybackPhase.playing);
    await controller.emitHeartbeatForTick();
    expect(heartbeats, hasLength(1));

    await controller.selectCaption('en');
    expect(engine.selectedCaption, 'en');
    expect(controller.value.activeCaptionLanguage, 'en');

    await controller.pause();
    expect(controller.value.phase, PlaybackPhase.paused);

    await controller.stop();
    expect(stopped, isTrue);
    expect(controller.value.phase, PlaybackPhase.ended);

    final failingEngine = _FakePlaybackEngine()..shouldThrowOnOpen = true;
    final failingController = PlaybackController(engine: failingEngine);
    await failingController.startSession(
      const PlaybackAuthorizationDto(
        sessionId: 'sess-2',
        protocol: 'dash',
        streamUrl: 'https://cdn.local/dash/manifest.mpd?token=topsecret',
        expiresAt: '2026-12-12T20:00:00Z',
        heartbeatIntervalSec: 30,
        captions: [],
      ),
      durationSeconds: 600,
    );

    expect(failingController.value.phase, PlaybackPhase.error);
    expect(failingController.value.errorMessage, isNot(contains('topsecret')));
    expect(failingController.value.errorMessage, isNot(contains('secret_sig_123')));
    controller.dispose();
    failingController.dispose();
  });

  testWidgets('TongdonVideoPlayer renders controls and caption toggle', (tester) async {
    final engine = _FakePlaybackEngine();
    final controller = PlaybackController(engine: engine);
    await controller.startSession(
      const PlaybackAuthorizationDto(
        sessionId: 'sess-3',
        protocol: 'hls',
        streamUrl: 'https://cdn.local/hls/master.m3u8',
        expiresAt: '2026-12-12T20:00:00Z',
        heartbeatIntervalSec: 30,
        captions: [
          SubtitleTrackDto(language: 'en', label: 'English', url: 'https://cdn.local/en.vtt'),
        ],
      ),
      durationSeconds: 900,
    );

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: TongdonVideoPlayer(controller: controller),
        ),
      ),
    );

    expect(find.text('Pause'), findsOneWidget);
    expect(find.text('Captions: Off'), findsOneWidget);
    await tester.tap(find.text('Captions: Off'));
    await tester.pumpAndSettle();
    expect(find.text('Captions: en'), findsOneWidget);
    controller.dispose();
  });
}
