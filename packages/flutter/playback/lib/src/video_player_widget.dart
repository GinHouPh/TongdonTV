import 'dart:async';
import 'package:flutter/material.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'playback_controller.dart';

class TongdonVideoPlayer extends StatelessWidget {
  const TongdonVideoPlayer({super.key, required this.controller});

  final PlaybackController controller;

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<PlaybackState>(
      valueListenable: controller,
      builder: (context, state, _) {
        if (state.phase == PlaybackPhase.loading || state.phase == PlaybackPhase.buffering) {
          return const Center(child: CircularProgressIndicator());
        }

        if (state.phase == PlaybackPhase.error) {
          return TongdonStateBanner(
            message: state.errorMessage ?? 'Unable to play stream.',
            isError: true,
          );
        }

        final isPlaying = state.phase == PlaybackPhase.playing;
        final captionLabel = state.activeCaptionLanguage == null
            ? 'Captions: Off'
            : 'Captions: ${state.activeCaptionLanguage}';

        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              height: 180,
              color: TongdonDesignTokens.surfaceDarkCanvas,
              alignment: Alignment.center,
              child: Text(
                'Playing (${state.protocol ?? 'hls'}) · ${state.positionSeconds}s / ${state.durationSeconds}s',
              ),
            ),
            const SizedBox(height: TongdonDesignTokens.space2),
            Wrap(
              spacing: TongdonDesignTokens.space2,
              children: [
                TongdonButton(
                  label: isPlaying ? 'Pause' : 'Play',
                  onPressed: () => unawaited(isPlaying ? controller.pause() : controller.play()),
                ),
                TongdonButton(
                  label: captionLabel,
                  onPressed: state.captions.isEmpty
                      ? null
                      : () {
                          final next = state.activeCaptionLanguage == null
                              ? state.captions.first.language
                              : null;
                          unawaited(controller.selectCaption(next));
                        },
                ),
                TongdonButton(
                  label: 'Audio: ${state.activeAudioLanguage}',
                  onPressed: () {
                    final idx = state.audioLanguages.indexOf(state.activeAudioLanguage);
                    final next = state.audioLanguages[(idx + 1) % state.audioLanguages.length];
                    unawaited(controller.selectAudio(next));
                  },
                ),
              ],
            ),
          ],
        );
      },
    );
  }
}
