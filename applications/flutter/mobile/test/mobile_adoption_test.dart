import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_client_core/tongdon_client_core.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_mobile/src/mobile_auth.dart';
import 'package:tongdon_mobile/src/mobile_live_tv.dart';
import 'package:tongdon_mobile/src/mobile_playlists.dart';
import 'package:tongdon_mobile/src/mobile_title_detail.dart';
import 'package:tongdon_networking/tongdon_networking.dart';
import 'package:tongdon_playback/tongdon_playback.dart';

TitleSummaryDto _summary(String id) => TitleSummaryDto(
      id: id,
      slug: id,
      type: 'movie',
      title: 'Movie $id',
      maturityRating: 'PG-13',
      synopsis: 'Synopsis for $id',
    );

void main() {
  testWidgets('MobileAuthScreen toggles Sign In / Create Account and showcase',
      (tester) async {
    final email = TextEditingController();
    final pass = TextEditingController();
    String? registeredName;
    var loggedIn = false;

    await tester.pumpWidget(
      MaterialApp(
        theme: TongdonTheme.dark(),
        home: MobileAuthScreen(
          appName: 'TongdonTV',
          emailController: email,
          passwordController: pass,
          busy: false,
          featuredTitles: [_summary('a'), _summary('b')],
          onLogin: () => loggedIn = true,
          onRegister: (name) => registeredName = name,
        ),
      ),
    );

    expect(find.byKey(const Key('mobile-auth-showcase')), findsOneWidget);
    expect(find.text('Movie a'), findsOneWidget);
    await tester.tap(find.byKey(const Key('mobile-auth-showcase-next')));
    await tester.pump();
    expect(find.text('Movie b'), findsOneWidget);

    await tester.tap(find.byKey(const Key('mobile-login-submit')));
    expect(loggedIn, isTrue);

    await tester.tap(find.byKey(const Key('mobile-auth-mode-register')));
    await tester.pump();
    await tester.enterText(
      find.byKey(const Key('mobile-register-name')),
      'Alex',
    );
    await tester.tap(find.byKey(const Key('mobile-login-submit')));
    expect(registeredName, 'Alex');
  });

  testWidgets('MobileLiveTvView renders hero card and switches categories',
      (tester) async {
    final now = DateTime.now().toUtc();
    final channels = [
      LiveTvChannelDto(
        id: 'ch-1',
        slug: 'news-24',
        name: 'News 24',
        category: 'News',
        genres: const ['News'],
        programmes: [
          LiveTvProgrammeDto(
            id: 'p-1',
            title: 'Evening Desk',
            description: 'Live news update',
            start: now.toIso8601String(),
            end: now.add(const Duration(hours: 1)).toIso8601String(),
            isMovie: false,
          ),
        ],
      ),
      LiveTvChannelDto(
        id: 'ch-2',
        slug: 'sports-hd',
        name: 'Sports HD',
        category: 'Sports',
        genres: const ['Sports'],
        programmes: [
          LiveTvProgrammeDto(
            id: 'p-2',
            title: 'Live Match',
            description: 'Championship coverage',
            start: now.toIso8601String(),
            end: now.add(const Duration(hours: 2)).toIso8601String(),
            isMovie: false,
          ),
        ],
      ),
    ];

    await tester.pumpWidget(
      MaterialApp(
        theme: TongdonTheme.dark(),
        home: Scaffold(body: MobileLiveTvView(channels: channels)),
      ),
    );

    expect(find.byKey(const Key('mobile-live-tv-view')), findsOneWidget);
    expect(find.text('Evening Desk'), findsOneWidget);
    await tester.tap(find.text('Sports'));
    await tester.pump();
    expect(find.text('Live Match'), findsOneWidget);
  });

  testWidgets('MobilePlaylistsView shows playlist grid, detail, and actions',
      (tester) async {
    final now = DateTime.utc(2027, 1, 2);
    final playlists = [
      ClientPlaylist(
        id: 'pl-1',
        name: 'Weekend',
        kind: ClientPlaylistKind.custom,
        createdAt: now,
        updatedAt: now,
        items: [
          ClientPlaylistEntry(title: _summary('m1'), runtimeMinutes: 95),
        ],
      ),
    ];
    TitleSummaryDto? played;

    await tester.pumpWidget(
      MaterialApp(
        theme: TongdonTheme.dark(),
        home: Scaffold(
          body: MobilePlaylistsView(
            playlists: playlists,
            onCreate: (_, __) async {},
            onToggleFavorite: (_) async {},
            onDelete: (_) async {},
            onRemoveItem: (_, __) async {},
            onClearItems: (_) async {},
            onPlayTitle: (t) => played = t,
          ),
        ),
      ),
    );

    expect(find.byKey(const Key('mobile-playlist-card-pl-1')), findsOneWidget);
    await tester.tap(find.byKey(const Key('mobile-playlist-card-pl-1')));
    await tester.pump();
    expect(
      find.byKey(const Key('mobile-playlist-detail-pl-1')),
      findsOneWidget,
    );
    await tester.tap(find.text('Play All'));
    expect(played?.id, 'm1');
  });

  testWidgets('MobileTitleDetailView displays extras, resume banner, and cast',
      (tester) async {
    final controller = PlaybackController(
      onHeartbeat: ({
        required String sessionId,
        required int positionSeconds,
        required int durationSeconds,
      }) async {},
      onStop: ({required String sessionId, required int positionSeconds}) async {},
    );
    addTearDown(controller.dispose);

    await tester.pumpWidget(
      MaterialApp(
        theme: TongdonTheme.dark(),
        home: Scaffold(
          body: MobileTitleDetailView(
            title: const TitleDetailDto(
              id: 't-1',
              slug: 'orbit',
              type: 'movie',
              title: 'Orbit',
              maturityRating: 'PG-13',
              synopsis: 'A long journey across space.',
            ),
            extras: const TongdonTitleExtras(
              tagline: 'Beyond the edge',
              genres: ['Sci-Fi'],
              runtimeMinutes: 132,
              rating: 8.6,
              cast: [TongdonCastMember(name: 'Jane Doe', role: 'Lead')],
            ),
            resumeRecord: const ClientResumeRecord(
              titleSlug: 'orbit',
              positionSeconds: 420,
              durationSeconds: 7920,
              updatedAtIso: '2027-01-02T00:00:00Z',
            ),
            playbackController: controller,
            loading: false,
            onBack: () {},
            onWatch: () {},
            onAddToPlaylist: () {},
          ),
        ),
      ),
    );

    expect(find.text('Orbit'), findsOneWidget);
    expect(find.text('Beyond the edge'), findsOneWidget);
    expect(find.byKey(const Key('mobile-resume-banner')), findsOneWidget);
    expect(find.byKey(const Key('mobile-watch-now')), findsOneWidget);
    expect(find.byKey(const Key('mobile-detail-add-playlist')), findsOneWidget);
    expect(find.text('Cast (1)'), findsOneWidget);
  });
}
