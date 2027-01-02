import 'dart:async';
import 'package:flutter/foundation.dart';
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tongdon_client_core/tongdon_client_core.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_networking/tongdon_networking.dart';
import 'package:tongdon_playback/tongdon_playback.dart';

import 'experience_renderer.dart';
import 'flavor_config.dart';
import 'mobile_auth.dart';
import 'mobile_hardening.dart';
import 'mobile_live_tv.dart';
import 'mobile_playlists.dart';
import 'mobile_title_detail.dart';

/// Root Flutter Consumer Mobile application (Android / iOS).
class TongdonMobileApp extends ConsumerWidget {
  const TongdonMobileApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final config = ref.watch(mobileAppConfigProvider);
    return MaterialApp(
      title: config.appName,
      theme: TongdonTheme.dark(),
      home: const _MobileShell(),
    );
  }
}

class _MobileShell extends ConsumerStatefulWidget {
  const _MobileShell();

  @override
  ConsumerState<_MobileShell> createState() => _MobileShellState();
}

class _MobileShellState extends ConsumerState<_MobileShell>
    with WidgetsBindingObserver {
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _searchController = TextEditingController();

  late final PlaybackController _playbackController;
  late final MobileAudioFocusNotifier _audioFocusNotifier;
  late final MobileDeepLinkNotifier _deepLinkNotifier;
  ProviderSubscription<SessionState>? _sessionSubscription;

  int _tabIndex = 0;

  ExperienceBootstrapDto? _experienceBootstrap;
  String _requestedPageSlug = 'home';
  bool _pageUnavailable = false;
  int _pageRequestSeq = 0;
  final Map<String, ExperienceBootstrapDto> _bootstrapCache = {};
  final Set<String> _shownPopupIds = {};
  List<TitleSummaryDto> _catalog = const [];
  bool _catalogLoading = false;
  Map<String, TongdonArtwork> _artworkBySlug = const {};
  Map<String, List<String>> _genresBySlug = const {};
  Map<String, String> _synopsisBySlug = const {};
  final Set<String> _artworkPending = {};
  List<ClientPlaylist> _playlists = const [];
  bool _playlistsLoaded = false;
  List<LiveTvChannelDto> _liveTvChannels = const [];
  bool _liveTvLoading = false;
  TongdonTitleExtras _selectedTitleExtras = TongdonTitleExtras.empty;
  ClientResumeRecord? _selectedTitleResume;
  List<ContinueWatchingItemDto> _continueWatching = const [];
  List<TitleSummaryDto> _searchResults = const [];
  TitleDetailDto? _selectedTitle;
  List<PlanDto> _plans = const [];
  List<EntitlementDto> _entitlements = const [];
  CheckoutResponseDto? _pendingCheckout;
  StoreReceiptVerificationResult? _storeBillingResult;
  MobileDeepLinkRoute? _pendingDeepLink;
  String? _deepLinkGuardMessage;
  bool _interruptedPlayback = false;
  bool _autoResumeOnFocusGain = false;
  String? _interruptionMessage;
  String? _flowError;
  bool _loadingFlow = false;

  String get _nativePlatformName {
    switch (defaultTargetPlatform) {
      case TargetPlatform.iOS:
        return 'ios';
      case TargetPlatform.android:
      default:
        return 'android';
    }
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);

    final client = ref.read(tongdonClientProvider);
    _playbackController = PlaybackController(
      onHeartbeat: ({
        required String sessionId,
        required int positionSeconds,
        required int durationSeconds,
      }) {
        unawaited(_persistCurrentPosition(
          positionSeconds: positionSeconds,
          durationSeconds: durationSeconds,
        ));
        return client.heartbeatPlayback(
          sessionId: sessionId,
          positionSeconds: positionSeconds,
          durationSeconds: durationSeconds,
        );
      },
      onStop: ({required String sessionId, required int positionSeconds}) {
        unawaited(_persistCurrentPosition(
          positionSeconds: positionSeconds,
          durationSeconds: _playbackController.value.durationSeconds,
        ));
        return client.stopPlayback(
          sessionId: sessionId,
          positionSeconds: positionSeconds,
        );
      },
    );

    _audioFocusNotifier = ref.read(mobileAudioFocusProvider);
    _audioFocusNotifier.addListener(_onAudioFocusEvent);

    _deepLinkNotifier = ref.read(mobileDeepLinkProvider);
    _deepLinkNotifier.addListener(_onIncomingDeepLink);

    _sessionSubscription = ref.listenManual<SessionState>(
      sessionControllerProvider,
      (previous, next) {
        final becameAuthenticated =
            (previous == null || !previous.isAuthenticated) &&
                next.isAuthenticated;
        if (becameAuthenticated && _pendingDeepLink != null) {
          final deferred = _pendingDeepLink!;
          _pendingDeepLink = null;
          setState(() => _deepLinkGuardMessage = null);
          unawaited(_dispatchDeepLinkRoute(deferred));
        } else if (!next.isAuthenticated &&
            _playbackController.value.phase == PlaybackPhase.playing) {
          unawaited(_playbackController.stop());
        }
      },
    );
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _audioFocusNotifier.removeListener(_onAudioFocusEvent);
    _deepLinkNotifier.removeListener(_onIncomingDeepLink);
    _sessionSubscription?.close();
    _emailController.dispose();
    _passwordController.dispose();
    _searchController.dispose();
    _playbackController.dispose();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.inactive ||
        state == AppLifecycleState.paused ||
        state == AppLifecycleState.hidden ||
        state == AppLifecycleState.detached) {
      unawaited(_handlePlaybackInterruption(autoResumeOnFocusGain: false));
    } else if (state == AppLifecycleState.resumed &&
        mounted &&
        _interruptedPlayback) {
      setState(() {
        _interruptionMessage =
            'Playback paused while app was backgrounded. Tap Resume Playback to continue.';
      });
    }
  }

  void _onAudioFocusEvent() {
    final event = _audioFocusNotifier.lastEvent;
    if (event == null || !mounted) return;
    switch (event) {
      case AudioInterruptionEvent.lostTransient:
        unawaited(_handlePlaybackInterruption(autoResumeOnFocusGain: true));
      case AudioInterruptionEvent.lostPermanent:
        unawaited(_handlePlaybackInterruption(autoResumeOnFocusGain: false));
      case AudioInterruptionEvent.focusGained:
        if (_interruptedPlayback && _autoResumeOnFocusGain) {
          unawaited(_resumeInterruptedPlayback());
        }
    }
  }

  Future<void> _handlePlaybackInterruption(
      {required bool autoResumeOnFocusGain}) async {
    if (_playbackController.value.phase != PlaybackPhase.playing) {
      return;
    }
    _interruptedPlayback = true;
    _autoResumeOnFocusGain = autoResumeOnFocusGain;
    if (mounted) {
      setState(() {
        _interruptionMessage =
            'Playback paused due to system audio focus or background transition.';
      });
    }
    await _playbackController.pause();
    await _playbackController.emitHeartbeatForTick();
  }

  Future<void> _resumeInterruptedPlayback() async {
    _interruptedPlayback = false;
    _autoResumeOnFocusGain = false;
    await _playbackController.play();
    if (!mounted) return;
    setState(() {
      _interruptionMessage = null;
    });
  }

  void _onIncomingDeepLink() {
    final uri = _deepLinkNotifier.latestUri;
    if (uri == null || !mounted) return;
    final config = ref.read(mobileAppConfigProvider);
    final route =
        MobileDeepLinkRoute.parse(uri, expectedScheme: config.deepLinkScheme);
    if (route.target == MobileDeepLinkTarget.unsupported) {
      setState(() {
        _flowError = 'Unsupported link destination.';
      });
      return;
    }

    final session = ref.read(sessionControllerProvider);
    if (!session.isAuthenticated && route.requiresAuthentication) {
      setState(() {
        _pendingDeepLink = route;
        _deepLinkGuardMessage =
            'Sign in required before opening requested destination.';
      });
      return;
    }

    unawaited(_dispatchDeepLinkRoute(route));
  }

  Future<void> _dispatchDeepLinkRoute(MobileDeepLinkRoute route) async {
    switch (route.target) {
      case MobileDeepLinkTarget.titleDetail:
        if (route.titleSlug != null && route.titleSlug!.isNotEmpty) {
          await _openTitle(route.titleSlug!);
        }
      case MobileDeepLinkTarget.checkoutSuccess:
      case MobileDeepLinkTarget.checkoutCancel:
        setState(() {
          _tabIndex = 3;
          _flowError = route.target == MobileDeepLinkTarget.checkoutCancel
              ? 'Checkout was cancelled before confirmation.'
              : null;
        });
        await _loadPlans();
      case MobileDeepLinkTarget.profiles:
        setState(() => _tabIndex = 0);
      case MobileDeepLinkTarget.unsupported:
        break;
    }
  }

  Future<void> _persistCurrentPosition({
    required int positionSeconds,
    required int durationSeconds,
  }) async {
    final slug = _selectedTitle?.slug;
    if (slug == null || slug.isEmpty) return;
    await ref.read(clientResumeStoreProvider).save(
          ClientResumeRecord(
            titleSlug: slug,
            positionSeconds: positionSeconds,
            durationSeconds: durationSeconds,
            updatedAtIso: DateTime.now().toUtc().toIso8601String(),
          ),
        );
  }

  Future<void> _ensureCatalogLoaded() async {
    if (_catalogLoading || _catalog.isNotEmpty) return;
    _catalogLoading = true;
    try {
      final titles =
          await ref.read(tongdonCatalogSourceProvider).listPublishedTitles();
      if (!mounted) return;
      setState(() {
        _catalog = titles;
        _catalogLoading = false;
      });
      unawaited(_ensureArtworkFor([for (final t in titles) t.slug]));
    } catch (_) {
      _catalogLoading = false;
    }
  }

  Future<void> _ensureArtworkFor(Iterable<String> slugs) async {
    final needed = <String>[];
    for (final raw in slugs) {
      final key = raw.trim().toLowerCase();
      if (key.isEmpty ||
          _artworkBySlug.containsKey(key) ||
          _artworkPending.contains(key)) {
        continue;
      }
      _artworkPending.add(key);
      needed.add(key);
    }
    if (needed.isEmpty) return;
    final source = ref.read(tongdonTitleExtrasSourceProvider);
    final newArtwork = <String, TongdonArtwork>{};
    final newGenres = <String, List<String>>{};
    final newSynopsis = <String, String>{};
    for (final slug in needed) {
      try {
        final extras = await source.fetchExtras(slug);
        if (extras.artwork.isNotEmpty) {
          newArtwork[slug] = extras.artwork;
        }
        if (extras.genres.isNotEmpty) {
          newGenres[slug] = extras.genres;
        }
        if (extras.tagline != null && extras.tagline!.isNotEmpty) {
          newSynopsis[slug] = extras.tagline!;
        }
      } catch (_) {
        // Artwork hydration is best-effort.
      }
    }
    if (!mounted) return;
    if (newArtwork.isNotEmpty || newGenres.isNotEmpty || newSynopsis.isNotEmpty) {
      setState(() {
        _artworkBySlug = {..._artworkBySlug, ...newArtwork};
        _genresBySlug = {..._genresBySlug, ...newGenres};
        _synopsisBySlug = {..._synopsisBySlug, ...newSynopsis};
      });
    }
  }

  Future<void> _ensurePlaylistsLoaded() async {
    if (_playlistsLoaded) return;
    _playlistsLoaded = true;
    final loaded = await ref.read(clientPlaylistStoreProvider).load();
    if (!mounted) return;
    setState(() => _playlists = loaded);
  }

  Set<String> get _savedPlaylistSlugs => {
        for (final p in _playlists)
          for (final item in p.items) item.slug,
      };

  Future<String?> _quickAddToPlaylist(TitleSummaryDto title) async {
    await _ensurePlaylistsLoaded();
    if (!mounted) return null;
    final pickedId = await showMobilePlaylistPicker(
      context: context,
      title: title,
      playlists: _playlists,
      onCreatePlaylist: (name) async {
        final now = DateTime.now().toUtc();
        final created = ClientPlaylist(
          id: 'pl-${now.microsecondsSinceEpoch}',
          name: name,
          kind: ClientPlaylistKind.custom,
          createdAt: now,
          updatedAt: now,
        );
        final updated = [created, ..._playlists];
        await ref.read(clientPlaylistStoreProvider).save(updated);
        if (mounted) setState(() => _playlists = updated);
        return created;
      },
    );
    if (pickedId == null) return null;
    final idx = _playlists.indexWhere((p) => p.id == pickedId);
    if (idx < 0) return null;
    final target = _playlists[idx];
    final entry = ClientPlaylistEntry.fromTitle(title, _selectedTitleExtras);
    final updated = List<ClientPlaylist>.of(_playlists);
    if (!target.items.any((i) => i.slug == title.slug)) {
      updated[idx] = target.copyWith(
        items: [...target.items, entry],
        updatedAt: DateTime.now().toUtc(),
      );
      await ref.read(clientPlaylistStoreProvider).save(updated);
      if (mounted) setState(() => _playlists = updated);
    }
    return target.name;
  }

  Future<void> _createPlaylist(String name, String description) async {
    await _ensurePlaylistsLoaded();
    final now = DateTime.now().toUtc();
    final created = ClientPlaylist(
      id: 'pl-${now.microsecondsSinceEpoch}',
      name: name,
      description: description,
      kind: ClientPlaylistKind.custom,
      createdAt: now,
      updatedAt: now,
    );
    final updated = [created, ..._playlists];
    await ref.read(clientPlaylistStoreProvider).save(updated);
    if (mounted) setState(() => _playlists = updated);
  }

  Future<void> _togglePlaylistFavorite(String playlistId) async {
    final updated = [
      for (final pl in _playlists)
        if (pl.id == playlistId)
          pl.copyWith(
            favorite: !pl.favorite,
            updatedAt: DateTime.now().toUtc(),
          )
        else
          pl,
    ];
    await ref.read(clientPlaylistStoreProvider).save(updated);
    if (mounted) setState(() => _playlists = updated);
  }

  Future<void> _deletePlaylist(String playlistId) async {
    final updated = _playlists.where((p) => p.id != playlistId).toList();
    await ref.read(clientPlaylistStoreProvider).save(updated);
    if (mounted) setState(() => _playlists = updated);
  }

  Future<void> _removePlaylistItem(String playlistId, String slug) async {
    final updated = [
      for (final pl in _playlists)
        if (pl.id == playlistId)
          pl.copyWith(
            items: pl.items.where((e) => e.slug != slug).toList(),
            updatedAt: DateTime.now().toUtc(),
          )
        else
          pl,
    ];
    await ref.read(clientPlaylistStoreProvider).save(updated);
    if (mounted) setState(() => _playlists = updated);
  }

  Future<void> _clearPlaylistItems(String playlistId) async {
    final updated = [
      for (final pl in _playlists)
        if (pl.id == playlistId)
          pl.copyWith(items: const [], updatedAt: DateTime.now().toUtc())
        else
          pl,
    ];
    await ref.read(clientPlaylistStoreProvider).save(updated);
    if (mounted) setState(() => _playlists = updated);
  }

  Future<void> _loadLiveTvSchedule() async {
    if (_liveTvLoading) return;
    setState(() => _liveTvLoading = true);
    try {
      final schedule = await ref.read(tongdonClientProvider).getLiveTvSchedule();
      if (!mounted) return;
      setState(() {
        _liveTvChannels = schedule.channels;
        _liveTvLoading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _liveTvLoading = false);
    }
  }

  void _maybeShowPopup(ExperienceBootstrapDto bootstrap) {
    final pending = bootstrap.appearance.popups
        .where((popup) => popup.isActive && !_shownPopupIds.contains(popup.id))
        .toList();
    if (pending.isEmpty) return;
    final popup = pending.first;
    _shownPopupIds.add(popup.id);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      unawaited(
        showDialog<void>(
          context: context,
          builder: (dialogContext) => AlertDialog(
            key: ValueKey('mobile-popup-${popup.id}'),
            title: Text(popup.title),
            content: Text(popup.message),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(dialogContext).pop(),
                child: const Text('Dismiss'),
              ),
              if (popup.ctaLabel.trim().isNotEmpty)
                FilledButton(
                  onPressed: () {
                    Navigator.of(dialogContext).pop();
                    _handleExperienceHref(popup.ctaHref);
                  },
                  child: Text(popup.ctaLabel),
                ),
            ],
          ),
        ),
      );
    });
  }

  Future<void> _loadBrowse() async {
    await _loadExperiencePage('home');
  }

  Future<void> _loadExperiencePage(String pageSlug) async {
    final target = TongdonPageTarget.parse(pageSlug);
    final seq = ++_pageRequestSeq;
    final client = ref.read(tongdonClientProvider);
    final profileId = ref.read(sessionControllerProvider).activeProfile?.id;
    unawaited(_ensureCatalogLoaded());
    unawaited(_ensurePlaylistsLoaded());
    setState(() {
      _requestedPageSlug = target.pageSlug;
      _experienceBootstrap = null;
      _continueWatching = const [];
      _selectedTitle = null;
      _loadingFlow = true;
      _flowError = null;
      _pageUnavailable = false;
    });
    try {
      final bootstrap = await client.getExperienceBootstrap(
        pageSlug: target.pageSlug,
        platform: 'mobile',
        profileId: profileId,
      );
      var cw = const <ContinueWatchingItemDto>[];
      if (profileId != null) {
        try {
          cw = await client.listContinueWatching(profileId: profileId);
        } on ApiException {
          cw = const [];
        }
      }
      if (target.pageSlug == 'live-tv') {
        unawaited(_loadLiveTvSchedule());
      }
      if (!mounted || seq != _pageRequestSeq) return;
      setState(() {
        _bootstrapCache[target.cacheKey] = bootstrap;
        _experienceBootstrap = bootstrap;
        _continueWatching = cw;
        _loadingFlow = false;
      });
      unawaited(_ensureArtworkFor([
        for (final s in bootstrap.page.sections)
          for (final item in s.items) item.slug,
        for (final item in cw) item.title.slug,
      ]));
      _maybeShowPopup(bootstrap);
    } on ApiException catch (err) {
      if (!mounted || seq != _pageRequestSeq) return;
      setState(() {
        _flowError = err.message;
        _pageUnavailable = err.statusCode == 403 || err.statusCode == 404;
        _loadingFlow = false;
      });
    }
  }

  Future<void> _loadPlans() async {
    final client = ref.read(tongdonClientProvider);
    setState(() {
      _loadingFlow = true;
      _flowError = null;
    });
    try {
      final plans = await client.listPlans(currency: 'USD');
      final ents = await client.listMyEntitlements();
      if (!mounted) return;
      setState(() {
        _plans = plans;
        _entitlements = ents;
        _loadingFlow = false;
      });
    } on ApiException catch (err) {
      if (!mounted) return;
      setState(() {
        _flowError = err.message;
        _loadingFlow = false;
      });
    }
  }

  Future<void> _openTitle(String slug) async {
    final client = ref.read(tongdonClientProvider);
    final profileId = ref.read(sessionControllerProvider).activeProfile?.id;
    setState(() {
      _loadingFlow = true;
      _flowError = null;
    });
    try {
      final detail = await client.getTitleDetail(slug, profileId: profileId);
      if (!mounted) return;
      setState(() {
        _selectedTitle = detail;
        _selectedTitleExtras = TongdonTitleExtras.empty;
        _selectedTitleResume = null;
        _tabIndex = 1;
        _loadingFlow = false;
      });
      unawaited(
        ref.read(clientResumeStoreProvider).load(slug).then(
          (resume) {
            if (!mounted || _selectedTitle?.slug != slug) return;
            setState(() => _selectedTitleResume = resume);
          },
          onError: (_) {},
        ),
      );
      unawaited(
        ref.read(tongdonTitleExtrasSourceProvider).fetchExtras(slug).then(
          (extras) {
            if (!mounted || _selectedTitle?.slug != slug) return;
            setState(() => _selectedTitleExtras = extras);
          },
          onError: (_) {},
        ),
      );
    } on ApiException catch (err) {
      if (!mounted) return;
      setState(() {
        _flowError = err.message;
        _loadingFlow = false;
      });
    }
  }

  Future<void> _startPlayback(TitleDetailDto title) async {
    final client = ref.read(tongdonClientProvider);
    final session = ref.read(sessionControllerProvider);
    final profileId = session.activeProfile?.id;
    if (profileId == null) {
      setState(() => _flowError = 'Select a viewer profile before watching.');
      return;
    }

    setState(() {
      _loadingFlow = true;
      _flowError = null;
      _interruptedPlayback = false;
      _interruptionMessage = null;
    });
    try {
      var deviceId = session.registeredDevice?.id;
      if (deviceId == null) {
        final devices = await client.listDevices();
        if (devices.isNotEmpty) {
          deviceId = devices.first.id;
        }
      }
      if (deviceId == null) {
        setState(() {
          _flowError = 'Register this mobile device before playing.';
          _loadingFlow = false;
        });
        return;
      }

      final grant = await client.authorizePlayback(
        titleId: title.id,
        profileId: profileId,
        deviceId: deviceId,
        preferredProtocol: 'hls',
      );
      await _playbackController.startSession(grant);
      if (!mounted) return;
      setState(() => _loadingFlow = false);
    } on ApiException catch (err) {
      if (!mounted) return;
      setState(() {
        _flowError = redactPlaybackError(err.message);
        _loadingFlow = false;
      });
    }
  }

  Future<void> _startCheckout(PlanDto plan) async {
    final client = ref.read(tongdonClientProvider);
    final config = ref.read(mobileAppConfigProvider);
    setState(() {
      _loadingFlow = true;
      _flowError = null;
    });
    try {
      final checkout = await client.createCheckoutSession(
        planId: plan.id,
        purchaseType: 'subscription',
        successUrl: '${config.deepLinkScheme}://checkout/success',
        cancelUrl: '${config.deepLinkScheme}://checkout/cancel',
      );
      final ents = await client.listMyEntitlements();
      if (!mounted) return;
      setState(() {
        _pendingCheckout = checkout;
        _entitlements = ents;
        _loadingFlow = false;
      });
    } on ApiException catch (err) {
      if (!mounted) return;
      setState(() {
        _flowError = err.message;
        _loadingFlow = false;
      });
    }
  }

  Future<void> _verifyStoreReceipt() async {
    final store = ref.read(mobileStoreBillingProvider);
    final client = ref.read(tongdonClientProvider);
    final planCode = _plans.isNotEmpty ? _plans.first.code : 'basic-monthly';
    setState(() {
      _loadingFlow = true;
      _flowError = null;
    });
    final res = await store.verifyReceipt(
      StoreReceiptSubmission(
        platform: _nativePlatformName,
        productId: planCode,
        receiptToken: 'sandbox-store-receipt-token',
      ),
    );
    var ents = _entitlements;
    try {
      ents = await client.listMyEntitlements();
    } on ApiException {
      // Retain existing server entitlements if refresh call failed cleanly.
    }
    if (!mounted) return;
    setState(() {
      _storeBillingResult = res;
      _entitlements = ents;
      _loadingFlow = false;
    });
  }

  Future<void> _restoreStorePurchases() async {
    final store = ref.read(mobileStoreBillingProvider);
    final client = ref.read(tongdonClientProvider);
    setState(() {
      _loadingFlow = true;
      _flowError = null;
    });
    final res = await store.restorePurchases(platform: _nativePlatformName);
    var ents = _entitlements;
    try {
      ents = await client.listMyEntitlements();
    } on ApiException {
      // Entitlements stay strictly server-authoritative.
    }
    if (!mounted) return;
    setState(() {
      _storeBillingResult = res;
      _entitlements = ents;
      _loadingFlow = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    final session = ref.watch(sessionControllerProvider);
    final controller = ref.read(sessionControllerProvider.notifier);
    final config = ref.watch(mobileAppConfigProvider);

    if (!session.isAuthenticated) {
      return MobileAuthScreen(
        appName: config.appName,
        emailController: _emailController,
        passwordController: _passwordController,
        busy: session.busy,
        errorMessage: session.errorMessage,
        deepLinkGuardMessage: _deepLinkGuardMessage,
        featuredTitles: _catalog,
        artworkBySlug: _artworkBySlug,
        onLogin: () => controller.login(
          email: _emailController.text.trim(),
          password: _passwordController.text,
        ),
        onRegister: (displayName) async {
          final email = _emailController.text.trim();
          final password = _passwordController.text;
          final name =
              displayName.isEmpty ? email.split('@').first : displayName;
          try {
            await ref.read(tongdonClientProvider).register(
                  email: email,
                  password: password,
                  displayName: name,
                );
            await controller.login(email: email, password: password);
          } on ApiException catch (err) {
            if (mounted) setState(() => _flowError = err.message);
          }
        },
      );
    }

    final appearance = _experienceBootstrap?.appearance;
    final header = _experienceBootstrap?.navigation.header;
    final shellTheme = appearance?.theme.surfaceMode.toLowerCase() == 'light'
        ? TongdonTheme.light()
        : TongdonTheme.dark();
    return Theme(
      key: const Key('mobile-experience-theme'),
      data: shellTheme,
      child: Builder(
        builder: (shellContext) => Scaffold(
          drawer: _mobileNavigationItems.isEmpty
              ? null
              : _buildExperienceDrawer(shellContext),
          appBar: AppBar(
            leading: _mobileNavigationItems.isEmpty
                ? null
                : Builder(
                    builder: (context) => Semantics(
                      button: true,
                      label: 'Open navigation menu',
                      child: IconButton(
                        key: const Key('mobile-experience-navigation'),
                        tooltip: 'Open navigation menu',
                        icon: const Icon(Icons.menu),
                        onPressed: () => Scaffold.of(context).openDrawer(),
                      ),
                    ),
                  ),
            title: Semantics(
              label: header?.logoAlt,
              child: Text(
                header?.logoText.isNotEmpty == true
                    ? header!.logoText
                    : config.appName,
              ),
            ),
            actions: [
              for (final action in header?.actions ?? const [])
                if (action.enabled)
                  TextButton(
                    key: Key('mobile-experience-header-action-${action.id}'),
                    onPressed: () => _handleExperienceHref(
                      action.href ?? _hrefForHeaderAction(action.kind),
                    ),
                    child: Text(action.label),
                  ),
              if (!config.isProduction)
                Padding(
                  padding:
                      const EdgeInsets.only(right: TongdonDesignTokens.space3),
                  child: Center(
                    child: TongdonBadgeTag(
                      label: config.flavor.name.toUpperCase(),
                    ),
                  ),
                ),
            ],
          ),
          body: TongdonArtworkScope(
            artworkBySlug: _artworkBySlug,
            genresBySlug: _genresBySlug,
            synopsisBySlug: _synopsisBySlug,
            child: ClientPlaylistScope(
              slugs: _savedPlaylistSlugs,
              add: _quickAddToPlaylist,
              child: SafeArea(
                child: Padding(
                  padding: const EdgeInsets.all(TongdonDesignTokens.space4),
                  child: _buildTabBody(shellContext, session, controller),
                ),
              ),
            ),
          ),
          bottomNavigationBar: BottomNavigationBar(
            currentIndex: _tabIndex,
            type: BottomNavigationBarType.fixed,
            onTap: (idx) {
              setState(() {
                _tabIndex = idx;
                _flowError = null;
              });
              if (idx == 1) unawaited(_loadBrowse());
              if (idx == 3) unawaited(_loadPlans());
              if (idx == 4) unawaited(_ensurePlaylistsLoaded());
            },
            items: const [
              BottomNavigationBarItem(
                icon: Icon(Icons.person, key: Key('mobile-nav-profiles')),
                label: 'Profiles',
              ),
              BottomNavigationBarItem(
                icon: Icon(Icons.movie, key: Key('mobile-nav-browse')),
                label: 'Browse',
              ),
              BottomNavigationBarItem(
                icon: Icon(Icons.search, key: Key('mobile-nav-search')),
                label: 'Search',
              ),
              BottomNavigationBarItem(
                icon: Icon(Icons.credit_card, key: Key('mobile-nav-plans')),
                label: 'Plans',
              ),
              BottomNavigationBarItem(
                icon: Icon(Icons.queue_music, key: Key('mobile-nav-playlists')),
                label: 'Playlists',
              ),
            ],
          ),
        ),
      ),
    );
  }

  List<ExperienceNavItemDto> get _mobileNavigationItems {
    final items = _experienceBootstrap?.navigation.items ?? const [];
    return items.where(_isMobileNavigationItem).toList()
      ..sort((left, right) => left.sortOrder.compareTo(right.sortOrder));
  }

  bool _isMobileNavigationItem(ExperienceNavItemDto item) =>
      item.isActive &&
      (item.platforms.isEmpty ||
          item.platforms.contains('mobile') ||
          item.platforms.contains('all'));

  Widget _buildExperienceDrawer(BuildContext context) => Drawer(
        child: SafeArea(
          child: ListView(
            padding: const EdgeInsets.symmetric(
              vertical: TongdonDesignTokens.space3,
            ),
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: TongdonDesignTokens.space4,
                  vertical: TongdonDesignTokens.space2,
                ),
                child: Text(
                  _experienceBootstrap?.navigation.header?.logoText ??
                      'Navigation',
                  style: Theme.of(context).textTheme.titleLarge,
                ),
              ),
              for (final item in _mobileNavigationItems)
                _buildNavigationItem(item),
            ],
          ),
        ),
      );

  Widget _buildNavigationItem(ExperienceNavItemDto item) {
    final children = item.children.where(_isMobileNavigationItem).toList()
      ..sort((left, right) => left.sortOrder.compareTo(right.sortOrder));
    if (children.isEmpty) {
      return ListTile(
        key: Key('mobile-experience-nav-${item.id}'),
        title: Text(item.label),
        onTap: () {
          Navigator.of(context).pop();
          unawaited(_loadExperiencePage(item.targetPageSlug));
        },
      );
    }
    return ExpansionTile(
      key: Key('mobile-experience-nav-${item.id}'),
      title: Text(item.label),
      children: [for (final child in children) _buildNavigationItem(child)],
    );
  }

  String? _hrefForHeaderAction(String kind) => switch (kind.toLowerCase()) {
        'home' => '/',
        'browse' => '/browse',
        'search' => '/search',
        'plans' || 'account' => '/plans',
        'profile' || 'profiles' => '/profiles',
        _ => null,
      };

  void _handleExperienceHref(String? href) {
    final destination = href?.trim();
    if (destination == null || destination.isEmpty) return;
    final uri = Uri.tryParse(destination);
    if (uri?.hasScheme == true) return;
    final path = uri?.path ?? destination;
    if (path == '/' || path == '/browse' || path == '/home') {
      setState(() => _tabIndex = 1);
      unawaited(_loadExperiencePage('home'));
    } else if (path.startsWith('/p/')) {
      final slug = path.substring('/p/'.length).split('/').first;
      if (slug.isNotEmpty) {
        setState(() => _tabIndex = 1);
        unawaited(_loadExperiencePage(slug));
      }
    } else if (path.startsWith('/title/')) {
      final slug = path.substring('/title/'.length).split('/').first;
      if (slug.isNotEmpty) unawaited(_openTitle(slug));
    } else if (path == '/search') {
      setState(() => _tabIndex = 2);
    } else if (path == '/plans' || path == '/account') {
      setState(() => _tabIndex = 3);
      unawaited(_loadPlans());
    } else if (path == '/profiles') {
      setState(() => _tabIndex = 0);
    } else {
      final segments =
          path.split('/').where((part) => part.isNotEmpty).toList();
      if (segments.length == 1) {
        setState(() => _tabIndex = 1);
        unawaited(_loadExperiencePage(segments.single));
      }
    }
  }

  List<Widget> _buildExperiencePageContent(
    BuildContext context,
    ExperienceBootstrapDto bootstrap,
  ) {
    final appearance = bootstrap.appearance;
    final linked = clientPageIsLinked(bootstrap);
    final sections = linked || _catalog.isEmpty
        ? bootstrap.page.sections
        : buildClientFallbackSections(
            target: TongdonPageTarget.parse(_requestedPageSlug),
            catalog: _catalog,
            continueWatching: _continueWatching,
            platformLabel: 'mobile',
          );
    return [
      if (appearance.theme.bannerText.isNotEmpty)
        Container(
          key: const Key('mobile-experience-theme-banner'),
          margin: const EdgeInsets.only(bottom: TongdonDesignTokens.space3),
          padding: const EdgeInsets.all(TongdonDesignTokens.space3),
          decoration: BoxDecoration(
            color: TongdonDesignTokens.accentTint,
            border: Border.all(color: TongdonDesignTokens.accent),
          ),
          child: appearance.theme.bannerHref == null
              ? Text(appearance.theme.bannerText)
              : TextButton(
                  onPressed: () =>
                      _handleExperienceHref(appearance.theme.bannerHref),
                  child: Text(appearance.theme.bannerText),
                ),
        ),
      if (sections.isEmpty)
        const Padding(
          padding: EdgeInsets.symmetric(vertical: TongdonDesignTokens.space4),
          child: Center(child: Text('This page has no content yet.')),
        )
      else
        ExperiencePageRenderer(
          sections: sections,
          onTitleSelected: (title) => unawaited(_openTitle(title.slug)),
          onContinueWatching: (title) => unawaited(_openTitle(title.slug)),
          onCtaSelected: _handleExperienceHref,
          onGenreSelected: (genre) {
            setState(() {
              _searchController.text = genre;
              _tabIndex = 2;
            });
          },
        ),
      if (_continueWatching.isNotEmpty) ...[
        const SizedBox(height: TongdonDesignTokens.space3),
        Semantics(header: true, child: const Text('Continue Watching')),
        for (final item in _continueWatching)
          Semantics(
            button: true,
            label: 'Resume ${item.title.title}',
            child: ListTile(
              title: Text(item.title.title),
              subtitle: Text(
                '${item.positionSeconds}s / ${item.durationSeconds}s',
              ),
              onTap: () => unawaited(_openTitle(item.title.slug)),
            ),
          ),
      ],
      if (appearance.footer case final ExperienceFooterConfigDto footer)
        _buildExperienceFooter(context, footer),
    ];
  }

  Widget _buildExperienceFooter(
    BuildContext context,
    ExperienceFooterConfigDto footer,
  ) =>
      Padding(
        key: const Key('mobile-experience-footer'),
        padding: const EdgeInsets.only(top: TongdonDesignTokens.space4),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Divider(),
            Text(footer.companyName,
                style: Theme.of(context).textTheme.titleMedium),
            const SizedBox(height: TongdonDesignTokens.space1),
            Text(footer.companyDescription),
            for (final column in footer.columns) ...[
              const SizedBox(height: TongdonDesignTokens.space3),
              Text(column.title, style: Theme.of(context).textTheme.titleSmall),
              for (final link in column.links)
                TextButton(
                  key: Key('mobile-experience-footer-link-${link.id}'),
                  onPressed: () => _handleExperienceHref(link.href),
                  child: Text(link.label),
                ),
            ],
            const SizedBox(height: TongdonDesignTokens.space2),
            Text(footer.copyrightText,
                style: Theme.of(context).textTheme.bodySmall),
          ],
        ),
      );

  Widget _buildTabBody(
    BuildContext context,
    SessionState session,
    SessionController controller,
  ) {
    if (_tabIndex == 1) {
      if (_loadingFlow) {
        return const Center(
          child: CircularProgressIndicator(
            key: Key('mobile-experience-loading'),
            semanticsLabel: 'Loading page',
          ),
        );
      }
      if (_pageUnavailable) {
        return Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text('Page unavailable',
                  style: Theme.of(context).textTheme.titleLarge),
              if (_flowError != null) ...[
                const SizedBox(height: TongdonDesignTokens.space2),
                Text(_flowError!, textAlign: TextAlign.center),
              ],
              const SizedBox(height: TongdonDesignTokens.space3),
              TextButton(
                onPressed: () => unawaited(_loadExperiencePage('home')),
                child: const Text('Return to Home'),
              ),
            ],
          ),
        );
      }
      if (_selectedTitle != null) {
        return MobileTitleDetailView(
          title: _selectedTitle!,
          extras: _selectedTitleExtras,
          playbackController: _playbackController,
          loading: _loadingFlow,
          resumeRecord: _selectedTitleResume,
          errorMessage: _flowError,
          interruptionMessage: _interruptionMessage,
          isSavedInPlaylist:
              _savedPlaylistSlugs.contains(_selectedTitle!.slug),
          onBack: () => setState(() {
            _selectedTitle = null;
            _selectedTitleExtras = TongdonTitleExtras.empty;
            _selectedTitleResume = null;
          }),
          onWatch: () => unawaited(_startPlayback(_selectedTitle!)),
          onResumeInterrupted: () => unawaited(_resumeInterruptedPlayback()),
          onAddToPlaylist: () => unawaited(
            _quickAddToPlaylist(
              TitleSummaryDto(
                id: _selectedTitle!.id,
                slug: _selectedTitle!.slug,
                type: _selectedTitle!.type,
                title: _selectedTitle!.title,
                maturityRating: _selectedTitle!.maturityRating,
                synopsis: _selectedTitle!.synopsis,
              ),
            ),
          ),
        );
      }
      if (_requestedPageSlug == 'live-tv' &&
          !clientPageIsLinked(_experienceBootstrap)) {
        return MobileLiveTvView(
          channels: _liveTvChannels,
          loading: _liveTvLoading,
          onRefresh: () => unawaited(_loadLiveTvSchedule()),
        );
      }
      return ListView(
        children: [
          if (_experienceBootstrap
              case final ExperienceBootstrapDto bootstrap)
            ..._buildExperiencePageContent(context, bootstrap)
          else if (_flowError != null) ...[
            TongdonStateBanner(message: _flowError!, isError: true),
            TextButton.icon(
              key: const Key('mobile-experience-retry'),
              onPressed: () => unawaited(
                _loadExperiencePage(_requestedPageSlug),
              ),
              icon: const Icon(Icons.refresh),
              label: const Text('Retry'),
            ),
          ] else
            const Center(child: Text('Select Browse to load a page.')),
        ],
      );
    }

    if (_tabIndex == 4) {
      return MobilePlaylistsView(
        playlists: _playlists,
        onCreate: _createPlaylist,
        onToggleFavorite: _togglePlaylistFavorite,
        onDelete: _deletePlaylist,
        onRemoveItem: _removePlaylistItem,
        onClearItems: _clearPlaylistItems,
        onPlayTitle: (title) => unawaited(_openTitle(title.slug)),
      );
    }

    if (_tabIndex == 2) {
      return ListView(
        children: [
          Wrap(
            spacing: TongdonDesignTokens.space2,
            runSpacing: TongdonDesignTokens.space2,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              SizedBox(
                width: 240,
                child: Semantics(
                  textField: true,
                  label: 'Search catalog',
                  child: TextField(
                    key: const Key('mobile-search-input'),
                    controller: _searchController,
                    decoration:
                        const InputDecoration(labelText: 'Search catalog'),
                  ),
                ),
              ),
              Semantics(
                button: true,
                label: 'Submit catalog search',
                child: TongdonButton(
                  label: 'Go',
                  loading: _loadingFlow,
                  onPressed: () async {
                    final q = _searchController.text.trim();
                    if (q.isEmpty) return;
                    final res =
                        await ref.read(tongdonClientProvider).searchCatalog(q);
                    if (mounted) setState(() => _searchResults = res);
                  },
                ),
              ),
            ],
          ),
          const SizedBox(height: TongdonDesignTokens.space3),
          for (final item in _searchResults)
            Semantics(
              button: true,
              label: 'Open ${item.title}',
              child: ListTile(
                title: Text(item.title),
                subtitle: Text('${item.type} · ${item.maturityRating}'),
                onTap: () => unawaited(_openTitle(item.slug)),
              ),
            ),
        ],
      );
    }

    if (_tabIndex == 3) {
      final activeEnt = _entitlements.any((e) => e.status == 'active');
      return ListView(
        children: [
          if (_pendingCheckout != null && !activeEnt)
            TongdonStateBanner(
              message:
                  'Pending webhook confirmation for ${_pendingCheckout!.checkoutSessionId} (${_pendingCheckout!.provider}).',
            ),
          if (activeEnt)
            const TongdonStateBanner(message: 'Subscription active.'),
          if (_storeBillingResult != null) ...[
            const SizedBox(height: TongdonDesignTokens.space2),
            TongdonStateBanner(
              key: const Key('mobile-store-billing-banner'),
              message: _storeBillingResult!.message,
              isError: _storeBillingResult!.state == StoreBillingState.failed,
            ),
          ],
          const SizedBox(height: TongdonDesignTokens.space3),
          for (final plan in _plans)
            Card(
              child: Padding(
                padding: const EdgeInsets.all(TongdonDesignTokens.space3),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(plan.name,
                        style: Theme.of(context).textTheme.titleMedium),
                    Text(
                      '\$${(plan.priceMinor / 100).toStringAsFixed(2)} ${plan.currency} / ${plan.billingInterval}',
                    ),
                    const SizedBox(height: TongdonDesignTokens.space2),
                    Semantics(
                      button: true,
                      label: 'Subscribe to ${plan.name}',
                      child: TongdonButton(
                        key: Key('mobile-subscribe-${plan.id}'),
                        label: 'Subscribe ${plan.name}',
                        loading: _loadingFlow,
                        onPressed: () => unawaited(_startCheckout(plan)),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          const SizedBox(height: TongdonDesignTokens.space3),
          Semantics(
            button: true,
            label: 'Verify store receipt',
            child: TongdonButton(
              key: const Key('mobile-verify-receipt'),
              label: 'Verify Store Receipt',
              loading: _loadingFlow,
              onPressed: () => unawaited(_verifyStoreReceipt()),
            ),
          ),
          const SizedBox(height: TongdonDesignTokens.space2),
          Semantics(
            button: true,
            label: 'Restore purchases',
            child: TongdonButton(
              key: const Key('mobile-restore-purchases'),
              label: 'Restore Purchases / Refresh',
              loading: _loadingFlow,
              onPressed: () => unawaited(_restoreStorePurchases()),
            ),
          ),
          if (_flowError != null) ...[
            const SizedBox(height: TongdonDesignTokens.space3),
            TongdonStateBanner(message: _flowError!, isError: true),
          ],
        ],
      );
    }

    return ListView(
      children: [
        Semantics(
          header: true,
          child: const Text('Select Profile'),
        ),
        const SizedBox(height: TongdonDesignTokens.space2),
        for (final profile in session.profiles)
          Semantics(
            button: true,
            selected: session.activeProfile?.id == profile.id,
            label: 'Select profile ${profile.displayName}',
            child: ListTile(
              title: Text(profile.displayName),
              subtitle: Text(
                  '${profile.maturityRating}${profile.isKids ? ' · Kids' : ''}'),
              selected: session.activeProfile?.id == profile.id,
              onTap: () => controller.selectProfile(profile),
            ),
          ),
        if (session.activeProfile != null)
          Text('Active profile: ${session.activeProfile!.displayName}'),
        const SizedBox(height: TongdonDesignTokens.space4),
        Semantics(
          button: true,
          label: 'Register this mobile device',
          child: TongdonButton(
            key: const Key('mobile-register-device'),
            label: 'Register this mobile device',
            loading: session.busy,
            onPressed: () => controller.registerDevice(
              DeviceRegistrationDto(
                fingerprint: 'mobile-device-1',
                platform: _nativePlatformName,
                displayName: 'Mobile Phone',
              ),
            ),
          ),
        ),
        if (session.errorMessage != null) ...[
          const SizedBox(height: TongdonDesignTokens.space3),
          TongdonStateBanner(message: session.errorMessage!, isError: true),
        ],
      ],
    );
  }
}
