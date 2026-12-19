import 'dart:async';
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_networking/tongdon_networking.dart';
import 'package:tongdon_playback/tongdon_playback.dart';

import 'desktop_catalog.dart';
import 'desktop_chrome.dart';
import 'desktop_experience.dart';
import 'desktop_hardening.dart';
import 'desktop_live_tv.dart';
import 'desktop_renderer.dart';
import 'desktop_smooth_scroll.dart';
import 'desktop_title_detail.dart';
import 'desktop_title_extras.dart';
import 'desktop_window.dart';

enum _DesktopPanel { search, playlist, account }

/// Space reserved below the floating header capsules for views that are not
/// led by a full-screen banner.
const double _floatingHeaderClearance = 64;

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
  final _pageScrollController = ScrollController();
  late final PlaybackController _playbackController;
  StreamSubscription<bool>? _windowStateSubscription;

  DesktopPageTarget _target = DesktopPageTarget.home;
  _DesktopPanel? _panel;
  ExperienceBootstrapDto? _bootstrap;
  ExperienceBootstrapDto? _pageBootstrap;
  final Map<String, ExperienceBootstrapDto> _bootstrapCache = {};
  final Set<String> _shownPopupIds = {};
  List<ContinueWatchingItemDto> _continueWatching = const [];
  List<TitleSummaryDto> _catalog = const [];
  bool _catalogLoading = false;
  List<TitleSummaryDto> _searchResults = const [];
  TitleDetailDto? _selectedTitle;
  DesktopTitleExtras _selectedTitleExtras = DesktopTitleExtras.empty;
  Map<String, String> _titleParentIds = const {};
  int _titleExtrasSeq = 0;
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
    _windowStateSubscription = ref
        .read(desktopWindowBridgeProvider)
        .maximizedChanges
        .listen(_onNativeWindowState);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      unawaited(_syncWindowState());
    });
  }

  @override
  void dispose() {
    _windowStateSubscription?.cancel();
    _emailController.dispose();
    _passwordController.dispose();
    _searchController.dispose();
    _searchFocusNode.dispose();
    _browseReturnFocusNode.dispose();
    _pageScrollController.dispose();
    _playbackController.dispose();
    super.dispose();
  }

  void _onNativeWindowState(bool maximized) {
    if (!mounted || maximized == _maximized) return;
    setState(() => _maximized = maximized);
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
    if (_pageScrollController.hasClients) {
      _pageScrollController.jumpTo(0);
    }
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

  Future<void> _ensureCatalogLoaded() async {
    if (_catalogLoading || _catalog.isNotEmpty) return;
    _catalogLoading = true;
    try {
      final titles =
          await ref.read(desktopCatalogSourceProvider).listPublishedTitles();
      if (!mounted) return;
      if (titles.isNotEmpty) {
        setState(() => _catalog = titles);
      }
    } catch (_) {
      // Catalog is best-effort; authored sections still render on their own.
    } finally {
      _catalogLoading = false;
    }
  }

  Future<void> _loadPage(DesktopPageTarget target) async {
    final seq = ++_pageRequestSeq;
    final client = ref.read(tongdonClientProvider);
    final profileId = ref.read(sessionControllerProvider).activeProfile?.id;
    unawaited(_ensureCatalogLoaded());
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
      if (!mounted) return;
      setState(() => _plans = plans);
    } on ApiException catch (err) {
      if (!mounted) return;
      setState(() => _flowError = sanitizeDesktopError(err.message));
    }
    // Entitlements are secondary: keep plans usable even if this call fails.
    try {
      final ents = await client.listMyEntitlements();
      if (!mounted) return;
      setState(() => _entitlements = ents);
    } on ApiException {
      // Non-blocking; plans remain available for checkout.
    } finally {
      if (mounted) {
        setState(() => _loadingFlow = false);
      }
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
      final extrasSeq = ++_titleExtrasSeq;
      setState(() {
        _selectedTitle = detail;
        _selectedTitleExtras = DesktopTitleExtras.empty;
        _savedResumeSeconds = (saved != null && saved.positionSeconds > 0)
            ? saved.positionSeconds
            : null;
        _loadingFlow = false;
      });
      // Enrich the detail page with catalog metadata best-effort; summary
      // fields already render immediately while this resolves.
      final extrasSource = ref.read(desktopTitleExtrasSourceProvider);
      final extras = await extrasSource.fetchExtras(slug);
      Map<String, String>? parents;
      if (extrasSource is DesktopTitleHierarchySource &&
          _titleParentIds.isEmpty &&
          desktopIsTvLikeType(detail.type)) {
        parents = await (extrasSource as DesktopTitleHierarchySource)
            .fetchParentTitleIds();
      }
      if (!mounted ||
          extrasSeq != _titleExtrasSeq ||
          _selectedTitle?.slug != slug) {
        return;
      }
      setState(() {
        _selectedTitleExtras = extras;
        if (parents != null && parents.isNotEmpty) {
          _titleParentIds = parents;
        }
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
      _titleExtrasSeq++;
      setState(() {
        _selectedTitle = null;
        _selectedTitleExtras = DesktopTitleExtras.empty;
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
      _catalog = const [];
      _catalogLoading = false;
      _searchResults = const [];
      _selectedTitle = null;
      _plans = const [];
      _entitlements = const [];
      _pendingCheckout = null;
      _savedResumeSeconds = null;
      _selectedTitleExtras = DesktopTitleExtras.empty;
      _titleParentIds = const {};
      _titleExtrasSeq++;
      _flowError = null;
      _loadingFlow = false;
      _bannerDismissed = false;
      _selectedGenre = null;
    });
  }

  List<TitleSummaryDto> _fallbackCatalog() {
    final catalog = <TitleSummaryDto>[];
    final seen = <String>{};
    for (final title in _catalog) {
      if (seen.add(title.slug)) catalog.add(title);
    }
    for (final item in _continueWatching) {
      if (seen.add(item.title.slug)) catalog.add(item.title);
    }
    return catalog;
  }

  /// Sections published in Admin App Experience for this page/platform;
  /// empty when no desktop layout is authored.
  List<ExperienceSectionDto> _authoredSections(
      ExperienceBootstrapDto? bootstrap) {
    if (bootstrap == null) return const <ExperienceSectionDto>[];
    return bootstrap.page.sections.isNotEmpty
        ? bootstrap.page.sections
        : desktopSectionsFromRails(bootstrap.page.rails);
  }

  List<ExperienceSectionDto> _resolveSections(
      ExperienceBootstrapDto? bootstrap) {
    final authored = _authoredSections(bootstrap);
    final template = buildDesktopFallbackSections(
      target: _target,
      catalog: _fallbackCatalog(),
      continueWatching: _continueWatching,
      selectedGenre: _selectedGenre,
    );
    // A published Admin layout is authoritative: render exactly the sections
    // configured in App Experience, even when they carry no bound content yet.
    if (authored.isNotEmpty) return authored;
    // No published layout for this platform: use the built-in native template.
    return template;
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
            color: TongdonDesignTokens.ink,
            child: Scaffold(
              backgroundColor: Colors.transparent,
              body: session.isAuthenticated
                  ? Stack(
                      fit: StackFit.expand,
                      children: [
                        // Content owns the full window; there is no full-width
                        // header bar. The three header capsules float over it.
                        _DesktopPageTransition(
                          transitionKey: _bodyTransitionKey(),
                          child: _buildAuthenticatedBody(
                            session,
                            controller,
                            codecMatrix,
                            accent,
                          ),
                        ),
                        Positioned(
                          top: 0,
                          left: 0,
                          right: 0,
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              DesktopHeader(
                                header: _bootstrap?.navigation.header,
                                navigation: buildDesktopNavigation(
                                    _bootstrap?.navigation),
                                activeTarget: _target,
                                accentColor: accent,
                                maximized: _maximized,
                                onHome: () =>
                                    _navigateTo(DesktopPageTarget.home),
                                onNavSelected: (entry) => _navigateTo(
                                    DesktopPageTarget.parse(
                                        entry.targetPageSlug)),
                                onActionSelected: (kind) {
                                  final actions = desktopHeaderActions(
                                      _bootstrap?.navigation.header);
                                  final action = actions
                                      .where((a) => a.kind == kind)
                                      .toList();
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
                            ],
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
      child: Stack(
        fit: StackFit.expand,
        children: [
          const _DesktopAmbientGlow(),
          LayoutBuilder(
            builder: (context, constraints) {
              // Keep the sign-in form fully reachable on small windows and at
              // elevated OS text scaling without clipping the submit action.
              final compact = constraints.maxHeight < 640 || textScale > 1.2;
              final form = Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (!compact) ...[
                    Row(
                      children: [
                        Container(
                          width: 42,
                          height: 42,
                          decoration: BoxDecoration(
                            color: TongdonDesignTokens.accent,
                            borderRadius: BorderRadius.circular(13),
                            boxShadow: const [
                              BoxShadow(
                                color: Color(0x66D90429),
                                blurRadius: 18,
                                offset: Offset(0, 6),
                              ),
                            ],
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
                                ?.copyWith(fontWeight: FontWeight.w900),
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
                  if (!compact) ...[
                    const SizedBox(height: 6),
                    const Text(
                      'Continue to your library, playlists and downloads.',
                      style: TextStyle(
                        color: TongdonDesignTokens.mutedAa,
                        fontSize: 13,
                      ),
                    ),
                  ],
                  SizedBox(height: compact ? 8 : TongdonDesignTokens.space4),
                  TextField(
                    key: const Key('desktop-login-email'),
                    controller: _emailController,
                    decoration: const InputDecoration(
                      labelText: 'Email',
                      prefixIcon: Icon(Icons.mail_outline_rounded, size: 19),
                    ),
                  ),
                  SizedBox(height: compact ? 6 : TongdonDesignTokens.space3),
                  TextField(
                    key: const Key('desktop-login-password'),
                    controller: _passwordController,
                    obscureText: true,
                    decoration: const InputDecoration(
                      labelText: 'Password',
                      prefixIcon: Icon(Icons.lock_outline_rounded, size: 19),
                    ),
                  ),
                  SizedBox(height: compact ? 8 : TongdonDesignTokens.space4),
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
                    SizedBox(height: compact ? 6 : TongdonDesignTokens.space3),
                    TongdonStateBanner(
                        message: session.errorMessage!, isError: true),
                  ],
                ],
              );
              final formBody = compact
                  ? form
                  : Container(
                      padding: const EdgeInsets.all(28),
                      decoration: BoxDecoration(
                        color: const Color(0xCC141414),
                        borderRadius: BorderRadius.circular(22),
                        border: Border.all(color: TongdonDesignTokens.line),
                        boxShadow: const [
                          BoxShadow(
                            color: Color(0x88000000),
                            blurRadius: 40,
                            offset: Offset(0, 18),
                          ),
                        ],
                      ),
                      child: form,
                    );
              return DesktopSmoothScrollView(
                padding:
                    EdgeInsets.all(compact ? 12 : TongdonDesignTokens.space5),
                child: ConstrainedBox(
                  constraints: BoxConstraints(
                    minHeight: (constraints.maxHeight - (compact ? 24 : 48))
                        .clamp(0, double.infinity),
                  ),
                  child: Center(
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 420),
                      child: formBody,
                    ),
                  ),
                ),
              );
            },
          ),
          // The sign-in screen has no header, so the frameless window's
          // controls and a drag strip float at the top (same top/right insets
          // as the header capsules). Translucent hit testing keeps the login
          // form and wheel scrolling beneath reachable.
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            child: GestureDetector(
              key: const Key('desktop-login-window-bar'),
              behavior: HitTestBehavior.translucent,
              onPanStart: (_) => _startWindowDrag(),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(12, 8, 12, 0),
                child: Align(
                  alignment: Alignment.topRight,
                  child: DesktopWindowControlsPill(
                    maximized: _maximized,
                    compact: MediaQuery.sizeOf(context).width < 900,
                    onMinimize: _minimizeWindow,
                    onToggleMaximize: () => unawaited(_toggleMaximizeWindow()),
                    onClose: _closeWindow,
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  /// Identifies the active page/panel/title so the body can replay a short
  /// transition when navigation changes.
  String _bodyTransitionKey() {
    if (_selectedTitle != null) {
      return 'title:${_selectedTitle!.slug}';
    }
    switch (_panel) {
      case _DesktopPanel.search:
        return 'panel:search';
      case _DesktopPanel.account:
        return 'panel:account';
      case _DesktopPanel.playlist:
        return 'panel:playlist';
      case null:
        return 'page:${_target.pageSlug}:${_target.region ?? ''}';
    }
  }

  Widget _buildAuthenticatedBody(
    SessionState session,
    SessionController controller,
    DesktopCodecMatrix codecMatrix,
    Color accent,
  ) {
    // The header capsules and optional announcement bar float above content.
    final topClearance = _floatingHeaderClearance +
        ((_bootstrap?.appearance.theme.bannerText.trim().isNotEmpty ?? false) &&
                !_bannerDismissed
            ? 42.0
            : 0.0);
    if (_selectedTitle != null) {
      // The detail page is a full-bleed banner; the floating header sits over
      // it, so no top clearance padding is added here.
      return _buildTitleView(accent);
    }
    switch (_panel) {
      case _DesktopPanel.search:
        return Padding(
          padding: EdgeInsets.only(top: topClearance),
          child: _buildSearchView(),
        );
      case _DesktopPanel.account:
        return Padding(
          padding: EdgeInsets.only(top: topClearance),
          child: _buildAccountView(session, controller, codecMatrix),
        );
      case _DesktopPanel.playlist:
        return Padding(
          padding: EdgeInsets.only(top: topClearance),
          child: _buildPlaylistView(),
        );
      case null:
        return _buildPageView(accent, topClearance);
    }
  }

  Widget _buildPageView(Color accent, double topClearance) {
    final bootstrap = _pageBootstrap;
    final sections = _resolveSections(bootstrap);
    final footer = _bootstrap?.appearance.footer;
    final leadsWithBanner = sections.isNotEmpty &&
        (sections.first.type == 'main_banner' ||
            sections.first.type == 'hero_banner' ||
            sections.first.type == 'simple_banner' ||
            sections.first.type == 'promo_banner');
    // The built-in Live TV template is the dedicated schedule screen; an
    // Admin-published desktop layout for the page stays authoritative.
    final builtInLiveTv =
        desktopPageKindFor(_target.pageSlug) == DesktopPageKind.liveTv &&
            _authoredSections(bootstrap).isEmpty;
    final renderer = DesktopExperienceRenderer(
      sections: sections,
      continueWatching: _continueWatching,
      accentColor: accent,
      selectedGenre: _selectedGenre,
      onTitleSelected: (item) => unawaited(_openTitle(item.slug)),
      onContinueWatching: (item) => unawaited(_openTitle(item.slug)),
      onCtaSelected: _handleCta,
      onGenreSelected: _handleGenreSelected,
    );
    return Focus(
      focusNode: _browseReturnFocusNode,
      child: DesktopSmoothScrollView(
        key: const Key('desktop-page-scroll'),
        controller: _pageScrollController,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (_target.pageSlug != 'home' && bootstrap == null && _loadingFlow)
              Padding(
                padding: EdgeInsets.only(top: topClearance + 56),
                child: const Center(child: CircularProgressIndicator()),
              )
            else if (builtInLiveTv)
              // Live TV template draws its own full-bleed hero behind the
              // floating header.
              DesktopLiveTvPage(
                accentColor: accent,
                headerClearance: _floatingHeaderClearance,
              )
            else if (leadsWithBanner)
              // Banner pages run full-bleed behind the floating header.
              renderer
            else
              Padding(
                padding: EdgeInsets.only(top: topClearance),
                child: renderer,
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

  Widget _buildTitleView(Color accent) {
    final title = _selectedTitle!;
    final related = <TitleSummaryDto>[];
    for (final id in _selectedTitleExtras.relatedTitleIds) {
      for (final item in _catalog) {
        if (item.id == id && item.slug != title.slug) {
          related.add(item);
          break;
        }
      }
    }
    final recommended = _catalog
        .where((item) => item.slug != title.slug && item.type != 'episode')
        .toList(growable: false);
    // Seasons and episodes are grouped from the catalog using the parent
    // relationships resolved best-effort; an unknown parent is treated as a
    // match so data still shows when the hierarchy is unavailable.
    final parents = _titleParentIds;
    final seasonItems = _catalog
        .where((item) => item.type == 'season' && item.slug != title.slug)
        .toList(growable: false);
    final episodeItems = _catalog
        .where((item) => item.type == 'episode' && item.slug != title.slug)
        .toList(growable: false);
    final titleType = title.type.toLowerCase();
    String? seriesId;
    if (titleType.contains('series')) {
      seriesId = title.id;
    } else if (titleType.contains('season')) {
      seriesId = _selectedTitleExtras.parentTitleId ?? parents[title.id];
    }
    final seasons = <TitleSummaryDto>[];
    if (desktopIsTvLikeType(title.type)) {
      for (final season in seasonItems) {
        final parent = parents[season.id];
        if (seriesId == null || parent == null || parent == seriesId) {
          seasons.add(season);
        }
      }
    }
    final episodesBySeason = <String, List<TitleSummaryDto>>{};
    for (final season in seasons) {
      episodesBySeason[season.id] = episodeItems.where((episode) {
        final parent = parents[episode.id];
        return parent == null || parent == season.id;
      }).toList(growable: false);
    }
    final episodes = episodeItems.where((episode) {
      final parent = parents[episode.id];
      if (parent == null) return true;
      if (titleType.contains('episode')) return parent == title.id;
      if (seriesId != null) {
        return seasons.any((season) => season.id == parent);
      }
      return true;
    }).toList(growable: false);
    return DesktopTitleDetailPage(
      title: title,
      extras: _selectedTitleExtras,
      accentColor: accent,
      loadingFlow: _loadingFlow,
      flowError: _flowError,
      savedResumeSeconds: _savedResumeSeconds,
      playbackController: _playbackController,
      relatedTitles: related,
      recommendedTitles: recommended,
      seasons: seasons,
      episodesBySeason: episodesBySeason,
      episodes: episodes,
      onBack: _handleEscape,
      onWatch: () => unawaited(_startPlayback(title)),
      onStopPlayback: () => unawaited(_playbackController.stop()),
      onOpenRelated: (item) => unawaited(_openTitle(item.slug)),
      onOpenRecommended: (item) => unawaited(_openTitle(item.slug)),
      onOpenEpisode: (item) => unawaited(_openTitle(item.slug)),
    );
  }

  Widget _buildSearchView() {
    final accent = desktopAccentColor(_bootstrap?.appearance);
    return DesktopSmoothScrollView(
      key: const Key('desktop-search-scroll'),
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 28),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 1040),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Search Catalog',
                style: Theme.of(context)
                    .textTheme
                    .headlineSmall
                    ?.copyWith(fontWeight: FontWeight.w900),
              ),
              const SizedBox(height: 6),
              const Text(
                'Find movies, series and episodes across the TongdonTV catalog.',
                style: TextStyle(color: TongdonDesignTokens.mutedAa),
              ),
              const SizedBox(height: TongdonDesignTokens.space4),
              _DesktopSurfaceCard(
                padding: const EdgeInsets.all(16),
                child: Wrap(
                  spacing: TongdonDesignTokens.space2,
                  runSpacing: TongdonDesignTokens.space2,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    SizedBox(
                      width: 360,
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
              ),
              const SizedBox(height: TongdonDesignTokens.space4),
              if (_searchResults.isNotEmpty)
                LayoutBuilder(
                  builder: (context, constraints) {
                    final columns =
                        (constraints.maxWidth / 190).floor().clamp(2, 6);
                    const gap = 18.0;
                    final width =
                        ((constraints.maxWidth - gap * (columns - 1)) / columns)
                            .clamp(130.0, 180.0);
                    return Wrap(
                      spacing: gap,
                      runSpacing: 22,
                      children: [
                        for (final item in _searchResults)
                          DesktopTitleCard(
                            sectionId: 'search',
                            item: item,
                            width: width,
                            accentColor: accent,
                            onTap: () => unawaited(_openTitle(item.slug)),
                          ),
                      ],
                    );
                  },
                )
              else if (!_loadingFlow)
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(vertical: 36),
                  decoration: BoxDecoration(
                    color: TongdonDesignTokens.surfaceDarkBadge
                        .withValues(alpha: 0.25),
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                      color: TongdonDesignTokens.line.withValues(alpha: 0.6),
                    ),
                  ),
                  child: const Column(
                    children: [
                      Icon(Icons.manage_search_rounded,
                          size: 34, color: TongdonDesignTokens.mutedAa),
                      SizedBox(height: 10),
                      Text(
                        'Start typing to search the catalog.',
                        style: TextStyle(color: TongdonDesignTokens.mutedAa),
                      ),
                    ],
                  ),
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
          ),
        ),
      ),
    );
  }

  Widget _buildAccountView(
    SessionState session,
    SessionController controller,
    DesktopCodecMatrix codecMatrix,
  ) {
    return DesktopSmoothScrollView(
      key: const Key('desktop-account-scroll'),
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 1040),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Account',
                style: Theme.of(context)
                    .textTheme
                    .headlineSmall
                    ?.copyWith(fontWeight: FontWeight.w900),
              ),
              const SizedBox(height: 10),
              Text('Profiles', style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: 6),
              _DesktopSurfaceCard(
                padding: const EdgeInsets.all(6),
                child: Column(
                  children: [
                    for (final profile in session.profiles)
                      ListTile(
                        dense: true,
                        visualDensity: VisualDensity.compact,
                        shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12)),
                        leading: CircleAvatar(
                          radius: 16,
                          backgroundColor:
                              session.activeProfile?.id == profile.id
                                  ? TongdonDesignTokens.accent
                                  : TongdonDesignTokens.surfaceDarkBadge,
                          child: Text(
                            initialsFor(profile.displayName),
                            style: const TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w800,
                              color: TongdonDesignTokens.headline,
                            ),
                          ),
                        ),
                        title: Text(profile.displayName),
                        subtitle: Text(
                          '${profile.maturityRating}${profile.isKids ? ' | Kids' : ''}',
                        ),
                        selected: session.activeProfile?.id == profile.id,
                        onTap: () => controller.selectProfile(profile),
                      ),
                    if (session.activeProfile != null)
                      Padding(
                        padding: const EdgeInsets.fromLTRB(12, 0, 12, 6),
                        child: Align(
                          alignment: Alignment.centerLeft,
                          child: Text(
                            'Active profile rating: ${session.activeProfile!.maturityRating}',
                            style: const TextStyle(
                              color: TongdonDesignTokens.mutedAa,
                              fontSize: 12,
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              Text(
                'Registered Devices & Media Matrix',
                style: Theme.of(context).textTheme.titleLarge,
              ),
              const SizedBox(height: 6),
              _DesktopSurfaceCard(
                padding: const EdgeInsets.all(12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (session.registeredDevice != null)
                      ListTile(
                        dense: true,
                        visualDensity: VisualDensity.compact,
                        contentPadding: EdgeInsets.zero,
                        leading: const Icon(Icons.desktop_windows_rounded),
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
                          message:
                              'No desktop device registered in this session yet.'),
                    const SizedBox(height: 8),
                    TongdonStateBanner(
                      key: const Key('desktop-codec-matrix-banner'),
                      message:
                          '${codecMatrix.os.name.toUpperCase()}: Preferred ${codecMatrix.preferredProtocol.toUpperCase()} (fallback ${codecMatrix.fallbackProtocols.join(', ')}) | ${codecMatrix.hardwareDecode} | Codecs: ${codecMatrix.supportedCodecs.join(', ')}. ${codecMatrix.drmNote}',
                    ),
                    const SizedBox(height: 12),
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
                      TongdonStateBanner(
                          message: session.errorMessage!, isError: true),
                    ],
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildPlaylistView() {
    final activeEnt = _entitlements.any((e) => e.status == 'active');
    return DesktopSmoothScrollView(
      key: const Key('desktop-playlist-scroll'),
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 28),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 1040),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'My Playlist',
                style: Theme.of(context)
                    .textTheme
                    .headlineSmall
                    ?.copyWith(fontWeight: FontWeight.w900),
              ),
              const SizedBox(height: 6),
              const Text(
                'Saved titles and subscription plans for this account.',
                style: TextStyle(color: TongdonDesignTokens.mutedAa),
              ),
              const SizedBox(height: TongdonDesignTokens.space4),
              const TongdonStateBanner(
                message:
                    'Use the add button on any title card to build your Desktop playlist.',
              ),
              const SizedBox(height: TongdonDesignTokens.space5),
              Text('Subscription Plans',
                  style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: TongdonDesignTokens.space3),
              if (_pendingCheckout != null && !activeEnt) ...[
                TongdonStateBanner(
                  message:
                      'Pending webhook confirmation for ${_pendingCheckout!.checkoutSessionId} (${_pendingCheckout!.provider}).',
                ),
                const SizedBox(height: TongdonDesignTokens.space3),
              ],
              if (activeEnt) ...[
                const TongdonStateBanner(message: 'Subscription active.'),
                const SizedBox(height: TongdonDesignTokens.space3),
              ],
              if (_loadingFlow && _plans.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 24),
                  child: Center(child: CircularProgressIndicator()),
                ),
              if (_plans.isNotEmpty)
                LayoutBuilder(
                  builder: (context, constraints) {
                    final cardWidth = constraints.maxWidth < 700
                        ? constraints.maxWidth
                        : ((constraints.maxWidth - 36) / 3).clamp(220.0, 320.0);
                    return Wrap(
                      spacing: 18,
                      runSpacing: 18,
                      children: [
                        for (final plan in _plans)
                          Container(
                            width: cardWidth,
                            padding: const EdgeInsets.all(20),
                            decoration: BoxDecoration(
                              color: TongdonDesignTokens.surfaceDarkSubtle,
                              borderRadius: BorderRadius.circular(18),
                              border:
                                  Border.all(color: TongdonDesignTokens.line),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  plan.name,
                                  style: Theme.of(context)
                                      .textTheme
                                      .titleMedium
                                      ?.copyWith(fontWeight: FontWeight.w800),
                                ),
                                const SizedBox(height: 10),
                                Text(
                                  '\$${(plan.priceMinor / 100).toStringAsFixed(2)} ${plan.currency} / ${plan.billingInterval}',
                                  style: const TextStyle(
                                    color: TongdonDesignTokens.headline,
                                    fontSize: 18,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                                const SizedBox(height: 16),
                                TongdonButton(
                                  key: Key('desktop-subscribe-${plan.id}'),
                                  label: 'Subscribe ${plan.name}',
                                  loading: _loadingFlow,
                                  onPressed: () =>
                                      unawaited(_startCheckout(plan)),
                                ),
                              ],
                            ),
                          ),
                      ],
                    );
                  },
                ),
              if (_flowError != null) ...[
                const SizedBox(height: TongdonDesignTokens.space3),
                TongdonStateBanner(message: _flowError!, isError: true),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _DesktopAmbientGlow extends StatelessWidget {
  const _DesktopAmbientGlow();

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      child: Stack(
        fit: StackFit.expand,
        children: [
          const DecoratedBox(
            decoration: BoxDecoration(
              gradient: RadialGradient(
                center: Alignment(-0.85, -0.7),
                radius: 1.2,
                colors: [Color(0x59D90429), Color(0x00000000)],
              ),
            ),
          ),
          const DecoratedBox(
            decoration: BoxDecoration(
              gradient: RadialGradient(
                center: Alignment(0.9, 0.85),
                radius: 1.0,
                colors: [Color(0x332B1B4D), Color(0x00000000)],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _DesktopSurfaceCard extends StatelessWidget {
  const _DesktopSurfaceCard({required this.child, this.padding});

  final Widget child;
  final EdgeInsetsGeometry? padding;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: padding,
      decoration: BoxDecoration(
        color: const Color(0xCC141414),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: TongdonDesignTokens.line),
        boxShadow: const [
          BoxShadow(
            color: Color(0x55000000),
            blurRadius: 24,
            offset: Offset(0, 10),
          ),
        ],
      ),
      child: Material(type: MaterialType.transparency, child: child),
    );
  }
}

/// Plays a short fade + rise transition whenever the active page, panel or
/// title changes. Keeps a single child so navigation state is never duplicated
/// in the widget tree while animating.
class _DesktopPageTransition extends StatefulWidget {
  const _DesktopPageTransition({
    required this.transitionKey,
    required this.child,
  });

  final String transitionKey;
  final Widget child;

  @override
  State<_DesktopPageTransition> createState() => _DesktopPageTransitionState();
}

class _DesktopPageTransitionState extends State<_DesktopPageTransition>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final Animation<double> _curve;
  late final Animation<Offset> _slide;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 260),
    );
    _curve = CurvedAnimation(parent: _controller, curve: Curves.easeOutCubic);
    _slide = Tween<Offset>(
      begin: const Offset(0, 14),
      end: Offset.zero,
    ).animate(_curve);
    _controller.forward();
  }

  @override
  void didUpdateWidget(covariant _DesktopPageTransition oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.transitionKey != widget.transitionKey) {
      _controller.forward(from: 0);
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return FadeTransition(
      opacity: _curve,
      child: SlideTransition(
        position: _slide,
        child: widget.child,
      ),
    );
  }
}
