import 'package:dio/dio.dart';
import 'models.dart';

class TongdonDioClient {
  TongdonDioClient({Dio? dio, String baseUrl = 'http://127.0.0.1:4000'})
      : _dio = dio ??
            Dio(
              BaseOptions(
                baseUrl: baseUrl,
                connectTimeout: const Duration(seconds: 5),
                receiveTimeout: const Duration(seconds: 10),
              ),
            ) {
    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) {
          final token = _accessToken;
          if (token != null && token.isNotEmpty) {
            options.headers['authorization'] = 'Bearer $token';
          }
          handler.next(options);
        },
      ),
    );
  }

  final Dio _dio;
  String? _accessToken;

  void setAccessToken(String? token) {
    _accessToken = token;
  }

  Never _rethrowApiError(DioException err) {
    final status = err.response?.statusCode ?? 0;
    final data = err.response?.data;
    if (data is Map<String, dynamic> && data['error'] is Map<String, dynamic>) {
      final errorObj = data['error'] as Map<String, dynamic>;
      throw ApiException(
        statusCode: status,
        code: (errorObj['code'] as String?) ?? 'HTTP_$status',
        message: (errorObj['message'] as String?) ?? 'Request failed',
        correlationId: errorObj['correlationId'] as String?,
      );
    }
    throw ApiException(
      statusCode: status,
      code: 'HTTP_$status',
      message: err.message ?? 'Network error',
    );
  }

  Future<T> _run<T>(Future<Response<dynamic>> Function() call, T Function(dynamic) map) async {
    try {
      final res = await call();
      return map(res.data);
    } on DioException catch (err) {
      _rethrowApiError(err);
    }
  }

  Future<AuthTokensResponseDto> register({
    required String email,
    required String password,
    required String displayName,
  }) {
    return _run(
      () => _dio.post<dynamic>(
        '/api/v1/auth/register',
        data: {'email': email, 'password': password, 'displayName': displayName},
      ),
      (data) => AuthTokensResponseDto.fromJson(data as Map<String, dynamic>),
    );
  }

  Future<LoginResponseDto> login({
    required String email,
    required String password,
    DeviceRegistrationDto? device,
  }) {
    return _run(
      () => _dio.post<dynamic>(
        '/api/v1/auth/login',
        data: {
          'email': email,
          'password': password,
          if (device != null) 'device': device.toJson(),
        },
      ),
      (data) => LoginResponseDto.fromJson(data as Map<String, dynamic>),
    );
  }

  Future<List<ProfileDto>> listProfiles() {
    return _run(
      () => _dio.get<dynamic>('/api/v1/profiles'),
      (data) => ((data as Map<String, dynamic>)['data'] as List<dynamic>)
          .map((e) => ProfileDto.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }

  Future<DeviceDto> registerDevice(DeviceRegistrationDto device) {
    return _run(
      () => _dio.post<dynamic>('/api/v1/devices', data: device.toJson()),
      (data) => DeviceDto.fromJson((data as Map<String, dynamic>)['data'] as Map<String, dynamic>),
    );
  }

  Future<List<DeviceDto>> listDevices() {
    return _run(
      () => _dio.get<dynamic>('/api/v1/devices'),
      (data) => ((data as Map<String, dynamic>)['data'] as List<dynamic>)
          .map((e) => DeviceDto.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }

  Future<HomeExperienceDto> getHomeExperience({
    required String platform,
    String? profileId,
  }) {
    return _run(
      () => _dio.get<dynamic>(
        '/api/v1/experience/home',
        queryParameters: {'platform': platform, if (profileId != null) 'profileId': profileId},
      ),
      (data) => HomeExperienceDto.fromJson(data as Map<String, dynamic>),
    );
  }

  Future<ExperienceBootstrapDto> getExperienceBootstrap({
    required String pageSlug,
    String platform = 'mobile',
    String? profileId,
  }) {
    return _run(
      () => _dio.get<dynamic>(
        '/api/v1/experience/bootstrap',
        queryParameters: {
          'platform': platform,
          'pageSlug': pageSlug,
          if (profileId != null) 'profileId': profileId,
        },
      ),
      (data) => ExperienceBootstrapDto.fromJson(data as Map<String, dynamic>),
    );
  }

  Future<LiveTvScheduleDto> getLiveTvSchedule({
    DateTime? from,
    DateTime? to,
    String? channel,
  }) {
    return _run(
      () => _dio.get<dynamic>(
        '/api/v1/live-tv/schedule',
        queryParameters: {
          if (from != null) 'from': from.toUtc().toIso8601String(),
          if (to != null) 'to': to.toUtc().toIso8601String(),
          if (channel != null) 'channel': channel,
        },
      ),
      (data) => LiveTvScheduleDto.fromJson(data as Map<String, dynamic>),
    );
  }

  Future<List<ContinueWatchingItemDto>> listContinueWatching({
    required String profileId,
    int limit = 20,
  }) {
    return _run(
      () => _dio.get<dynamic>(
        '/api/v1/me/continue-watching',
        queryParameters: {'profileId': profileId, 'limit': limit},
      ),
      (data) => ((data as Map<String, dynamic>)['data'] as List<dynamic>)
          .map((e) => ContinueWatchingItemDto.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }

  Future<List<TitleSummaryDto>> searchCatalog(String query) {
    return _run(
      () => _dio.get<dynamic>('/api/v1/catalog/search', queryParameters: {'q': query}),
      (data) => ((data as Map<String, dynamic>)['data'] as List<dynamic>)
          .map((e) => TitleSummaryDto.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }

  Future<TitleDetailDto> getTitleDetail(String slug, {String? profileId}) {
    return _run(
      () => _dio.get<dynamic>(
        '/api/v1/catalog/titles/${Uri.encodeComponent(slug)}',
        queryParameters: {if (profileId != null) 'profileId': profileId},
      ),
      (data) =>
          TitleDetailDto.fromJson((data as Map<String, dynamic>)['data'] as Map<String, dynamic>),
    );
  }

  Future<List<PlanDto>> listPlans({String? currency}) {
    return _run(
      () => _dio.get<dynamic>(
        '/api/v1/plans',
        queryParameters: {if (currency != null) 'currency': currency},
      ),
      (data) => ((data as Map<String, dynamic>)['data'] as List<dynamic>)
          .map((e) => PlanDto.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }

  Future<CheckoutResponseDto> createCheckoutSession({
    String? planId,
    String? titleId,
    required String purchaseType,
    required String successUrl,
    required String cancelUrl,
  }) {
    return _run(
      () => _dio.post<dynamic>(
        '/api/v1/checkout/session',
        data: {
          if (planId != null) 'planId': planId,
          if (titleId != null) 'titleId': titleId,
          'purchaseType': purchaseType,
          'successUrl': successUrl,
          'cancelUrl': cancelUrl,
        },
      ),
      (data) => CheckoutResponseDto.fromJson(data as Map<String, dynamic>),
    );
  }

  Future<List<EntitlementDto>> listMyEntitlements() {
    return _run(
      () => _dio.get<dynamic>('/api/v1/me/entitlements'),
      (data) => ((data as Map<String, dynamic>)['data'] as List<dynamic>)
          .map((e) => EntitlementDto.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }

  Future<PlaybackAuthorizationDto> authorizePlayback({
    required String titleId,
    required String profileId,
    required String deviceId,
    String preferredProtocol = 'hls',
  }) {
    return _run(
      () => _dio.post<dynamic>(
        '/api/v1/playback/authorize',
        data: {
          'titleId': titleId,
          'profileId': profileId,
          'deviceId': deviceId,
          'preferredProtocol': preferredProtocol,
        },
      ),
      (data) => PlaybackAuthorizationDto.fromJson(data as Map<String, dynamic>),
    );
  }

  Future<void> heartbeatPlayback({
    required String sessionId,
    required int positionSeconds,
    required int durationSeconds,
  }) {
    return _run(
      () => _dio.post<dynamic>(
        '/api/v1/playback/heartbeat',
        data: {
          'sessionId': sessionId,
          'positionSeconds': positionSeconds,
          'durationSeconds': durationSeconds,
        },
      ),
      (_) {},
    );
  }

  Future<void> stopPlayback({
    required String sessionId,
    required int positionSeconds,
  }) {
    return _run(
      () => _dio.post<dynamic>(
        '/api/v1/playback/stop',
        data: {'sessionId': sessionId, 'positionSeconds': positionSeconds},
      ),
      (_) {},
    );
  }
}
