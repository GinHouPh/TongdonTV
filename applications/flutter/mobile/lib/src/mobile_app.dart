import 'dart:async';
import 'package:flutter/foundation.dart';
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_networking/tongdon_networking.dart';
import 'package:tongdon_playback/tongdon_playback.dart';

import 'flavor_config.dart';
import 'mobile_hardening.dart';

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

class _MobileShellState extends ConsumerState<_MobileShell> with WidgetsBindingObserver {
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _searchController = TextEditingController();

  late final PlaybackController _playbackController;
  late final MobileAudioFocusNotifier _audioFocusNotifier;
  late final MobileDeepLinkNotifier _deepLinkNotifier;
  ProviderSubscription<SessionState>? _sessionSubscription;

  int _tabIndex = 0;

  HomeExperienceDto? _experience;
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
      }) =>
          client.heartbeatPlayback(
        sessionId: sessionId,
        positionSeconds: positionSeconds,
        durationSeconds: durationSeconds,
      ),
      onStop: ({required String sessionId, required int positionSeconds}) =>
          client.stopPlayback(sessionId: sessionId, positionSeconds: positionSeconds),
    );

    _audioFocusNotifier = ref.read(mobileAudioFocusProvider);
    _audioFocusNotifier.addListener(_onAudioFocusEvent);

    _deepLinkNotifier = ref.read(mobileDeepLinkProvider);
    _deepLinkNotifier.addListener(_onIncomingDeepLink);

    _sessionSubscription = ref.listenManual<SessionState>(
      sessionControllerProvider,
      (previous, next) {
        final becameAuthenticated =
            (previous == null || !previous.isAuthenticated) && next.isAuthenticated;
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
    } else if (state == AppLifecycleState.resumed && mounted && _interruptedPlayback) {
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

  Future<void> _handlePlaybackInterruption({required bool autoResumeOnFocusGain}) async {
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
    final route = MobileDeepLinkRoute.parse(uri, expectedScheme: config.deepLinkScheme);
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
        _deepLinkGuardMessage = 'Sign in required before opening requested destination.';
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

  Future<void> _loadBrowse() async {
    final client = ref.read(tongdonClientProvider);
    final profileId = ref.read(sessionControllerProvider).activeProfile?.id;
    setState(() {
      _loadingFlow = true;
      _flowError = null;
    });
    try {
      final exp = await client.getHomeExperience(platform: 'mobile', profileId: profileId);
      var cw = const <ContinueWatchingItemDto>[];
      if (profileId != null) {
        try {
          cw = await client.listContinueWatching(profileId: profileId);
        } on ApiException {
          cw = const [];
        }
      }
      if (!mounted) return;
      setState(() {
        _experience = exp;
        _continueWatching = cw;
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
        _tabIndex = 1;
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
      return Scaffold(
        appBar: AppBar(title: Text(config.appName)),
        body: SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(TongdonDesignTokens.space4),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (_deepLinkGuardMessage != null) ...[
                  TongdonStateBanner(
                    key: const Key('mobile-deeplink-guard-banner'),
                    message: _deepLinkGuardMessage!,
                  ),
                  const SizedBox(height: TongdonDesignTokens.space3),
                ],
                Semantics(
                  textField: true,
                  label: 'Email address',
                  child: TextField(
                    key: const Key('mobile-login-email'),
                    controller: _emailController,
                    keyboardType: TextInputType.emailAddress,
                    decoration: const InputDecoration(labelText: 'Email'),
                  ),
                ),
                const SizedBox(height: TongdonDesignTokens.space3),
                Semantics(
                  textField: true,
                  label: 'Password',
                  child: TextField(
                    key: const Key('mobile-login-password'),
                    controller: _passwordController,
                    obscureText: true,
                    decoration: const InputDecoration(labelText: 'Password'),
                  ),
                ),
                const SizedBox(height: TongdonDesignTokens.space4),
                Semantics(
                  button: true,
                  label: 'Sign in to TongdonTV',
                  excludeSemantics: true,
                  child: TongdonButton(
                    key: const Key('mobile-login-submit'),
                    label: 'Sign in',
                    loading: session.busy,
                    onPressed: () => controller.login(
                      email: _emailController.text.trim(),
                      password: _passwordController.text,
                    ),
                  ),
                ),
                if (session.errorMessage != null) ...[
                  const SizedBox(height: TongdonDesignTokens.space3),
                  TongdonStateBanner(message: session.errorMessage!, isError: true),
                ],
              ],
            ),
          ),
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(
        title: Text(config.appName),
        actions: [
          if (!config.isProduction)
            Padding(
              padding: const EdgeInsets.only(right: TongdonDesignTokens.space3),
              child: Center(child: TongdonBadgeTag(label: config.flavor.name.toUpperCase())),
            ),
        ],
      ),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(TongdonDesignTokens.space4),
          child: _buildTabBody(session, controller),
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
        ],
      ),
    );
  }

  Widget _buildTabBody(SessionState session, SessionController controller) {
    if (_tabIndex == 1) {
      return ListView(
        children: [
          if (_selectedTitle != null) ...[
            Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: TongdonDesignTokens.space2,
              runSpacing: TongdonDesignTokens.space2,
              children: [
                Semantics(
                  button: true,
                  label: 'Back to Browse',
                  child: TextButton(
                    onPressed: () => setState(() => _selectedTitle = null),
                    child: const Text('Back to Browse'),
                  ),
                ),
                Text('${_selectedTitle!.type} · ${_selectedTitle!.maturityRating}'),
              ],
            ),
            const SizedBox(height: TongdonDesignTokens.space2),
            Text(_selectedTitle!.title, style: Theme.of(context).textTheme.headlineSmall),
            if (_selectedTitle!.synopsis != null) ...[
              const SizedBox(height: TongdonDesignTokens.space2),
              Text(_selectedTitle!.synopsis!),
            ],
            const SizedBox(height: TongdonDesignTokens.space3),
            Semantics(
              button: true,
              label: 'Watch ${_selectedTitle!.title}',
              excludeSemantics: true,
              child: TongdonButton(
                key: const Key('mobile-watch-now'),
                label: 'Watch Now',
                loading: _loadingFlow,
                onPressed: () => unawaited(_startPlayback(_selectedTitle!)),
              ),
            ),
            const SizedBox(height: TongdonDesignTokens.space3),
            if (_interruptionMessage != null) ...[
              TongdonStateBanner(
                key: const Key('mobile-interruption-banner'),
                message: _interruptionMessage!,
              ),
              const SizedBox(height: TongdonDesignTokens.space2),
              Semantics(
                button: true,
                label: 'Resume interrupted playback',
                child: TongdonButton(
                  key: const Key('mobile-resume-interrupted'),
                  label: 'Resume Playback',
                  onPressed: () => unawaited(_resumeInterruptedPlayback()),
                ),
              ),
              const SizedBox(height: TongdonDesignTokens.space3),
            ],
            if (_playbackController.value.sessionId != null) ...[
              Semantics(
                container: true,
                label: 'Video player for ${_selectedTitle!.title}',
                child: TongdonVideoPlayer(controller: _playbackController),
              ),
              const SizedBox(height: TongdonDesignTokens.space2),
              Semantics(
                button: true,
                label: 'Stop Playback',
                child: TongdonButton(
                  label: 'Stop Playback',
                  onPressed: () => unawaited(_playbackController.stop()),
                ),
              ),
            ],
          ] else ...[
            if (_continueWatching.isNotEmpty) ...[
              Semantics(
                header: true,
                child: const Text('Continue Watching'),
              ),
              const SizedBox(height: TongdonDesignTokens.space2),
              for (final item in _continueWatching)
                Semantics(
                  button: true,
                  label: 'Resume ${item.title.title}',
                  child: ListTile(
                    title: Text(item.title.title),
                    subtitle: Text('${item.positionSeconds}s / ${item.durationSeconds}s'),
                    onTap: () => unawaited(_openTitle(item.title.slug)),
                  ),
                ),
            ],
            for (final rail in _experience?.rails ?? const <CollectionRailDto>[])
              TongdonMediaRail<TitleSummaryDto>(
                title: rail.title,
                state: rail.items.isEmpty ? RailViewState.empty : RailViewState.populated,
                items: rail.items,
                itemBuilder: (context, item) => TongdonTitleCard(
                  title: item.title,
                  subtitle: '${item.type} · ${item.maturityRating}',
                  onTap: () => unawaited(_openTitle(item.slug)),
                ),
              ),
          ],
          if (_flowError != null) ...[
            const SizedBox(height: TongdonDesignTokens.space3),
            TongdonStateBanner(message: _flowError!, isError: true),
          ],
        ],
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
                    decoration: const InputDecoration(labelText: 'Search catalog'),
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
                    final res = await ref.read(tongdonClientProvider).searchCatalog(q);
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
          if (activeEnt) const TongdonStateBanner(message: 'Subscription active.'),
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
                    Text(plan.name, style: Theme.of(context).textTheme.titleMedium),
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
              subtitle: Text('${profile.maturityRating}${profile.isKids ? ' · Kids' : ''}'),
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
