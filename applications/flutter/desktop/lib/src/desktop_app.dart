import 'dart:async';
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_networking/tongdon_networking.dart';
import 'package:tongdon_playback/tongdon_playback.dart';

import 'desktop_artwork.dart';
import 'desktop_catalog.dart';
import 'desktop_chrome.dart';
import 'desktop_experience.dart';
import 'desktop_hardening.dart';
import 'desktop_live_tv.dart';
import 'desktop_login.dart';
import 'desktop_playlist_scope.dart';
import 'desktop_playlists.dart';
import 'desktop_renderer.dart';
import 'desktop_section_map.dart';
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
  final _displayNameController = TextEditingController();
  final _searchController = TextEditingController();
  final _searchFocusNode = FocusNode();
  final _browseReturnFocusNode = FocusNode();
  final _pageScrollController = ScrollController();
  final GlobalKey _pageViewportKey = GlobalKey();
  final Map<String, GlobalKey> _sectionKeys = {};
  List<DesktopSectionMapEntry> _renderedSectionEntries =
      const <DesktopSectionMapEntry>[];
  String? _activeSectionId;

  late final PlaybackController _playbackController;
  StreamSubscription<bool>? _windowStateSubscription;

  DesktopPageTarget _target = DesktopPageTarget.home;
  _DesktopPanel? _panel;
  ExperienceBootstrapDto? _bootstrap;
  ExperienceBootstrapDto? _pageBootstrap;
  final Map<String, ExperienceBootstrapDto> _bootstrapCache = {};
  List<DesktopLiveChannel>? _liveTvChannels;
  final Set<String> _shownPopupIds = {};
  List<ContinueWatchingItemDto> _continueWatching = const [];
  List<TitleSummaryDto> _catalog = const [];
  bool _catalogLoading = false;
  List<DesktopLoginMedia> _loginMedia = const [];
  bool _loginMediaLoading = false;
  List<TitleSummaryDto> _searchResults = const [];
  TitleDetailDto? _selectedTitle;
  DesktopTitleExtras _selectedTitleExtras = DesktopTitleExtras.empty;
  Map<String, String> _titleParentIds = const {};
  int _titleExtrasSeq = 0;
  List<PlanDto> _plans = const [];
  List<EntitlementDto> _entitlements = const [];
  List<DesktopPlaylist> _playlists = const [];
  bool _playlistsLoaded = false;
  bool _playlistsLoading = false;
  Future<void>? _playlistsLoadFuture;
  String? _openPlaylistId;
  int _playlistIdSeq = 0;
  final Map<String, DesktopTitleExtras> _playlistExtras = {};
  Map<String, DesktopArtwork> _artworkBySlug = const {};
  Map<String, List<String>> _genresBySlug = const {};
  Map<String, String> _synopsisBySlug = const {};
  final Set<String> _artworkPending = {};
  CheckoutResponseDto? _pendingCheckout;
  int? _savedResumeSeconds;
  String? _flowError;
  bool _loadingFlow = false;
  bool _maximized = false;
  bool _registerBusy = false;
  String? _registerError;
  bool _bannerDismissed = false;
  bool _headerVisible = true;
  String? _selectedGenre;
  int _pageRequestSeq = 0;

  bool get _isEditingText {
    final focus = FocusManager.instance.primaryFocus;
    final context = focus?.context;
    if (context == null) return false;
    return context.widget is EditableText ||
        context.findAncestorWidgetOfExactType<EditableText>() != null;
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
    _pageScrollController.addListener(_onPageScroll);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      unawaited(_syncWindowState());
    });
    // Auto-load the sign-in trailer carousel as soon as the app runs.
    unawaited(_loadLoginMedia());
  }

  @override
  void dispose() {
    _windowStateSubscription?.cancel();
    _emailController.dispose();
    _passwordController.dispose();
    _displayNameController.dispose();
    _searchController.dispose();
    _searchFocusNode.dispose();
    _browseReturnFocusNode.dispose();
    _pageScrollController.removeListener(_onPageScroll);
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
      _headerVisible = true;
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
      _headerVisible = true;
      _panel = _DesktopPanel.account;
      _selectedTitle = null;
      _flowError = null;
    });
    unawaited(_loadPlans());
  }

  void _openPlaylistPanel() {
    setState(() {
      _headerVisible = true;
      _panel = _DesktopPanel.playlist;
      _openPlaylistId = null;
      _selectedTitle = null;
      _flowError = null;
    });
    unawaited(_ensurePlaylistsLoaded());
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
      _headerVisible = true;
      _panel = null;
      _selectedTitle = null;
      _selectedGenre = null;
      _flowError = null;
      _target = target;
      _pageBootstrap = cached;
      _liveTvChannels = null;
      _activeSectionId = null;
      _renderedSectionEntries = const <DesktopSectionMapEntry>[];
    });
    unawaited(_loadPage(target));
  }

  GlobalKey _sectionKeyFor(String sectionId) =>
      _sectionKeys.putIfAbsent(sectionId, GlobalKey.new);

  /// Title shown in the Section Map: the Admin-configured section name verbatim,
  /// falling back to a readable type label only when the title is blank.
  String _sectionMapTitle(ExperienceSectionDto section) {
    final configured = section.title.trim();
    if (configured.isNotEmpty) return configured;
    switch (section.type) {
      case 'main_banner':
      case 'hero_banner':
        return 'Featured Banner';
      case 'main_card_slider':
      case 'hero_carousel':
        return 'Main Card Slider';
      case 'simple_banner':
      case 'promo_banner':
        return 'Promotional Banner';
      case 'collection_rail':
        return 'Movie Carousel';
      case 'collection_grid':
        return 'Collection Grid';
      case 'top_ten_slider':
        return 'Top 10 Slider';
      case 'vertical_thumbnail_banner':
        return 'Vertical Thumbnail Banner';
      case 'genre_tag_widget':
      case 'category_filter_bar':
        return 'Categories';
      case 'persons_card_rail':
        return 'People';
      case 'tvshow_season':
        return 'Seasons';
      case 'tvshow_tab':
        return 'Series Tabs';
      case 'continue_watching':
        return 'Continue Watching';
      case 'live_tv_guide':
        return 'Live TV Guide';
      default:
        return 'Section';
    }
  }

  static const double _scrollDeltaThreshold = 0.25;

  bool _handleScrollNotification(ScrollUpdateNotification notification) {
    if (notification.metrics.axis != Axis.vertical) return false;
    if (notification.metrics.pixels <= 0) {
      if (!_headerVisible) {
        setState(() => _headerVisible = true);
      }
      return false;
    }
    final delta = notification.scrollDelta ?? 0;
    if (delta > _scrollDeltaThreshold) {
      if (_headerVisible) {
        setState(() => _headerVisible = false);
      }
    } else if (delta < -_scrollDeltaThreshold) {
      if (!_headerVisible) {
        setState(() => _headerVisible = true);
      }
    }
    return false;
  }

  void _onPageScroll() {
    if (!mounted || _renderedSectionEntries.isEmpty) return;
    final active = _computeActiveSection();
    if (active != null && active != _activeSectionId) {
      setState(() => _activeSectionId = active);
    }
  }

  String? _computeActiveSection() {
    final viewportBox =
        _pageViewportKey.currentContext?.findRenderObject() as RenderBox?;
    if (viewportBox == null || !viewportBox.hasSize || !viewportBox.attached) {
      return _activeSectionId;
    }
    if (!_pageScrollController.hasClients) return _activeSectionId;
    final entries = _renderedSectionEntries;
    if (entries.isEmpty) return null;
    final position = _pageScrollController.position;
    // At the bottom of the page, the final section is active even if it is too
    // short to reach the top threshold.
    if (position.maxScrollExtent > 0 &&
        position.pixels >= position.maxScrollExtent - 2) {
      return entries.last.id;
    }
    final viewportTop = viewportBox.localToGlobal(Offset.zero).dy;
    final threshold =
        viewportTop + (viewportBox.size.height * 0.28).clamp(80.0, 190.0);
    String? active;
    for (final entry in entries) {
      final key = _sectionKeys[entry.id];
      final context = key?.currentContext;
      if (context == null) continue;
      final box = context.findRenderObject() as RenderBox?;
      if (box == null || !box.hasSize || !box.attached) continue;
      final top = box.localToGlobal(Offset.zero, ancestor: viewportBox).dy;
      if (top <= threshold) {
        active = entry.id;
      } else {
        break;
      }
    }
    return active ?? entries.first.id;
  }

  void _refreshActiveSection() {
    if (!mounted) return;
    final active = _computeActiveSection();
    if (active != null && active != _activeSectionId) {
      setState(() => _activeSectionId = active);
    }
  }

  void _scrollToSection(String sectionId) {
    final targetContext = _sectionKeys[sectionId]?.currentContext;
    final viewportBox =
        _pageViewportKey.currentContext?.findRenderObject() as RenderBox?;
    if (targetContext == null || viewportBox == null) return;
    if (!_pageScrollController.hasClients) return;
    final targetBox = targetContext.findRenderObject() as RenderBox?;
    if (targetBox == null || !targetBox.hasSize || !targetBox.attached) return;
    final position = _pageScrollController.position;
    final offsetInViewport =
        targetBox.localToGlobal(Offset.zero, ancestor: viewportBox).dy;
    final target = (_pageScrollController.offset + offsetInViewport - 64)
        .clamp(position.minScrollExtent, position.maxScrollExtent)
        .toDouble();
    setState(() => _activeSectionId = sectionId);
    unawaited(
      _pageScrollController.animateTo(
        target,
        duration: const Duration(milliseconds: 420),
        curve: Curves.easeInOutCubic,
      ),
    );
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

  /// Loads the published catalog + App Experience tags/categories for the
  /// sign-in trailer stage. Best-effort: the login screen keeps its default
  /// backdrop when nothing is available.
  Future<void> _loadLoginMedia({bool refresh = false}) async {
    if (_loginMediaLoading || (_loginMedia.isNotEmpty && !refresh)) return;
    _loginMediaLoading = true;
    try {
      final media =
          await ref.read(desktopLoginMediaSourceProvider).fetchLoginMedia();
      if (!mounted) return;
      if (media.isNotEmpty || _loginMedia.isEmpty) {
        setState(() => _loginMedia = media);
      }
    } catch (_) {
      // Catalog/experience is best-effort on the sign-in screen.
    } finally {
      _loginMediaLoading = false;
    }
  }

  /// Creates an account with the public auth endpoint, then signs in through
  /// the normal session flow so profiles and tokens load exactly like login.
  Future<void> _register() async {
    if (_registerBusy) return;
    final email = _emailController.text.trim();
    final password = _passwordController.text;
    final displayName = _displayNameController.text.trim();
    if (email.isEmpty || password.isEmpty || displayName.isEmpty) {
      setState(() =>
          _registerError = 'Enter your display name, email and password.');
      return;
    }
    setState(() {
      _registerBusy = true;
      _registerError = null;
    });
    final client = ref.read(tongdonClientProvider);
    try {
      await client.register(
        email: email,
        password: password,
        displayName: displayName,
      );
    } on ApiException catch (err) {
      if (!mounted) return;
      setState(() {
        _registerBusy = false;
        _registerError = err.message;
      });
      return;
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _registerBusy = false;
        _registerError = 'Could not create your account. Try again.';
      });
      return;
    }
    if (!mounted) return;
    setState(() => _registerBusy = false);
    await ref.read(sessionControllerProvider.notifier).login(
          email: email,
          password: password,
        );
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
        unawaited(_ensureArtworkFor(titles.map((title) => title.slug)));
      }
    } catch (_) {
      // Catalog is best-effort; authored sections still render on their own.
    } finally {
      _catalogLoading = false;
    }
  }

  String _artworkKey(String slug) => slug.trim().toLowerCase();

  DesktopArtwork _artworkForSlug(String slug) {
    final key = _artworkKey(slug);
    if (key.isEmpty) return DesktopArtwork.empty;
    return _artworkBySlug[key] ?? DesktopArtwork.empty;
  }

  /// Records real artwork discovered through extras loads without clobbering
  /// artwork that was already resolved.
  void _rememberArtwork(Map<String, DesktopTitleExtras> extrasBySlug) {
    final additions = <String, DesktopArtwork>{};
    final genreAdditions = <String, List<String>>{};
    for (final entry in extrasBySlug.entries) {
      final key = _artworkKey(entry.key);
      if (key.isEmpty) continue;
      final artwork = entry.value.artwork;
      if (artwork.isNotEmpty) additions[key] = artwork;
      if (entry.value.genres.isNotEmpty && !_genresBySlug.containsKey(key)) {
        genreAdditions[key] = List.unmodifiable(entry.value.genres);
      }
    }
    final next = Map<String, DesktopArtwork>.from(_artworkBySlug);
    var changed = false;
    for (final entry in additions.entries) {
      final existing = next[entry.key];
      if (existing == null || existing.isEmpty) {
        next[entry.key] = entry.value;
        changed = true;
      }
    }
    if (genreAdditions.isNotEmpty) {
      _genresBySlug = Map.unmodifiable({..._genresBySlug, ...genreAdditions});
      changed = true;
    }
    if (!changed) return;
    if (mounted) {
      setState(() => _artworkBySlug = Map.unmodifiable(next));
    } else {
      _artworkBySlug = Map.unmodifiable(next);
    }
  }

  /// Hydrates real artwork for titles whose summary payload carries none (the
  /// public catalog list omits metadata artwork) via the title detail endpoint.
  Future<void> _ensureArtworkFor(Iterable<String> slugs) async {
    final wanted = <String>[];
    final seen = <String>{};
    for (final slug in slugs) {
      final key = _artworkKey(slug);
      if (key.isEmpty) continue;
      if (_artworkBySlug.containsKey(key) || _artworkPending.contains(key)) {
        continue;
      }
      if (!seen.add(key)) continue;
      wanted.add(key);
    }
    if (wanted.isEmpty) return;
    _artworkPending.addAll(wanted);
    final source = ref.read(desktopTitleExtrasSourceProvider);
    try {
      const batchSize = 6;
      for (var i = 0; i < wanted.length; i += batchSize) {
        final end =
            i + batchSize > wanted.length ? wanted.length : i + batchSize;
        final batch = wanted.sublist(i, end);
        final fetched = await Future.wait(batch.map((slug) async {
          try {
            return MapEntry(slug, await source.fetchExtras(slug));
          } catch (_) {
            return MapEntry(slug, DesktopTitleExtras.empty);
          }
        }));
        final next = Map<String, DesktopArtwork>.from(_artworkBySlug);
        final genreNext = Map<String, List<String>>.from(_genresBySlug);
        var changed = false;
        for (final entry in fetched) {
          final key = _artworkKey(entry.key);
          if (entry.value.genres.isNotEmpty && !genreNext.containsKey(key)) {
            genreNext[key] = List.unmodifiable(entry.value.genres);
            changed = true;
          }
          final artwork = entry.value.artwork;
          if (artwork.isNotEmpty) {
            next[entry.key] = artwork;
            changed = true;
          } else if (!next.containsKey(entry.key)) {
            next[entry.key] = DesktopArtwork.empty;
            changed = true;
          }
        }
        if (!mounted) return;
        if (changed) {
          setState(() {
            _artworkBySlug = Map.unmodifiable(next);
            if (genreNext.length != _genresBySlug.length) {
              _genresBySlug = Map.unmodifiable(genreNext);
            }
          });
        }
      }
    } finally {
      _artworkPending.removeAll(wanted);
    }
  }

  Iterable<String> _bootstrapItemSlugs(
      ExperienceBootstrapDto? bootstrap) sync* {
    if (bootstrap == null) return;
    for (final section in bootstrap.page.sections) {
      for (final item in section.items) {
        yield item.slug;
      }
    }
    for (final rail in bootstrap.page.rails) {
      for (final item in rail.items) {
        yield item.slug;
      }
    }
  }

  DesktopArtwork? _featuredArtwork() {
    for (final title in _catalog) {
      final artwork = _artworkForSlug(title.slug);
      if (artwork.isNotEmpty) return artwork;
    }
    for (final slug in _bootstrapItemSlugs(_pageBootstrap ?? _bootstrap)) {
      final artwork = _artworkForSlug(slug);
      if (artwork.isNotEmpty) return artwork;
    }
    for (final playlist in _playlists) {
      for (final item in playlist.items) {
        final artwork = _artworkForSlug(item.slug);
        if (artwork.isNotEmpty) return artwork;
      }
    }
    return null;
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
      List<DesktopLiveChannel>? liveTvChannels;
      final authoredSections = _authoredSections(bootstrap);
      final needsLiveSchedule = desktopPageKindFor(target.pageSlug) ==
              DesktopPageKind.liveTv ||
          authoredSections.any((section) => section.type == 'live_tv_guide');
      if (needsLiveSchedule) {
        try {
          final schedule = await client.getLiveTvSchedule();
          final mapped = desktopLiveChannelsFromSchedule(schedule.channels);
          if (mapped.isNotEmpty) {
            final guide = _liveTvGuideConfig(authoredSections) ??
                const DesktopLiveTvGuideConfig();
            liveTvChannels = buildDesktopLiveTvGuideChannels(
              now: DateTime.now(),
              config: guide,
              available: mapped,
            );
          }
        } catch (_) {
          // Schedule is best-effort; the bundled mock remains the fallback.
        }
      }
      if (!mounted || seq != _pageRequestSeq) return;
      setState(() {
        _bootstrapCache[target.pageSlug] = bootstrap;
        _bootstrap = bootstrap;
        _pageBootstrap = bootstrap;
        _continueWatching = cw;
        _liveTvChannels = liveTvChannels;
        _loadingFlow = false;
      });
      unawaited(_ensureArtworkFor([
        ..._bootstrapItemSlugs(bootstrap),
        for (final item in cw) item.title.slug,
      ]));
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
      // Entitlements are secondary: keep plans usable even if this call fails.
      try {
        final ents = await client.listMyEntitlements();
        if (mounted) setState(() => _entitlements = ents);
      } catch (_) {
        // Non-blocking; plans remain available for checkout.
      }
    } catch (err) {
      if (!mounted) return;
      final message = err is ApiException
          ? err.message
          : 'Unable to load subscription plans.';
      setState(() => _flowError = sanitizeDesktopError(message));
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
      unawaited(_ensureArtworkFor(res.map((title) => title.slug)));
    } on ApiException catch (err) {
      if (!mounted) return;
      setState(() {
        _flowError = sanitizeDesktopError(err.message);
        _loadingFlow = false;
      });
    }
  }

  Future<void> _openTitle(String slug, {bool autoPlay = false}) async {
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
        _headerVisible = true;
        _selectedTitle = detail;
        _selectedTitleExtras = DesktopTitleExtras.empty;
        _savedResumeSeconds = (saved != null && saved.positionSeconds > 0)
            ? saved.positionSeconds
            : null;
        _loadingFlow = false;
      });
      if (autoPlay) {
        unawaited(_startPlayback(detail));
      }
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
        if (extras.artwork.isNotEmpty) {
          _artworkBySlug = Map.unmodifiable({
            ..._artworkBySlug,
            _artworkKey(slug): extras.artwork,
          });
        }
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

  KeyEventResult _handlePlaybackKeyEvent(FocusNode node, KeyEvent event) {
    if (event is! KeyDownEvent) return KeyEventResult.ignored;
    if (_isEditingText) return KeyEventResult.ignored;
    if (_playbackController.value.sessionId == null) {
      return KeyEventResult.ignored;
    }
    final hw = HardwareKeyboard.instance;
    if (hw.isControlPressed || hw.isMetaPressed || hw.isAltPressed) {
      return KeyEventResult.ignored;
    }
    final key = event.logicalKey;
    if (key == LogicalKeyboardKey.space || key == LogicalKeyboardKey.keyK) {
      _togglePlayPause();
      return KeyEventResult.handled;
    }
    if (key == LogicalKeyboardKey.arrowRight) {
      _seekRelative(10);
      return KeyEventResult.handled;
    }
    if (key == LogicalKeyboardKey.arrowLeft) {
      _seekRelative(-10);
      return KeyEventResult.handled;
    }
    if (key == LogicalKeyboardKey.keyC) {
      _cycleCaptions();
      return KeyEventResult.handled;
    }
    if (key == LogicalKeyboardKey.keyA) {
      _cycleAudio();
      return KeyEventResult.handled;
    }
    return KeyEventResult.ignored;
  }

  void _handleEscape() {
    if (_selectedTitle != null) {
      _titleExtrasSeq++;
      setState(() {
        _headerVisible = true;
        _selectedTitle = null;
        _selectedTitleExtras = DesktopTitleExtras.empty;
        _savedResumeSeconds = null;
      });
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) {
          _browseReturnFocusNode.requestFocus();
        }
      });
    } else if (_panel == _DesktopPanel.playlist && _openPlaylistId != null) {
      setState(() => _openPlaylistId = null);
    } else if (_panel != null) {
      setState(() {
        _headerVisible = true;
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
      // Refresh the sign-in carousel so newly published media/tags appear
      // without restarting the app.
      unawaited(_loadLoginMedia(refresh: true));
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
      _liveTvChannels = null;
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
      _artworkBySlug = const {};
      _genresBySlug = const {};
      _synopsisBySlug = const {};
      _artworkPending.clear();
      _titleParentIds = const {};
      _titleExtrasSeq++;
      _flowError = null;
      _loadingFlow = false;
      _bannerDismissed = false;
      _headerVisible = true;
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

  /// Resolves the first Admin-authored `live_tv_guide` widget bindings.
  DesktopLiveTvGuideConfig? _liveTvGuideConfig(
      List<ExperienceSectionDto> sections) {
    for (final section in sections) {
      if (section.type != 'live_tv_guide') continue;
      final hasSource =
          section.collectionId != null || section.titleIds.isNotEmpty;
      return DesktopLiveTvGuideConfig(
        hasChannelSource: hasSource,
        channels: [
          for (final item in section.items)
            DesktopLiveChannelRef(
              id: item.id,
              name: item.title,
              slug: item.slug,
            ),
        ],
        genres: section.genres,
        maxChannels: section.maxItems,
        showMoviesTab: section.displayMode != 'grid',
        pinHeroToFirstChannel: section.layoutVariant == 'pinned',
      );
    }
    return null;
  }

  List<ExperienceSectionDto> _resolveSections(
      ExperienceBootstrapDto? bootstrap) {
    // A linked (published) Widget Studio page is authoritative — including a
    // published blank page with zero sections (CR-046: "even if blank start
    // linking"). Only unlinked (draft/missing) pages use the native template.
    if (desktopPageIsLinked(bootstrap)) {
      return _authoredSections(bootstrap);
    }
    return buildDesktopFallbackSections(
      target: _target,
      catalog: _fallbackCatalog(),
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
    // Recomputed by _buildPageView during this frame for the rendered sections.
    _renderedSectionEntries = const <DesktopSectionMapEntry>[];

    return CallbackShortcuts(
      bindings: session.isAuthenticated
          ? <ShortcutActivator, VoidCallback>{
              const SingleActivator(LogicalKeyboardKey.keyK, control: true):
                  _openSearch,
              const SingleActivator(LogicalKeyboardKey.digit1, control: true):
                  () => _navigateTo(DesktopPageTarget.home),
              const SingleActivator(LogicalKeyboardKey.digit2, control: true):
                  _openSearch,
              const SingleActivator(LogicalKeyboardKey.digit3, control: true):
                  _openAccountPanel,
              const SingleActivator(LogicalKeyboardKey.digit4, control: true):
                  () => _handleCta('/browse'),
              const SingleActivator(LogicalKeyboardKey.digit5, control: true):
                  _openPlaylistPanel,
              const SingleActivator(LogicalKeyboardKey.escape): _handleEscape,
            }
          : const <ShortcutActivator, VoidCallback>{},
      child: FocusTraversalGroup(
        policy: OrderedTraversalPolicy(),
        child: Focus(
          autofocus: true,
          onKeyEvent: _handlePlaybackKeyEvent,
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
                        NotificationListener<ScrollUpdateNotification>(
                          onNotification: _handleScrollNotification,
                          child: _DesktopPageTransition(
                            transitionKey: _bodyTransitionKey(),
                            child: DesktopPlaylistScope(
                              slugs: {
                                for (final playlist in _playlists)
                                  for (final item in playlist.items) item.slug,
                              },
                              add: _addTitleToPlaylist,
                              child: DesktopArtworkScope(
                                artworkBySlug: _artworkBySlug,
                                featured: _featuredArtwork(),
                                genresBySlug: _genresBySlug,
                                synopsisBySlug: _synopsisBySlug,
                                child: _buildAuthenticatedBody(
                                  session,
                                  controller,
                                  codecMatrix,
                                  accent,
                                ),
                              ),
                            ),
                          ),
                        ),
                        Positioned(
                          top: 0,
                          left: 0,
                          right: 0,
                          child: IgnorePointer(
                            ignoring: !_headerVisible,
                            child: AnimatedSlide(
                              key: const Key('desktop-header-slide'),
                              offset: _headerVisible
                                  ? Offset.zero
                                  : const Offset(0, -1),
                              duration: const Duration(milliseconds: 280),
                              curve: Curves.easeOutCubic,
                              child: AnimatedOpacity(
                                opacity: _headerVisible ? 1 : 0,
                                duration: const Duration(milliseconds: 200),
                                curve: Curves.easeOut,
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
                                          action.isEmpty
                                              ? null
                                              : action.first.href,
                                        );
                                      },
                                      onMinimize: _minimizeWindow,
                                      onToggleMaximize: () =>
                                          unawaited(_toggleMaximizeWindow()),
                                      onClose: _closeWindow,
                                      onDragStart: _startWindowDrag,
                                    ),
                                    if (bannerText.isNotEmpty &&
                                        !_bannerDismissed)
                                      DesktopAnnouncementBar(
                                        text: bannerText,
                                        accentColor: accent,
                                        onDismiss: () => setState(
                                            () => _bannerDismissed = true),
                                      ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                        ),
                        if (session.isAuthenticated &&
                            _panel == null &&
                            _selectedTitle == null &&
                            _renderedSectionEntries.isNotEmpty)
                          AnimatedPositioned(
                            duration: const Duration(milliseconds: 280),
                            curve: Curves.easeOutCubic,
                            top: _headerVisible
                                ? _floatingHeaderClearance +
                                    (bannerText.isNotEmpty && !_bannerDismissed
                                        ? 42.0
                                        : 0.0)
                                : 12.0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            child: DesktopSectionMap(
                              sections: _renderedSectionEntries,
                              activeSectionId: _activeSectionId,
                              onSectionSelected: _scrollToSection,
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
    return DesktopLoginView(
      media: _loginMedia,
      emailController: _emailController,
      passwordController: _passwordController,
      displayNameController: _displayNameController,
      busy: session.busy,
      registerBusy: _registerBusy,
      errorMessage: session.errorMessage,
      registerErrorMessage: _registerError,
      maximized: _maximized,
      onLogin: () => controller.login(
        email: _emailController.text.trim(),
        password: _passwordController.text,
      ),
      onRegister: () => unawaited(_register()),
      onMinimize: _minimizeWindow,
      onToggleMaximize: () => unawaited(_toggleMaximizeWindow()),
      onClose: _closeWindow,
      onDragStart: _startWindowDrag,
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
        return 'panel:playlist:${_openPlaylistId ?? 'grid'}';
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
          child: _buildPlaylistView(accent),
        );
      case null:
        return _buildPageView(accent, topClearance);
    }
  }

  Widget _buildPageView(Color accent, double topClearance) {
    final bootstrap = _pageBootstrap;
    final authored = _authoredSections(bootstrap);
    final liveGuide = _liveTvGuideConfig(authored);
    final sections = _resolveSections(bootstrap);
    final footer = _bootstrap?.appearance.footer;
    final leadsWithBanner = sections.isNotEmpty &&
        (sections.first.type == 'main_banner' ||
            sections.first.type == 'hero_banner' ||
            sections.first.type == 'simple_banner' ||
            sections.first.type == 'promo_banner');
    // A published Admin layout is authoritative when it binds content. The
    // default starter Live TV page is only a placeholder hero with no bound
    // titles/genres/tags/people, so the built-in Live TV screen takes over
    // instead of showing an empty banner. A `live_tv_guide` widget explicitly
    // opts the page into the fixed Live TV screen with its bindings applied.
    final authoredHasContent = authored.any((section) =>
        section.items.isNotEmpty ||
        section.genres.isNotEmpty ||
        section.tags.isNotEmpty ||
        section.persons.isNotEmpty);
    final linked = desktopPageIsLinked(bootstrap);
    // A blank published Live TV page is linked too (CR-046): render the linked
    // empty state instead of hijacking it with the built-in guide screen.
    final builtInLiveTv = liveGuide != null ||
        (desktopPageKindFor(_target.pageSlug) == DesktopPageKind.liveTv &&
            !authoredHasContent &&
            !(linked && authored.isEmpty));
    final showsRenderer =
        !(_target.pageSlug != 'home' && bootstrap == null && _loadingFlow) &&
            !builtInLiveTv &&
            !(linked && sections.isEmpty);
    if (showsRenderer) {
      _renderedSectionEntries = [
        for (final section in sections)
          DesktopSectionMapEntry(
            id: section.id,
            title: _sectionMapTitle(section),
            type: section.type,
          ),
      ];
      if (_activeSectionId != null &&
          !_renderedSectionEntries.any((e) => e.id == _activeSectionId)) {
        _activeSectionId = null;
      }
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _refreshActiveSection();
      });
    }
    final renderer = DesktopExperienceRenderer(
      sections: sections,
      continueWatching: _continueWatching,
      accentColor: accent,
      selectedGenre: _selectedGenre,
      sectionKeys: showsRenderer
          ? {for (final s in sections) s.id: _sectionKeyFor(s.id)}
          : const {},
      onTitleSelected: (item) => unawaited(_openTitle(item.slug)),
      onContinueWatching: (item) => unawaited(_openTitle(item.slug)),
      onCtaSelected: _handleCta,
      onGenreSelected: _handleGenreSelected,
    );
    return Focus(
      focusNode: _browseReturnFocusNode,
      child: SizedBox.expand(
        key: _pageViewportKey,
        child: DesktopSmoothScrollView(
          key: const Key('desktop-page-scroll'),
          controller: _pageScrollController,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (_target.pageSlug != 'home' &&
                  bootstrap == null &&
                  _loadingFlow)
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
                  guide: liveGuide ?? const DesktopLiveTvGuideConfig(),
                  channels: _liveTvChannels,
                )
              else if (linked && sections.isEmpty)
                // Published from Widget Studio but zero widgets so far — the
                // page is linked; show the calm blank state, not a template.
                Padding(
                  padding: EdgeInsets.only(top: topClearance + 48),
                  child: Center(
                    child: Column(
                      key: const Key('desktop-linked-blank-page'),
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          desktopPageDisplayName(_target),
                          key: const Key('desktop-linked-blank-title'),
                          style: TextStyle(
                            color: TongdonDesignTokens.headline,
                            fontSize: 26,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        const SizedBox(height: 10),
                        const Text(
                          'This page is linked from Admin App Experience and is '
                          'waiting for its first widget.',
                          key: Key('desktop-linked-blank-message'),
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            color: TongdonDesignTokens.mutedAa,
                            fontSize: 14,
                          ),
                        ),
                      ],
                    ),
                  ),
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
                  child:
                      TongdonStateBanner(message: _flowError!, isError: true),
                ),
              if (footer != null)
                DesktopExperienceFooter(footer: footer, accentColor: accent),
              const SizedBox(height: 24),
            ],
          ),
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
              const SizedBox(height: 14),
              Text(
                'Subscription Plans',
                style: Theme.of(context).textTheme.titleLarge,
              ),
              const SizedBox(height: 6),
              _buildSubscriptionPlansSection(),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _ensurePlaylistsLoaded() {
    if (_playlistsLoaded) return Future<void>.value();
    final inFlight = _playlistsLoadFuture;
    if (inFlight != null) return inFlight;
    final future = _loadPlaylists();
    _playlistsLoadFuture = future;
    unawaited(
      future.whenComplete(() {
        if (identical(_playlistsLoadFuture, future)) {
          _playlistsLoadFuture = null;
        }
      }),
    );
    return future;
  }

  Future<void> _loadPlaylists() async {
    _playlistsLoading = true;
    if (mounted) setState(() {});
    try {
      final store = ref.read(desktopPlaylistStoreProvider);
      var loaded = await store.load();
      if (loaded.isEmpty) {
        await _ensureCatalogLoaded();
        var catalog = _catalog;
        if (catalog.isEmpty) {
          try {
            final titles = await ref
                .read(desktopCatalogSourceProvider)
                .listPublishedTitles();
            if (titles.isNotEmpty) {
              if (mounted) setState(() => _catalog = titles);
              catalog = titles;
              unawaited(_ensureArtworkFor(titles.map((title) => title.slug)));
            }
          } catch (_) {
            // Catalog is best-effort; playlists stay available without seeds.
          }
        }
        if (catalog.isNotEmpty) {
          final extras = await _loadPlaylistExtras(catalog);
          loaded = buildDesktopSeedPlaylists(catalog, extras);
          if (loaded.isNotEmpty) await store.save(loaded);
        }
      }
      if (!mounted) return;
      setState(() {
        _playlists = loaded;
        _playlistsLoaded = true;
      });
      unawaited(
        _ensureArtworkFor(
          loaded.expand((playlist) => playlist.items).map((item) => item.slug),
        ),
      );
    } catch (_) {
      if (mounted) setState(() => _playlistsLoaded = true);
    } finally {
      _playlistsLoading = false;
      if (mounted) setState(() {});
    }
  }

  Future<Map<String, DesktopTitleExtras>> _loadPlaylistExtras(
    List<TitleSummaryDto> titles,
  ) async {
    final source = ref.read(desktopTitleExtrasSourceProvider);
    final missing = [
      for (final title in titles)
        if (!_playlistExtras.containsKey(title.slug)) title,
    ];
    if (missing.isNotEmpty) {
      final fetched = await Future.wait(
        missing.map((title) async {
          try {
            return MapEntry(title.slug, await source.fetchExtras(title.slug));
          } catch (_) {
            return MapEntry(title.slug, DesktopTitleExtras.empty);
          }
        }),
      );
      for (final entry in fetched) {
        _playlistExtras[entry.key] = entry.value;
      }
      _rememberArtwork({
        for (final entry in fetched) entry.key: entry.value,
      });
    }
    return _playlistExtras;
  }

  Future<void> _persistPlaylists() async {
    await ref.read(desktopPlaylistStoreProvider).save(_playlists);
  }

  void _updatePlaylist(
    String id,
    DesktopPlaylist Function(DesktopPlaylist playlist) transform,
  ) {
    final next = <DesktopPlaylist>[];
    var changed = false;
    for (final playlist in _playlists) {
      if (playlist.id == id) {
        next.add(transform(playlist));
        changed = true;
      } else {
        next.add(playlist);
      }
    }
    if (!changed) return;
    setState(() => _playlists = next);
    unawaited(_persistPlaylists());
  }

  void _createPlaylist(DesktopPlaylistDraft draft) {
    final now = DateTime.now().toUtc();
    _playlistIdSeq++;
    final playlist = DesktopPlaylist(
      id: 'playlist-${now.microsecondsSinceEpoch}-$_playlistIdSeq',
      name: draft.name,
      kind: DesktopPlaylistKind.custom,
      description: draft.description,
      createdAt: now,
      updatedAt: now,
    );
    setState(() {
      _playlists = [playlist, ..._playlists];
      _openPlaylistId = playlist.id;
    });
    unawaited(_persistPlaylists());
  }

  void _openPlaylistDetail(String id) {
    setState(() {
      _openPlaylistId = id;
      _selectedTitle = null;
      _flowError = null;
    });
  }

  void _closePlaylistDetail() {
    setState(() => _openPlaylistId = null);
  }

  void _renamePlaylist(String id, DesktopPlaylistDraft draft) {
    _updatePlaylist(
      id,
      (playlist) => playlist.copyWith(
        name: draft.name,
        description: draft.description,
        updatedAt: DateTime.now().toUtc(),
      ),
    );
  }

  void _deletePlaylist(String id) {
    setState(() {
      _playlists = _playlists
          .where((playlist) => playlist.id != id)
          .toList(growable: false);
      if (_openPlaylistId == id) _openPlaylistId = null;
    });
    unawaited(_persistPlaylists());
  }

  void _togglePlaylistFavorite(String id) {
    _updatePlaylist(id, (playlist) {
      return playlist.copyWith(
        favorite: !playlist.favorite,
        updatedAt: DateTime.now().toUtc(),
      );
    });
  }

  /// Opens the playlist picker for [title], saves it into the chosen (or
  /// newly created) playlist, and lands on that playlist's detail page.
  Future<String?> _addTitleToPlaylist(TitleSummaryDto title) async {
    await _ensurePlaylistsLoaded();
    if (!mounted) return null;
    final pick = await showDesktopAddToPlaylistDialog(
      context,
      playlists: _playlists,
      title: title,
      accentColor: desktopAccentColor(_bootstrap?.appearance),
    );
    if (pick == null || !mounted) return null;

    final extras = await _loadPlaylistExtras([title]);
    if (!mounted) return null;
    final entry = DesktopPlaylistEntry.fromTitle(
      title,
      extras[title.slug] ?? DesktopTitleExtras.empty,
    );
    final now = DateTime.now().toUtc();
    DesktopPlaylist? target;

    final existingId = pick.playlistId;
    if (existingId != null) {
      for (final playlist in _playlists) {
        if (playlist.id != existingId) continue;
        final contains = playlist.items.any((item) => item.slug == title.slug);
        final updated = playlist.copyWith(
          items: contains
              ? playlist.items
              : List.unmodifiable([...playlist.items, entry]),
          updatedAt: now,
        );
        setState(() {
          _playlists = [
            for (final item in _playlists)
              item.id == updated.id ? updated : item,
          ];
        });
        target = updated;
        break;
      }
    } else if (pick.draft != null) {
      _playlistIdSeq++;
      final created = DesktopPlaylist(
        id: 'playlist-${now.microsecondsSinceEpoch}-$_playlistIdSeq',
        name: pick.draft!.name,
        kind: DesktopPlaylistKind.custom,
        description: pick.draft!.description,
        createdAt: now,
        updatedAt: now,
        items: List.unmodifiable([entry]),
      );
      setState(() => _playlists = [created, ..._playlists]);
      target = created;
    }
    final resolved = target;
    if (resolved == null) return null;

    await _persistPlaylists();
    if (!mounted) return resolved.name;
    setState(() {
      _panel = _DesktopPanel.playlist;
      _selectedTitle = null;
      _openPlaylistId = resolved.id;
      _flowError = null;
    });
    return resolved.name;
  }

  Future<void> _addMoviesToPlaylist(String id, List<String> slugs) async {
    if (slugs.isEmpty) return;
    final bySlug = {for (final title in _catalog) title.slug: title};
    final titles = [
      for (final slug in slugs)
        if (bySlug[slug] != null) bySlug[slug]!,
    ];
    if (titles.isEmpty) return;
    final extras = await _loadPlaylistExtras(titles);
    if (!mounted) return;
    _updatePlaylist(id, (playlist) {
      final existing = {for (final item in playlist.items) item.slug};
      final added = <DesktopPlaylistEntry>[];
      for (final title in titles) {
        if (!existing.add(title.slug)) continue;
        added.add(
          DesktopPlaylistEntry.fromTitle(
            title,
            extras[title.slug] ?? DesktopTitleExtras.empty,
          ),
        );
      }
      if (added.isEmpty) return playlist;
      return playlist.copyWith(
        items: List.unmodifiable([...playlist.items, ...added]),
        updatedAt: DateTime.now().toUtc(),
      );
    });
  }

  void _removePlaylistItem(String id, String slug) {
    _updatePlaylist(id, (playlist) {
      final remaining = playlist.items
          .where((item) => item.slug != slug)
          .toList(growable: false);
      if (remaining.length == playlist.items.length) return playlist;
      return playlist.copyWith(
        items: List.unmodifiable(remaining),
        updatedAt: DateTime.now().toUtc(),
      );
    });
  }

  void _reorderPlaylistItems(String id, int oldIndex, int newIndex) {
    _updatePlaylist(id, (playlist) {
      final items = List<DesktopPlaylistEntry>.of(playlist.items);
      if (oldIndex < 0 || oldIndex >= items.length) return playlist;
      final clamped = newIndex.clamp(0, items.length - 1);
      if (clamped == oldIndex) return playlist;
      final moved = items.removeAt(oldIndex);
      items.insert(clamped, moved);
      return playlist.copyWith(
        items: List.unmodifiable(items),
        updatedAt: DateTime.now().toUtc(),
      );
    });
  }

  void _clearPlaylist(String id) {
    _updatePlaylist(id, (playlist) {
      if (playlist.items.isEmpty) return playlist;
      return playlist.copyWith(
        items: const [],
        updatedAt: DateTime.now().toUtc(),
      );
    });
  }

  void _playPlaylist(DesktopPlaylist playlist) {
    if (playlist.items.isEmpty) return;
    unawaited(_openTitle(playlist.items.first.slug, autoPlay: true));
  }

  void _shufflePlaylist(DesktopPlaylist playlist) {
    if (playlist.items.isEmpty) return;
    var shuffled = shuffleDesktopPlaylistEntries(playlist.items);
    if (shuffled.length > 1 &&
        shuffled.first.slug == playlist.items.first.slug) {
      shuffled = [...shuffled.skip(1), shuffled.first];
    }
    _updatePlaylist(
      playlist.id,
      (current) => current.copyWith(
        items: List.unmodifiable(shuffled),
        updatedAt: DateTime.now().toUtc(),
      ),
    );
    unawaited(_openTitle(shuffled.first.slug, autoPlay: true));
  }

  Widget _buildPlaylistView(Color accent) {
    return DesktopPlaylistsPage(
      key: const Key('desktop-playlists-page'),
      playlists: _playlists,
      catalog: _catalog,
      openPlaylistId: _openPlaylistId,
      accentColor: accent,
      now: null,
      loading: _playlistsLoading,
      onOpenPlaylist: _openPlaylistDetail,
      onClosePlaylist: _closePlaylistDetail,
      onCreatePlaylist: _createPlaylist,
      onRenamePlaylist: _renamePlaylist,
      onDeletePlaylist: _deletePlaylist,
      onToggleFavorite: _togglePlaylistFavorite,
      onOpenTitle: (slug) => unawaited(_openTitle(slug)),
      onPlayAll: _playPlaylist,
      onShuffle: _shufflePlaylist,
      onAddMovies: (id, slugs) => unawaited(_addMoviesToPlaylist(id, slugs)),
      onRemoveItem: _removePlaylistItem,
      onReorderItems: _reorderPlaylistItems,
      onClearPlaylist: _clearPlaylist,
    );
  }

  Widget _buildSubscriptionPlansSection() {
    final activeEnt = _entitlements.any((e) => e.status == 'active');
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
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
                        border: Border.all(color: TongdonDesignTokens.line),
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
                            onPressed: () => unawaited(_startCheckout(plan)),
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
