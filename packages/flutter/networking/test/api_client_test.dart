import 'dart:convert';
import 'dart:typed_data';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

class _StubAdapter implements HttpClientAdapter {
  _StubAdapter(this.handler);
  final Future<ResponseBody> Function(RequestOptions options) handler;

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) {
    return handler(options);
  }
}

void main() {
  test('bootstrap parses page, navigation, appearance, and optional fields',
      () async {
    final body = _experienceBootstrapFixture();
    final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'));
    dio.httpClientAdapter =
        _StubAdapter((options) async => _jsonResponse(body));

    final bootstrap = await TongdonDioClient(dio: dio).getExperienceBootstrap(
      pageSlug: 'home',
    );

    expect(bootstrap.platform, 'mobile');
    expect(bootstrap.page.pageSlug, 'home');
    expect(bootstrap.page.pageMeta?.pageName, 'Home');
    expect(bootstrap.page.sections, hasLength(12));
    expect(bootstrap.page.sections.first.type, 'main_banner');
    expect(bootstrap.page.sections.first.items.single.slug, 'crimson-horizon');
    expect(bootstrap.navigation.items.single.children.single.parentId,
        'nav-movies');
    expect(bootstrap.navigation.items.single.children.single.targetPageSlug,
        'action');
    expect(bootstrap.navigation.header?.logoText, 'TongdonTV');
    expect(bootstrap.appearance.theme.accentColor, '#7c3aed');
    expect(bootstrap.appearance.popups.single.isActive, isTrue);
    expect(bootstrap.appearance.footer?.columns.single.links.single.href,
        '/about');

    final minimal = _experienceBootstrapFixture();
    minimal['appearance'] = {
      'platform': 'mobile',
      'status': 'published',
      'version': 1,
      'theme': {
        'presetName': 'default',
        'accentColor': '#fff',
        'surfaceMode': 'dark',
        'bannerText': '',
      },
      'popups': <dynamic>[],
    };
    minimal['navigation'] = {
      'platform': 'mobile',
      'status': 'published',
      'version': 1,
      'items': <dynamic>[],
    };
    (minimal['page'] as Map<String, dynamic>).remove('pageMeta');
    final optionalClient = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'))
      ..httpClientAdapter =
          _StubAdapter((options) async => _jsonResponse(minimal));
    final optional =
        await TongdonDioClient(dio: optionalClient).getExperienceBootstrap(
      pageSlug: 'home',
    );
    expect(optional.navigation.header, isNull);
    expect(optional.appearance.footer, isNull);
    expect(optional.page.pageMeta, isNull);
  });

  test('bootstrap preserves the twelve Admin widget type discriminators',
      () async {
    final types = <String>[
      'main_banner',
      'main_card_slider',
      'vertical_thumbnail_banner',
      'simple_banner',
      'collection_rail',
      'collection_grid',
      'top_ten_slider',
      'genre_tag_widget',
      'persons_card_rail',
      'tvshow_season',
      'tvshow_tab',
      'continue_watching',
    ];
    final body = _experienceBootstrapFixture();
    final page = body['page'] as Map<String, dynamic>;
    page['sections'] = [
      for (var i = 0; i < types.length; i++)
        {
          'id': 'section-$i',
          'type': types[i],
          'title': types[i],
          'items': <dynamic>[],
        },
    ];
    final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'))
      ..httpClientAdapter =
          _StubAdapter((options) async => _jsonResponse(body));

    final result = await TongdonDioClient(dio: dio)
        .getExperienceBootstrap(pageSlug: 'home');

    expect(result.page.sections.map((section) => section.type).toList(), types);
  });

  test('bootstrap tolerates an unknown future widget discriminator', () async {
    final body = _experienceBootstrapFixture();
    (body['page'] as Map<String, dynamic>)['sections'] = [
      {
        'id': 'future',
        'type': 'future_widget',
        'title': 'Future widget',
        'items': <dynamic>[],
      },
    ];
    final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'))
      ..httpClientAdapter =
          _StubAdapter((options) async => _jsonResponse(body));

    final result = await TongdonDioClient(dio: dio)
        .getExperienceBootstrap(pageSlug: 'home');

    expect(result.page.sections.single.type, 'future_widget');
  });

  test('bootstrap rejects a malformed required page payload', () async {
    final body = _experienceBootstrapFixture();
    (body['page'] as Map<String, dynamic>)['sections'] = 'not-a-list';
    final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'))
      ..httpClientAdapter =
          _StubAdapter((options) async => _jsonResponse(body));

    await expectLater(
      TongdonDioClient(dio: dio).getExperienceBootstrap(pageSlug: 'home'),
      throwsA(isA<TypeError>()),
    );
  });

  test('bootstrap encodes platform, pageSlug, and profileId query values',
      () async {
    RequestOptions? request;
    final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'))
      ..httpClientAdapter = _StubAdapter((options) async {
        request = options;
        return _jsonResponse(_experienceBootstrapFixture());
      });

    await TongdonDioClient(dio: dio).getExperienceBootstrap(
      pageSlug: 'kids & cinema/भारत',
      profileId: '00000000-0000-4000-8000-000000000001',
    );

    expect(request!.uri.queryParameters, {
      'platform': 'mobile',
      'pageSlug': 'kids & cinema/भारत',
      'profileId': '00000000-0000-4000-8000-000000000001',
    });
    expect(request!.uri.query, contains('%26'));
    expect(request!.uri.query, contains('%2F'));
  });

  test(
      'TongdonDioClient parses login tokens and maps 409 ERR_AUTH_DEVICE_LIMIT',
      () async {
    final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'));
    dio.httpClientAdapter = _StubAdapter((options) async {
      if (options.path == '/api/v1/auth/login') {
        return ResponseBody.fromString(
          jsonEncode({
            'user': {
              'id': 'u-1',
              'email': 'mobile@tongdontv.local',
              'status': 'active'
            },
            'mfaRequired': false,
            'tokens': {
              'accessToken': 'at-mob',
              'refreshToken': 'rt-mob',
              'expiresIn': 900
            },
          }),
          200,
          headers: {
            Headers.contentTypeHeader: [Headers.jsonContentType],
          },
        );
      }
      return ResponseBody.fromString(
        jsonEncode({
          'error': {
            'code': 'ERR_AUTH_DEVICE_LIMIT',
            'message': 'Device limit reached.',
            'correlationId': '00000000-0000-4000-8000-000000000001',
          },
        }),
        409,
        headers: {
          Headers.contentTypeHeader: [Headers.jsonContentType],
        },
      );
    });

    final client = TongdonDioClient(dio: dio);
    final login = await client.login(
      email: 'mobile@tongdontv.local',
      password: 'VeryStrongPassword!123',
    );
    expect(login.tokens?.accessToken, 'at-mob');

    await expectLater(
      client.registerDevice(
        const DeviceRegistrationDto(
          fingerprint: 'android-6',
          platform: 'android',
          displayName: 'Pixel',
        ),
      ),
      throwsA(
        isA<ApiException>()
            .having((e) => e.statusCode, 'statusCode', 409)
            .having((e) => e.code, 'code', 'ERR_AUTH_DEVICE_LIMIT'),
      ),
    );
  });

  test('live TV schedule sends window/channel query and parses channels', () async {
    RequestOptions? request;
    final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'))
      ..httpClientAdapter = _StubAdapter((options) async {
        request = options;
        return _jsonResponse({
          'data': [
            {
              'id': '00000000-0000-4000-8000-000000000101',
              'slug': 'tongdon-news',
              'name': 'Tongdon News',
              'channelNumber': '2',
              'streamUrl': 'https://stream.example/news.m3u8',
              'category': 'News',
              'genres': ['News'],
              'artworkUrl': 'https://img.example/news.jpg',
              'programmes': [
                {
                  'id': 'p-1',
                  'title': 'Morning Briefing',
                  'description': 'Morning news',
                  'episode': 'Bulletin 1',
                  'start': '2026-12-22T09:00:00.000Z',
                  'end': '2026-12-22T10:30:00.000Z',
                  'isMovie': false,
                },
                {
                  'id': 'p-2',
                  'title': 'Lunch Films',
                  'description': '',
                  'episode': null,
                  'start': '2026-12-22T12:00:00.000Z',
                  'end': '2026-12-22T13:00:00.000Z',
                  'isMovie': true,
                },
              ],
            },
          ],
          'window': {
            'from': '2026-12-22T10:00:00.000Z',
            'to': '2026-12-22T14:00:00.000Z',
          },
        });
      });

    final schedule = await TongdonDioClient(dio: dio).getLiveTvSchedule(
      from: DateTime.utc(2026, 12, 22, 10),
      to: DateTime.utc(2026, 12, 22, 14),
      channel: 'tongdon-news',
    );

    expect(request!.uri.queryParameters, {
      'from': '2026-12-22T10:00:00.000Z',
      'to': '2026-12-22T14:00:00.000Z',
      'channel': 'tongdon-news',
    });
    expect(schedule.windowFrom, '2026-12-22T10:00:00.000Z');
    expect(schedule.windowTo, '2026-12-22T14:00:00.000Z');
    expect(schedule.channels, hasLength(1));
    final channel = schedule.channels.single;
    expect(channel.slug, 'tongdon-news');
    expect(channel.name, 'Tongdon News');
    expect(channel.channelNumber, '2');
    expect(channel.streamUrl, 'https://stream.example/news.m3u8');
    expect(channel.category, 'News');
    expect(channel.genres, ['News']);
    expect(channel.artworkUrl, 'https://img.example/news.jpg');
    expect(channel.programmes, hasLength(2));
    expect(channel.programmes.first.title, 'Morning Briefing');
    expect(channel.programmes.first.episode, 'Bulletin 1');
    expect(channel.programmes.first.isMovie, isFalse);
    expect(channel.programmes.last.episode, isNull);
    expect(channel.programmes.last.description, '');
    expect(channel.programmes.last.isMovie, isTrue);

    final emptyDio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'))
      ..httpClientAdapter = _StubAdapter((options) async => _jsonResponse({'data': <dynamic>[]}));
    final empty = await TongdonDioClient(dio: emptyDio).getLiveTvSchedule();
    expect(empty.channels, isEmpty);
    expect(empty.windowFrom, '');
  });
}

ResponseBody _jsonResponse(Map<String, dynamic> body) =>
    ResponseBody.fromString(
      jsonEncode(body),
      200,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType]
      },
    );

Map<String, dynamic> _experienceBootstrapFixture() => {
      'platform': 'mobile',
      'pageSlug': 'home',
      'page': {
        'id': 'page-1',
        'pageSlug': 'home',
        'platform': 'mobile',
        'status': 'published',
        'version': 2,
        'pageMeta': {'pageName': 'Home', 'description': 'Featured titles'},
        'hero': {'titleId': 'title-1'},
        'sections': [
          for (var i = 0; i < 12; i++)
            {
              'id': 'section-$i',
              'type': [
                'main_banner',
                'main_card_slider',
                'vertical_thumbnail_banner',
                'simple_banner',
                'collection_rail',
                'collection_grid',
                'top_ten_slider',
                'genre_tag_widget',
                'persons_card_rail',
                'tvshow_season',
                'tvshow_tab',
                'continue_watching',
              ][i],
              'title': 'Section $i',
              'layoutVariant': 'compact',
              'cardStyle': 'portrait',
              'collectionId': null,
              'titleIds': ['title-1'],
              'parentTitleId': null,
              'genres': ['Drama'],
              'tags': ['featured'],
              'persons': [
                {
                  'name': 'Maya Lin',
                  'role': 'Director',
                  'avatarUrl': '/maya.png'
                },
              ],
              'showRankNumbers': true,
              'autoForSignedIn': true,
              'maxItems': 12,
              'displayMode': 'slider',
              'headline': 'Featured',
              'subheadline': 'Today',
              'ctaLabel': 'Explore',
              'ctaHref': '/browse',
              'artworkUrl': '/artwork.png',
              'items': [
                {
                  'id': 'title-1',
                  'slug': 'crimson-horizon',
                  'type': 'movie',
                  'title': 'Crimson Horizon',
                  'maturityRating': 'PG-13',
                },
              ],
            },
        ],
        'rails': <dynamic>[],
      },
      'navigation': {
        'platform': 'mobile',
        'status': 'published',
        'version': 3,
        'items': [
          {
            'id': 'nav-movies',
            'parentId': null,
            'label': 'Movies',
            'targetPageSlug': 'movies',
            'sortOrder': 0,
            'isActive': true,
            'platforms': ['all', 'mobile'],
          },
          {
            'id': 'nav-action',
            'parentId': 'nav-movies',
            'label': 'Action',
            'targetPageSlug': 'action',
            'sortOrder': 1,
            'isActive': true,
            'platforms': ['mobile'],
          },
        ],
        'header': {
          'logoShape': 'rectangle',
          'logoUrl': '/logo.svg',
          'logoText': 'TongdonTV',
          'logoAlt': 'TongdonTV',
          'logoHref': '/',
          'styleVariant': 'solid',
          'alignment': 'left',
          'heightPx': 72,
          'actions': [
            {
              'id': 'search',
              'kind': 'search',
              'label': 'Search',
              'enabled': true
            },
          ],
        },
      },
      'appearance': {
        'platform': 'mobile',
        'status': 'published',
        'version': 4,
        'theme': {
          'presetName': 'midnight',
          'accentColor': '#7c3aed',
          'surfaceMode': 'dark',
          'bannerText': 'Welcome',
          'bannerHref': '/plans',
        },
        'popups': [
          {
            'id': 'promo',
            'title': 'Welcome',
            'message': 'Try premium',
            'ctaLabel': 'Explore plans',
            'ctaHref': '/plans',
            'isActive': true,
          },
        ],
        'footer': {
          'companyName': 'TongdonTV Media',
          'companyDescription': 'Streaming for everyone',
          'copyrightText': '© TongdonTV',
          'columns': [
            {
              'id': 'company',
              'title': 'Company',
              'links': [
                {'id': 'about', 'label': 'About', 'href': '/about'},
              ],
            },
          ],
          'socialLinks': <dynamic>[],
        },
      },
    };
