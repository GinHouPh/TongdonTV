import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

/// Supplies Admin-published catalog titles used to populate Desktop-native
/// fallback page templates when a page has no authored desktop layout.
abstract interface class DesktopCatalogSource {
  Future<List<TitleSummaryDto>> listPublishedTitles();
}

/// Default Desktop catalog loader hitting the public catalog endpoint with a
/// read-only client. Failures degrade to an empty catalog so page templates
/// still render their navigation/category chrome.
class DesktopHttpCatalogSource implements DesktopCatalogSource {
  DesktopHttpCatalogSource({Dio? dio, String? baseUrl})
      : _dio = dio ??
            Dio(
              BaseOptions(
                baseUrl: baseUrl ??
                    const String.fromEnvironment(
                      'TONGDON_API_BASE_URL',
                      defaultValue: 'http://127.0.0.1:4000',
                    ),
                connectTimeout: const Duration(seconds: 4),
                receiveTimeout: const Duration(seconds: 6),
              ),
            );

  final Dio _dio;

  @override
  Future<List<TitleSummaryDto>> listPublishedTitles() async {
    try {
      final res = await _dio.get<dynamic>(
        '/api/v1/catalog/titles',
        queryParameters: {'page': 1, 'limit': 50},
      );
      final body = res.data;
      if (body is! Map<String, dynamic>) return const [];
      final list = body['data'];
      if (list is! List<dynamic>) return const [];
      final titles = <TitleSummaryDto>[];
      for (final item in list) {
        if (item is Map<String, dynamic>) {
          titles.add(TitleSummaryDto.fromJson(item));
        }
      }
      return titles;
    } catch (_) {
      return const [];
    }
  }
}

/// Static catalog source used by tests and offline fallbacks.
class StaticDesktopCatalogSource implements DesktopCatalogSource {
  const StaticDesktopCatalogSource(this.titles);

  final List<TitleSummaryDto> titles;

  @override
  Future<List<TitleSummaryDto>> listPublishedTitles() async => titles;
}

final desktopCatalogSourceProvider = Provider<DesktopCatalogSource>((ref) {
  return DesktopHttpCatalogSource();
});
