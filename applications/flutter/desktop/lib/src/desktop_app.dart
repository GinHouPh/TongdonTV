import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_networking/tongdon_networking.dart';
import 'package:tongdon_playback/tongdon_playback.dart';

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
  late final PlaybackController _playbackController;

  int _selectedIndex = 0;
  HomeExperienceDto? _experience;
  List<ContinueWatchingItemDto> _continueWatching = const [];
  List<TitleSummaryDto> _searchResults = const [];
  TitleDetailDto? _selectedTitle;
  List<PlanDto> _plans = const [];
  List<EntitlementDto> _entitlements = const [];
  CheckoutResponseDto? _pendingCheckout;
  String? _flowError;
  bool _loadingFlow = false;

  @override
  void initState() {
    super.initState();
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
  }

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    _searchController.dispose();
    _searchFocusNode.dispose();
    _playbackController.dispose();
    super.dispose();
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
    final state = _playbackController.value;
    if (state.sessionId == null) return;
    if (state.phase == PlaybackPhase.playing) {
      unawaited(_playbackController.pause());
    } else if (state.phase == PlaybackPhase.paused) {
      unawaited(_playbackController.play());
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
        _selectedIndex = 3;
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
        preferredProtocol: 'hls',
      );
      await _playbackController.startSession(grant);
      if (!mounted) return;
      setState(() => _loadingFlow = false);
    } on ApiException catch (err) {
      if (!mounted) return;
      setState(() {
        _flowError = err.message;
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
        _flowError = err.message;
        _loadingFlow = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = ref.watch(sessionControllerProvider);
    final controller = ref.read(sessionControllerProvider.notifier);

    return CallbackShortcuts(
      bindings: <ShortcutActivator, VoidCallback>{
        const SingleActivator(LogicalKeyboardKey.keyK, control: true): _openSearch,
        const SingleActivator(LogicalKeyboardKey.digit1, control: true): () => _selectDestination(0),
        const SingleActivator(LogicalKeyboardKey.digit2, control: true): _openSearch,
        const SingleActivator(LogicalKeyboardKey.digit3, control: true): () => _selectDestination(2),
        const SingleActivator(LogicalKeyboardKey.digit4, control: true): () => _selectDestination(3),
        const SingleActivator(LogicalKeyboardKey.digit5, control: true): () => _selectDestination(4),
        const SingleActivator(LogicalKeyboardKey.space): _togglePlayPause,
      },
      child: Focus(
        autofocus: true,
        child: Scaffold(
          appBar: AppBar(
            title: const Text('TongdonTV Desktop'),
            actions: [
              if (session.isAuthenticated)
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: TongdonDesignTokens.space4),
                  child: Center(
                    child: Text(
                      'Ctrl+K Search · Space Play/Pause',
                      style: Theme.of(context).textTheme.bodySmall,
                    ),
                  ),
                ),
            ],
          ),
          body: session.isAuthenticated
              ? Row(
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
                      destinations: const [
                        NavigationRailDestination(
                          icon: Icon(Icons.home_outlined),
                          selectedIcon: Icon(Icons.home),
                          label: Text('Home'),
                        ),
                        NavigationRailDestination(
                          icon: Icon(Icons.search_outlined),
                          selectedIcon: Icon(Icons.search),
                          label: Text('Search'),
                        ),
                        NavigationRailDestination(
                          icon: Icon(Icons.devices_outlined),
                          selectedIcon: Icon(Icons.devices),
                          label: Text('Devices'),
                        ),
                        NavigationRailDestination(
                          icon: Icon(Icons.movie_outlined, key: Key('desktop-nav-browse')),
                          selectedIcon: Icon(Icons.movie),
                          label: Text('Browse'),
                        ),
                        NavigationRailDestination(
                          icon: Icon(Icons.credit_card_outlined, key: Key('desktop-nav-plans')),
                          selectedIcon: Icon(Icons.credit_card),
                          label: Text('Plans'),
                        ),
                      ],
                    ),
                    const VerticalDivider(width: 1),
                    Expanded(
                      child: Padding(
                        padding: const EdgeInsets.all(TongdonDesignTokens.space5),
                        child: _buildAuthenticatedView(session, controller),
                      ),
                    ),
                  ],
                )
              : Center(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 420),
                    child: Padding(
                      padding: const EdgeInsets.all(TongdonDesignTokens.space5),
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
    );
  }

  Widget _buildAuthenticatedView(SessionState session, SessionController controller) {
    if (_selectedIndex == 1) {
      return ListView(
        children: [
          Text('Search Catalog', style: Theme.of(context).textTheme.headlineSmall),
          const SizedBox(height: TongdonDesignTokens.space3),
          Row(
            children: [
              Expanded(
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
              const SizedBox(width: TongdonDesignTokens.space2),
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
          Text('Registered Devices', style: Theme.of(context).textTheme.headlineSmall),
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
          const SizedBox(height: TongdonDesignTokens.space4),
          Align(
            alignment: Alignment.centerLeft,
            child: TongdonButton(
              key: const Key('desktop-register-device'),
              label: 'Register workstation',
              loading: session.busy,
              onPressed: () => controller.registerDevice(
                const DeviceRegistrationDto(
                  fingerprint: 'desktop-win-1',
                  platform: 'windows',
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
            Row(
              children: [
                TextButton(
                  onPressed: () => setState(() => _selectedTitle = null),
                  child: const Text('Back to Browse'),
                ),
                const Spacer(),
                Text('${_selectedTitle!.type} · ${_selectedTitle!.maturityRating}'),
              ],
            ),
            Text(_selectedTitle!.title, style: Theme.of(context).textTheme.headlineSmall),
            if (_selectedTitle!.synopsis != null) ...[
              const SizedBox(height: TongdonDesignTokens.space2),
              Text(_selectedTitle!.synopsis!),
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
                    Text('\$${(plan.priceMinor / 100).toStringAsFixed(2)} ${plan.currency} / ${plan.billingInterval}'),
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
              const DeviceRegistrationDto(
                fingerprint: 'desktop-win-1',
                platform: 'windows',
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
