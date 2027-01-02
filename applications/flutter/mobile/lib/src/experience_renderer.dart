// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:tongdon_client_core/tongdon_client_core.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

/// Renders Admin-authored App Experience sections in their original order.
///
/// Layout and interaction stay native to Flutter; the Admin response supplies
/// only the typed section data and content bindings.
class ExperiencePageRenderer extends StatelessWidget {
  const ExperiencePageRenderer({
    super.key,
    required this.sections,
    this.onTitleSelected,
    this.onContinueWatching,
    this.onCtaSelected,
    this.onGenreSelected,
    this.onPersonSelected,
  });

  final List<ExperienceSectionDto> sections;
  final ValueChanged<TitleSummaryDto>? onTitleSelected;
  final ValueChanged<TitleSummaryDto>? onContinueWatching;
  final ValueChanged<String>? onCtaSelected;
  final ValueChanged<String>? onGenreSelected;
  final ValueChanged<ExperienceSectionPersonDto>? onPersonSelected;

  @override
  Widget build(BuildContext context) => Column(
        key: const Key('experience-page-renderer'),
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final section in sections)
            Padding(
              key: ValueKey('experience-section-${section.id}'),
              padding:
                  const EdgeInsets.only(bottom: TongdonDesignTokens.space5),
              child: _ExperienceSectionRenderer(
                section: section,
                onTitleSelected: onTitleSelected,
                onContinueWatching: onContinueWatching,
                onCtaSelected: onCtaSelected,
                onGenreSelected: onGenreSelected,
                onPersonSelected: onPersonSelected,
              ),
            ),
        ],
      );
}

class _ExperienceSectionRenderer extends StatelessWidget {
  const _ExperienceSectionRenderer({
    required this.section,
    this.onTitleSelected,
    this.onContinueWatching,
    this.onCtaSelected,
    this.onGenreSelected,
    this.onPersonSelected,
  });

  final ExperienceSectionDto section;
  final ValueChanged<TitleSummaryDto>? onTitleSelected;
  final ValueChanged<TitleSummaryDto>? onContinueWatching;
  final ValueChanged<String>? onCtaSelected;
  final ValueChanged<String>? onGenreSelected;
  final ValueChanged<ExperienceSectionPersonDto>? onPersonSelected;

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Semantics(
            header: true,
            child: Padding(
              padding:
                  const EdgeInsets.only(bottom: TongdonDesignTokens.space2),
              child: Text(section.title,
                  style: Theme.of(context).textTheme.titleLarge),
            ),
          ),
          switch (section.type) {
            'main_banner' || 'hero_banner' => _buildMainBanner(context),
            'main_card_slider' ||
            'hero_carousel' =>
              _buildTitleRail(context, landscape: true),
            'vertical_thumbnail_banner' =>
              _buildTitleRail(context, poster: true),
            'simple_banner' || 'promo_banner' => _buildSimpleBanner(context),
            'collection_rail' => _buildTitleRail(context),
            'collection_grid' => _buildGrid(context),
            'top_ten_slider' => _buildTitleRail(context, ranked: true),
            'genre_tag_widget' || 'category_filter_bar' => _buildGenres(),
            'persons_card_rail' => _buildPersons(context),
            'tvshow_season' => _buildSeason(),
            'tvshow_tab' => _ExperienceTitleTabs(
                section: section,
                onTitleSelected: onTitleSelected,
              ),
            'continue_watching' => _buildTitleRail(context, continuing: true),
            'live_tv_guide' => _buildTitleRail(context, landscape: true),
            _ => _buildUnsupported(),
          },
        ],
      );

  Widget _buildMainBanner(BuildContext context) {
    final firstTitle = section.items.isEmpty ? null : section.items.first.title;
    final headline = section.headline ?? firstTitle ?? section.title;
    final artwork = (section.artworkUrl?.isNotEmpty == true)
        ? section.artworkUrl
        : (section.items.isEmpty
            ? TongdonArtworkScope.featuredBackdrop(context)
            : TongdonArtworkScope.backdropFor(context, section.items.first));
    return ClipRRect(
      borderRadius: BorderRadius.circular(TongdonDesignTokens.radiusSharp),
      child: Container(
        constraints: const BoxConstraints(minHeight: 248),
        decoration: BoxDecoration(
          color: TongdonDesignTokens.ink,
          border: Border.all(color: TongdonDesignTokens.line),
          image: artwork == null || artwork.isEmpty
              ? null
              : DecorationImage(
                  image: CachedMediaImageProvider(artwork),
                  fit: BoxFit.cover,
                  onError: (_, __) {},
                  colorFilter: ColorFilter.mode(
                    const Color(0x570C0C0C),
                    BlendMode.darken,
                  ),
                ),
        ),
        child: Padding(
          padding: const EdgeInsets.all(TongdonDesignTokens.space4),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.end,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(headline, style: Theme.of(context).textTheme.headlineSmall),
              if (section.subheadline case final String subheadline
                  when subheadline.isNotEmpty) ...[
                const SizedBox(height: TongdonDesignTokens.space2),
                Text(subheadline,
                    style: Theme.of(context).textTheme.bodyMedium),
              ],
              if (section.ctaLabel case final String label
                  when label.isNotEmpty) ...[
                const SizedBox(height: TongdonDesignTokens.space3),
                _ExperienceCta(
                  section: section,
                  onSelected: onCtaSelected,
                  label: label,
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildSimpleBanner(BuildContext context) => Container(
        width: double.infinity,
        padding: const EdgeInsets.all(TongdonDesignTokens.space4),
        decoration: BoxDecoration(
          color: TongdonDesignTokens.accentTint,
          border: Border.all(color: TongdonDesignTokens.accent),
          borderRadius: BorderRadius.circular(TongdonDesignTokens.radiusSharp),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (section.headline case final String headline
                when headline.isNotEmpty)
              Text(headline, style: Theme.of(context).textTheme.titleLarge),
            if (section.subheadline case final String subheadline
                when subheadline.isNotEmpty) ...[
              const SizedBox(height: TongdonDesignTokens.space2),
              Text(subheadline, style: Theme.of(context).textTheme.bodyMedium),
            ],
            if (section.ctaLabel case final String label
                when label.isNotEmpty) ...[
              const SizedBox(height: TongdonDesignTokens.space2),
              _ExperienceCta(
                  section: section, onSelected: onCtaSelected, label: label),
            ],
          ],
        ),
      );

  Widget _buildTitleRail(
    BuildContext context, {
    bool landscape = false,
    bool poster = false,
    bool ranked = false,
    bool continuing = false,
  }) {
    final items = _visibleItems;
    if (items.isEmpty) return const Text('No titles available.');
    final textScale = MediaQuery.textScalerOf(context).scale(1);
    final tileHeight =
        (poster || continuing ? 250.0 : 210.0) * textScale.clamp(1, 1.6);
    final tileWidth = landscape
        ? 232.0
        : poster
            ? 132.0
            : ranked
                ? 172.0
                : 156.0;
    final onOpen =
        continuing ? onContinueWatching ?? onTitleSelected : onTitleSelected;

    return SizedBox(
      height: tileHeight,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        itemCount: items.length,
        separatorBuilder: (context, index) =>
            const SizedBox(width: TongdonDesignTokens.space2),
        itemBuilder: (context, index) => _ExperienceTitleCard(
          item: items[index],
          width: tileWidth,
          landscape: landscape,
          poster: poster,
          rank: ranked && section.showRankNumbers != false ? index + 1 : null,
          actionLabel:
              continuing ? 'Continue watching ${items[index].title}' : null,
          onTap: onOpen == null ? null : () => onOpen(items[index]),
        ),
      ),
    );
  }

  Widget _buildGrid(BuildContext context) {
    final items = _visibleItems;
    if (items.isEmpty) return const Text('No titles available.');
    return LayoutBuilder(
      builder: (context, constraints) {
        final columns = constraints.maxWidth >= 560 ? 3 : 2;
        final gap = TongdonDesignTokens.space2;
        final width = (constraints.maxWidth - (gap * (columns - 1))) / columns;
        return Wrap(
          spacing: gap,
          runSpacing: gap,
          children: [
            for (final item in items)
              _ExperienceTitleCard(
                item: item,
                width: width,
                onTap: onTitleSelected == null
                    ? null
                    : () => onTitleSelected!(item),
              ),
          ],
        );
      },
    );
  }

  Widget _buildGenres() {
    final tags = section.genres.isNotEmpty ? section.genres : section.tags;
    if (tags.isEmpty) return const Text('No genres available.');
    return Wrap(
      spacing: TongdonDesignTokens.space2,
      runSpacing: TongdonDesignTokens.space2,
      children: [
        for (final tag in tags)
          Semantics(
            button: onGenreSelected != null,
            label: 'Browse $tag',
            child: ActionChip(
              label: Text(tag),
              onPressed:
                  onGenreSelected == null ? null : () => onGenreSelected!(tag),
              backgroundColor: TongdonDesignTokens.box,
              side: const BorderSide(color: TongdonDesignTokens.line),
              shape: const RoundedRectangleBorder(),
            ),
          ),
      ],
    );
  }

  Widget _buildPersons(BuildContext context) {
    if (section.persons.isEmpty) return const Text('No people available.');
    final textScale = MediaQuery.textScalerOf(context).scale(1);
    return SizedBox(
      height: 136 * textScale,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        itemCount: section.persons.length,
        separatorBuilder: (context, index) =>
            const SizedBox(width: TongdonDesignTokens.space3),
        itemBuilder: (context, index) {
          final person = section.persons[index];
          final label = person.role == null
              ? person.name
              : '${person.name}, ${person.role}';
          return Semantics(
            button: onPersonSelected != null,
            label: label,
            child: InkWell(
              onTap: onPersonSelected == null
                  ? null
                  : () => onPersonSelected!(person),
              child: SizedBox(
                width: 92,
                child: Column(
                  children: [
                    CircleAvatar(
                      radius: 32,
                      backgroundColor: TongdonDesignTokens.box,
                      foregroundImage:
                          person.avatarUrl == null || person.avatarUrl!.isEmpty
                              ? null
                              : CachedMediaImageProvider(person.avatarUrl!),
                      child: Text(_initials(person.name)),
                    ),
                    const SizedBox(height: TongdonDesignTokens.space1),
                    Text(person.name, textAlign: TextAlign.center, maxLines: 2),
                    if (person.role != null)
                      Text(person.role!,
                          textAlign: TextAlign.center, maxLines: 1),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildSeason() {
    final items = _visibleItems;
    if (items.isEmpty) return const Text('No episodes available.');
    return Column(
      children: [
        for (final item in items)
          Semantics(
            button: onTitleSelected != null,
            label: 'Open episode ${item.title}',
            child: ListTile(
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.play_circle_outline),
              title: Text(item.title),
              subtitle: Text('${item.type} · ${item.maturityRating}'),
              onTap:
                  onTitleSelected == null ? null : () => onTitleSelected!(item),
            ),
          ),
      ],
    );
  }

  Widget _buildUnsupported() => Semantics(
        liveRegion: true,
        child: Container(
          width: double.infinity,
          padding: const EdgeInsets.all(TongdonDesignTokens.space3),
          decoration: BoxDecoration(
            color: TongdonDesignTokens.surfaceDarkSubtle,
            border: Border.all(color: TongdonDesignTokens.line),
          ),
          child: const Text('Section unavailable'),
        ),
      );

  List<TitleSummaryDto> get _visibleItems {
    final maxItems = section.maxItems;
    return maxItems == null
        ? section.items
        : section.items.take(maxItems).toList();
  }
}

class _ExperienceCta extends StatelessWidget {
  const _ExperienceCta({
    required this.section,
    required this.onSelected,
    required this.label,
  });

  final ExperienceSectionDto section;
  final ValueChanged<String>? onSelected;
  final String label;

  @override
  Widget build(BuildContext context) => Semantics(
        button: onSelected != null,
        label: label,
        child: TextButton(
          key: Key('experience-cta-${section.id}'),
          onPressed: onSelected == null
              ? null
              : () => onSelected!(section.ctaHref ?? ''),
          child: Text(label),
        ),
      );
}

class _ExperienceTitleCard extends StatelessWidget {
  const _ExperienceTitleCard({
    required this.item,
    this.width = 156,
    this.landscape = false,
    this.poster = false,
    this.rank,
    this.actionLabel,
    this.onTap,
  });

  final TitleSummaryDto item;
  final double width;
  final bool landscape;
  final bool poster;
  final int? rank;
  final String? actionLabel;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final textScale =
        MediaQuery.textScalerOf(context).scale(1).clamp(1.0, 2.0).toDouble();
    final cardHeight = 228 + ((textScale - 1) * 56);
    final card = Material(
      color: TongdonDesignTokens.ink,
      shape: RoundedRectangleBorder(
        side: const BorderSide(color: TongdonDesignTokens.line),
        borderRadius: BorderRadius.circular(TongdonDesignTokens.radiusCards),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        key: Key('experience-title-${item.id}'),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(TongdonDesignTokens.space2),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: double.infinity,
                height: landscape
                    ? 88
                    : poster
                        ? 112
                        : 96,
                decoration: BoxDecoration(
                  color: TongdonDesignTokens.surfaceDarkBadge,
                  border: Border.all(color: TongdonDesignTokens.line),
                ),
                child: Icon(
                  landscape
                      ? Icons.movie_outlined
                      : Icons.local_movies_outlined,
                  color: TongdonDesignTokens.mutedAa,
                  size: poster ? 24 : 30,
                ),
              ),
              const SizedBox(height: TongdonDesignTokens.space1),
              Text(
                item.title,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: Theme.of(context).textTheme.titleSmall,
              ),
              Text(
                '${item.type} · ${item.maturityRating}',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: Theme.of(context).textTheme.bodySmall?.copyWith(
                      color: TongdonDesignTokens.mutedAa,
                    ),
              ),
              if (actionLabel != null)
                Text(actionLabel!,
                    style: Theme.of(context).textTheme.labelSmall),
            ],
          ),
        ),
      ),
    );
    final rankedCard = rank == null
        ? card
        : Stack(
            alignment: Alignment.bottomLeft,
            children: [
              card,
              IgnorePointer(
                child: Padding(
                  padding:
                      const EdgeInsets.only(left: TongdonDesignTokens.space1),
                  child: Text(
                    '$rank',
                    style: Theme.of(context).textTheme.displayLarge?.copyWith(
                      color: TongdonDesignTokens.headline,
                      fontWeight: FontWeight.w900,
                      shadows: const [
                        Shadow(color: Colors.black, blurRadius: 4)
                      ],
                    ),
                  ),
                ),
              ),
            ],
          );

    return Semantics(
      button: onTap != null,
      label: actionLabel ?? 'Open ${item.title}',
      excludeSemantics: true,
      child: SizedBox(width: width, height: cardHeight, child: rankedCard),
    );
  }
}

class _ExperienceTitleTabs extends StatefulWidget {
  const _ExperienceTitleTabs({required this.section, this.onTitleSelected});

  final ExperienceSectionDto section;
  final ValueChanged<TitleSummaryDto>? onTitleSelected;

  @override
  State<_ExperienceTitleTabs> createState() => _ExperienceTitleTabsState();
}

class _ExperienceTitleTabsState extends State<_ExperienceTitleTabs> {
  int _selectedIndex = 0;

  @override
  Widget build(BuildContext context) {
    final items = widget.section.maxItems == null
        ? widget.section.items
        : widget.section.items.take(widget.section.maxItems!).toList();
    if (items.isEmpty) return const Text('No episodes available.');
    final selectedIndex = _selectedIndex.clamp(0, items.length - 1);
    final selected = items[selectedIndex];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              for (var index = 0; index < items.length; index++) ...[
                if (index > 0)
                  const SizedBox(width: TongdonDesignTokens.space2),
                Semantics(
                  button: true,
                  selected: selectedIndex == index,
                  label: 'Episode ${index + 1}: ${items[index].title}',
                  child: ChoiceChip(
                    label: Text(items[index].title),
                    selected: selectedIndex == index,
                    onSelected: (value) {
                      if (value) setState(() => _selectedIndex = index);
                    },
                  ),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: TongdonDesignTokens.space2),
        _ExperienceTitleCard(
          item: selected,
          width: double.infinity,
          landscape: true,
          onTap: widget.onTitleSelected == null
              ? null
              : () => widget.onTitleSelected!(selected),
        ),
      ],
    );
  }
}

String _initials(String name) {
  final parts = name
      .trim()
      .split(RegExp(r'\s+'))
      .where((part) => part.isNotEmpty)
      .toList();
  if (parts.isEmpty) return '?';
  return parts
      .take(2)
      .map((part) => part.characters.first.toUpperCase())
      .join();
}
