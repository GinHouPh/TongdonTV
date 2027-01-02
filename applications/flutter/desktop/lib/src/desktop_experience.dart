import 'dart:ui' show Color;

import 'package:tongdon_client_core/tongdon_client_core.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

export 'package:tongdon_client_core/tongdon_client_core.dart'
    show DramaRegion, TongdonNavEntry, TongdonPageKind, TongdonPageTarget;

/// Backward-compatible Desktop aliases and forwarding helpers over
/// [tongdon_client_core].
typedef DesktopNavEntry = TongdonNavEntry;
typedef DesktopPageKind = TongdonPageKind;
typedef DesktopPageTarget = TongdonPageTarget;

const List<String> desktopGenres = tongdonGenres;
const List<DramaRegion> desktopDramaRegions = tongdonDramaRegions;
const List<String> desktopLiveTvCategories = tongdonLiveTvCategories;

DesktopPageKind desktopPageKindFor(String pageSlug) =>
    tongdonPageKindFor(pageSlug);

String desktopPageDisplayName(DesktopPageTarget target) =>
    tongdonPageDisplayName(target);

DramaRegion? desktopDramaRegionByCode(String? code) =>
    tongdonDramaRegionByCode(code);

DramaRegion? desktopDramaRegionForLabel(String label) =>
    tongdonDramaRegionForLabel(label);

List<DesktopNavEntry> defaultDesktopNavigation() => defaultClientNavigation();

List<DesktopNavEntry> buildDesktopNavigation(
  ExperienceNavigationDto? navigation, {
  List<DesktopNavEntry>? fallback,
}) {
  return buildClientNavigation(
    navigation,
    platform: 'desktop',
    fallback: fallback,
  );
}

bool desktopPageIsLinked(ExperienceBootstrapDto? bootstrap) =>
    clientPageIsLinked(bootstrap);

bool desktopLogoShowsText(ExperienceHeaderConfigDto? header) =>
    clientLogoShowsText(header);

List<ExperienceHeaderActionDto> desktopHeaderActions(
  ExperienceHeaderConfigDto? header,
) =>
    clientHeaderActions(header);

Color desktopAccentColor(ExperienceAppearanceDto? appearance) =>
    clientAccentColor(appearance);

List<ExperienceSectionDto> desktopSectionsFromRails(
  List<CollectionRailDto> rails,
) =>
    clientSectionsFromRails(rails);

List<ExperienceSectionDto> buildDesktopFallbackSections({
  required DesktopPageTarget target,
  required List<TitleSummaryDto> catalog,
  List<ContinueWatchingItemDto> continueWatching = const [],
  String? selectedGenre,
}) {
  return buildClientFallbackSections(
    target: target,
    catalog: catalog,
    continueWatching: continueWatching,
    selectedGenre: selectedGenre,
    platformLabel: 'desktop',
  );
}
