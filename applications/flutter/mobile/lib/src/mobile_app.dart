import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_networking/tongdon_networking.dart';
import 'package:tongdon_playback/tongdon_playback.dart';

/// Root Flutter Consumer Mobile application (Android / iOS).
class TongdonMobileApp extends ConsumerWidget {
  const TongdonMobileApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return MaterialApp(
      title: 'TongdonTV Mobile',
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

class _MobileShellState extends ConsumerState<_MobileShell> {
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _searchController = TextEditingController();

  late final PlaybackController _playbackController;
  int _tabIndex = 0;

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
    _playbackController.dispose();
    super.dispose();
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

    if (!session.isAuthenticated) {
      return Scaffold(
        appBar: AppBar(title: const Text('TongdonTV Mobile')),
        body: Padding(
          padding: const EdgeInsets.all(TongdonDesignTokens.space4),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextField(
                key: const Key('mobile-login-email'),
                controller: _emailController,
                decoration: const InputDecoration(labelText: 'Email'),
              ),
              const SizedBox(height: TongdonDesignTokens.space3),
              TextField(
                key: const Key('mobile-login-password'),
                controller: _passwordController,
                obscureText: true,
                decoration: const InputDecoration(labelText: 'Password'),
              ),
              const SizedBox(height: TongdonDesignTokens.space4),
              TongdonButton(
                key: const Key('mobile-login-submit'),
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
      );
    }

    return Scaffold(
      appBar: AppBar(title: const Text('TongdonTV Mobile')),
      body: Padding(
        padding: const EdgeInsets.all(TongdonDesignTokens.space4),
        child: _buildTabBody(session, controller),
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
            TongdonButton(
              key: const Key('mobile-watch-now'),
              label: 'Watch Now',
              loading: _loadingFlow,
              onPressed: () => unawaited(_startPlayback(_selectedTitle!)),
            ),
            const SizedBox(height: TongdonDesignTokens.space3),
            if (_playbackController.value.sessionId != null) ...[
              TongdonVideoPlayer(controller: _playbackController),
              const SizedBox(height: TongdonDesignTokens.space2),
              TongdonButton(
                label: 'Stop Playback',
                onPressed: () => unawaited(_playbackController.stop()),
              ),
            ],
          ] else ...[
            if (_continueWatching.isNotEmpty) ...[
              const Text('Continue Watching'),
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

    if (_tabIndex == 2) {
      return ListView(
        children: [
          Row(
            children: [
              Expanded(
                child: TextField(
                  key: const Key('mobile-search-input'),
                  controller: _searchController,
                  decoration: const InputDecoration(labelText: 'Search catalog'),
                ),
              ),
              const SizedBox(width: TongdonDesignTokens.space2),
              TongdonButton(
                label: 'Go',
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
                      key: Key('mobile-subscribe-${plan.id}'),
                      label: 'Subscribe ${plan.name}',
                      loading: _loadingFlow,
                      onPressed: () => unawaited(_startCheckout(plan)),
                    ),
                  ],
                ),
              ),
            ),
          const SizedBox(height: TongdonDesignTokens.space3),
          TongdonButton(
            label: 'Restore Purchases / Refresh',
            onPressed: () => unawaited(_loadPlans()),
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
        const Text('Select Profile'),
        const SizedBox(height: TongdonDesignTokens.space2),
        for (final profile in session.profiles)
          ListTile(
            title: Text(profile.displayName),
            subtitle: Text('${profile.maturityRating}${profile.isKids ? ' · Kids' : ''}'),
            selected: session.activeProfile?.id == profile.id,
            onTap: () => controller.selectProfile(profile),
          ),
        if (session.activeProfile != null)
          Text('Active profile: ${session.activeProfile!.displayName}'),
        const SizedBox(height: TongdonDesignTokens.space4),
        TongdonButton(
          key: const Key('mobile-register-device'),
          label: 'Register this mobile device',
          loading: session.busy,
          onPressed: () => controller.registerDevice(
            const DeviceRegistrationDto(
              fingerprint: 'mobile-device-1',
              platform: 'android',
              displayName: 'Mobile Phone',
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
