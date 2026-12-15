import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_mobile/src/mobile_app.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

class _ExperienceAdapter implements HttpClientAdapter {
  final requestedSlugs = <String>[];
  final bootstrapGate = Completer<void>();
  bool holdBootstrap = false;
  bool emptyPage = false;
  bool failBootstrap = false;
  String? failureSlug;
  String surfaceMode = 'dark';
  String? missingSlug;

  ResponseBody _json(Object body, int status) => ResponseBody.fromString(
        jsonEncode(body),
        status,
        headers: {
          Headers.contentTypeHeader: [Headers.jsonContentType],
        },
      );

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    switch (options.path) {
      case '/api/v1/auth/login':
        return _json({
          'user': {
            'id': 'u-1',
            'email': 'mobile@example.test',
            'status': 'active'
          },
          'mfaRequired': false,
          'tokens': {
            'accessToken': 'at-1',
            'refreshToken': 'rt-1',
            'expiresIn': 900
          },
        }, 200);
      case '/api/v1/profiles':
        return _json({'data': []}, 200);
      case '/api/v1/experience/bootstrap':
        final slug = options.queryParameters['pageSlug'] as String;
        requestedSlugs.add(slug);
        if (holdBootstrap) await bootstrapGate.future;
        if (failBootstrap || slug == failureSlug) {
          return _json({
            'error': {
              'code': 'ERR_TEMPORARY_UNAVAILABLE',
              'message': 'Service temporarily unavailable.',
              'correlationId': 'test-correlation',
            },
          }, 503);
        }
        if (slug == missingSlug) {
          return _json({
            'error': {
              'code': 'ERR_NOT_FOUND',
              'message': 'This page is unavailable.',
              'correlationId': 'test-correlation',
            },
          }, 404);
        }
        return _json(
          _bootstrap(slug, empty: emptyPage, surfaceMode: surfaceMode),
          200,
        );
      case '/api/v1/me/continue-watching':
        return _json({'data': []}, 200);
      default:
        return _json({
          'error': {
            'code': 'ERR_NOT_FOUND',
            'message': 'Unexpected request: ${options.path}',
            'correlationId': 'test-correlation',
          },
        }, 404);
    }
  }
}

Map<String, dynamic> _bootstrap(
  String pageSlug, {
  bool empty = false,
  String surfaceMode = 'dark',
}) =>
    {
      'platform': 'mobile',
      'pageSlug': pageSlug,
      'page': {
        'id': 'page-$pageSlug',
        'pageSlug': pageSlug,
        'platform': 'mobile',
        'status': 'published',
        'version': 1,
        'hero': null,
        'rails': [],
        'sections': empty
            ? []
            : [
                {
                  'id': 'section-$pageSlug',
                  'type': 'simple_banner',
                  'title': 'Admin section $pageSlug',
                  'headline': 'Admin content for $pageSlug',
                  'subheadline': 'Published for Mobile',
                  'items': [],
                },
              ],
      },
      'navigation': {
        'platform': 'mobile',
        'status': 'published',
        'version': 1,
        'items': [
          {
            'id': 'series',
            'label': 'Series',
            'targetPageSlug': 'series',
            'sortOrder': 1,
            'isActive': true,
            'platforms': ['mobile'],
          },
          {
            'id': 'sports',
            'parentId': 'series',
            'label': 'Sports',
            'targetPageSlug': 'sports',
            'sortOrder': 1,
            'isActive': true,
            'platforms': ['mobile'],
          },
        ],
        'header': {
          'logoShape': 'text',
          'logoText': 'ScreenHub Mobile',
          'styleVariant': 'compact',
          'actions': [
            {
              'id': 'search',
              'kind': 'search',
              'label': 'Search',
              'enabled': true,
            },
          ],
        },
      },
      'appearance': {
        'platform': 'mobile',
        'status': 'published',
        'version': 1,
        'theme': {
          'presetName': 'Editorial Crimson',
          'accentColor': '#aa3322',
          'surfaceMode': surfaceMode,
          'bannerText': 'Watch anywhere',
        },
        'popups': [],
        'footer': {
          'companyName': 'ScreenHub',
          'companyDescription': 'Stories for everyone.',
          'copyrightText': 'Copyright ScreenHub',
          'columns': [
            {
              'id': 'help',
              'title': 'Help',
              'links': [
                {'id': 'contact', 'label': 'Contact', 'href': '/contact'},
              ],
            },
          ],
        },
      },
    };

Future<_ExperienceAdapter> _openBrowse(
  WidgetTester tester, {
  String? missingSlug,
  bool holdBootstrap = false,
  bool emptyPage = false,
  bool failBootstrap = false,
  String surfaceMode = 'dark',
  String? failureSlug,
}) async {
  final adapter = _ExperienceAdapter()
    ..missingSlug = missingSlug
    ..holdBootstrap = holdBootstrap
    ..emptyPage = emptyPage
    ..failBootstrap = failBootstrap
    ..failureSlug = failureSlug
    ..surfaceMode = surfaceMode;
  final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'))
    ..httpClientAdapter = adapter;
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        tongdonClientProvider.overrideWithValue(TongdonDioClient(dio: dio)),
      ],
      child: const TongdonMobileApp(),
    ),
  );
  await tester.enterText(
    find.byKey(const Key('mobile-login-email')),
    'mobile@example.test',
  );
  await tester.enterText(
    find.byKey(const Key('mobile-login-password')),
    'A-Strong-Password-123!',
  );
  await tester.tap(find.byKey(const Key('mobile-login-submit')));
  await tester.pumpAndSettle();
  await tester.tap(find.byKey(const Key('mobile-nav-browse')));
  await tester.pump();
  return adapter;
}

void main() {
  testWidgets(
      'loads the default published page with native header, footer and appearance',
      (tester) async {
    final semantics = tester.ensureSemantics();
    final adapter = await _openBrowse(tester);
    await tester.pumpAndSettle();

    expect(adapter.requestedSlugs, ['home']);
    expect(find.text('Admin content for home'), findsOneWidget);
    expect(find.text('ScreenHub Mobile'), findsOneWidget);
    expect(find.bySemanticsLabel('Open navigation menu'), findsOneWidget);
    expect(find.byKey(const Key('mobile-experience-header-action-search')),
        findsOneWidget);
    expect(find.text('Watch anywhere'), findsOneWidget);
    expect(
      tester
          .widget<Theme>(find.byKey(const Key('mobile-experience-theme')))
          .data
          .brightness,
      Brightness.dark,
    );
    await tester.ensureVisible(find.text('Contact'));
    expect(find.text('Stories for everyone.'), findsOneWidget);
    expect(find.text('Contact'), findsOneWidget);
    await tester.tap(
      find.byKey(const Key('mobile-experience-footer-link-contact')),
    );
    await tester.pumpAndSettle();
    expect(adapter.requestedSlugs, ['home', 'contact']);
    expect(find.text('Admin content for contact'), findsOneWidget);
    semantics.dispose();
  });

  testWidgets(
      'executes a supported Admin header action through the native route',
      (tester) async {
    await _openBrowse(tester);
    await tester.pumpAndSettle();

    await tester.tap(
      find.byKey(const Key('mobile-experience-header-action-search')),
    );
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('mobile-search-input')), findsOneWidget);
  });

  testWidgets('resolves a nested Admin navigation item to its pageSlug',
      (tester) async {
    final adapter = await _openBrowse(tester);
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Open navigation menu'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Series'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Sports'));
    await tester.pumpAndSettle();

    expect(adapter.requestedSlugs, ['home', 'sports']);
    expect(find.text('Admin content for sports'), findsOneWidget);
  });

  testWidgets(
      'maps supported light mode and falls back to token-backed dark mode',
      (tester) async {
    await _openBrowse(tester, surfaceMode: 'light');
    await tester.pumpAndSettle();
    expect(
      tester
          .widget<Theme>(find.byKey(const Key('mobile-experience-theme')))
          .data
          .brightness,
      Brightness.light,
    );

    await _openBrowse(tester, surfaceMode: 'unsupported');
    await tester.pumpAndSettle();
    expect(
      tester
          .widget<Theme>(find.byKey(const Key('mobile-experience-theme')))
          .data
          .brightness,
      Brightness.dark,
    );
  });

  testWidgets('shows a loading state while the bootstrap request is pending',
      (tester) async {
    final adapter = await _openBrowse(tester, holdBootstrap: true);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 1));

    expect(adapter.requestedSlugs, ['home']);
    expect(find.byKey(const Key('mobile-experience-loading')), findsOneWidget);

    adapter.bootstrapGate.complete();
    await tester.pumpAndSettle();
    expect(find.text('Admin content for home'), findsOneWidget);
  });

  testWidgets(
      'renders a clear unavailable state for missing or unpublished pages',
      (tester) async {
    await _openBrowse(tester, missingSlug: 'home');
    await tester.pumpAndSettle();

    expect(find.text('Page unavailable'), findsOneWidget);
    expect(find.text('This page is unavailable.'), findsOneWidget);
  });

  testWidgets('recovers from a bootstrap network error with an explicit retry',
      (tester) async {
    final adapter = await _openBrowse(tester, failBootstrap: true);
    await tester.pumpAndSettle();

    expect(find.text('Service temporarily unavailable.'), findsOneWidget);
    expect(find.byKey(const Key('mobile-experience-retry')), findsOneWidget);

    adapter.failBootstrap = false;
    await tester.tap(find.byKey(const Key('mobile-experience-retry')));
    await tester.pumpAndSettle();
    expect(adapter.requestedSlugs, ['home', 'home']);
    expect(find.text('Admin content for home'), findsOneWidget);
  });

  testWidgets('hides stale page content after a custom-page network failure',
      (tester) async {
    final adapter = await _openBrowse(tester, failureSlug: 'sports');
    await tester.pumpAndSettle();
    expect(find.text('Admin content for home'), findsOneWidget);

    await tester.tap(find.byTooltip('Open navigation menu'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Series'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Sports'));
    await tester.pumpAndSettle();

    expect(find.text('Service temporarily unavailable.'), findsOneWidget);
    expect(find.text('Admin content for home'), findsNothing);
    expect(find.byKey(const Key('mobile-experience-retry')), findsOneWidget);

    adapter.failureSlug = null;
    await tester.tap(find.byKey(const Key('mobile-experience-retry')));
    await tester.pumpAndSettle();
    expect(find.text('Admin content for sports'), findsOneWidget);
  });

  testWidgets(
      'renders a useful empty state when a published page has no sections',
      (tester) async {
    await _openBrowse(tester, emptyPage: true);
    await tester.pumpAndSettle();

    expect(find.text('This page has no content yet.'), findsOneWidget);
  });

  testWidgets('keeps bootstrap behind the existing sign-in screen',
      (tester) async {
    final adapter = _ExperienceAdapter();
    final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:4000'))
      ..httpClientAdapter = adapter;
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          tongdonClientProvider.overrideWithValue(TongdonDioClient(dio: dio)),
        ],
        child: const TongdonMobileApp(),
      ),
    );

    expect(find.byKey(const Key('mobile-login-submit')), findsOneWidget);
    expect(find.byKey(const Key('mobile-nav-browse')), findsNothing);
    expect(adapter.requestedSlugs, isEmpty);
  });
}
