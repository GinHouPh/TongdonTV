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
  });

  final String id;
  final String slug;
  final String type;
  final String title;
  final String maturityRating;
  final String? synopsis;

  factory TitleSummaryDto.fromJson(Map<String, dynamic> json) => TitleSummaryDto(
        id: json['id'] as String,
        slug: json['slug'] as String,
        type: json['type'] as String,
        title: json['title'] as String,
        maturityRating: json['maturityRating'] as String,
        synopsis: json['synopsis'] as String?,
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
