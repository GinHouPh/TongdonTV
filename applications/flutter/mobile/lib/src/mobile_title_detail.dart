// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:tongdon_client_core/tongdon_client_core.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_networking/tongdon_networking.dart';
import 'package:tongdon_playback/tongdon_playback.dart';

/// Mobile-adapted Title Detail view mirroring Desktop's rich detail metadata
/// and inline playback, using expandable accordion sections instead of a wide
/// side-by-side layout.
class MobileTitleDetailView extends StatefulWidget {
  const MobileTitleDetailView({
    super.key,
    required this.title,
    required this.extras,
    required this.playbackController,
    required this.loading,
    required this.onBack,
    required this.onWatch,
    this.resumeRecord,
    this.errorMessage,
    this.interruptionMessage,
    this.onResumeInterrupted,
    this.onAddToPlaylist,
    this.isSavedInPlaylist = false,
  });

  final TitleDetailDto title;
  final TongdonTitleExtras extras;
  final PlaybackController playbackController;
  final bool loading;
  final VoidCallback onBack;
  final VoidCallback onWatch;
  final ClientResumeRecord? resumeRecord;
  final String? errorMessage;
  final String? interruptionMessage;
  final VoidCallback? onResumeInterrupted;
  final VoidCallback? onAddToPlaylist;
  final bool isSavedInPlaylist;

  @override
  State<MobileTitleDetailView> createState() => _MobileTitleDetailViewState();
}

class _MobileTitleDetailViewState extends State<MobileTitleDetailView> {
  bool _synopsisExpanded = false;

  @override
  Widget build(BuildContext context) {
    final title = widget.title;
    final extras = widget.extras;
    final backdrop = extras.artwork.backdrop ??
        TongdonArtworkScope.maybeOf(context)?.artworkForSlug(title.slug).backdrop;
    final synopsis = title.synopsis ?? extras.tagline;

    return ListView(
      key: Key('mobile-title-detail-${title.slug}'),
      children: [
        Wrap(
          alignment: WrapAlignment.spaceBetween,
          crossAxisAlignment: WrapCrossAlignment.center,
          spacing: TongdonDesignTokens.space2,
          runSpacing: TongdonDesignTokens.space2,
          children: [
            Semantics(
              button: true,
              label: 'Back to Browse',
              child: TextButton.icon(
                onPressed: widget.onBack,
                icon: const Icon(Icons.arrow_back),
                label: const Text('Back to Browse'),
              ),
            ),
            Text('${title.type} · ${title.maturityRating}'),
          ],
        ),
        if (backdrop != null && backdrop.isNotEmpty) ...[
          const SizedBox(height: TongdonDesignTokens.space2),
          ClipRRect(
            borderRadius: BorderRadius.circular(TongdonDesignTokens.radiusSharp),
            child: AspectRatio(
              aspectRatio: 16 / 9,
              child: CachedMediaImage(backdrop, fit: BoxFit.cover),
            ),
          ),
        ],
        const SizedBox(height: TongdonDesignTokens.space3),
        Text(title.title, style: Theme.of(context).textTheme.headlineSmall),
        if (extras.tagline != null && extras.tagline!.trim().isNotEmpty) ...[
          const SizedBox(height: TongdonDesignTokens.space1),
          Text(
            extras.tagline!,
            style: Theme.of(context).textTheme.bodySmall,
          ),
        ],
        const SizedBox(height: TongdonDesignTokens.space2),
        Wrap(
          spacing: TongdonDesignTokens.space2,
          runSpacing: TongdonDesignTokens.space1,
          children: [
            if (extras.publishAt != null)
              TongdonBadgeTag(label: '${extras.publishAt!.year}'),
            if (extras.runtimeMinutes != null)
              TongdonBadgeTag(label: '${extras.runtimeMinutes} min'),
            if (extras.rating != null)
              TongdonBadgeTag(label: '★ ${extras.rating!.toStringAsFixed(1)}'),
            for (final genre in extras.genres.take(4))
              Chip(label: Text(genre)),
          ],
        ),
        if (synopsis != null && synopsis.trim().isNotEmpty) ...[
          const SizedBox(height: TongdonDesignTokens.space2),
          Text(
            synopsis,
            maxLines: _synopsisExpanded ? null : 3,
            overflow: _synopsisExpanded ? null : TextOverflow.ellipsis,
          ),
          if (synopsis.length > 140)
            Align(
              alignment: Alignment.centerLeft,
              child: TextButton(
                onPressed: () =>
                    setState(() => _synopsisExpanded = !_synopsisExpanded),
                child: Text(_synopsisExpanded ? 'Show less' : 'Read more'),
              ),
            ),
        ],
        if (widget.resumeRecord != null &&
            widget.resumeRecord!.positionSeconds > 0) ...[
          const SizedBox(height: TongdonDesignTokens.space2),
          TongdonStateBanner(
            key: const Key('mobile-resume-banner'),
            message:
                'Saved position: ${widget.resumeRecord!.positionSeconds}s'
                '${widget.resumeRecord!.durationSeconds > 0 ? ' / ${widget.resumeRecord!.durationSeconds}s' : ''}',
          ),
        ],
        const SizedBox(height: TongdonDesignTokens.space3),
        Semantics(
          button: true,
          label: 'Watch ${title.title}',
          excludeSemantics: true,
          child: TongdonButton(
            key: const Key('mobile-watch-now'),
            label: 'Watch Now',
            loading: widget.loading,
            onPressed: widget.onWatch,
          ),
        ),
        if (widget.onAddToPlaylist != null) ...[
          const SizedBox(height: TongdonDesignTokens.space2),
          OutlinedButton.icon(
            key: const Key('mobile-detail-add-playlist'),
            onPressed: widget.onAddToPlaylist,
            icon: Icon(
              widget.isSavedInPlaylist
                  ? Icons.playlist_add_check
                  : Icons.playlist_add,
            ),
            label: Text(
              widget.isSavedInPlaylist ? 'Saved in Playlist' : 'Add to Playlist',
            ),
          ),
        ],
        if (widget.errorMessage != null) ...[
          const SizedBox(height: TongdonDesignTokens.space2),
          TongdonStateBanner(message: widget.errorMessage!, isError: true),
        ],
        const SizedBox(height: TongdonDesignTokens.space3),
        if (widget.interruptionMessage != null) ...[
          TongdonStateBanner(
            key: const Key('mobile-interruption-banner'),
            message: widget.interruptionMessage!,
          ),
          const SizedBox(height: TongdonDesignTokens.space2),
          Semantics(
            button: true,
            label: 'Resume interrupted playback',
            child: TongdonButton(
              key: const Key('mobile-resume-interrupted'),
              label: 'Resume Playback',
              onPressed: widget.onResumeInterrupted,
            ),
          ),
          const SizedBox(height: TongdonDesignTokens.space3),
        ],
        if (widget.playbackController.value.sessionId != null) ...[
          Semantics(
            container: true,
            label: 'Video player for ${title.title}',
            child: TongdonVideoPlayer(controller: widget.playbackController),
          ),
          const SizedBox(height: TongdonDesignTokens.space2),
          Semantics(
            button: true,
            label: 'Stop Playback',
            child: TongdonButton(
              label: 'Stop Playback',
              onPressed: () => widget.playbackController.stop(),
            ),
          ),
          const SizedBox(height: TongdonDesignTokens.space3),
        ],
        if (extras.castMembers.isNotEmpty)
          ExpansionTile(
            title: Text('Cast (${extras.castMembers.length})'),
            children: [
              for (final member in extras.castMembers.take(12))
                ListTile(
                  leading: const Icon(Icons.person_outline),
                  title: Text(member.name),
                  subtitle: member.role.isEmpty ? null : Text(member.role),
                ),
            ],
          ),
        if (extras.crewMembers.isNotEmpty)
          ExpansionTile(
            title: Text('Crew (${extras.crewMembers.length})'),
            children: [
              for (final member in extras.crewMembers.take(12))
                ListTile(
                  leading: const Icon(Icons.badge_outlined),
                  title: Text(member.name),
                  subtitle: member.role.isEmpty ? null : Text(member.role),
                ),
            ],
          ),
        if (extras.spokenLanguages.isNotEmpty ||
            extras.productionCountries.isNotEmpty ||
            extras.productionCompanies.isNotEmpty)
          ExpansionTile(
            title: const Text('Details'),
            children: [
              if (extras.spokenLanguages.isNotEmpty)
                ListTile(
                  title: const Text('Languages'),
                  subtitle: Text(extras.spokenLanguages.join(', ')),
                ),
              if (extras.productionCountries.isNotEmpty)
                ListTile(
                  title: const Text('Countries'),
                  subtitle: Text(extras.productionCountries.join(', ')),
                ),
              if (extras.productionCompanies.isNotEmpty)
                ListTile(
                  title: const Text('Studios'),
                  subtitle: Text(extras.productionCompanies.join(', ')),
                ),
            ],
          ),
      ],
    );
  }
}
