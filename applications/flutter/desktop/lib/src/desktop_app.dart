import 'dart:async';
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_networking/tongdon_networking.dart';
import 'package:tongdon_playback/tongdon_playback.dart';

import 'desktop_chrome.dart';
import 'desktop_experience.dart';
import 'desktop_hardening.dart';
import 'desktop_renderer.dart';
import 'desktop_window.dart';

enum _DesktopPanel { search, playlist, account }

/// Root Flutter desktop application shell for Windows, macOS, and Linux targets.
class TongdonDesktopApp extends ConsumerWidget {
  const TongdonDesktopApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return MaterialApp(
      title: 'TongdonTV Desktop',
      debugShowCheckedModeBanner: false,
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

  DesktopPageTarget _target = DesktopPageTarget.home;
  _DesktopPanel? _panel;
  ExperienceBootstrapDto? _bootstrap;
  ExperienceBootstrapDto? _pageBootstrap;
  final Map<String, ExperienceBootstrapDto> _bootstrapCache = {};
  final Set<String> _shownPopupIds = {};
  List<ContinueWatchingItemDto> _continueWatching = const [];
  List<TitleSummaryDto> _searchResults = const [];
  TitleDetailDto? _selectedTitle;
  List<PlanDto> _plans = const [];
  List<EntitlementDto> _entitlements = const [];
  CheckoutResponseDto? _pendingCheckout;
  int? _savedResumeSeconds;
  String? _flowError;
  bool _loadingFlow = false;
  bool _maximized = false;
  bool _bannerDismissed = false;
  String? _selectedGenre;
  int _pageRequestSeq = 0;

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
      onStop: (
          {required String sessionId, required int positionSeconds}) async {
        await _persistCurrentPosition(
          positionSeconds: positionSeconds,
          durationSeconds: _playbackController.value.durationSeconds,
        );
        await client.stopPlayback(
            sessionId: sessionId, positionSeconds: positionSeconds);
      },
    );
    WidgetsBinding.instance.addPostFrameCallback((_) {
      unawaited(_syncWindowState());
    });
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

  Future<void> _syncWindowState() async {
    final maximized = await ref.read(desktopWindowBridgeProvider).isMaximized();
    if (!mounted || maximized == null) return;
    if (maximized != _maximized) {
      setState(() => _maximized = maximized);
    }
  }

  void _minimizeWindow() {
    unawaited(ref.read(desktopWindowBridgeProvider).minimize());
  }

  Future<void> _toggleMaximizeWindow() async {
    final bridge = ref.read(desktopWindowBridgeProvider);
    await bridge.toggleMaximize();
    final maximized = await bridge.isMaximized();
    if (!mounted) return;
    setState(() => _maximized = maximized ?? !_maximized);
  }

  void _closeWindow() {
    unawaited(ref.read(desktopWindowBridgeProvider).close());
  }

  void _startWindowDrag() {
    unawaited(ref.read(desktopWindowBridgeProvider).startDrag());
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
      _panel = _DesktopPanel.search;
      _selectedTitle = null;
      _flowError = null;
    });
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        _searchFocusNode.requestFocus();
      }
    });
  }

  void _openAccountPanel() {
    setState(() {
      _panel = _DesktopPanel.account;
      _selectedTitle = null;
      _flowError = null;
    });
  }

  void _openPlaylistPanel() {
    setState(() {
      _panel = _DesktopPanel.playlist;
      _selectedTitle = null;
      _flowError = null;
    });
    unawaited(_loadPlans());
  }

  void _onHeaderActionSelected(String kind, String? href) {
    switch (kind) {
      case 'search':
        _openSearch();
      case 'library':
        _navigateTo(DesktopPageTarget.parse(href ?? '/browse'));
      case 'playlist':
        _openPlaylistPanel();
      case 'account':
        _openAccountPanel();
      default:
        _handleCta(href);
    }
  }

  void _navigateTo(DesktopPageTarget target) {
    final cached = _bootstrapCache[target.pageSlug];
    setState(() {
      _panel = null;
      _selectedTitle = null;
      _selectedGenre = null;
      _flowError = null;
      _target = target;
      _pageBootstrap = cached;
    });
    unawaited(_loadPage(target));
  }

  void _handleCta(String? href) {
    if (href == null || href.trim().isEmpty) return;
    final target = DesktopPageTarget.parse(href);
    if (target.pageSlug == 'search') {
      _openSearch();
      return;
    }
    if (target.pageSlug == 'account' || target.pageSlug == 'profiles') {
      _openAccountPanel();
      return;
    }
    _navigateTo(target);
  }

  void _handleGenreSelected(String genre) {
    final region = desktopDramaRegionForLabel(genre);
    if (region != null &&
        desktopPageKindFor(_target.pageSlug) == DesktopPageKind.dramas) {
      setState(() {
        _selectedGenre = genre;
        _target = _target.withRegion(region.code);
      });
      return;
    }
    setState(() => _selectedGenre = genre);
  }

  Future<void> _loadPage(DesktopPageTarget target) async {
    final seq = ++_pageRequestSeq;
    final client = ref.read(tongdonClientProvider);
    final profileId = ref.read(sessionControllerProvider).activeProfile?.id;
    if (mounted) {
      setState(() {
        _flowError = null;
        _loadingFlow = true;
      });
    }
    try {
      final bootstrap = await client.getExperienceBootstrap(
        pageSlug: target.pageSlug,
        platform: 'desktop',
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
      if (!mounted || seq != _pageRequestSeq) return;
      setState(() {
        _bootstrapCache[target.pageSlug] = bootstrap;
        _bootstrap = bootstrap;
        _pageBootstrap = bootstrap;
        _continueWatching = cw;
        _loadingFlow = false;
      });
      _maybeShowPopup(bootstrap);
    } on ApiException catch (err) {
      if (!mounted || seq != _pageRequestSeq) return;
      setState(() {
        _flowError = sanitizeDesktopError(err.message);
        _loadingFlow = false;
      });
    } catch (err) {
      if (!mounted || seq != _pageRequestSeq) return;
      setState(() {
        _flowError = sanitizeDesktopError(err);
        _loadingFlow = false;
      });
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
      final hasCta = popup.ctaLabel.trim().isNotEmpty;
      unawaited(
        showDialog<void>(
          context: context,
          builder: (dialogContext) => AlertDialog(
            key: ValueKey('desktop-popup-${popup.id}'),
            backgroundColor: TongdonDesignTokens.surfaceDarkCanvas,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(18),
              side: const BorderSide(color: TongdonDesignTokens.line),
            ),
            title: Text(
              popup.title,
              style: const TextStyle(
                color: TongdonDesignTokens.headline,
                fontWeight: FontWeight.w800,
              ),
            ),
            content: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Text(
                popup.message,
                style: const TextStyle(
                    color: TongdonDesignTokens.body, height: 1.4),
              ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(dialogContext).pop(),
                child: const Text('Dismiss'),
              ),
              if (hasCta)
                FilledButton(
                  onPressed: () {
                    Navigator.of(dialogContext).pop();
                    _handleCta(popup.ctaHref);
                  },
                  child: Text(popup.ctaLabel),
                ),
            ],
          ),
        ),
      );
    });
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

  Future<void> _runSearch() async {
    final q = _searchController.text.trim();
    if (q.isEmpty) return;
    final client = ref.read(tongdonClientProvider);
    setState(() {
      _loadingFlow = true;
      _flowError = null;
    });
    try {
      final res = await client.searchCatalog(q);
      if (!mounted) return;
      setState(() {
        _searchResults = res;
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
        _savedResumeSeconds = (saved != null && saved.positionSeconds > 0)
            ? saved.positionSeconds
            : null;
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
    final codecMatrix =
        DesktopCodecMatrix.forOs(ref.read(desktopOsTargetProvider));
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
    final next = state.activeCaptionLanguage == null
        ? state.captions.first.language
        : null;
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
    if (_selectedTitle != null) {
      setState(() {
        _selectedTitle = null;
        _savedResumeSeconds = null;
      });
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) {
          _browseReturnFocusNode.requestFocus();
        }
      });
    } else if (_panel != null) {
      setState(() {
        _panel = null;
        _flowError = null;
      });
    }
  }

  void _onSessionChanged(SessionState? previous, SessionState next) {
    final wasAuthed = previous?.isAuthenticated ?? false;
    if (next.isAuthenticated && !wasAuthed) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        _navigateTo(DesktopPageTarget.home);
      });
    } else if (!next.isAuthenticated && wasAuthed) {
      _resetAuthenticatedState();
    }
  }

  void _resetAuthenticatedState() {
    _pageRequestSeq++;
    if (_playbackController.value.sessionId != null) {
      unawaited(_playbackController.stop());
    }
    if (!mounted) return;
    setState(() {
      _target = DesktopPageTarget.home;
      _panel = null;
      _bootstrap = null;
      _pageBootstrap = null;
      _bootstrapCache.clear();
      _shownPopupIds.clear();
      _continueWatching = const [];
      _searchResults = const [];
      _selectedTitle = null;
      _plans = const [];
      _entitlements = const [];
      _pendingCheckout = null;
      _savedResumeSeconds = null;
      _flowError = null;
      _loadingFlow = false;
      _bannerDismissed = false;
      _selectedGenre = null;
    });
  }

  List<ExperienceSectionDto> _resolveSections(
      ExperienceBootstrapDto? bootstrap) {
    final authored = bootstrap == null
        ? const <ExperienceSectionDto>[]
        : (bootstrap.page.sections.isNotEmpty
            ? bootstrap.page.sections
            : desktopSectionsFromRails(bootstrap.page.rails));
    if (authored.isNotEmpty) return authored;
    final catalog = <TitleSummaryDto>[];
    final seen = <String>{};
    for (final item in _continueWatching) {
      if (seen.add(item.title.slug)) catalog.add(item.title);
    }
    return buildDesktopFallbackSections(
      target: _target,
      catalog: catalog,
      continueWatching: _continueWatching,
      selectedGenre: _selectedGenre,
    );
  }

  @override
  Widget build(BuildContext context) {
    final session = ref.watch(sessionControllerProvider);
    final controller = ref.read(sessionControllerProvider.notifier);
    ref.listen<SessionState>(sessionControllerProvider, _onSessionChanged);
    final osTarget = ref.watch(desktopOsTargetProvider);
    final codecMatrix = DesktopCodecMatrix.forOs(osTarget);
    final accent = desktopAccentColor(_bootstrap?.appearance);
    final bannerText = _bootstrap?.appearance.theme.bannerText.trim() ?? '';
    final shellRadius = _maximized ? 0.0 : 18.0;

    return CallbackShortcuts(
      bindings: <ShortcutActivator, VoidCallback>{
        const SingleActivator(LogicalKeyboardKey.keyK, control: true):
            _openSearch,
        const SingleActivator(LogicalKeyboardKey.digit1, control: true): () =>
            _navigateTo(DesktopPageTarget.home),
        const SingleActivator(LogicalKeyboardKey.digit2, control: true):
            _openSearch,
        const SingleActivator(LogicalKeyboardKey.digit3, control: true):
            _openAccountPanel,
        const SingleActivator(LogicalKeyboardKey.digit4, control: true): () =>
            _handleCta('/browse'),
        const SingleActivator(LogicalKeyboardKey.digit5, control: true):
            _openPlaylistPanel,
        const SingleActivator(LogicalKeyboardKey.space): _togglePlayPause,
        const SingleActivator(LogicalKeyboardKey.keyK): _togglePlayPause,
        const SingleActivator(LogicalKeyboardKey.arrowRight): () =>
            _seekRelative(10),
        const SingleActivator(LogicalKeyboardKey.arrowLeft): () =>
            _seekRelative(-10),
        const SingleActivator(LogicalKeyboardKey.keyC): _cycleCaptions,
        const SingleActivator(LogicalKeyboardKey.keyA): _cycleAudio,
        const SingleActivator(LogicalKeyboardKey.escape): _handleEscape,
      },
      child: FocusTraversalGroup(
        policy: OrderedTraversalPolicy(),
        child: Focus(
          autofocus: true,
          child: Container(
            key: const Key('desktop-shell-frame'),
            decoration: BoxDecoration(
              color: TongdonDesignTokens.ink,
              borderRadius: BorderRadius.circular(shellRadius),
              border: Border.all(color: TongdonDesignTokens.line),
            ),
            clipBehavior: Clip.antiAlias,
            child: Scaffold(
              backgroundColor: Colors.transparent,
              body: session.isAuthenticated
                  ? Column(
                      children: [
                        DesktopHeader(
                          header: _bootstrap?.navigation.header,
                          navigation:
                              buildDesktopNavigation(_bootstrap?.navigation),
                          activeTarget: _target,
                          accentColor: accent,
                          maximized: _maximized,
                          onHome: () => _navigateTo(DesktopPageTarget.home),
                          onNavSelected: (entry) => _navigateTo(
                              DesktopPageTarget.parse(entry.targetPageSlug)),
                          onActionSelected: (kind) {
                            final actions = desktopHeaderActions(
                                _bootstrap?.navigation.header);
                            final action =
                                actions.where((a) => a.kind == kind).toList();
                            _onHeaderActionSelected(
                              kind,
                              action.isEmpty ? null : action.first.href,
                            );
                          },
                          onMinimize: _minimizeWindow,
                          onToggleMaximize: () =>
                              unawaited(_toggleMaximizeWindow()),
                          onClose: _closeWindow,
                          onDragStart: _startWindowDrag,
                        ),
                        if (bannerText.isNotEmpty && !_bannerDismissed)
                          DesktopAnnouncementBar(
                            text: bannerText,
                            accentColor: accent,
                            onDismiss: () =>
                                setState(() => _bannerDismissed = true),
                          ),
                        Expanded(
                          child: _buildAuthenticatedBody(
                            session,
                            controller,
                            codecMatrix,
                            accent,
                          ),
                        ),
                      ],
                    )
                  : _buildLoginView(session, controller),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildLoginView(SessionState session, SessionController controller) {
    final textScale = MediaQuery.textScalerOf(context).scale(1);
    return DecoratedBox(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF1C0A0E), Color(0xFF0C0C0C), Color(0xFF07070A)],
        ),
      ),
      child: LayoutBuilder(
        builder: (context, constraints) {
          // Keep the sign-in form fully reachable on small windows and at
          // elevated OS text scaling without clipping the submit action.
          final compact = constraints.maxHeight < 640 || textScale > 1.2;
          return SingleChildScrollView(
            padding: EdgeInsets.all(compact ? 12 : TongdonDesignTokens.space5),
            child: ConstrainedBox(
              constraints: BoxConstraints(
                minHeight: (constraints.maxHeight - (compact ? 24 : 48))
                    .clamp(0, double.infinity),
              ),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 420),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      if (!compact) ...[
                        Row(
                          children: [
                            Container(
                              width: 40,
                              height: 40,
                              decoration: BoxDecoration(
                                color: TongdonDesignTokens.accent,
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: const Icon(
                                Icons.play_arrow_rounded,
                                color: TongdonDesignTokens.onAccent,
                                size: 28,
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Text(
                                'TongdonTV Desktop',
                                style: Theme.of(context)
                                    .textTheme
                                    .titleLarge
                                    ?.copyWith(
                                      fontWeight: FontWeight.w900,
                                    ),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: TongdonDesignTokens.space4),
                      ],
                      Text(
                        'Sign in to TongdonTV Desktop',
                        style: compact
                            ? Theme.of(context).textTheme.titleLarge
                            : Theme.of(context).textTheme.headlineSmall,
                      ),
                      SizedBox(
                          height: compact ? 8 : TongdonDesignTokens.space4),
                      TextField(
                        key: const Key('desktop-login-email'),
                        controller: _emailController,
                        decoration: const InputDecoration(labelText: 'Email'),
                      ),
                      SizedBox(
                          height: compact ? 6 : TongdonDesignTokens.space3),
                      TextField(
                        key: const Key('desktop-login-password'),
                        controller: _passwordController,
                        obscureText: true,
                        decoration:
                            const InputDecoration(labelText: 'Password'),
                      ),
                      SizedBox(
                          height: compact ? 8 : TongdonDesignTokens.space4),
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
                        SizedBox(
                            height: compact ? 6 : TongdonDesignTokens.space3),
                        TongdonStateBanner(
                            message: session.errorMessage!, isError: true),
                      ],
                    ],
                  ),
                ),
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildAuthenticatedBody(
    SessionState session,
    SessionController controller,
    DesktopCodecMatrix codecMatrix,
    Color accent,
  ) {
    if (_selectedTitle != null) {
      return _buildTitleView();
    }
    switch (_panel) {
      case _DesktopPanel.search:
        return _buildSearchView();
      case _DesktopPanel.account:
        return _buildAccountView(session, controller, codecMatrix);
      case _DesktopPanel.playlist:
        return _buildPlaylistView();
      case null:
        return _buildPageView(accent);
    }
  }

  Widget _buildPageView(Color accent) {
    final bootstrap = _pageBootstrap;
    final sections = _resolveSections(bootstrap);
    final footer = _bootstrap?.appearance.footer;
    return Focus(
      focusNode: _browseReturnFocusNode,
      child: SingleChildScrollView(
        key: const Key('desktop-page-scroll'),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (_target.pageSlug != 'home' && bootstrap == null && _loadingFlow)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 120),
                child: Center(child: CircularProgressIndicator()),
              )
            else
              DesktopExperienceRenderer(
                sections: sections,
                continueWatching: _continueWatching,
                accentColor: accent,
                selectedGenre: _selectedGenre,
                showContinueWatchingFirst: _target.pageSlug == 'home',
                onTitleSelected: (item) => unawaited(_openTitle(item.slug)),
                onContinueWatching: (item) => unawaited(_openTitle(item.slug)),
                onCtaSelected: _handleCta,
                onGenreSelected: _handleGenreSelected,
              ),
            if (_flowError != null)
              Padding(
                padding:
                    const EdgeInsets.symmetric(horizontal: 32, vertical: 12),
                child: TongdonStateBanner(message: _flowError!, isError: true),
              ),
            if (footer != null)
              DesktopExperienceFooter(footer: footer, accentColor: accent),
            const SizedBox(height: 24),
          ],
        ),
      ),
    );
  }

  Widget _buildTitleView() {
    final title = _selectedTitle!;
    return SingleChildScrollView(
      key: const Key('desktop-title-scroll'),
      padding: const EdgeInsets.all(TongdonDesignTokens.space5),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: TongdonDesignTokens.space2,
            runSpacing: TongdonDesignTokens.space2,
            children: [
              TextButton.icon(
                key: const Key('desktop-title-back'),
                onPressed: _handleEscape,
                icon: const Icon(Icons.arrow_back_rounded, size: 18),
                label: const Text('Back to Browse'),
              ),
              Text('${title.type} | ${title.maturityRating}'),
            ],
          ),
          const SizedBox(height: TongdonDesignTokens.space2),
          Text(title.title, style: Theme.of(context).textTheme.headlineSmall),
          if (title.synopsis != null) ...[
            const SizedBox(height: TongdonDesignTokens.space2),
            Text(title.synopsis!),
          ],
          if (_savedResumeSeconds != null) ...[
            const SizedBox(height: TongdonDesignTokens.space2),
            TongdonStateBanner(
              key: const Key('desktop-resume-banner'),
              message:
                  'Saved progress from previous session: ${_savedResumeSeconds}s.',
            ),
          ],
          const SizedBox(height: TongdonDesignTokens.space3),
          Align(
            alignment: Alignment.centerLeft,
            child: TongdonButton(
              key: const Key('desktop-watch-now'),
              label: 'Watch Now',
              loading: _loadingFlow,
              onPressed: () => unawaited(_startPlayback(title)),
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
          if (_flowError != null) ...[
            const SizedBox(height: TongdonDesignTokens.space3),
            TongdonStateBanner(message: _flowError!, isError: true),
          ],
          const SizedBox(height: TongdonDesignTokens.space3),
          const TongdonStateBanner(
            message:
                'Space/K Play or Pause | Left/Right Seek | C Captions | A Audio | Esc Back.',
          ),
        ],
      ),
    );
  }

  Widget _buildSearchView() {
    return ListView(
      key: const Key('desktop-search-scroll'),
      padding: const EdgeInsets.all(TongdonDesignTokens.space5),
      children: [
        Text('Search Catalog',
            style: Theme.of(context).textTheme.headlineSmall),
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
                textInputAction: TextInputAction.search,
                onSubmitted: (_) => unawaited(_runSearch()),
                decoration: const InputDecoration(
                  labelText: 'Search movies and series (Ctrl+K)',
                  prefixIcon: Icon(Icons.search),
                ),
              ),
            ),
            TongdonButton(
              label: 'Search',
              loading: _loadingFlow,
              onPressed: () => unawaited(_runSearch()),
            ),
          ],
        ),
        const SizedBox(height: TongdonDesignTokens.space3),
        for (final item in _searchResults)
          ListTile(
            title: Text(item.title),
            subtitle: Text('${item.type} | ${item.maturityRating}'),
            onTap: () => unawaited(_openTitle(item.slug)),
          ),
        if (_flowError != null) ...[
          const SizedBox(height: TongdonDesignTokens.space3),
          TongdonStateBanner(message: _flowError!, isError: true),
        ],
        const SizedBox(height: TongdonDesignTokens.space4),
        const TongdonStateBanner(
          message:
              'Ctrl+1 Mix | Ctrl+2/Ctrl+K Search | Ctrl+3 Account | Ctrl+4 Library | Ctrl+5 Playlist.',
        ),
      ],
    );
  }

  Widget _buildAccountView(
    SessionState session,
    SessionController controller,
    DesktopCodecMatrix codecMatrix,
  ) {
    return ListView(
      key: const Key('desktop-account-scroll'),
      padding: const EdgeInsets.all(TongdonDesignTokens.space5),
      children: [
        Text('Profiles', style: Theme.of(context).textTheme.headlineSmall),
        const SizedBox(height: TongdonDesignTokens.space3),
        for (final profile in session.profiles)
          ListTile(
            title: Text(profile.displayName),
            subtitle: Text(
                '${profile.maturityRating}${profile.isKids ? ' | Kids' : ''}'),
            selected: session.activeProfile?.id == profile.id,
            onTap: () => controller.selectProfile(profile),
          ),
        if (session.activeProfile != null) ...[
          const SizedBox(height: TongdonDesignTokens.space2),
          Text(
              'Active profile rating: ${session.activeProfile!.maturityRating}'),
        ],
        const SizedBox(height: TongdonDesignTokens.space4),
        Text(
          'Registered Devices & Media Matrix',
          style: Theme.of(context).textTheme.titleLarge,
        ),
        const SizedBox(height: TongdonDesignTokens.space3),
        if (session.registeredDevice != null)
          ListTile(
            leading: const Icon(Icons.desktop_windows),
            title: Text(
              session.registeredDevice!.displayName ??
                  session.registeredDevice!.fingerprint,
            ),
            subtitle: Text(
              '${session.registeredDevice!.platform} | ${session.registeredDevice!.fingerprint}',
            ),
          )
        else
          const TongdonStateBanner(
              message: 'No desktop device registered in this session yet.'),
        const SizedBox(height: TongdonDesignTokens.space3),
        TongdonStateBanner(
          key: const Key('desktop-codec-matrix-banner'),
          message:
              '${codecMatrix.os.name.toUpperCase()}: Preferred ${codecMatrix.preferredProtocol.toUpperCase()} (fallback ${codecMatrix.fallbackProtocols.join(', ')}) | ${codecMatrix.hardwareDecode} | Codecs: ${codecMatrix.supportedCodecs.join(', ')}. ${codecMatrix.drmNote}',
        ),
        const SizedBox(height: TongdonDesignTokens.space4),
        Wrap(
          spacing: TongdonDesignTokens.space3,
          runSpacing: TongdonDesignTokens.space2,
          children: [
            TongdonButton(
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
            TongdonButton(
              key: const Key('desktop-sign-out'),
              label: 'Sign out',
              onPressed: controller.signOut,
            ),
          ],
        ),
        if (session.errorMessage != null) ...[
          const SizedBox(height: TongdonDesignTokens.space3),
          TongdonStateBanner(message: session.errorMessage!, isError: true),
        ],
      ],
    );
  }

  Widget _buildPlaylistView() {
    final activeEnt = _entitlements.any((e) => e.status == 'active');
    return ListView(
      key: const Key('desktop-playlist-scroll'),
      padding: const EdgeInsets.all(TongdonDesignTokens.space5),
      children: [
        Text('My Playlist', style: Theme.of(context).textTheme.headlineSmall),
        const SizedBox(height: TongdonDesignTokens.space3),
        const TongdonStateBanner(
          message:
              'Use the add button on any title card to build your Desktop playlist.',
        ),
        const SizedBox(height: TongdonDesignTokens.space4),
        Text('Subscription Plans',
            style: Theme.of(context).textTheme.titleLarge),
        const SizedBox(height: TongdonDesignTokens.space3),
        if (_pendingCheckout != null && !activeEnt)
          TongdonStateBanner(
            message:
                'Pending webhook confirmation for ${_pendingCheckout!.checkoutSessionId} (${_pendingCheckout!.provider}).',
          ),
        if (activeEnt)
          const TongdonStateBanner(message: 'Subscription active.'),
        const SizedBox(height: TongdonDesignTokens.space3),
        if (_loadingFlow && _plans.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 24),
            child: Center(child: CircularProgressIndicator()),
          ),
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
}
