// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:tongdon_client_core/tongdon_client_core.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

/// Mobile-adapted Live TV & EPG guide.
///
/// Desktop shows a 4-hour horizontal EPG matrix; on phone widths we adapt it
/// into a featured "On Now" card, a horizontal category chip strip, and a
/// scrollable vertical channel schedule list.
class MobileLiveTvView extends StatefulWidget {
  const MobileLiveTvView({
    super.key,
    required this.channels,
    this.loading = false,
    this.onRefresh,
  });

  final List<LiveTvChannelDto> channels;
  final bool loading;
  final VoidCallback? onRefresh;

  @override
  State<MobileLiveTvView> createState() => _MobileLiveTvViewState();
}

class _MobileLiveTvViewState extends State<MobileLiveTvView> {
  String _selectedCategory = 'All';
  int _selectedChannelIndex = 0;

  List<String> get _categories {
    final fromChannels = <String>{
      for (final ch in widget.channels)
        if (ch.category.trim().isNotEmpty) ch.category.trim(),
    };
    if (fromChannels.isEmpty) {
      return ['All', ...tongdonLiveTvCategories.take(8)];
    }
    return ['All', ...fromChannels];
  }

  List<LiveTvChannelDto> get _filteredChannels {
    if (_selectedCategory == 'All') return widget.channels;
    final needle = _selectedCategory.toLowerCase();
    return widget.channels
        .where((c) => c.category.toLowerCase() == needle)
        .toList();
  }

  @override
  Widget build(BuildContext context) {
    final filtered = _filteredChannels;
    final selected = filtered.isEmpty
        ? null
        : filtered[_selectedChannelIndex.clamp(0, filtered.length - 1)];

    return ListView(
      key: const Key('mobile-live-tv-view'),
      children: [
        Wrap(
          alignment: WrapAlignment.spaceBetween,
          crossAxisAlignment: WrapCrossAlignment.center,
          spacing: TongdonDesignTokens.space2,
          runSpacing: TongdonDesignTokens.space2,
          children: [
            Text('Live TV', style: Theme.of(context).textTheme.headlineSmall),
            if (widget.onRefresh != null)
              IconButton(
                tooltip: 'Refresh guide',
                onPressed: widget.onRefresh,
                icon: const Icon(Icons.refresh),
              ),
          ],
        ),
        const SizedBox(height: TongdonDesignTokens.space2),
        SizedBox(
          height: 44,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            itemCount: _categories.length,
            separatorBuilder: (_, __) =>
                const SizedBox(width: TongdonDesignTokens.space2),
            itemBuilder: (context, idx) {
              final cat = _categories[idx];
              return ChoiceChip(
                label: Text(cat),
                selected: _selectedCategory == cat,
                onSelected: (_) => setState(() {
                  _selectedCategory = cat;
                  _selectedChannelIndex = 0;
                }),
              );
            },
          ),
        ),
        const SizedBox(height: TongdonDesignTokens.space3),
        if (widget.loading)
          const Padding(
            padding: EdgeInsets.all(TongdonDesignTokens.space4),
            child: Center(child: CircularProgressIndicator()),
          )
        else if (selected == null)
          const TongdonStateBanner(
            message: 'No live channels are scheduled for this category yet.',
          )
        else ...[
          _OnNowHeroCard(channel: selected),
          const SizedBox(height: TongdonDesignTokens.space3),
          Semantics(
            header: true,
            child: Text(
              'Channels (${filtered.length})',
              style: Theme.of(context).textTheme.titleMedium,
            ),
          ),
          const SizedBox(height: TongdonDesignTokens.space2),
          for (var i = 0; i < filtered.length; i++)
            _ChannelRow(
              channel: filtered[i],
              selected: i == _selectedChannelIndex.clamp(0, filtered.length - 1),
              onTap: () => setState(() => _selectedChannelIndex = i),
            ),
        ],
      ],
    );
  }
}

class _OnNowHeroCard extends StatelessWidget {
  const _OnNowHeroCard({required this.channel});

  final LiveTvChannelDto channel;

  @override
  Widget build(BuildContext context) {
    final nowProgram =
        channel.programmes.isNotEmpty ? channel.programmes.first : null;
    final nextProgram =
        channel.programmes.length > 1 ? channel.programmes[1] : null;
    return Container(
      key: Key('mobile-live-hero-${channel.id}'),
      padding: const EdgeInsets.all(TongdonDesignTokens.space3),
      decoration: BoxDecoration(
        color: TongdonDesignTokens.ink,
        borderRadius: BorderRadius.circular(TongdonDesignTokens.radiusSharp),
        border: Border.all(color: TongdonDesignTokens.accent),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: TongdonDesignTokens.space2,
            runSpacing: TongdonDesignTokens.space1,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              const TongdonBadgeTag(label: 'LIVE'),
              Text(
                channel.name,
                style: Theme.of(context).textTheme.titleMedium,
              ),
            ],
          ),
          const SizedBox(height: TongdonDesignTokens.space2),
          Text(
            nowProgram?.title ?? 'Live broadcast',
            style: Theme.of(context).textTheme.titleLarge,
          ),
          if (nowProgram != null &&
              nowProgram.description.trim().isNotEmpty) ...[
            const SizedBox(height: TongdonDesignTokens.space1),
            Text(nowProgram.description),
          ],
          if (nextProgram != null) ...[
            const SizedBox(height: TongdonDesignTokens.space2),
            Text(
              'Up next: ${nextProgram.title}',
              style: Theme.of(context).textTheme.bodySmall,
            ),
          ],
        ],
      ),
    );
  }
}

class _ChannelRow extends StatelessWidget {
  const _ChannelRow({
    required this.channel,
    required this.selected,
    required this.onTap,
  });

  final LiveTvChannelDto channel;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final nowTitle =
        channel.programmes.isNotEmpty ? channel.programmes.first.title : 'Live';
    return Card(
      margin: const EdgeInsets.only(bottom: TongdonDesignTokens.space2),
      child: ListTile(
        selected: selected,
        leading: const Icon(Icons.live_tv),
        title: Text(channel.name),
        subtitle: Text(
          channel.category.isEmpty
              ? nowTitle
              : '${channel.category} · $nowTitle',
        ),
        onTap: onTap,
      ),
    );
  }
}
