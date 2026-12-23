/// Shared JSON fixtures for Desktop App Experience widget tests.
Map<String, dynamic> titleJson({
  String id = 't-1',
  String slug = 'orbit-zero',
  String title = 'Orbit Zero',
  String type = 'movie',
  String maturityRating = 'PG-13',
  String? synopsis,
}) {
  return {
    'id': id,
    'slug': slug,
    'title': title,
    'type': type,
    'maturityRating': maturityRating,
    if (synopsis != null) 'synopsis': synopsis,
  };
}

Map<String, dynamic> defaultHeaderJson({
  String logoText = 'TongdonTV',
  List<Map<String, dynamic>>? actions,
}) {
  return {
    'logoShape': 'rectangle',
    'logoText': logoText,
    'logoUrl': null,
    'logoAlt': logoText,
    'logoHref': '/',
    'styleVariant': 'solid',
    'alignment': 'left',
    'heightPx': 64,
    'actions': actions ??
        [
          {
            'id': 'act-search',
            'kind': 'search',
            'label': 'Search',
            'href': '/search',
            'enabled': true,
            'sortOrder': 0,
          },
          {
            'id': 'act-library',
            'kind': 'library',
            'label': 'Library',
            'href': '/browse',
            'enabled': true,
            'sortOrder': 1,
          },
          {
            'id': 'act-playlist',
            'kind': 'playlist',
            'label': 'Playlist',
            'href': '/profiles',
            'enabled': true,
            'sortOrder': 2,
          },
          {
            'id': 'act-account',
            'kind': 'account',
            'label': 'Account',
            'href': '/account',
            'enabled': true,
            'sortOrder': 3,
          },
        ],
  };
}

Map<String, dynamic> bootstrapJson({
  String pageSlug = 'home',
  List<Map<String, dynamic>> sections = const [],
  List<Map<String, dynamic>> rails = const [],
  List<Map<String, dynamic>> navItems = const [],
  Map<String, dynamic>? header,
  String accentColor = '#D90429',
  String bannerText = '',
  List<Map<String, dynamic>> popups = const [],
  bool includeFooter = true,
  bool published = true,
  String? pagePlatform,
}) {
  return {
    'platform': 'desktop',
    'pageSlug': pageSlug,
    'page': {
      if (published) 'id': 'page-$pageSlug',
      'pageSlug': pageSlug,
      'platform': pagePlatform ?? 'desktop',
      'status': published ? 'published' : 'draft',
      'version': 1,
      'publishedAt': published ? '2026-12-16T00:00:00Z' : null,
      'pageMeta': {
        'pageName': pageSlug,
        'description': 'Test page $pageSlug',
      },
      'hero': null,
      'sections': sections,
      'rails': rails,
    },
    'navigation': {
      'id': 'nav-1',
      'platform': 'desktop',
      'status': 'published',
      'version': 1,
      'publishedAt': '2026-12-16T00:00:00Z',
      'items': navItems,
      'header': header ?? defaultHeaderJson(),
    },
    'appearance': {
      'id': 'app-1',
      'platform': 'desktop',
      'status': 'published',
      'version': 1,
      'publishedAt': '2026-12-16T00:00:00Z',
      'theme': {
        'presetName': 'Editorial Crimson Dark',
        'accentColor': accentColor,
        'surfaceMode': 'dark',
        'bannerText': bannerText,
        'bannerHref': null,
      },
      'popups': popups,
      'footer': includeFooter
          ? {
              'companyName': 'TongdonTV',
              'companyDescription': 'Multi-screen OTT streaming platform.',
              'copyrightText': '(c) 2026 TongdonTV. All rights reserved.',
              'columns': [],
              'socialLinks': [],
            }
          : null,
    },
  };
}

Map<String, dynamic> navItemJson({
  required String id,
  required String label,
  required String targetPageSlug,
  int sortOrder = 0,
  bool isActive = true,
  List<String> platforms = const ['desktop'],
  String? parentId,
}) {
  return {
    'id': id,
    if (parentId != null) 'parentId': parentId,
    'label': label,
    'targetPageSlug': targetPageSlug,
    'sortOrder': sortOrder,
    'isActive': isActive,
    'platforms': platforms,
  };
}
