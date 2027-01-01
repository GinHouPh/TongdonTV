class ApiException implements Exception {
  const ApiException({
    required this.statusCode,
    required this.code,
    required this.message,
    this.correlationId,
  });

  final int statusCode;
  final String code;
  final String message;
  final String? correlationId;

  @override
  String toString() => 'ApiException($statusCode, $code): $message';
}

class UserDto {
  const UserDto({required this.id, required this.email, required this.status});

  final String id;
  final String email;
  final String status;

  factory UserDto.fromJson(Map<String, dynamic> json) => UserDto(
        id: json['id'] as String,
        email: json['email'] as String,
        status: json['status'] as String,
      );
}

class AuthTokensDto {
  const AuthTokensDto({
    required this.accessToken,
    required this.refreshToken,
    required this.expiresIn,
  });

  final String accessToken;
  final String refreshToken;
  final int expiresIn;

  factory AuthTokensDto.fromJson(Map<String, dynamic> json) => AuthTokensDto(
        accessToken: json['accessToken'] as String,
        refreshToken: json['refreshToken'] as String,
        expiresIn: (json['expiresIn'] as num).toInt(),
      );
}

class LoginResponseDto {
  const LoginResponseDto({
    required this.mfaRequired,
    this.user,
    this.mfaChallengeToken,
    this.tokens,
  });

  final bool mfaRequired;
  final UserDto? user;
  final String? mfaChallengeToken;
  final AuthTokensDto? tokens;

  factory LoginResponseDto.fromJson(Map<String, dynamic> json) => LoginResponseDto(
        mfaRequired: json['mfaRequired'] as bool,
        user: json['user'] is Map<String, dynamic>
            ? UserDto.fromJson(json['user'] as Map<String, dynamic>)
            : null,
        mfaChallengeToken: json['mfaChallengeToken'] as String?,
        tokens: json['tokens'] is Map<String, dynamic>
            ? AuthTokensDto.fromJson(json['tokens'] as Map<String, dynamic>)
            : null,
      );
}

class AuthTokensResponseDto {
  const AuthTokensResponseDto({required this.user, required this.tokens});

  final UserDto user;
  final AuthTokensDto tokens;

  factory AuthTokensResponseDto.fromJson(Map<String, dynamic> json) => AuthTokensResponseDto(
        user: UserDto.fromJson(json['user'] as Map<String, dynamic>),
        tokens: AuthTokensDto.fromJson(json['tokens'] as Map<String, dynamic>),
      );
}

class ProfileDto {
  const ProfileDto({
    required this.id,
    required this.displayName,
    required this.maturityRating,
    required this.isKids,
    required this.preferredLocale,
  });

  final String id;
  final String displayName;
  final String maturityRating;
  final bool isKids;
  final String preferredLocale;

  factory ProfileDto.fromJson(Map<String, dynamic> json) => ProfileDto(
        id: json['id'] as String,
        displayName: json['displayName'] as String,
        maturityRating: json['maturityRating'] as String,
        isKids: json['isKids'] as bool,
        preferredLocale: json['preferredLocale'] as String,
      );
}

class DeviceRegistrationDto {
  const DeviceRegistrationDto({
    required this.fingerprint,
    required this.platform,
    this.displayName,
  });

  final String fingerprint;
  final String platform;
  final String? displayName;

  Map<String, dynamic> toJson() => {
        'fingerprint': fingerprint,
        'platform': platform,
        if (displayName != null) 'displayName': displayName,
      };
}

class DeviceDto {
  const DeviceDto({
    required this.id,
    required this.fingerprint,
    required this.platform,
    required this.lastSeenAt,
    this.displayName,
  });

  final String id;
  final String fingerprint;
  final String platform;
  final String? displayName;
  final String lastSeenAt;

  factory DeviceDto.fromJson(Map<String, dynamic> json) => DeviceDto(
        id: json['id'] as String,
        fingerprint: json['fingerprint'] as String,
        platform: json['platform'] as String,
        displayName: json['displayName'] as String?,
        lastSeenAt: json['lastSeenAt'] as String,
      );
}

class TitleSummaryDto {
  const TitleSummaryDto({
    required this.id,
    required this.slug,
    required this.type,
    required this.title,
    required this.maturityRating,
    this.synopsis,
    this.parentTitleId,
    this.seasonNumber,
    this.episodeNumber,
  });

  final String id;
  final String slug;
  final String type;
  final String title;
  final String maturityRating;
  final String? synopsis;
  final String? parentTitleId;
  final int? seasonNumber;
  final int? episodeNumber;

  factory TitleSummaryDto.fromJson(Map<String, dynamic> json) => TitleSummaryDto(
        id: json['id'] as String,
        slug: json['slug'] as String,
        type: json['type'] as String,
        title: json['title'] as String,
        maturityRating: json['maturityRating'] as String,
        synopsis: json['synopsis'] as String?,
        parentTitleId: json['parentTitleId'] as String?,
        seasonNumber: (json['seasonNumber'] as num?)?.toInt(),
        episodeNumber: (json['episodeNumber'] as num?)?.toInt(),
      );
}

class TitleDetailDto extends TitleSummaryDto {
  const TitleDetailDto({
    required super.id,
    required super.slug,
    required super.type,
    required super.title,
    required super.maturityRating,
    super.synopsis,
    this.editorialStatus,
    this.territoryAvailable,
  });

  final String? editorialStatus;
  final bool? territoryAvailable;

  factory TitleDetailDto.fromJson(Map<String, dynamic> json) => TitleDetailDto(
        id: json['id'] as String,
        slug: json['slug'] as String,
        type: json['type'] as String,
        title: json['title'] as String,
        maturityRating: json['maturityRating'] as String,
        synopsis: json['synopsis'] as String?,
        editorialStatus: json['editorialStatus'] as String?,
        territoryAvailable: json['territoryAvailable'] as bool?,
      );
}

class CollectionRailDto {
  const CollectionRailDto({required this.id, required this.title, required this.items});

  final String id;
  final String title;
  final List<TitleSummaryDto> items;

  factory CollectionRailDto.fromJson(Map<String, dynamic> json) => CollectionRailDto(
        id: json['id'] as String,
        title: json['title'] as String,
        items: (json['items'] as List<dynamic>)
            .map((e) => TitleSummaryDto.fromJson(e as Map<String, dynamic>))
            .toList(),
      );
}

class HomeExperienceDto {
  const HomeExperienceDto({required this.rails, this.hero});

  final Map<String, dynamic>? hero;
  final List<CollectionRailDto> rails;

  factory HomeExperienceDto.fromJson(Map<String, dynamic> json) => HomeExperienceDto(
        hero: json['hero'] as Map<String, dynamic>?,
        rails: (json['rails'] as List<dynamic>)
            .map((e) => CollectionRailDto.fromJson(e as Map<String, dynamic>))
            .toList(),
      );
}

class ExperienceBootstrapDto {
  const ExperienceBootstrapDto({
    required this.platform,
    required this.pageSlug,
    required this.page,
    required this.navigation,
    required this.appearance,
  });

  final String platform;
  final String pageSlug;
  final ExperiencePageDto page;
  final ExperienceNavigationDto navigation;
  final ExperienceAppearanceDto appearance;

  factory ExperienceBootstrapDto.fromJson(Map<String, dynamic> json) =>
      ExperienceBootstrapDto(
        platform: json['platform'] as String,
        pageSlug: json['pageSlug'] as String,
        page: ExperiencePageDto.fromJson(json['page'] as Map<String, dynamic>),
        navigation: ExperienceNavigationDto.fromJson(
          json['navigation'] as Map<String, dynamic>,
        ),
        appearance: ExperienceAppearanceDto.fromJson(
          json['appearance'] as Map<String, dynamic>,
        ),
      );
}

class ExperiencePageDto {
  const ExperiencePageDto({
    required this.hero,
    required this.rails,
    this.id,
    this.pageSlug,
    this.platform,
    this.status,
    this.version,
    this.publishedAt,
    this.pageMeta,
    this.sections = const [],
  });

  final String? id;
  final String? pageSlug;
  final String? platform;
  final String? status;
  final int? version;
  final String? publishedAt;
  final ExperiencePageMetaDto? pageMeta;
  final Map<String, dynamic>? hero;
  final List<ExperienceSectionDto> sections;
  final List<CollectionRailDto> rails;

  factory ExperiencePageDto.fromJson(Map<String, dynamic> json) =>
      ExperiencePageDto(
        id: json['id'] as String?,
        pageSlug: json['pageSlug'] as String?,
        platform: json['platform'] as String?,
        status: json['status'] as String?,
        version: (json['version'] as num?)?.toInt(),
        publishedAt: json['publishedAt'] as String?,
        pageMeta: json['pageMeta'] is Map<String, dynamic>
            ? ExperiencePageMetaDto.fromJson(
                json['pageMeta'] as Map<String, dynamic>)
            : null,
        hero: json['hero'] as Map<String, dynamic>?,
        sections: (json['sections'] as List<dynamic>? ?? [])
            .map((item) =>
                ExperienceSectionDto.fromJson(item as Map<String, dynamic>))
            .toList(),
        rails: (json['rails'] as List<dynamic>)
            .map((item) =>
                CollectionRailDto.fromJson(item as Map<String, dynamic>))
            .toList(),
      );
}

class ExperiencePageMetaDto {
  const ExperiencePageMetaDto({
    this.pageName,
    this.description,
    this.thumbnailUrl,
    this.seoTitle,
  });

  final String? pageName;
  final String? description;
  final String? thumbnailUrl;
  final String? seoTitle;

  factory ExperiencePageMetaDto.fromJson(Map<String, dynamic> json) =>
      ExperiencePageMetaDto(
        pageName: json['pageName'] as String?,
        description: json['description'] as String?,
        thumbnailUrl: json['thumbnailUrl'] as String?,
        seoTitle: json['seoTitle'] as String?,
      );
}

class ExperienceSectionDto {
  const ExperienceSectionDto({
    required this.id,
    required this.type,
    required this.title,
    required this.items,
    this.layoutVariant,
    this.cardStyle,
    this.collectionId,
    this.titleIds = const [],
    this.parentTitleId,
    this.genres = const [],
    this.tags = const [],
    this.persons = const [],
    this.showRankNumbers,
    this.autoForSignedIn,
    this.showViewAll,
    this.viewAllLabel,
    this.viewAllHref,
    this.maxItems,
    this.displayMode,
    this.headline,
    this.subheadline,
    this.ctaLabel,
    this.ctaHref,
    this.artworkUrl,
  });

  final String id;

  /// Kept as a string so clients can safely skip future server-authored widgets.
  final String type;
  final String title;
  final String? layoutVariant;
  final String? cardStyle;
  final String? collectionId;
  final List<String> titleIds;
  final String? parentTitleId;
  final List<String> genres;
  final List<String> tags;
  final List<ExperienceSectionPersonDto> persons;
  final bool? showRankNumbers;
  final bool? autoForSignedIn;
  final bool? showViewAll;
  final String? viewAllLabel;
  final String? viewAllHref;
  final int? maxItems;
  final String? displayMode;
  final String? headline;
  final String? subheadline;
  final String? ctaLabel;
  final String? ctaHref;
  final String? artworkUrl;
  final List<TitleSummaryDto> items;

  factory ExperienceSectionDto.fromJson(Map<String, dynamic> json) =>
      ExperienceSectionDto(
        id: json['id'] as String,
        type: json['type'] as String,
        title: json['title'] as String,
        layoutVariant: json['layoutVariant'] as String?,
        cardStyle: json['cardStyle'] as String?,
        collectionId: json['collectionId'] as String?,
        titleIds: (json['titleIds'] as List<dynamic>? ?? []).cast<String>(),
        parentTitleId: json['parentTitleId'] as String?,
        genres: (json['genres'] as List<dynamic>? ?? []).cast<String>(),
        tags: (json['tags'] as List<dynamic>? ?? []).cast<String>(),
        persons: (json['persons'] as List<dynamic>? ?? [])
            .map((item) => ExperienceSectionPersonDto.fromJson(
                item as Map<String, dynamic>))
            .toList(),
        showRankNumbers: json['showRankNumbers'] as bool?,
        autoForSignedIn: json['autoForSignedIn'] as bool?,
        showViewAll: json['showViewAll'] as bool?,
        viewAllLabel: json['viewAllLabel'] as String?,
        viewAllHref: json['viewAllHref'] as String?,
        maxItems: (json['maxItems'] as num?)?.toInt(),
        displayMode: json['displayMode'] as String?,
        headline: json['headline'] as String?,
        subheadline: json['subheadline'] as String?,
        ctaLabel: json['ctaLabel'] as String?,
        ctaHref: json['ctaHref'] as String?,
        artworkUrl: json['artworkUrl'] as String?,
        items: (json['items'] as List<dynamic>)
            .map((item) =>
                TitleSummaryDto.fromJson(item as Map<String, dynamic>))
            .toList(),
      );
}

class ExperienceSectionPersonDto {
  const ExperienceSectionPersonDto(
      {required this.name, this.role, this.avatarUrl});

  final String name;
  final String? role;
  final String? avatarUrl;

  factory ExperienceSectionPersonDto.fromJson(Map<String, dynamic> json) =>
      ExperienceSectionPersonDto(
        name: json['name'] as String,
        role: json['role'] as String?,
        avatarUrl: json['avatarUrl'] as String?,
      );
}

class ExperienceNavigationDto {
  const ExperienceNavigationDto({
    required this.platform,
    required this.status,
    required this.version,
    required this.items,
    this.id,
    this.publishedAt,
    this.header,
  });

  final String? id;
  final String platform;
  final String status;
  final int version;
  final String? publishedAt;

  /// Root navigation entries; nested entries are available through each item's children.
  final List<ExperienceNavItemDto> items;
  final ExperienceHeaderConfigDto? header;

  factory ExperienceNavigationDto.fromJson(Map<String, dynamic> json) {
    final rawItems = (json['items'] as List<dynamic>)
        .map((item) => item as Map<String, dynamic>)
        .toList();
    final ids = rawItems.map((item) => item['id'] as String).toSet();
    final built = <String>{};

    ExperienceNavItemDto? build(Map<String, dynamic> item) {
      final id = item['id'] as String;
      if (!built.add(id)) return null;
      final children = rawItems
          .where((candidate) => candidate['parentId'] == id)
          .map(build)
          .whereType<ExperienceNavItemDto>()
          .toList();
      return ExperienceNavItemDto.fromJson(item, children: children);
    }

    final roots = rawItems
        .where((item) =>
            item['parentId'] == null ||
            !ids.contains(item['parentId'] as String?))
        .map(build)
        .whereType<ExperienceNavItemDto>()
        .toList();
    // Keep malformed/disconnected cycles visible instead of silently dropping authored items.
    for (final item in rawItems) {
      if (!built.contains(item['id'] as String)) {
        final node = build(item);
        if (node != null) roots.add(node);
      }
    }

    return ExperienceNavigationDto(
      id: json['id'] as String?,
      platform: json['platform'] as String,
      status: json['status'] as String,
      version: (json['version'] as num).toInt(),
      publishedAt: json['publishedAt'] as String?,
      items: roots,
      header: json['header'] is Map<String, dynamic>
          ? ExperienceHeaderConfigDto.fromJson(
              json['header'] as Map<String, dynamic>)
          : null,
    );
  }
}

class ExperienceNavItemDto {
  const ExperienceNavItemDto({
    required this.id,
    required this.label,
    required this.targetPageSlug,
    required this.sortOrder,
    required this.isActive,
    required this.platforms,
    required this.children,
    this.parentId,
    this.icon,
  });

  final String id;
  final String? parentId;
  final String label;
  final String targetPageSlug;
  final String? icon;
  final int sortOrder;
  final bool isActive;
  final List<String> platforms;
  final List<ExperienceNavItemDto> children;

  factory ExperienceNavItemDto.fromJson(
    Map<String, dynamic> json, {
    List<ExperienceNavItemDto> children = const [],
  }) =>
      ExperienceNavItemDto(
        id: json['id'] as String,
        parentId: json['parentId'] as String?,
        label: json['label'] as String,
        targetPageSlug: json['targetPageSlug'] as String,
        icon: json['icon'] as String?,
        sortOrder: (json['sortOrder'] as num).toInt(),
        isActive: json['isActive'] as bool,
        platforms: (json['platforms'] as List<dynamic>).cast<String>(),
        children: children,
      );
}

class ExperienceHeaderConfigDto {
  const ExperienceHeaderConfigDto({
    required this.logoShape,
    required this.logoText,
    required this.styleVariant,
    required this.actions,
    this.logoUrl,
    this.logoAlt,
    this.logoHref,
    this.alignment,
    this.heightPx,
  });

  final String logoShape;
  final String? logoUrl;
  final String logoText;
  final String? logoAlt;
  final String? logoHref;
  final String styleVariant;
  final String? alignment;
  final int? heightPx;
  final List<ExperienceHeaderActionDto> actions;

  factory ExperienceHeaderConfigDto.fromJson(Map<String, dynamic> json) =>
      ExperienceHeaderConfigDto(
        logoShape: json['logoShape'] as String,
        logoUrl: json['logoUrl'] as String?,
        logoText: json['logoText'] as String,
        logoAlt: json['logoAlt'] as String?,
        logoHref: json['logoHref'] as String?,
        styleVariant: json['styleVariant'] as String,
        alignment: json['alignment'] as String?,
        heightPx: (json['heightPx'] as num?)?.toInt(),
        actions: (json['actions'] as List<dynamic>)
            .map((item) => ExperienceHeaderActionDto.fromJson(
                item as Map<String, dynamic>))
            .toList(),
      );
}

class ExperienceHeaderActionDto {
  const ExperienceHeaderActionDto({
    required this.id,
    required this.kind,
    required this.label,
    required this.enabled,
    this.href,
    this.sortOrder,
  });

  final String id;
  final String kind;
  final String label;
  final bool enabled;
  final String? href;
  final int? sortOrder;

  factory ExperienceHeaderActionDto.fromJson(Map<String, dynamic> json) =>
      ExperienceHeaderActionDto(
        id: json['id'] as String,
        kind: json['kind'] as String,
        label: json['label'] as String,
        enabled: json['enabled'] as bool,
        href: json['href'] as String?,
        sortOrder: (json['sortOrder'] as num?)?.toInt(),
      );
}

class ExperienceAppearanceDto {
  const ExperienceAppearanceDto({
    required this.platform,
    required this.status,
    required this.version,
    required this.theme,
    required this.popups,
    this.id,
    this.publishedAt,
    this.footer,
  });

  final String? id;
  final String platform;
  final String status;
  final int version;
  final String? publishedAt;
  final ExperienceThemePresetDto theme;
  final List<ExperiencePopupDto> popups;
  final ExperienceFooterConfigDto? footer;

  factory ExperienceAppearanceDto.fromJson(Map<String, dynamic> json) =>
      ExperienceAppearanceDto(
        id: json['id'] as String?,
        platform: json['platform'] as String,
        status: json['status'] as String,
        version: (json['version'] as num).toInt(),
        publishedAt: json['publishedAt'] as String?,
        theme: ExperienceThemePresetDto.fromJson(
            json['theme'] as Map<String, dynamic>),
        popups: (json['popups'] as List<dynamic>)
            .map((item) =>
                ExperiencePopupDto.fromJson(item as Map<String, dynamic>))
            .toList(),
        footer: json['footer'] is Map<String, dynamic>
            ? ExperienceFooterConfigDto.fromJson(
                json['footer'] as Map<String, dynamic>)
            : null,
      );
}

class ExperienceThemePresetDto {
  const ExperienceThemePresetDto({
    required this.presetName,
    required this.accentColor,
    required this.surfaceMode,
    required this.bannerText,
    this.bannerHref,
  });

  final String presetName;
  final String accentColor;
  final String surfaceMode;
  final String bannerText;
  final String? bannerHref;

  factory ExperienceThemePresetDto.fromJson(Map<String, dynamic> json) =>
      ExperienceThemePresetDto(
        presetName: json['presetName'] as String,
        accentColor: json['accentColor'] as String,
        surfaceMode: json['surfaceMode'] as String,
        bannerText: json['bannerText'] as String,
        bannerHref: json['bannerHref'] as String?,
      );
}

class ExperiencePopupDto {
  const ExperiencePopupDto({
    required this.id,
    required this.title,
    required this.message,
    required this.ctaLabel,
    required this.ctaHref,
    required this.isActive,
    this.validFrom,
    this.validUntil,
  });

  final String id;
  final String title;
  final String message;
  final String ctaLabel;
  final String ctaHref;
  final bool isActive;
  final String? validFrom;
  final String? validUntil;

  factory ExperiencePopupDto.fromJson(Map<String, dynamic> json) =>
      ExperiencePopupDto(
        id: json['id'] as String,
        title: json['title'] as String,
        message: json['message'] as String,
        ctaLabel: json['ctaLabel'] as String,
        ctaHref: json['ctaHref'] as String,
        isActive: json['isActive'] as bool,
        validFrom: json['validFrom'] as String?,
        validUntil: json['validUntil'] as String?,
      );
}

class ExperienceFooterConfigDto {
  const ExperienceFooterConfigDto({
    required this.companyName,
    required this.companyDescription,
    required this.copyrightText,
    required this.columns,
    this.socialLinks = const [],
  });

  final String companyName;
  final String companyDescription;
  final String copyrightText;
  final List<ExperienceFooterColumnDto> columns;
  final List<ExperienceFooterLinkDto> socialLinks;

  factory ExperienceFooterConfigDto.fromJson(Map<String, dynamic> json) =>
      ExperienceFooterConfigDto(
        companyName: json['companyName'] as String,
        companyDescription: json['companyDescription'] as String,
        copyrightText: json['copyrightText'] as String,
        columns: (json['columns'] as List<dynamic>)
            .map((item) => ExperienceFooterColumnDto.fromJson(
                item as Map<String, dynamic>))
            .toList(),
        socialLinks: (json['socialLinks'] as List<dynamic>? ?? [])
            .map((item) =>
                ExperienceFooterLinkDto.fromJson(item as Map<String, dynamic>))
            .toList(),
      );
}

class ExperienceFooterColumnDto {
  const ExperienceFooterColumnDto(
      {required this.id, required this.title, required this.links});

  final String id;
  final String title;
  final List<ExperienceFooterLinkDto> links;

  factory ExperienceFooterColumnDto.fromJson(Map<String, dynamic> json) =>
      ExperienceFooterColumnDto(
        id: json['id'] as String,
        title: json['title'] as String,
        links: (json['links'] as List<dynamic>)
            .map((item) =>
                ExperienceFooterLinkDto.fromJson(item as Map<String, dynamic>))
            .toList(),
      );
}

class ExperienceFooterLinkDto {
  const ExperienceFooterLinkDto(
      {required this.id, required this.label, required this.href});

  final String id;
  final String label;
  final String href;

  factory ExperienceFooterLinkDto.fromJson(Map<String, dynamic> json) =>
      ExperienceFooterLinkDto(
        id: json['id'] as String,
        label: json['label'] as String,
        href: json['href'] as String,
      );
}

class ContinueWatchingItemDto {
  const ContinueWatchingItemDto({
    required this.title,
    required this.positionSeconds,
    required this.durationSeconds,
  });

  final TitleSummaryDto title;
  final int positionSeconds;
  final int durationSeconds;

  factory ContinueWatchingItemDto.fromJson(Map<String, dynamic> json) => ContinueWatchingItemDto(
        title: TitleSummaryDto.fromJson(json['title'] as Map<String, dynamic>),
        positionSeconds: (json['positionSeconds'] as num).toInt(),
        durationSeconds: (json['durationSeconds'] as num).toInt(),
      );
}

class SubtitleTrackDto {
  const SubtitleTrackDto({
    required this.language,
    required this.label,
    required this.url,
  });

  final String language;
  final String label;
  final String url;

  factory SubtitleTrackDto.fromJson(Map<String, dynamic> json) => SubtitleTrackDto(
        language: json['language'] as String,
        label: json['label'] as String,
        url: json['url'] as String,
      );
}

class PlaybackAuthorizationDto {
  const PlaybackAuthorizationDto({
    required this.sessionId,
    required this.protocol,
    required this.streamUrl,
    required this.expiresAt,
    required this.heartbeatIntervalSec,
    required this.captions,
  });

  final String sessionId;
  final String protocol;
  final String streamUrl;
  final String expiresAt;
  final int heartbeatIntervalSec;
  final List<SubtitleTrackDto> captions;

  factory PlaybackAuthorizationDto.fromJson(Map<String, dynamic> json) =>
      PlaybackAuthorizationDto(
        sessionId: json['sessionId'] as String,
        protocol: json['protocol'] as String,
        streamUrl: json['streamUrl'] as String,
        expiresAt: json['expiresAt'] as String,
        heartbeatIntervalSec: (json['heartbeatIntervalSec'] as num).toInt(),
        captions: (json['captions'] as List<dynamic>? ?? [])
            .map((e) => SubtitleTrackDto.fromJson(e as Map<String, dynamic>))
            .toList(),
      );
}

class PlanDto {
  const PlanDto({
    required this.id,
    required this.code,
    required this.name,
    required this.billingInterval,
    required this.priceMinor,
    required this.currency,
    required this.maxConcurrentStreams,
    required this.maxDevices,
  });

  final String id;
  final String code;
  final String name;
  final String billingInterval;
  final int priceMinor;
  final String currency;
  final int maxConcurrentStreams;
  final int maxDevices;

  factory PlanDto.fromJson(Map<String, dynamic> json) => PlanDto(
        id: json['id'] as String,
        code: json['code'] as String,
        name: json['name'] as String,
        billingInterval: json['billingInterval'] as String,
        priceMinor: (json['priceMinor'] as num).toInt(),
        currency: json['currency'] as String,
        maxConcurrentStreams: (json['maxConcurrentStreams'] as num).toInt(),
        maxDevices: (json['maxDevices'] as num).toInt(),
      );
}

class CheckoutResponseDto {
  const CheckoutResponseDto({
    required this.checkoutSessionId,
    required this.redirectUrl,
    required this.provider,
  });

  final String checkoutSessionId;
  final String redirectUrl;
  final String provider;

  factory CheckoutResponseDto.fromJson(Map<String, dynamic> json) => CheckoutResponseDto(
        checkoutSessionId: json['checkoutSessionId'] as String,
        redirectUrl: json['redirectUrl'] as String,
        provider: json['provider'] as String,
      );
}

class LiveTvProgrammeDto {
  const LiveTvProgrammeDto({
    required this.id,
    required this.title,
    required this.description,
    required this.start,
    required this.end,
    required this.isMovie,
    this.episode,
  });

  final String id;
  final String title;
  final String description;
  final String? episode;
  final String start;
  final String end;
  final bool isMovie;

  factory LiveTvProgrammeDto.fromJson(Map<String, dynamic> json) => LiveTvProgrammeDto(
        id: json['id'] as String,
        title: json['title'] as String,
        description: (json['description'] as String?) ?? '',
        episode: json['episode'] as String?,
        start: json['start'] as String,
        end: json['end'] as String,
        isMovie: (json['isMovie'] as bool?) ?? false,
      );
}

class LiveTvChannelDto {
  const LiveTvChannelDto({
    required this.id,
    required this.slug,
    required this.name,
    required this.category,
    required this.genres,
    required this.programmes,
    this.channelNumber,
    this.streamUrl,
    this.artworkUrl,
  });

  final String id;
  final String slug;
  final String name;
  final String? channelNumber;
  final String? streamUrl;
  final String category;
  final List<String> genres;
  final String? artworkUrl;
  final List<LiveTvProgrammeDto> programmes;

  factory LiveTvChannelDto.fromJson(Map<String, dynamic> json) => LiveTvChannelDto(
        id: json['id'] as String,
        slug: json['slug'] as String,
        name: json['name'] as String,
        channelNumber: json['channelNumber'] as String?,
        streamUrl: json['streamUrl'] as String?,
        category: (json['category'] as String?) ?? 'Live',
        genres: ((json['genres'] as List<dynamic>?) ?? const [])
            .map((e) => e as String)
            .toList(),
        artworkUrl: json['artworkUrl'] as String?,
        programmes: ((json['programmes'] as List<dynamic>?) ?? const [])
            .map((e) => LiveTvProgrammeDto.fromJson(e as Map<String, dynamic>))
            .toList(),
      );
}

class LiveTvScheduleDto {
  const LiveTvScheduleDto({
    required this.channels,
    required this.windowFrom,
    required this.windowTo,
  });

  final List<LiveTvChannelDto> channels;
  final String windowFrom;
  final String windowTo;

  factory LiveTvScheduleDto.fromJson(Map<String, dynamic> json) {
    final window = (json['window'] as Map<String, dynamic>?) ?? const {};
    return LiveTvScheduleDto(
      channels: ((json['data'] as List<dynamic>?) ?? const [])
          .map((e) => LiveTvChannelDto.fromJson(e as Map<String, dynamic>))
          .toList(),
      windowFrom: (window['from'] as String?) ?? '',
      windowTo: (window['to'] as String?) ?? '',
    );
  }
}

class EntitlementDto {
  const EntitlementDto({
    required this.id,
    required this.scopeType,
    required this.scopeId,
    required this.sourceType,
    required this.status,
    required this.validFrom,
  });

  final String id;
  final String scopeType;
  final String scopeId;
  final String sourceType;
  final String status;
  final String validFrom;

  factory EntitlementDto.fromJson(Map<String, dynamic> json) => EntitlementDto(
        id: json['id'] as String,
        scopeType: json['scopeType'] as String,
        scopeId: json['scopeId'] as String,
        sourceType: json['sourceType'] as String,
        status: json['status'] as String,
        validFrom: json['validFrom'] as String,
      );
}
