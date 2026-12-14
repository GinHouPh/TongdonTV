import 'dart:async';
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_networking/tongdon_networking.dart';
import 'package:tongdon_playback/tongdon_playback.dart';

import 'desktop_hardening.dart';

/// Root Flutter desktop application shell for Windows, macOS, and Linux targets.
class TongdonDesktopApp extends ConsumerWidget {
  const TongdonDesktopApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return MaterialApp(
      title: 'TongdonTV Desktop',
      theme: TongdonTheme.dark(),
      home: const _DesktopShell(),
    );
  }
}

class _DesktopShell extends ConsumerStatefulWidget {
  const _DesktopShell();

  @override
  ConsumerState<_DesktopShell> createState() => _DesktopShellState();
}

class _DesktopShellState extends ConsumerState<_DesktopShell> {
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _searchController = TextEditingController();
  final _searchFocusNode = FocusNode();
  final _browseReturnFocusNode = FocusNode();
  late final PlaybackController _playbackController;

  int _selectedIndex = 0;
  HomeExperienceDto? _experience;
  List<ContinueWatchingItemDto> _continueWatching = const [];
  List<TitleSummaryDto> _searchResults = const [];
  TitleDetailDto? _selectedTitle;
  List<PlanDto> _plans = const [];
  List<EntitlementDto> _entitlements = const [];
  CheckoutResponseDto? _pendingCheckout;
  int? _savedResumeSeconds;
  String? _flowError;
  bool _loadingFlow = false;

  bool get _isEditingText {
    final focus = FocusManager.instance.primaryFocus;
    final widget = focus?.context?.widget;
    return widget is EditableText;
  }

  @override
  void initState() {
    super.initState();
    final client = ref.read(tongdonClientProvider);
    _playbackController = PlaybackController(
      onHeartbeat: ({
        required String sessionId,
        required int positionSeconds,
        required int durationSeconds,
      }) async {
        await _persistCurrentPosition(
          positionSeconds: positionSeconds,
          durationSeconds: durationSeconds,
        );
        await client.heartbeatPlayback(
          sessionId: sessionId,
          positionSeconds: positionSeconds,
          durationSeconds: durationSeconds,
        );
      },
      onStop: ({required String sessionId, required int positionSeconds}) async {
        await _persistCurrentPosition(
          positionSeconds: positionSeconds,
          durationSeconds: _playbackController.value.durationSeconds,
        );
        await client.stopPlayback(sessionId: sessionId, positionSeconds: positionSeconds);
      },
    );
  }

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    _searchController.dispose();
    _searchFocusNode.dispose();
    _browseReturnFocusNode.dispose();
    _playbackController.dispose();
    super.dispose();
  }

  Future<void> _persistCurrentPosition({
    required int positionSeconds,
    required int durationSeconds,
  }) async {
    final title = _selectedTitle;
    if (title == null || positionSeconds <= 0) return;
    final store = ref.read(desktopResumeStoreProvider);
    await store.save(
      DesktopResumeRecord(
        titleSlug: title.slug,
        positionSeconds: positionSeconds,
        durationSeconds: durationSeconds,
        updatedAtIso: DateTime.now().toUtc().toIso8601String(),
      ),
    );
  }

  void _openSearch() {
    setState(() {
      _selectedIndex = 1;
      _flowError = null;
    });
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        _searchFocusNode.requestFocus();
      }
    });
  }

  void _selectDestination(int index) {
    setState(() {
      _selectedIndex = index;
      _flowError = null;
    });
    if (index == 3) unawaited(_loadBrowse());
    if (index == 4) unawaited(_loadPlans());
  }

  void _togglePlayPause() {
    if (_isEditingText) return;
    final state = _playbackController.value;
    if (state.sessionId == null) return;
    if (state.phase == PlaybackPhase.playing) {
      unawaited(_playbackController.pause());
    } else if (state.phase == PlaybackPhase.paused) {
      unawaited(_playbackController.play());
    }
  }

  void _seekRelative(int deltaSeconds) {
    if (_isEditingText) return;
    final state = _playbackController.value;
    if (state.sessionId == null) return;
    final nextPos = (state.positionSeconds + deltaSeconds).clamp(0, 86400);
    unawaited(
      _playbackController.seekSeconds(nextPos).then(
            (_) => _persistCurrentPosition(
              positionSeconds: nextPos,
              durationSeconds: state.durationSeconds,
            ),
          ),
    );
  }

  void _cycleCaptions() {
    if (_isEditingText) return;
    final state = _playbackController.value;
    if (state.sessionId == null || state.captions.isEmpty) return;
    final next = state.activeCaptionLanguage == null ? state.captions.first.language : null;
    unawaited(_playbackController.selectCaption(next));
  }

  void _cycleAudio() {
    if (_isEditingText) return;
    final state = _playbackController.value;
    if (state.sessionId == null || state.audioLanguages.isEmpty) return;
    final idx = state.audioLanguages.indexOf(state.activeAudioLanguage);
    final next = state.audioLanguages[(idx + 1) % state.audioLanguages.length];
    unawaited(_playbackController.selectAudio(next));
  }

  void _handleEscape() {
    if (_selectedIndex == 3 && _selectedTitle != null) {
      setState(() {
        _selectedTitle = null;
        _savedResumeSeconds = null;
      });
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) {
          _browseReturnFocusNode.requestFocus();
        }
      });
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
      final exp = await client.getHomeExperience(platform: 'desktop', profileId: profileId);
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
        _flowError = sanitizeDesktopError(err.message);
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
        _flowError = sanitizeDesktopError(err.message);
        _loadingFlow = false;
      });
    }
  }

  Future<void> _openTitle(String slug) async {
    final client = ref.read(tongdonClientProvider);
    final resumeStore = ref.read(desktopResumeStoreProvider);
    final profileId = ref.read(sessionControllerProvider).activeProfile?.id;
    setState(() {
      _loadingFlow = true;
      _flowError = null;
    });
    try {
      final detail = await client.getTitleDetail(slug, profileId: profileId);
      final saved = await resumeStore.load(detail.slug);
      if (!mounted) return;
      setState(() {
        _selectedTitle = detail;
        _savedResumeSeconds =
            (saved != null && saved.positionSeconds > 0) ? saved.positionSeconds : null;
        _selectedIndex = 3;
        _loadingFlow = false;
      });
    } on ApiException catch (err) {
      if (!mounted) return;
      setState(() {
        _flowError = sanitizeDesktopError(err.message);
        _loadingFlow = false;
      });
    }
  }

  Future<void> _startPlayback(TitleDetailDto title) async {
    final client = ref.read(tongdonClientProvider);
    final session = ref.read(sessionControllerProvider);
    final codecMatrix = DesktopCodecMatrix.forOs(ref.read(desktopOsTargetProvider));
    final profileId = session.activeProfile?.id;
    if (profileId == null) {
      setState(() => _flowError = 'Select a viewer profile before watching.');
      return;
    }

    setState(() {
      _loadingFlow = true;
      _flowError = null;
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
          _flowError = 'Register this workstation before playing.';
          _loadingFlow = false;
        });
        return;
      }

      final grant = await client.authorizePlayback(
        titleId: title.id,
        profileId: profileId,
        deviceId: deviceId,
        preferredProtocol: codecMatrix.preferredProtocol,
      );
      await _playbackController.startSession(grant);
      if (_savedResumeSeconds != null && _savedResumeSeconds! > 0) {
        await _playbackController.seekSeconds(_savedResumeSeconds!);
      }
      if (!mounted) return;
      setState(() => _loadingFlow = false);
    } on ApiException catch (err) {
      if (!mounted) return;
      setState(() {
        _flowError = sanitizeDesktopError(err.message);
        _loadingFlow = false;
      });
    }
  }

  Future<void> _startCheckout(PlanDto plan) async {
    final client = ref.read(tongdonClientProvider);
    setState(() {
      _loadingFlow = true;
      _flowError = null;
    });
    try {
      final checkout = await client.createCheckoutSession(
        planId: plan.id,
        purchaseType: 'subscription',
        successUrl: 'tongdontv://checkout/success',
        cancelUrl: 'tongdontv://checkout/cancel',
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
        _flowError = sanitizeDesktopError(err.message);
        _loadingFlow = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = ref.watch(sessionControllerProvider);
    final controller = ref.read(sessionControllerProvider.notifier);
    final osTarget = ref.watch(desktopOsTargetProvider);
    final codecMatrix = DesktopCodecMatrix.forOs(osTarget);
    final viewportSize = MediaQuery.sizeOf(context);
    final compact = DesktopWindowPolicy.isCompactLayout(viewportSize);

    return CallbackShortcuts(
      bindings: <ShortcutActivator, VoidCallback>{
        const SingleActivator(LogicalKeyboardKey.keyK, control: true): _openSearch,
        const SingleActivator(LogicalKeyboardKey.digit1, control: true): () => _selectDestination(0),
        const SingleActivator(LogicalKeyboardKey.digit2, control: true): _openSearch,
        const SingleActivator(LogicalKeyboardKey.digit3, control: true): () => _selectDestination(2),
        const SingleActivator(LogicalKeyboardKey.digit4, control: true): () => _selectDestination(3),
        const SingleActivator(LogicalKeyboardKey.digit5, control: true): () => _selectDestination(4),
        const SingleActivator(LogicalKeyboardKey.space): _togglePlayPause,
        const SingleActivator(LogicalKeyboardKey.keyK): _togglePlayPause,
        const SingleActivator(LogicalKeyboardKey.arrowRight): () => _seekRelative(10),
        const SingleActivator(LogicalKeyboardKey.arrowLeft): () => _seekRelative(-10),
        const SingleActivator(LogicalKeyboardKey.keyC): _cycleCaptions,
        const SingleActivator(LogicalKeyboardKey.keyA): _cycleAudio,
        const SingleActivator(LogicalKeyboardKey.escape): _handleEscape,
      },
      child: FocusTraversalGroup(
        policy: OrderedTraversalPolicy(),
        child: Focus(
          autofocus: true,
          child: Scaffold(
            appBar: AppBar(
              title: const Text('TongdonTV Desktop'),
              actions: [
                if (session.isAuthenticated && !compact)
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: TongdonDesignTokens.space4),
                    child: Center(
                      child: Text(
                        '${osTarget.name.toUpperCase()} (${codecMatrix.preferredProtocol.toUpperCase()}) · Space Play · ←/→ Seek · C/A Tracks · Esc Back',
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                    ),
                  ),
              ],
            ),
            body: SafeArea(
              child: session.isAuthenticated
                  ? _buildShellBody(session, controller, codecMatrix, compact)
                  : Center(
                      child: SingleChildScrollView(
                        padding: const EdgeInsets.all(TongdonDesignTokens.space5),
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(maxWidth: 420),
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              Text(
                                'Sign in to TongdonTV Desktop',
                                style: Theme.of(context).textTheme.headlineSmall,
                              ),
                              const SizedBox(height: TongdonDesignTokens.space4),
                              TextField(
                                key: const Key('desktop-login-email'),
                                controller: _emailController,
                                decoration: const InputDecoration(labelText: 'Email'),
                              ),
                              const SizedBox(height: TongdonDesignTokens.space3),
                              TextField(
                                key: const Key('desktop-login-password'),
                                controller: _passwordController,
                                obscureText: true,
                                decoration: const InputDecoration(labelText: 'Password'),
                              ),
                              const SizedBox(height: TongdonDesignTokens.space4),
                              TongdonButton(
                                key: const Key('desktop-login-submit'),
                                label: 'Sign in',
                                loading: session.busy,
                                onPressed: () => controller.login(
                                  email: _emailController.text.trim(),
                                  password: _passwordController.text,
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
                    ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildShellBody(
    SessionState session,
    SessionController controller,
    DesktopCodecMatrix codecMatrix,
    bool compact,
  ) {
    final destinations = const [
      (Icons.home_outlined, Icons.home, 'Home', null),
      (Icons.search_outlined, Icons.search, 'Search', null),
      (Icons.devices_outlined, Icons.devices, 'Devices', null),
      (Icons.movie_outlined, Icons.movie, 'Browse', Key('desktop-nav-browse')),
      (Icons.credit_card_outlined, Icons.credit_card, 'Plans', Key('desktop-nav-plans')),
    ];

    if (compact) {
      return Column(
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(
              horizontal: TongdonDesignTokens.space3,
              vertical: TongdonDesignTokens.space2,
            ),
            child: Wrap(
              spacing: TongdonDesignTokens.space2,
              runSpacing: TongdonDesignTokens.space2,
              children: [
                for (var i = 0; i < destinations.length; i++)
                  ActionChip(
                    key: destinations[i].$4,
                    label: Text(destinations[i].$3),
                    avatar: Icon(
                      _selectedIndex == i ? destinations[i].$2 : destinations[i].$1,
                      size: 16,
                    ),
                    onPressed: () => i == 1 ? _openSearch() : _selectDestination(i),
                  ),
              ],
            ),
          ),
          const Divider(height: 1),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.all(TongdonDesignTokens.space3),
              child: _buildAuthenticatedView(session, controller, codecMatrix),
            ),
          ),
        ],
      );
    }

    return Row(
      children: [
        NavigationRail(
          selectedIndex: _selectedIndex,
          onDestinationSelected: (index) {
            if (index == 1) {
              _openSearch();
            } else {
              _selectDestination(index);
            }
          },
          labelType: NavigationRailLabelType.all,
          destinations: [
            for (final dest in destinations)
              NavigationRailDestination(
                icon: Icon(dest.$1, key: dest.$4),
                selectedIcon: Icon(dest.$2),
                label: Text(dest.$3),
              ),
          ],
        ),
        const VerticalDivider(width: 1),
        Expanded(
          child: Padding(
            padding: const EdgeInsets.all(TongdonDesignTokens.space5),
            child: _buildAuthenticatedView(session, controller, codecMatrix),
          ),
        ),
      ],
    );
  }

  Widget _buildAuthenticatedView(
    SessionState session,
    SessionController controller,
    DesktopCodecMatrix codecMatrix,
  ) {
    if (_selectedIndex == 1) {
      return ListView(
        children: [
          Text('Search Catalog', style: Theme.of(context).textTheme.headlineSmall),
          const SizedBox(height: TongdonDesignTokens.space3),
          Wrap(
            spacing: TongdonDesignTokens.space2,
            runSpacing: TongdonDesignTokens.space2,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              SizedBox(
                width: 320,
                child: TextField(
                  key: const Key('desktop-search-input'),
                  controller: _searchController,
                  focusNode: _searchFocusNode,
                  decoration: const InputDecoration(
                    labelText: 'Search movies and series (Ctrl+K)',
                    prefixIcon: Icon(Icons.search),
                  ),
                ),
              ),
              TongdonButton(
                label: 'Search',
                loading: _loadingFlow,
                onPressed: () async {
                  final q = _searchController.text.trim();
                  if (q.isEmpty) return;
                  final res = await ref.read(tongdonClientProvider).searchCatalog(q);
                  if (mounted) setState(() => _searchResults = res);
                },
              ),
            ],
          ),
          const SizedBox(height: TongdonDesignTokens.space3),
          for (final item in _searchResults)
            ListTile(
              title: Text(item.title),
              subtitle: Text('${item.type} · ${item.maturityRating}'),
              onTap: () => unawaited(_openTitle(item.slug)),
            ),
          const SizedBox(height: TongdonDesignTokens.space4),
          const TongdonStateBanner(
            message: 'Ctrl+1 Home · Ctrl+2/Ctrl+K Search · Ctrl+3 Devices · Ctrl+4 Browse · Ctrl+5 Plans.',
          ),
        ],
      );
    }

    if (_selectedIndex == 2) {
      return ListView(
        children: [
          Text('Registered Devices & Media Matrix', style: Theme.of(context).textTheme.headlineSmall),
          const SizedBox(height: TongdonDesignTokens.space3),
          if (session.registeredDevice != null)
            ListTile(
              leading: const Icon(Icons.desktop_windows),
              title: Text(session.registeredDevice!.displayName ?? session.registeredDevice!.fingerprint),
              subtitle: Text(
                '${session.registeredDevice!.platform} · ${session.registeredDevice!.fingerprint}',
              ),
            )
          else
            const TongdonStateBanner(message: 'No desktop device registered in this session yet.'),
          const SizedBox(height: TongdonDesignTokens.space3),
          TongdonStateBanner(
            key: const Key('desktop-codec-matrix-banner'),
            message:
                '${codecMatrix.os.name.toUpperCase()}: Preferred ${codecMatrix.preferredProtocol.toUpperCase()} (fallback ${codecMatrix.fallbackProtocols.join(', ')}) · ${codecMatrix.hardwareDecode} · Codecs: ${codecMatrix.supportedCodecs.join(', ')}. ${codecMatrix.drmNote}',
          ),
          const SizedBox(height: TongdonDesignTokens.space4),
          Align(
            alignment: Alignment.centerLeft,
            child: TongdonButton(
              key: const Key('desktop-register-device'),
              label: 'Register workstation',
              loading: session.busy,
              onPressed: () => controller.registerDevice(
                DeviceRegistrationDto(
                  fingerprint: 'desktop-${codecMatrix.os.name}-1',
                  platform: codecMatrix.os.name,
                  displayName: 'Workstation',
                ),
              ),
            ),
          ),
        ],
      );
    }

    if (_selectedIndex == 3) {
      return ListView(
        children: [
          if (_selectedTitle != null) ...[
            Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: TongdonDesignTokens.space2,
              runSpacing: TongdonDesignTokens.space2,
              children: [
                TextButton(
                  onPressed: _handleEscape,
                  child: const Text('Back to Browse'),
                ),
                Text('${_selectedTitle!.type} · ${_selectedTitle!.maturityRating}'),
              ],
            ),
            Text(_selectedTitle!.title, style: Theme.of(context).textTheme.headlineSmall),
            if (_selectedTitle!.synopsis != null) ...[
              const SizedBox(height: TongdonDesignTokens.space2),
              Text(_selectedTitle!.synopsis!),
            ],
            if (_savedResumeSeconds != null) ...[
              const SizedBox(height: TongdonDesignTokens.space2),
              TongdonStateBanner(
                key: const Key('desktop-resume-banner'),
                message: 'Saved progress from previous session: ${_savedResumeSeconds}s.',
              ),
            ],
            const SizedBox(height: TongdonDesignTokens.space3),
            Align(
              alignment: Alignment.centerLeft,
              child: TongdonButton(
                key: const Key('desktop-watch-now'),
                label: 'Watch Now',
                loading: _loadingFlow,
                onPressed: () => unawaited(_startPlayback(_selectedTitle!)),
              ),
            ),
            const SizedBox(height: TongdonDesignTokens.space3),
            if (_playbackController.value.sessionId != null) ...[
              TongdonVideoPlayer(controller: _playbackController),
              const SizedBox(height: TongdonDesignTokens.space2),
              Align(
                alignment: Alignment.centerLeft,
                child: TongdonButton(
                  label: 'Stop Playback',
                  onPressed: () => unawaited(_playbackController.stop()),
                ),
              ),
            ],
          ] else ...[
            Focus(
              focusNode: _browseReturnFocusNode,
              child: Text(
                'Browse Catalog',
                style: Theme.of(context).textTheme.headlineSmall,
              ),
            ),
            const SizedBox(height: TongdonDesignTokens.space2),
            if (_continueWatching.isNotEmpty) ...[
              Text('Continue Watching', style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: TongdonDesignTokens.space2),
              for (final item in _continueWatching)
                ListTile(
                  title: Text(item.title.title),
                  subtitle: Text('${item.positionSeconds}s / ${item.durationSeconds}s'),
                  onTap: () => unawaited(_openTitle(item.title.slug)),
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

    if (_selectedIndex == 4) {
      final activeEnt = _entitlements.any((e) => e.status == 'active');
      return ListView(
        children: [
          Text('Subscription Plans', style: Theme.of(context).textTheme.headlineSmall),
          const SizedBox(height: TongdonDesignTokens.space3),
          if (_pendingCheckout != null && !activeEnt)
            TongdonStateBanner(
              message:
                  'Pending webhook confirmation for ${_pendingCheckout!.checkoutSessionId} (${_pendingCheckout!.provider}).',
            ),
          if (activeEnt) const TongdonStateBanner(message: 'Subscription active.'),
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
                    TongdonButton(
                      key: Key('desktop-subscribe-${plan.id}'),
                      label: 'Subscribe ${plan.name}',
                      loading: _loadingFlow,
                      onPressed: () => unawaited(_startCheckout(plan)),
                    ),
                  ],
                ),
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
        Text('Profiles', style: Theme.of(context).textTheme.headlineSmall),
        const SizedBox(height: TongdonDesignTokens.space3),
        for (final profile in session.profiles)
          ListTile(
            title: Text(profile.displayName),
            subtitle: Text('${profile.maturityRating}${profile.isKids ? ' · Kids' : ''}'),
            selected: session.activeProfile?.id == profile.id,
            onTap: () => controller.selectProfile(profile),
          ),
        if (session.activeProfile != null) ...[
          const SizedBox(height: TongdonDesignTokens.space2),
          Text('Active profile rating: ${session.activeProfile!.maturityRating}'),
        ],
        const SizedBox(height: TongdonDesignTokens.space4),
        if (session.registeredDevice != null)
          Padding(
            padding: const EdgeInsets.only(bottom: TongdonDesignTokens.space3),
            child: Text(
              'Registered device: ${session.registeredDevice!.displayName ?? session.registeredDevice!.fingerprint}',
            ),
          ),
        Align(
          alignment: Alignment.centerLeft,
          child: TongdonButton(
            key: const Key('desktop-register-device'),
            label: 'Register workstation',
            loading: session.busy,
            onPressed: () => controller.registerDevice(
              DeviceRegistrationDto(
                fingerprint: 'desktop-${codecMatrix.os.name}-1',
                platform: codecMatrix.os.name,
                displayName: 'Workstation',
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
