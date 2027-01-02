// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:tongdon_client_core/tongdon_client_core.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

/// Opens a mobile-native bottom sheet picker so users can add [title] to an
/// existing playlist or create a new one. Returns the chosen playlist ID, or
/// `null` if dismissed.
Future<String?> showMobilePlaylistPicker({
  required BuildContext context,
  required TitleSummaryDto title,
  required List<ClientPlaylist> playlists,
  required Future<ClientPlaylist> Function(String name) onCreatePlaylist,
}) {
  final newNameController = TextEditingController();
  return showModalBottomSheet<String>(
    context: context,
    isScrollControlled: true,
    builder: (sheetContext) => SafeArea(
      child: Padding(
        padding: EdgeInsets.only(
          left: TongdonDesignTokens.space4,
          right: TongdonDesignTokens.space4,
          top: TongdonDesignTokens.space4,
          bottom: MediaQuery.of(sheetContext).viewInsets.bottom +
              TongdonDesignTokens.space4,
        ),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Add "${title.title}" to playlist',
                style: Theme.of(sheetContext).textTheme.titleMedium,
              ),
              const SizedBox(height: TongdonDesignTokens.space2),
              for (final pl in playlists)
                ListTile(
                  key: Key('mobile-playlist-pick-${pl.id}'),
                  leading: Icon(
                    pl.items.any((e) => e.slug == title.slug)
                        ? Icons.playlist_add_check
                        : Icons.playlist_play,
                  ),
                  title: Text(pl.name),
                  subtitle: Text('${pl.movieCount} items'),
                  onTap: () => Navigator.of(sheetContext).pop(pl.id),
                ),
              const Divider(),
              TextField(
                key: const Key('mobile-playlist-new-name'),
                controller: newNameController,
                decoration:
                    const InputDecoration(labelText: 'New playlist name'),
              ),
              const SizedBox(height: TongdonDesignTokens.space2),
              TongdonButton(
                key: const Key('mobile-playlist-create-and-add'),
                label: 'Create & Add',
                onPressed: () async {
                  final name = newNameController.text.trim();
                  if (name.isEmpty) return;
                  final created = await onCreatePlaylist(name);
                  if (sheetContext.mounted) {
                    Navigator.of(sheetContext).pop(created.id);
                  }
                },
              ),
            ],
          ),
        ),
      ),
    ),
  ).whenComplete(newNameController.dispose);
}

/// Mobile-adapted Playlists grid and detail/queue view backed by shared
/// [ClientPlaylist] models.
class MobilePlaylistsView extends StatefulWidget {
  const MobilePlaylistsView({
    super.key,
    required this.playlists,
    required this.onCreate,
    required this.onToggleFavorite,
    required this.onDelete,
    required this.onRemoveItem,
    required this.onClearItems,
    required this.onPlayTitle,
  });

  final List<ClientPlaylist> playlists;
  final Future<void> Function(String name, String description) onCreate;
  final Future<void> Function(String playlistId) onToggleFavorite;
  final Future<void> Function(String playlistId) onDelete;
  final Future<void> Function(String playlistId, String slug) onRemoveItem;
  final Future<void> Function(String playlistId) onClearItems;
  final ValueChanged<TitleSummaryDto> onPlayTitle;

  @override
  State<MobilePlaylistsView> createState() => _MobilePlaylistsViewState();
}

class _MobilePlaylistsViewState extends State<MobilePlaylistsView> {
  final _searchController = TextEditingController();
  ClientPlaylistFilter _filter = ClientPlaylistFilter.all;
  ClientPlaylistSort _sort = ClientPlaylistSort.recentlyUpdated;
  String? _openPlaylistId;

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  List<ClientPlaylist> get _visiblePlaylists {
    final q = _searchController.text.trim().toLowerCase();
    final filtered = widget.playlists.where((pl) {
      if (q.isNotEmpty &&
          !pl.name.toLowerCase().contains(q) &&
          !pl.description.toLowerCase().contains(q)) {
        return false;
      }
      return switch (_filter) {
        ClientPlaylistFilter.all => true,
        ClientPlaylistFilter.custom => pl.kind == ClientPlaylistKind.custom,
        ClientPlaylistFilter.smart => pl.kind == ClientPlaylistKind.smart,
        ClientPlaylistFilter.favorites => pl.favorite,
      };
    }).toList();

    filtered.sort((a, b) => switch (_sort) {
          ClientPlaylistSort.recentlyUpdated =>
            b.updatedAt.compareTo(a.updatedAt),
          ClientPlaylistSort.nameAsc =>
            a.name.toLowerCase().compareTo(b.name.toLowerCase()),
          ClientPlaylistSort.mostMovies => b.movieCount.compareTo(a.movieCount),
        });
    return filtered;
  }

  Future<void> _showCreateDialog() async {
    final nameController = TextEditingController();
    final descController = TextEditingController();
    await showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('New Playlist'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              key: const Key('mobile-playlist-dialog-name'),
              controller: nameController,
              decoration: const InputDecoration(labelText: 'Name'),
            ),
            const SizedBox(height: TongdonDesignTokens.space2),
            TextField(
              controller: descController,
              decoration:
                  const InputDecoration(labelText: 'Description (optional)'),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () async {
              final name = nameController.text.trim();
              if (name.isEmpty) return;
              await widget.onCreate(name, descController.text.trim());
              if (dialogContext.mounted) Navigator.of(dialogContext).pop();
            },
            child: const Text('Create'),
          ),
        ],
      ),
    );
    nameController.dispose();
    descController.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final openId = _openPlaylistId;
    if (openId != null) {
      final match = widget.playlists.where((p) => p.id == openId);
      if (match.isNotEmpty) {
        return _buildDetail(context, match.first);
      }
      _openPlaylistId = null;
    }

    final visible = _visiblePlaylists;
    return ListView(
      key: const Key('mobile-playlists-view'),
      children: [
        Wrap(
          alignment: WrapAlignment.spaceBetween,
          crossAxisAlignment: WrapCrossAlignment.center,
          spacing: TongdonDesignTokens.space2,
          runSpacing: TongdonDesignTokens.space2,
          children: [
            Text('Playlists', style: Theme.of(context).textTheme.headlineSmall),
            FilledButton.icon(
              key: const Key('mobile-playlist-create-btn'),
              onPressed: _showCreateDialog,
              icon: const Icon(Icons.add),
              label: const Text('New'),
            ),
          ],
        ),
        const SizedBox(height: TongdonDesignTokens.space3),
        TextField(
          key: const Key('mobile-playlists-search'),
          controller: _searchController,
          onChanged: (_) => setState(() {}),
          decoration: const InputDecoration(
            labelText: 'Search playlists',
            prefixIcon: Icon(Icons.search),
          ),
        ),
        const SizedBox(height: TongdonDesignTokens.space2),
        SizedBox(
          height: 44,
          child: ListView(
            scrollDirection: Axis.horizontal,
            children: [
              for (final filter in ClientPlaylistFilter.values)
                Padding(
                  padding:
                      const EdgeInsets.only(right: TongdonDesignTokens.space2),
                  child: ChoiceChip(
                    label: Text(clientPlaylistFilterLabel(filter)),
                    selected: _filter == filter,
                    onSelected: (_) => setState(() => _filter = filter),
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: TongdonDesignTokens.space2),
        DropdownButton<ClientPlaylistSort>(
          value: _sort,
          isExpanded: true,
          onChanged: (next) {
            if (next != null) setState(() => _sort = next);
          },
          items: [
            for (final sort in ClientPlaylistSort.values)
              DropdownMenuItem(
                value: sort,
                child: Text(clientPlaylistSortLabel(sort)),
              ),
          ],
        ),
        const SizedBox(height: TongdonDesignTokens.space3),
        if (visible.isEmpty)
          const TongdonStateBanner(
            message: 'No playlists yet. Tap New to create your first list.',
          )
        else
          for (final pl in visible)
            Card(
              margin: const EdgeInsets.only(bottom: TongdonDesignTokens.space2),
              child: ListTile(
                key: Key('mobile-playlist-card-${pl.id}'),
                leading: const Icon(Icons.queue_music),
                title: Text(pl.name),
                subtitle: Text(
                  '${pl.movieCount} items${pl.totalRuntimeMinutes != null ? ' · ${pl.totalRuntimeMinutes} min' : ''}',
                ),
                trailing: IconButton(
                  tooltip:
                      pl.favorite ? 'Remove favorite' : 'Favorite playlist',
                  icon: Icon(
                    pl.favorite ? Icons.favorite : Icons.favorite_border,
                  ),
                  onPressed: () => widget.onToggleFavorite(pl.id),
                ),
                onTap: () => setState(() => _openPlaylistId = pl.id),
              ),
            ),
      ],
    );
  }

  Widget _buildDetail(BuildContext context, ClientPlaylist playlist) {
    return ListView(
      key: Key('mobile-playlist-detail-${playlist.id}'),
      children: [
        TextButton.icon(
          onPressed: () => setState(() => _openPlaylistId = null),
          icon: const Icon(Icons.arrow_back),
          label: const Text('All Playlists'),
        ),
        Text(playlist.name, style: Theme.of(context).textTheme.headlineSmall),
        if (playlist.description.isNotEmpty) ...[
          const SizedBox(height: TongdonDesignTokens.space1),
          Text(playlist.description),
        ],
        const SizedBox(height: TongdonDesignTokens.space2),
        Wrap(
          spacing: TongdonDesignTokens.space2,
          runSpacing: TongdonDesignTokens.space2,
          children: [
            if (playlist.items.isNotEmpty)
              FilledButton.icon(
                onPressed: () => widget.onPlayTitle(playlist.items.first.title),
                icon: const Icon(Icons.play_arrow),
                label: const Text('Play All'),
              ),
            OutlinedButton.icon(
              onPressed: () => widget.onToggleFavorite(playlist.id),
              icon: Icon(
                playlist.favorite ? Icons.favorite : Icons.favorite_border,
              ),
              label: Text(playlist.favorite ? 'Favorited' : 'Favorite'),
            ),
            if (playlist.items.isNotEmpty)
              TextButton(
                onPressed: () => widget.onClearItems(playlist.id),
                child: const Text('Clear'),
              ),
            TextButton(
              onPressed: () async {
                await widget.onDelete(playlist.id);
                if (mounted) setState(() => _openPlaylistId = null);
              },
              child: const Text('Delete'),
            ),
          ],
        ),
        const SizedBox(height: TongdonDesignTokens.space3),
        if (playlist.items.isEmpty)
          const TongdonStateBanner(
            message: 'This playlist is empty. Add titles from Browse or Detail.',
          )
        else
          for (final entry in playlist.items)
            Card(
              margin: const EdgeInsets.only(bottom: TongdonDesignTokens.space2),
              child: ListTile(
                title: Text(entry.title.title),
                subtitle: Text(
                  '${entry.title.type} · ${entry.title.maturityRating}'
                  '${entry.runtimeMinutes != null ? ' · ${entry.runtimeMinutes}m' : ''}',
                ),
                leading: const Icon(Icons.movie_outlined),
                trailing: IconButton(
                  tooltip: 'Remove from playlist',
                  icon: const Icon(Icons.close),
                  onPressed: () =>
                      widget.onRemoveItem(playlist.id, entry.slug),
                ),
                onTap: () => widget.onPlayTitle(entry.title),
              ),
            ),
      ],
    );
  }
}
