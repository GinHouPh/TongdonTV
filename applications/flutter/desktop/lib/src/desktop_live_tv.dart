import 'dart:async';

// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

/// Built-in Desktop Live TV template backed by bundled mock schedule data.
///
/// Renders the dedicated Live TV layout: a full-bleed hero preview with a
/// programme progress marker, "Now on Live TV"/"Movies" tabs, a channel
/// filter with an hourly timeline header, and an EPG grid where programme
/// cells are sized by duration. A floating preview card overlays the grid.

const List<String> _liveWeekdayNames = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

const List<String> _liveMonthNames = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const List<String> _liveStills = [
  'assets/mock/still_01.webp',
  'assets/mock/still_02.webp',
  'assets/mock/still_03.webp',
  'assets/mock/still_04.webp',
  'assets/mock/still_ghost_relay.webp',
];

/// One programme slot in a channel's mock schedule.
class DesktopLiveProgramme {
  const DesktopLiveProgramme({
    required this.id,
    required this.channelId,
    required this.title,
    required this.start,
    required this.end,
    this.description = '',
    this.episode,
    this.isMovie = false,
    this.artworkAsset,
  });

  final String id;
  final String channelId;
  final String title;
  final String description;

  /// Episode label such as "Episode 3"; null for feature films.
  final String? episode;
  final DateTime start;
  final DateTime end;
  final bool isMovie;

  /// Bundled sample still shown behind the cell and in the preview card.
  final String? artworkAsset;

  bool isLiveAt(DateTime now) => !now.isBefore(start) && now.isBefore(end);

  bool isPastAt(DateTime now) => !now.isBefore(end);

  /// Elapsed fraction of the programme clamped to 0..1.
  double progressAt(DateTime now) {
    final total = end.difference(start).inMilliseconds;
    if (total <= 0) return 0;
    final elapsed = now.difference(start).inMilliseconds;
    return (elapsed / total).clamp(0.0, 1.0);
  }
}

/// One Live TV channel with its schedule.
class DesktopLiveChannel {
  const DesktopLiveChannel({
    required this.id,
    required this.name,
    required this.logoLabel,
    required this.monogram,
    required this.category,
    required this.heroArtwork,
    required this.programmes,
    this.slug = '',
    this.genres = const [],
  });

  final String id;
  final String name;

  /// Backend channel slug when loaded from the published schedule.
  final String slug;

  /// Wordmark shown in the channel tile column.
  final String logoLabel;

  /// Short letters shown in the circular hero logo.
  final String monogram;
  final String category;
  final String heroArtwork;
  final List<DesktopLiveProgramme> programmes;

  /// Additional channel genres from Admin bindings (category is always matched).
  final List<String> genres;

  DesktopLiveProgramme? programmeAt(DateTime moment) {
    for (final programme in programmes) {
      if (programme.isLiveAt(moment)) return programme;
    }
    return null;
  }
}

class _LiveChannelSeed {
  const _LiveChannelSeed({
    required this.id,
    required this.name,
    required this.logoLabel,
    required this.monogram,
    required this.category,
    required this.offsetMinutes,
    required this.durations,
    required this.titles,
    required this.descriptions,
    required this.heroArtwork,
    this.episodePrefix,
    this.isMovie = false,
    this.movieTitles = const {},
  });

  final String id;
  final String name;
  final String logoLabel;
  final String monogram;
  final String category;
  final int offsetMinutes;
  final List<int> durations;
  final List<String> titles;
  final List<String> descriptions;
  final String heroArtwork;
  final String? episodePrefix;
  final bool isMovie;
  final Set<String> movieTitles;
}

const List<_LiveChannelSeed> _liveChannelSeeds = [
  _LiveChannelSeed(
    id: 'one',
    name: 'Tongdon One',
    logoLabel: 'Tongdon',
    monogram: 'T1',
    category: 'Entertainment',
    offsetMinutes: 0,
    durations: [60, 90, 45, 60, 75],
    titles: [
      'Harbour Lights',
      'The Glass House',
      'Paper Moons',
      'Northbound',
      'Signal Fires',
      'The Long Way Home',
      'Salt and Stone',
      'After the Rain',
    ],
    descriptions: [
      'A harbour town rallies around its lighthouse keeper after a storm.',
      'A family reunion uncovers a secret that was kept for thirty years.',
      'Two rival playwrights are forced to share a tiny stage.',
      'A night-train conductor pieces together a passenger mystery.',
      'Volunteers race to contain a wildfire on the ridge.',
      'A sailor returns home to a town that has moved on without him.',
      'A coastal kitchen serves up old grudges and second chances.',
      'A radio host takes one last call before the station closes.',
    ],
    heroArtwork: 'assets/mock/banner_live_tv.webp',
    episodePrefix: 'Episode',
    movieTitles: {'Paper Moons', 'Salt and Stone'},
  ),
  _LiveChannelSeed(
    id: 'cinema',
    name: 'Tongdon Cinema',
    logoLabel: 'Tongdon',
    monogram: 'TC',
    category: 'Movies',
    offsetMinutes: 30,
    durations: [120, 115, 95, 130],
    titles: [
      'Horizon Signal',
      'Orbit Zero',
      'Solar Forge',
      'Neon Meridian',
      'The Last Cartographer',
      'Midnight Relay',
      'Glass Horizon',
      'Northern Drift',
    ],
    descriptions: [
      'A deep-space relay operator picks up a signal that should not exist.',
      'A test pilot wakes up in orbit with no memory of the launch.',
      'Engineers race to restart a dying star forge before winter.',
      'A courier crosses a sealed city to deliver one last package.',
      'A mapmaker charts a coastline that changes every night.',
      'A radio tower crew keeps a midnight broadcast on the air.',
      'A glassblower finds a message sealed inside an old pane.',
      'A fisherman and his daughter sail north to outrun a storm.',
    ],
    heroArtwork: 'assets/mock/banner_movies.webp',
    isMovie: true,
  ),
  _LiveChannelSeed(
    id: 'stories',
    name: 'Tongdon Stories',
    logoLabel: 'Tongdon',
    monogram: 'TS',
    category: 'Drama',
    offsetMinutes: 15,
    durations: [60, 60, 90, 45, 60],
    titles: [
      'Lanterns',
      'Velvet Hours',
      'The Quiet Floor',
      'Borrowed Time',
      'Tidewater',
      'The Understudy',
      'Winter Orchard',
      'Small Mercies',
    ],
    descriptions: [
      'Three sisters reopen their mother\u2019s lantern shop.',
      'A night-shift nurse befriends a patient no one else believes.',
      'A junior lawyer takes on the case that made her mentor quit.',
      'A clockmaker is asked to repair a watch that stopped decades ago.',
      'A fishing village waits for a boat that is three days overdue.',
      'An understudy gets one night to prove she belongs on stage.',
      'A frost threatens the last orchard in the valley.',
      'A schoolteacher quietly changes the lives of her neighbours.',
    ],
    heroArtwork: 'assets/mock/banner_dramas.webp',
    episodePrefix: 'Episode',
  ),
  _LiveChannelSeed(
    id: 'news',
    name: 'Tongdon News',
    logoLabel: 'Tongdon',
    monogram: 'TN',
    category: 'News',
    offsetMinutes: 0,
    durations: [30, 30, 60, 30, 30, 60],
    titles: [
      'Morning Briefing',
      'World Desk',
      'Market Pulse',
      'The Midday Report',
      'Tech Now',
      'Evening Bulletin',
      'Night Desk',
      'Weekend Review',
    ],
    descriptions: [
      'The stories shaping the morning, with live reports.',
      'Correspondents round up the day\u2019s biggest global stories.',
      'Markets, business and the economy in thirty minutes.',
      'Headlines, weather and in-depth interviews at midday.',
      'The latest launches, research and ideas in technology.',
      'The full evening round-up from the newsroom.',
      'Late updates and analysis as the day winds down.',
      'A look back at the week\u2019s biggest stories.',
    ],
    heroArtwork: 'assets/mock/banner_tv_shows.webp',
    episodePrefix: 'Bulletin',
  ),
  _LiveChannelSeed(
    id: 'kids',
    name: 'Tongdon Kids',
    logoLabel: 'Tongdon',
    monogram: 'TK',
    category: 'Kids',
    offsetMinutes: 45,
    durations: [25, 30, 45, 25, 30],
    titles: [
      'Rocket Pals',
      'Milo and the Moon',
      'Doodle Town',
      'The Tiny Detectives',
      'Puddle Jumpers',
      'Cloud Kitchen',
      "Pip's Garden",
      'Story Train',
    ],
    descriptions: [
      'Three friends build a rocket out of recycled parts.',
      'Milo counts the stars on his way to the moon.',
      'Draw a picture and watch it come alive in Doodle Town.',
      'The tiny detectives solve a case of the missing socks.',
      'Rainy-day puddle jumping turns into a big adventure.',
      'Budding chefs whip up treats shaped like clouds.',
      "Pip learns how seeds grow in her garden.",
      'Every stop on the Story Train brings a new tale.',
    ],
    heroArtwork: 'assets/mock/banner_mix.webp',
    episodePrefix: 'Episode',
  ),
];

/// One catalog Live TV channel binding resolved from an Admin widget.
class DesktopLiveChannelRef {
  const DesktopLiveChannelRef({
    required this.id,
    required this.name,
    this.slug = '',
  });

  final String id;
  final String name;
  final String slug;
}

/// Admin bindings for a `live_tv_guide` experience section.
class DesktopLiveTvGuideConfig {
  const DesktopLiveTvGuideConfig({
    this.channels = const [],
    this.hasChannelSource = false,
    this.genres = const [],
    this.maxChannels,
    this.showMoviesTab = true,
    this.pinHeroToFirstChannel = false,
  });

  /// Bound channels in display order; ignored when [hasChannelSource] is false.
  final List<DesktopLiveChannelRef> channels;

  /// True when the widget explicitly binds a collection or channel IDs, so an
  /// empty resolved list means "no channels" rather than "all channels".
  final bool hasChannelSource;

  /// Category / genre names the channels must match (case-insensitive).
  final List<String> genres;
  final int? maxChannels;
  final bool showMoviesTab;

  /// When true the hero stays on the first visible channel instead of
  /// following the selected programme.
  final bool pinHeroToFirstChannel;
}

bool _sameDesktopLiveTvGuide(
  DesktopLiveTvGuideConfig a,
  DesktopLiveTvGuideConfig b,
) {
  if (a.hasChannelSource != b.hasChannelSource ||
      a.maxChannels != b.maxChannels ||
      a.showMoviesTab != b.showMoviesTab ||
      a.pinHeroToFirstChannel != b.pinHeroToFirstChannel) {
    return false;
  }
  if (a.genres.length != b.genres.length) return false;
  for (var i = 0; i < a.genres.length; i++) {
    if (a.genres[i] != b.genres[i]) return false;
  }
  if (a.channels.length != b.channels.length) return false;
  for (var i = 0; i < a.channels.length; i++) {
    final x = a.channels[i];
    final y = b.channels[i];
    if (x.id != y.id || x.name != y.name || x.slug != y.slug) return false;
  }
  return true;
}

DesktopLiveChannel _buildLiveChannelForSeed(
  _LiveChannelSeed seed,
  int seedIndex,
  DateTime now, {
  String? channelId,
  String? displayName,
  String? category,
  List<String> extraGenres = const [],
}) {
  final id = channelId ?? seed.id;
  final dayStart = DateTime(now.year, now.month, now.day);
  final horizonEnd = dayStart.add(const Duration(hours: 27));
  var cursor = dayStart
      .subtract(const Duration(hours: 2))
      .add(Duration(minutes: seed.offsetMinutes));
  final programmes = <DesktopLiveProgramme>[];
  var index = 0;
  while (cursor.isBefore(horizonEnd)) {
    final minutes = seed.durations[index % seed.durations.length];
    final end = cursor.add(Duration(minutes: minutes));
    final title = seed.titles[index % seed.titles.length];
    final isMovie = seed.isMovie || seed.movieTitles.contains(title);
    final isLive = !now.isBefore(cursor) && now.isBefore(end);
    final artwork = (isLive || index % 5 == 2)
        ? _liveStills[(seedIndex + index) % _liveStills.length]
        : null;
    programmes.add(
      DesktopLiveProgramme(
        id: '$id-$index',
        channelId: id,
        title: title,
        description: seed.descriptions[index % seed.descriptions.length],
        episode: (seed.episodePrefix == null || isMovie)
            ? null
            : '${seed.episodePrefix} ${(index % 12) + 1}',
        start: cursor,
        end: end,
        isMovie: isMovie,
        artworkAsset: artwork,
      ),
    );
    cursor = end;
    index++;
  }
  final resolvedCategory = category ?? seed.category;
  final genres = <String>[
    resolvedCategory,
    ...extraGenres.where(
        (genre) => genre.toLowerCase() != resolvedCategory.toLowerCase()),
  ];
  final name = displayName ?? seed.name;
  return DesktopLiveChannel(
    id: id,
    name: name,
    logoLabel: displayName == null ? seed.logoLabel : name,
    monogram: displayName == null ? seed.monogram : _channelMonogram(name),
    category: resolvedCategory,
    heroArtwork: seed.heroArtwork,
    programmes: programmes,
    genres: genres,
  );
}

String _channelMonogram(String name) {
  final words = name
      .trim()
      .split(RegExp(r'\s+'))
      .where((word) => word.isNotEmpty)
      .toList(growable: false);
  if (words.isEmpty) return 'TV';
  if (words.length == 1) {
    final word = words.first;
    return word.substring(0, word.length >= 2 ? 2 : 1).toUpperCase();
  }
  return '${words[0][0]}${words[1][0]}'.toUpperCase();
}

String _normalizeChannelKey(String value) =>
    value.toLowerCase().replaceAll(RegExp(r'[^a-z0-9]+'), '');

int _stableHash(String value) {
  var hash = 0;
  for (final code in value.codeUnits) {
    hash = (hash * 31 + code) & 0x7fffffff;
  }
  return hash;
}

/// Maps a channel category onto a bundled clean-room hero artwork asset.
String desktopLiveHeroArtworkForCategory(String category) {
  final value = category.trim().toLowerCase();
  if (value.contains('movie')) return 'assets/mock/banner_movies.webp';
  if (value.contains('drama') || value.contains('stor')) {
    return 'assets/mock/banner_dramas.webp';
  }
  if (value.contains('news') || value.contains('show')) {
    return 'assets/mock/banner_tv_shows.webp';
  }
  if (value.contains('kid') || value.contains('family') || value.contains('mix')) {
    return 'assets/mock/banner_mix.webp';
  }
  return 'assets/mock/banner_live_tv.webp';
}

/// Maps backend Live TV schedule channels (CR-040) onto the fixed desktop
/// Live TV model. Artwork stays bundled: the hero is chosen by category and
/// programmes use deterministic bundled stills.
List<DesktopLiveChannel> desktopLiveChannelsFromSchedule(
    List<LiveTvChannelDto> channels) {
  final result = <DesktopLiveChannel>[];
  for (var c = 0; c < channels.length; c++) {
    final dto = channels[c];
    final id = dto.id.isNotEmpty ? dto.id : dto.slug;
    final programmes = <DesktopLiveProgramme>[];
    for (var i = 0; i < dto.programmes.length; i++) {
      final p = dto.programmes[i];
      final start = DateTime.tryParse(p.start)?.toLocal();
      final end = DateTime.tryParse(p.end)?.toLocal();
      if (start == null || end == null || !end.isAfter(start)) continue;
      programmes.add(
        DesktopLiveProgramme(
          id: p.id.isNotEmpty ? p.id : '$id-$i',
          channelId: id,
          title: p.title,
          description: p.description,
          episode: p.isMovie ? null : p.episode,
          start: start,
          end: end,
          isMovie: p.isMovie,
          artworkAsset: _liveStills[(c + i) % _liveStills.length],
        ),
      );
    }
    if (programmes.isEmpty) continue;
    programmes.sort((a, b) => a.start.compareTo(b.start));
    final category = dto.category.trim().isEmpty ? 'Live' : dto.category.trim();
    final genres = <String>[
      category,
      ...dto.genres.where((genre) => genre.toLowerCase() != category.toLowerCase()),
    ];
    result.add(
      DesktopLiveChannel(
        id: id,
        slug: dto.slug,
        name: dto.name,
        logoLabel: dto.name,
        monogram: _channelMonogram(dto.name),
        category: category,
        heroArtwork: desktopLiveHeroArtworkForCategory(category),
        programmes: programmes,
        genres: genres,
      ),
    );
  }
  return result;
}

/// Builds the deterministic mock Live TV schedule around [now].
///
/// Each channel starts two hours before [now]'s local midnight so every
/// channel always has one live programme and the timeline can page backwards
/// and forwards. The same [now] always produces the same schedule.
List<DesktopLiveChannel> buildDesktopLiveTvSchedule({required DateTime now}) {
  return [
    for (var c = 0; c < _liveChannelSeeds.length; c++)
      _buildLiveChannelForSeed(_liveChannelSeeds[c], c, now),
  ];
}

/// Builds the channel list for an Admin-authored `live_tv_guide` widget.
///
/// Explicit bindings override the bundled channel list and resolve against the
/// mock schedule by channel id, slug or name; unmatched bindings get a
/// deterministic mock schedule so every bound channel remains visible. A
/// category filter and maximum channel count are then applied.
List<DesktopLiveChannel> buildDesktopLiveTvGuideChannels({
  required DateTime now,
  required DesktopLiveTvGuideConfig config,
  List<DesktopLiveChannel>? available,
}) {
  final usingFetched = available != null;
  final all = available ?? buildDesktopLiveTvSchedule(now: now);
  var selected = all;
  if (config.hasChannelSource) {
    final bound = <DesktopLiveChannel>[];
    for (final ref in config.channels) {
      final refKeys = <String>{
        if (ref.id.isNotEmpty) _normalizeChannelKey(ref.id),
        if (ref.name.isNotEmpty) _normalizeChannelKey(ref.name),
        if (ref.slug.isNotEmpty) _normalizeChannelKey(ref.slug),
      };
      if (usingFetched) {
        DesktopLiveChannel? matched;
        for (final channel in all) {
          final keys = <String>{
            _normalizeChannelKey(channel.id),
            _normalizeChannelKey(channel.name),
            if (channel.slug.isNotEmpty) _normalizeChannelKey(channel.slug),
          };
          if (refKeys.any(keys.contains)) {
            matched = channel;
            break;
          }
        }
        // Explicit bindings that do not match a published channel are
        // skipped for fetched schedule data instead of synthesizing a fake
        // mock channel over live data.
        if (matched == null) continue;
        final displayName =
            ref.name.trim().isEmpty ? matched.name : ref.name.trim();
        final renamed = displayName != matched.name;
        bound.add(
          DesktopLiveChannel(
            id: matched.id,
            slug: matched.slug,
            name: displayName,
            logoLabel: renamed ? displayName : matched.logoLabel,
            monogram: renamed ? _channelMonogram(displayName) : matched.monogram,
            category: matched.category,
            heroArtwork: matched.heroArtwork,
            programmes: matched.programmes,
            genres: matched.genres,
          ),
        );
        continue;
      }
      var matchedIndex = -1;
      for (var i = 0; i < _liveChannelSeeds.length; i++) {
        final seed = _liveChannelSeeds[i];
        final keys = <String>{
          _normalizeChannelKey(seed.id),
          _normalizeChannelKey(seed.name),
        };
        if (refKeys.any(keys.contains)) {
          matchedIndex = i;
          break;
        }
      }
      if (matchedIndex >= 0) {
        final seed = _liveChannelSeeds[matchedIndex];
        final base = _buildLiveChannelForSeed(seed, matchedIndex, now);
        bound.add(
          DesktopLiveChannel(
            id: base.id,
            name: ref.name.trim().isEmpty ? base.name : ref.name.trim(),
            logoLabel: base.logoLabel,
            monogram: base.monogram,
            category: base.category,
            heroArtwork: base.heroArtwork,
            programmes: base.programmes,
            genres: base.genres,
          ),
        );
      } else {
        final key = ref.id.isNotEmpty ? ref.id : ref.name;
        final seedIndex = _liveChannelSeeds.isEmpty
            ? 0
            : _stableHash(key) % _liveChannelSeeds.length;
        final seed = _liveChannelSeeds[seedIndex];
        final name = ref.name.trim().isEmpty ? 'Live Channel' : ref.name.trim();
        bound.add(
          _buildLiveChannelForSeed(
            seed,
            seedIndex,
            now,
            channelId:
                ref.id.isNotEmpty ? ref.id : 'channel-${_stableHash(key)}',
            displayName: name,
            category: 'Live',
          ),
        );
      }
    }
    selected = bound;
  }

  final filters = config.genres
      .map((genre) => genre.trim().toLowerCase())
      .where((genre) => genre.isNotEmpty)
      .toList(growable: false);
  if (filters.isNotEmpty) {
    selected = selected.where((channel) {
      final pool = <String>[
        channel.category.toLowerCase(),
        ...channel.genres.map((genre) => genre.toLowerCase()),
      ];
      return filters.any((filter) =>
          pool.any((value) => value == filter || value.contains(filter)));
    }).toList(growable: false);
  }

  final limit = config.maxChannels;
  if (limit != null && limit > 0 && selected.length > limit) {
    selected = selected.sublist(0, limit);
  }
  return selected;
}

/// Formats a clock time as "HH:mm".
String desktopLiveFormatClock(DateTime value) {
  final hour = value.hour.toString().padLeft(2, '0');
  final minute = value.minute.toString().padLeft(2, '0');
  return '$hour:$minute';
}

/// Formats an hour mark as "HH:00".
String desktopLiveFormatHour(DateTime value) {
  return '${value.hour.toString().padLeft(2, '0')}:00';
}

/// Formats a date like "Friday, 18 December".
String desktopLiveFormatDate(DateTime value) {
  final weekday = _liveWeekdayNames[value.weekday - 1];
  final month = _liveMonthNames[value.month - 1];
  return '$weekday, ${value.day} $month';
}

enum DesktopLiveTvTab { now, movies }

/// Dedicated Desktop Live TV screen rendered for the built-in template when
/// Admin has not published a desktop layout for the `live-tv` page.
class DesktopLiveTvPage extends StatefulWidget {
  const DesktopLiveTvPage({
    super.key,
    this.accentColor = TongdonDesignTokens.accent,
    this.now,
    this.channels,
    this.guide = const DesktopLiveTvGuideConfig(),
    this.headerClearance = 64,
    this.onPlayProgramme,
    this.pageBackground = const Color(0xFF101116),
  });

  final Color accentColor;

  /// Fixed clock used by tests; when omitted the page follows real time.
  final DateTime? now;

  /// Optional schedule override; defaults to the guide bindings over the mock
  /// schedule ([buildDesktopLiveTvGuideChannels]).
  final List<DesktopLiveChannel>? channels;

  /// Admin-authored `live_tv_guide` bindings; defaults show all mock channels.
  final DesktopLiveTvGuideConfig guide;

  /// Top inset kept clear for the floating header over the hero.
  final double headerClearance;
  final void Function(
          DesktopLiveChannel channel, DesktopLiveProgramme programme)?
      onPlayProgramme;
  final Color pageBackground;

  @override
  State<DesktopLiveTvPage> createState() => _DesktopLiveTvPageState();
}

class _DesktopLiveTvPageState extends State<DesktopLiveTvPage> {
  static const int _windowHours = 4;
  static const Duration _windowDuration = Duration(hours: _windowHours);

  late DateTime _now;
  late List<DesktopLiveChannel> _channels;
  late DateTime _windowStart;
  DesktopLiveTvTab _tab = DesktopLiveTvTab.now;
  String? _filterChannelId;
  String? _selectedChannelId;
  String? _selectedProgrammeId;
  Timer? _ticker;

  @override
  void initState() {
    super.initState();
    _now = widget.now ?? DateTime.now();
    _channels = widget.channels ??
        buildDesktopLiveTvGuideChannels(now: _now, config: widget.guide);
    if (_channels.isNotEmpty) {
      _windowStart = _clampWindowStart(_floorHour(_now));
      _syncSelection();
    } else {
      _windowStart = _floorHour(_now);
    }
    if (widget.now == null) {
      _ticker = Timer.periodic(const Duration(seconds: 30), (_) {
        if (!mounted) return;
        setState(() => _now = DateTime.now());
      });
    }
  }

  @override
  void didUpdateWidget(covariant DesktopLiveTvPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    final guideChanged = !_sameDesktopLiveTvGuide(oldWidget.guide, widget.guide);
    final channelsChanged = !identical(oldWidget.channels, widget.channels);
    if (!guideChanged && !channelsChanged) return;
    _now = widget.now ?? _now;
    _channels = widget.channels ??
        buildDesktopLiveTvGuideChannels(now: _now, config: widget.guide);
    if (_channels.isNotEmpty) {
      _windowStart = _clampWindowStart(_floorHour(_now));
      _syncSelection();
    } else {
      _windowStart = _floorHour(_now);
      _selectedChannelId = null;
      _selectedProgrammeId = null;
      _filterChannelId = null;
    }
  }

  @override
  void dispose() {
    _ticker?.cancel();
    super.dispose();
  }

  static DateTime _floorHour(DateTime value) =>
      DateTime(value.year, value.month, value.day, value.hour);

  DateTime get _earliestStart {
    DateTime? earliest;
    for (final channel in _channels) {
      if (channel.programmes.isEmpty) continue;
      final start = channel.programmes.first.start;
      if (earliest == null || start.isBefore(earliest)) earliest = start;
    }
    return _floorHour(earliest ?? _now);
  }

  DateTime get _latestEnd {
    DateTime? latest;
    for (final channel in _channels) {
      if (channel.programmes.isEmpty) continue;
      final end = channel.programmes.last.end;
      if (latest == null || end.isAfter(latest)) latest = end;
    }
    return latest ?? _now.add(const Duration(hours: 24));
  }

  DateTime _clampWindowStart(DateTime candidate) {
    final earliest = _earliestStart;
    final latestStart = _latestEnd.subtract(_windowDuration);
    var clamped = candidate;
    if (clamped.isBefore(earliest)) clamped = earliest;
    if (clamped.isAfter(latestStart)) clamped = _floorHour(latestStart);
    return clamped;
  }

  bool get _canGoPrev => _windowStart.isAfter(_earliestStart);

  bool get _canGoNext => _windowStart.add(_windowDuration).isBefore(_latestEnd);

  void _shiftWindow(int hours) {
    final next = _windowStart.add(Duration(hours: hours));
    if (hours < 0 && !_canGoPrev) return;
    if (hours > 0 && !_canGoNext) return;
    setState(() {
      _windowStart = _clampWindowStart(next);
    });
  }

  DesktopLiveChannel? _channelById(String? id) {
    if (id == null) return null;
    for (final channel in _channels) {
      if (channel.id == id) return channel;
    }
    return null;
  }

  DesktopLiveProgramme? _selectedProgrammeIn(DesktopLiveChannel channel) {
    for (final programme in channel.programmes) {
      if (programme.id == _selectedProgrammeId) return programme;
    }
    return null;
  }

  DesktopLiveProgramme? _pickProgramme(
      List<DesktopLiveProgramme> candidates, DateTime now) {
    if (candidates.isEmpty) return null;
    for (final programme in candidates) {
      if (programme.isLiveAt(now)) return programme;
    }
    for (final programme in candidates) {
      if (programme.start.isAfter(now)) return programme;
    }
    return candidates.last;
  }

  /// Channels shown in the grid and the filter's effect for the active tab.
  List<DesktopLiveChannel> get _visibleChannels {
    return _channels.where((channel) {
      if (_filterChannelId != null && channel.id != _filterChannelId) {
        return false;
      }
      if (_tab == DesktopLiveTvTab.movies &&
          !channel.programmes.any((programme) => programme.isMovie)) {
        return false;
      }
      return true;
    }).toList(growable: false);
  }

  /// Ensures the hero/preview selection is valid after tab or filter changes.
  void _syncSelection() {
    final channel = _channelById(_selectedChannelId);
    if (channel != null &&
        (_filterChannelId == null || channel.id == _filterChannelId)) {
      final current = _selectedProgrammeIn(channel);
      if (current != null &&
          (_tab == DesktopLiveTvTab.now || current.isMovie)) {
        return;
      }
    }
    final visible = _visibleChannels;
    // Nothing matches the tab/filter combination: keep the current hero
    // preview while the grid shows its empty message.
    if (visible.isEmpty) return;
    bool matchesTab(DesktopLiveProgramme programme) =>
        _tab == DesktopLiveTvTab.now || programme.isMovie;

    // 1. Prefer a live programme matching the active tab.
    for (final channel in visible) {
      for (final programme in channel.programmes) {
        if (matchesTab(programme) && programme.isLiveAt(_now)) {
          _selectedChannelId = channel.id;
          _selectedProgrammeId = programme.id;
          return;
        }
      }
    }
    // 2. Otherwise the earliest upcoming matching programme.
    DesktopLiveChannel? upcomingChannel;
    DesktopLiveProgramme? upcoming;
    for (final channel in visible) {
      for (final programme in channel.programmes) {
        if (!matchesTab(programme) || !programme.start.isAfter(_now)) {
          continue;
        }
        if (upcoming == null || programme.start.isBefore(upcoming.start)) {
          upcoming = programme;
          upcomingChannel = channel;
        }
      }
    }
    if (upcoming != null && upcomingChannel != null) {
      _selectedChannelId = upcomingChannel.id;
      _selectedProgrammeId = upcoming.id;
      return;
    }
    // 3. Everything matching has already aired: use the latest slot.
    for (final channel in visible) {
      final candidates =
          channel.programmes.where(matchesTab).toList(growable: false);
      final pick = _pickProgramme(candidates, _now);
      if (pick != null) {
        _selectedChannelId = channel.id;
        _selectedProgrammeId = pick.id;
        return;
      }
    }
    _selectedChannelId = null;
    _selectedProgrammeId = null;
  }

  (DesktopLiveChannel, DesktopLiveProgramme, DesktopLiveProgramme?)?
      _currentSelection() {
    final channel = _channelById(_selectedChannelId);
    if (channel == null) return null;
    final programme = _selectedProgrammeIn(channel);
    if (programme == null) return null;
    final index = channel.programmes.indexOf(programme);
    final hasNext = index >= 0 && index + 1 < channel.programmes.length;
    return (channel, programme, hasNext ? channel.programmes[index + 1] : null);
  }

  /// Hero selection: pinned mode keeps the first configured channel's current
  /// (or next) programme; otherwise the hero follows the selected cell.
  (DesktopLiveChannel, DesktopLiveProgramme, DesktopLiveProgramme?)?
      _heroSelection() {
    if (!widget.guide.pinHeroToFirstChannel || _channels.isEmpty) {
      return _currentSelection();
    }
    final channel = _channels.first;
    DesktopLiveProgramme? pick;
    for (final programme in channel.programmes) {
      if (programme.isLiveAt(_now)) {
        pick = programme;
        break;
      }
    }
    pick ??= _pickProgramme(channel.programmes, _now);
    if (pick == null) return _currentSelection();
    final index = channel.programmes.indexOf(pick);
    final hasNext = index >= 0 && index + 1 < channel.programmes.length;
    return (channel, pick, hasNext ? channel.programmes[index + 1] : null);
  }

  void _select(DesktopLiveChannel channel, DesktopLiveProgramme programme) {
    setState(() {
      _selectedChannelId = channel.id;
      _selectedProgrammeId = programme.id;
    });
  }

  void _play(DesktopLiveChannel channel, DesktopLiveProgramme programme) {
    _select(channel, programme);
    widget.onPlayProgramme?.call(channel, programme);
  }

  void _setTab(DesktopLiveTvTab tab) {
    if (_tab == tab) return;
    setState(() {
      _tab = tab;
      _syncSelection();
    });
  }

  void _setFilter(String? channelId) {
    if (_filterChannelId == channelId) return;
    setState(() {
      _filterChannelId = channelId;
      _syncSelection();
    });
  }

  List<DesktopLiveProgramme> _programmesInWindow(DesktopLiveChannel channel) {
    final windowEnd = _windowStart.add(_windowDuration);
    return channel.programmes.where((programme) {
      if (!programme.end.isAfter(_windowStart)) return false;
      if (!programme.start.isBefore(windowEnd)) return false;
      if (_tab == DesktopLiveTvTab.movies && !programme.isMovie) return false;
      return true;
    }).toList(growable: false);
  }

  @override
  Widget build(BuildContext context) {
    final selection = _heroSelection();
    if (_channels.isEmpty || selection == null) {
      return Container(
        key: const Key('desktop-live-tv-page'),
        color: widget.pageBackground,
        alignment: Alignment.center,
        padding: const EdgeInsets.symmetric(vertical: 160, horizontal: 24),
        child: const Text(
          'No Live TV schedule available.',
          key: Key('desktop-live-empty'),
          style: TextStyle(color: TongdonDesignTokens.mutedAa, fontSize: 15),
        ),
      );
    }
    final (channel, programme, next) = selection;
    final viewport = MediaQuery.sizeOf(context);
    return Container(
      key: const Key('desktop-live-tv-page'),
      color: widget.pageBackground,
      child: LayoutBuilder(
        builder: (context, constraints) {
          final width = constraints.maxWidth.isFinite
              ? constraints.maxWidth
              : viewport.width;
          final compact = width < 900;
          final horizontal = compact ? 16.0 : 32.0;
          final channelColumn = compact ? 116.0 : 164.0;
          final heroHeight = (viewport.height * 0.54)
              .clamp(compact ? 340.0 : 420.0, 580.0)
              .toDouble();
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _buildHero(
                height: heroHeight,
                compact: compact,
                horizontal: horizontal,
                channel: channel,
                programme: programme,
                next: next,
              ),
              _buildTabs(horizontal),
              Padding(
                padding: EdgeInsets.symmetric(horizontal: horizontal),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    _buildTimelineHeader(compact, channelColumn),
                    const SizedBox(height: 6),
                    _buildGrid(compact, channelColumn, width),
                    const SizedBox(height: 48),
                  ],
                ),
              ),
            ],
          );
        },
      ),
    );
  }

  String _heroEyebrow(DesktopLiveProgramme programme) {
    final date = desktopLiveFormatDate(programme.start);
    final episode = programme.episode;
    return episode == null ? date : '$date \u00b7 $episode';
  }

  Widget _buildHero({
    required double height,
    required bool compact,
    required double horizontal,
    required DesktopLiveChannel channel,
    required DesktopLiveProgramme programme,
    required DesktopLiveProgramme? next,
  }) {
    final art = programme.artworkAsset ?? channel.heroArtwork;
    return SizedBox(
      key: const Key('desktop-live-hero'),
      height: height,
      width: double.infinity,
      child: Stack(
        fit: StackFit.expand,
        children: [
          Image.asset(
            art,
            key: ValueKey('desktop-live-hero-art-${programme.id}'),
            fit: BoxFit.cover,
            alignment: Alignment.topCenter,
            errorBuilder: (_, __, ___) =>
                const ColoredBox(color: Color(0xFF17181D)),
          ),
          DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [
                  Colors.black.withValues(alpha: 0.72),
                  Colors.black.withValues(alpha: 0.18),
                  widget.pageBackground.withValues(alpha: 0.62),
                  widget.pageBackground,
                ],
                stops: const [0, 0.42, 0.82, 1],
              ),
            ),
          ),
          DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.centerLeft,
                end: Alignment.centerRight,
                colors: [
                  Colors.black.withValues(alpha: 0.42),
                  Colors.black.withValues(alpha: 0),
                ],
                stops: const [0, 0.72],
              ),
            ),
          ),
          Padding(
            padding: EdgeInsets.fromLTRB(
              horizontal,
              widget.headerClearance + 12,
              horizontal,
              20,
            ),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.end,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _DesktopLiveProgressBar(
                  key: const Key('desktop-live-progress'),
                  progress: programme.progressAt(_now),
                  accentColor: widget.accentColor,
                ),
                SizedBox(height: compact ? 14 : 20),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.center,
                        children: [
                          Container(
                            width: compact ? 40 : 46,
                            height: compact ? 40 : 46,
                            alignment: Alignment.center,
                            decoration: const BoxDecoration(
                              color: Colors.white,
                              shape: BoxShape.circle,
                            ),
                            child: Text(
                              channel.monogram,
                              style: const TextStyle(
                                color: Color(0xFF14151A),
                                fontSize: 13,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          ),
                          const SizedBox(width: 16),
                          Expanded(
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  _heroEyebrow(programme),
                                  key: const Key('desktop-live-hero-eyebrow'),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                    color: Colors.white.withValues(alpha: 0.72),
                                    fontSize: compact ? 11.5 : 13,
                                    fontWeight: FontWeight.w500,
                                  ),
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  programme.title,
                                  key: const Key('desktop-live-hero-title'),
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                    color: Colors.white,
                                    fontSize: compact ? 26 : 38,
                                    fontWeight: FontWeight.w800,
                                    height: 1.1,
                                    letterSpacing: -0.4,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                    if (!compact && next != null) ...[
                      const SizedBox(width: 36),
                      SizedBox(
                        width: 280,
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Next Programme',
                              style: TextStyle(
                                color: Colors.white.withValues(alpha: 0.6),
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              '${desktopLiveFormatDate(next.start)} \u00b7 '
                              '${desktopLiveFormatClock(next.start)}',
                              style: TextStyle(
                                color: Colors.white.withValues(alpha: 0.72),
                                fontSize: 12.5,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              next.title,
                              key: const Key('desktop-live-next-title'),
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 15.5,
                                fontWeight: FontWeight.w700,
                                height: 1.2,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTabs(double horizontal) {
    return Padding(
      padding: EdgeInsets.fromLTRB(horizontal - 12, 4, horizontal, 8),
      child: Row(
        children: [
          _DesktopLiveTabButton(
            key: const ValueKey('desktop-live-tab-now'),
            icon: Icons.tv_rounded,
            label: 'Now on Live TV',
            active: _tab == DesktopLiveTvTab.now,
            onTap: () => _setTab(DesktopLiveTvTab.now),
          ),
          if (widget.guide.showMoviesTab) ...[
            const SizedBox(width: 4),
            _DesktopLiveTabButton(
              key: const ValueKey('desktop-live-tab-movies'),
              icon: Icons.movie_rounded,
              label: 'Movies',
              active: _tab == DesktopLiveTvTab.movies,
              onTap: () => _setTab(DesktopLiveTvTab.movies),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildTimelineHeader(bool compact, double channelColumn) {
    final filterName = _filterChannelId == null
        ? 'All channels'
        : (_channelById(_filterChannelId)?.name ?? 'All channels');
    final style = TextStyle(
      color: Colors.white.withValues(alpha: 0.92),
      fontSize: compact ? 12 : 13.5,
      fontWeight: FontWeight.w700,
    );
    return SizedBox(
      height: 54,
      child: Row(
        children: [
          SizedBox(
            width: channelColumn,
            child: PopupMenuButton<String>(
              key: const Key('desktop-live-channel-filter'),
              tooltip: 'Filter channels',
              position: PopupMenuPosition.under,
              color: const Color(0xFF1E2026),
              onSelected: (value) => _setFilter(value.isEmpty ? null : value),
              itemBuilder: (context) => [
                PopupMenuItem<String>(
                  key: const ValueKey('desktop-live-filter-all'),
                  value: '',
                  child: Text(
                    'All channels',
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                for (final channel in _channels)
                  PopupMenuItem<String>(
                    key: ValueKey('desktop-live-filter-${channel.id}'),
                    value: channel.id,
                    child: Text(
                      channel.name,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
              ],
              child: Container(
                height: 42,
                padding: EdgeInsets.symmetric(horizontal: compact ? 10 : 14),
                decoration: BoxDecoration(
                  color: const Color(0xFF2B2D34),
                  borderRadius: BorderRadius.circular(4),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        filterName,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                    const SizedBox(width: 4),
                    Icon(
                      Icons.expand_more_rounded,
                      size: 20,
                      color: Colors.white.withValues(alpha: 0.75),
                    ),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: LayoutBuilder(
              builder: (context, constraints) {
                final maxWidth = constraints.maxWidth;
                const labelWidth = 46.0;
                final labels = <Widget>[];
                for (var i = 0; i <= _windowHours; i++) {
                  final moment = _windowStart.add(Duration(hours: i));
                  final usable = (maxWidth - labelWidth).clamp(0.0, maxWidth);
                  final left = (usable * i / _windowHours).toDouble();
                  labels.add(
                    Positioned(
                      left: left,
                      top: 0,
                      bottom: 0,
                      width: labelWidth,
                      child: Align(
                        alignment: Alignment.centerLeft,
                        child: Text(
                          desktopLiveFormatHour(moment),
                          key: ValueKey('desktop-live-time-$i'),
                          style: style,
                        ),
                      ),
                    ),
                  );
                }
                return Stack(children: labels);
              },
            ),
          ),
          const SizedBox(width: 8),
          IconButton(
            key: const Key('desktop-live-window-prev'),
            tooltip: 'Earlier programmes',
            onPressed: _canGoPrev ? () => _shiftWindow(-1) : null,
            icon: const Icon(Icons.chevron_left_rounded),
            iconSize: 28,
            color: Colors.white,
            disabledColor: Colors.white24,
            padding: EdgeInsets.zero,
            constraints: const BoxConstraints.tightFor(width: 34, height: 34),
          ),
          Container(
            key: const Key('desktop-live-window-marker'),
            width: 7,
            height: 7,
            decoration: BoxDecoration(
              color: widget.accentColor,
              shape: BoxShape.circle,
            ),
          ),
          IconButton(
            key: const Key('desktop-live-window-next'),
            tooltip: 'Later programmes',
            onPressed: _canGoNext ? () => _shiftWindow(1) : null,
            icon: const Icon(Icons.chevron_right_rounded),
            iconSize: 28,
            color: Colors.white,
            disabledColor: Colors.white24,
            padding: EdgeInsets.zero,
            constraints: const BoxConstraints.tightFor(width: 34, height: 34),
          ),
        ],
      ),
    );
  }

  Widget _buildGrid(bool compact, double channelColumn, double width) {
    final channels = _visibleChannels
        .where((channel) => _programmesInWindow(channel).isNotEmpty)
        .toList(growable: false);
    if (channels.isEmpty) {
      return Container(
        key: const Key('desktop-live-empty'),
        height: 170,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: const Color(0xFF181A1F),
          borderRadius: BorderRadius.circular(4),
        ),
        child: Text(
          _tab == DesktopLiveTvTab.movies
              ? 'No movies are scheduled on this channel right now.'
              : 'No programmes are scheduled on this channel right now.',
          style: TextStyle(
            color: Colors.white.withValues(alpha: 0.6),
            fontSize: 13.5,
          ),
        ),
      );
    }
    final rowHeight = compact ? 88.0 : 108.0;
    final rows = <Widget>[];
    for (var i = 0; i < channels.length; i++) {
      if (i > 0) rows.add(const SizedBox(height: 4));
      rows.add(_buildChannelRow(
        channels[i],
        rowHeight: rowHeight,
        channelColumn: channelColumn,
        compact: compact,
      ));
    }
    final selection = _currentSelection();
    return Stack(
      children: [
        Column(
          key: const Key('desktop-live-epg-grid'),
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: rows,
        ),
        if (selection != null && width >= 620)
          Positioned(
            right: compact ? 10 : 24,
            bottom: 22,
            child: _DesktopLivePreviewCard(
              channel: selection.$1,
              programme: selection.$2,
              now: _now,
              accentColor: widget.accentColor,
              width: compact ? 220 : 330,
              onTap: () => _play(selection.$1, selection.$2),
            ),
          ),
      ],
    );
  }

  Widget _buildChannelRow(
    DesktopLiveChannel channel, {
    required double rowHeight,
    required double channelColumn,
    required bool compact,
  }) {
    final programmes = _programmesInWindow(channel);
    final totalMs = _windowDuration.inMilliseconds;
    return SizedBox(
      key: ValueKey('desktop-live-row-${channel.id}'),
      height: rowHeight,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            key: ValueKey('desktop-live-channel-${channel.id}'),
            width: channelColumn,
            padding: EdgeInsets.symmetric(horizontal: compact ? 10 : 16),
            decoration: BoxDecoration(
              color: const Color(0xFF17181D),
              borderRadius: BorderRadius.circular(4),
            ),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  channel.logoLabel,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: compact ? 18 : 23,
                    fontWeight: FontWeight.w800,
                    letterSpacing: -0.2,
                  ),
                ),
                const SizedBox(height: 6),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                  decoration: BoxDecoration(
                    color: const Color(0xFF4A4D58),
                    borderRadius: BorderRadius.circular(3),
                  ),
                  child: Text(
                    channel.category.toLowerCase(),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: Color(0xFFE6E7EB),
                      fontSize: 10,
                      fontWeight: FontWeight.w600,
                      letterSpacing: 0.3,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 4),
          Expanded(
            child: LayoutBuilder(
              builder: (context, constraints) {
                final width = constraints.maxWidth;
                final cells = <Widget>[];
                for (final programme in programmes) {
                  final startMs = programme.start
                      .difference(_windowStart)
                      .inMilliseconds
                      .clamp(0, totalMs);
                  final endMs = programme.end
                      .difference(_windowStart)
                      .inMilliseconds
                      .clamp(0, totalMs);
                  final left = startMs / totalMs * width;
                  final right = endMs / totalMs * width;
                  final cellWidth = right - left - 2;
                  if (cellWidth < 28) continue;
                  final selected = channel.id == _selectedChannelId &&
                      programme.id == _selectedProgrammeId;
                  cells.add(
                    Positioned(
                      left: left,
                      top: 0,
                      bottom: 0,
                      width: cellWidth,
                      child: _DesktopLiveCell(
                        key: ValueKey(
                            'desktop-live-cell-${channel.id}-${programme.id}'),
                        programme: programme,
                        channel: channel,
                        selected: selected,
                        now: _now,
                        accentColor: widget.accentColor,
                        compact: compact,
                        onTap: () => _select(channel, programme),
                        onPlay: () => _play(channel, programme),
                      ),
                    ),
                  );
                }
                return Stack(clipBehavior: Clip.hardEdge, children: cells);
              },
            ),
          ),
        ],
      ),
    );
  }
}

class _DesktopLiveProgressBar extends StatelessWidget {
  const _DesktopLiveProgressBar({
    super.key,
    required this.progress,
    required this.accentColor,
  });

  final double progress;
  final Color accentColor;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final width = constraints.maxWidth;
        final fraction = progress.clamp(0.0, 1.0).toDouble();
        final markerX = (width * fraction).clamp(0.0, width).toDouble();
        return Semantics(
          label: 'Programme progress',
          value: '${(fraction * 100).round()}%',
          child: SizedBox(
            height: 26,
            child: Stack(
              clipBehavior: Clip.none,
              alignment: Alignment.centerLeft,
              children: [
                Container(
                  height: 5,
                  width: width,
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: 0.3),
                    borderRadius: BorderRadius.circular(3),
                  ),
                ),
                Container(
                  key: const ValueKey('desktop-live-progress-elapsed'),
                  height: 5,
                  width: markerX,
                  decoration: BoxDecoration(
                    color: accentColor,
                    borderRadius: BorderRadius.circular(3),
                  ),
                ),
                Positioned(
                  key: const ValueKey('desktop-live-progress-marker'),
                  left: (markerX - 1).clamp(0.0, width - 2).toDouble(),
                  top: 3,
                  child: Container(width: 2, height: 20, color: accentColor),
                ),
                Positioned(
                  left: (markerX - 9).clamp(0.0, width - 18).toDouble(),
                  top: -7,
                  child: Icon(Icons.bolt, size: 18, color: accentColor),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}

class _DesktopLiveTabButton extends StatelessWidget {
  const _DesktopLiveTabButton({
    super.key,
    required this.icon,
    required this.label,
    required this.active,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final bool active;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final color = active ? Colors.white : Colors.white.withValues(alpha: 0.62);
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(4),
      child: Container(
        padding: const EdgeInsets.fromLTRB(12, 10, 12, 0),
        decoration: BoxDecoration(
          border: Border(
            bottom: BorderSide(
              color: active ? Colors.white : Colors.transparent,
              width: 2,
            ),
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 18, color: color),
            const SizedBox(width: 8),
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Text(
                label,
                style: TextStyle(
                  color: color,
                  fontSize: 15,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _DesktopLiveCell extends StatefulWidget {
  const _DesktopLiveCell({
    super.key,
    required this.programme,
    required this.channel,
    required this.selected,
    required this.now,
    required this.accentColor,
    required this.compact,
    required this.onTap,
    required this.onPlay,
  });

  final DesktopLiveProgramme programme;
  final DesktopLiveChannel channel;
  final bool selected;
  final DateTime now;
  final Color accentColor;
  final bool compact;
  final VoidCallback onTap;
  final VoidCallback onPlay;

  @override
  State<_DesktopLiveCell> createState() => _DesktopLiveCellState();
}

class _DesktopLiveCellState extends State<_DesktopLiveCell> {
  bool _hovered = false;

  @override
  Widget build(BuildContext context) {
    final programme = widget.programme;
    final selected = widget.selected;
    final live = programme.isLiveAt(widget.now);
    final past = programme.isPastAt(widget.now);
    final badgeLabel = live ? 'LIVE' : (past ? 'REPLAY' : 'UPCOMING');
    const dark = Color(0xFF14151A);
    final background = selected
        ? Colors.white
        : (_hovered ? const Color(0xFF2B2E36) : const Color(0xFF202228));
    final titleColor = selected ? dark : Colors.white;
    final descriptionColor = selected
        ? Colors.black.withValues(alpha: 0.58)
        : Colors.white.withValues(alpha: 0.56);
    final metaColor = selected
        ? Colors.black.withValues(alpha: 0.78)
        : Colors.white.withValues(alpha: 0.9);
    final badgeColor = live
        ? widget.accentColor
        : (selected
            ? Colors.black.withValues(alpha: 0.1)
            : Colors.white.withValues(alpha: 0.16));
    final badgeTextColor = live
        ? Colors.white
        : (selected
            ? const Color(0xFF3A3B41)
            : Colors.white.withValues(alpha: 0.86));
    final artwork = programme.artworkAsset;

    return MouseRegion(
      cursor: SystemMouseCursors.click,
      onEnter: (_) => setState(() => _hovered = true),
      onExit: (_) => setState(() => _hovered = false),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: widget.onTap,
          borderRadius: BorderRadius.circular(4),
          child: Ink(
            decoration: BoxDecoration(
              color: background,
              borderRadius: BorderRadius.circular(4),
            ),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(4),
              child: Stack(
                fit: StackFit.expand,
                children: [
                  if (!selected && artwork != null) ...[
                    Opacity(
                      opacity: live ? 0.55 : 0.4,
                      child: Image.asset(
                        artwork,
                        fit: BoxFit.cover,
                        alignment: Alignment.centerRight,
                        errorBuilder: (_, __, ___) => const SizedBox.shrink(),
                      ),
                    ),
                    DecoratedBox(
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.centerLeft,
                          end: Alignment.centerRight,
                          colors: [
                            background.withValues(alpha: 0.92),
                            background.withValues(alpha: 0.55),
                            background.withValues(alpha: 0.2),
                          ],
                          stops: const [0, 0.58, 1],
                        ),
                      ),
                    ),
                  ],
                  Padding(
                    padding: EdgeInsets.symmetric(
                      horizontal: widget.compact ? 10 : 12,
                      vertical: widget.compact ? 8 : 10,
                    ),
                    child: LayoutBuilder(
                      builder: (context, constraints) {
                        final width = constraints.maxWidth;
                        final showPlay = width > 96;
                        final showDescription = width > 185;
                        // Slivers of a cut-off programme at the window edge
                        // only have room for their title.
                        final showTime = width >= 64;
                        final showBadge = width >= 112;
                        return Row(
                          children: [
                            Expanded(
                              child: Column(
                                mainAxisAlignment: MainAxisAlignment.center,
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  if (showTime)
                                    Row(
                                      children: [
                                        Flexible(
                                          child: Text(
                                            desktopLiveFormatClock(
                                                programme.start),
                                            maxLines: 1,
                                            softWrap: false,
                                            overflow: TextOverflow.ellipsis,
                                            style: TextStyle(
                                              color: metaColor,
                                              fontSize: 12,
                                              fontWeight: FontWeight.w700,
                                            ),
                                          ),
                                        ),
                                        if (showBadge) ...[
                                          const SizedBox(width: 8),
                                          Flexible(
                                            child: Container(
                                              padding:
                                                  const EdgeInsets.symmetric(
                                                horizontal: 5,
                                                vertical: 1.5,
                                              ),
                                              decoration: BoxDecoration(
                                                color: badgeColor,
                                                borderRadius:
                                                    BorderRadius.circular(3),
                                              ),
                                              child: Text(
                                                badgeLabel,
                                                maxLines: 1,
                                                overflow: TextOverflow.clip,
                                                softWrap: false,
                                                style: TextStyle(
                                                  color: badgeTextColor,
                                                  fontSize: 9,
                                                  fontWeight: FontWeight.w800,
                                                  letterSpacing: 0.8,
                                                  height: 1.25,
                                                ),
                                              ),
                                            ),
                                          ),
                                        ],
                                      ],
                                    ),
                                  if (showTime) const SizedBox(height: 5),
                                  Text(
                                    programme.title,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      color: titleColor,
                                      fontSize: widget.compact ? 13.5 : 15,
                                      fontWeight: FontWeight.w700,
                                      height: 1.15,
                                    ),
                                  ),
                                  if (showDescription) ...[
                                    const SizedBox(height: 3),
                                    Text(
                                      programme.description,
                                      maxLines: selected ? 2 : 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(
                                        color: descriptionColor,
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w500,
                                        height: 1.25,
                                      ),
                                    ),
                                  ],
                                ],
                              ),
                            ),
                            if (showPlay) ...[
                              const SizedBox(width: 6),
                              _DesktopLivePlayButton(
                                key: ValueKey(
                                  'desktop-live-play-${widget.channel.id}-${programme.id}',
                                ),
                                programme: programme,
                                selected: selected,
                                onPressed: widget.onPlay,
                              ),
                            ],
                          ],
                        );
                      },
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _DesktopLivePlayButton extends StatelessWidget {
  const _DesktopLivePlayButton({
    super.key,
    required this.programme,
    required this.selected,
    required this.onPressed,
  });

  final DesktopLiveProgramme programme;
  final bool selected;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: 'Play ${programme.title}',
      child: SizedBox(
        width: 36,
        height: 36,
        child: Material(
          color: selected
              ? const Color(0xFF14151A)
              : Colors.white.withValues(alpha: 0.24),
          shape: const CircleBorder(),
          child: InkWell(
            customBorder: const CircleBorder(),
            onTap: onPressed,
            child: const Icon(
              Icons.play_arrow_rounded,
              size: 24,
              color: Colors.white,
            ),
          ),
        ),
      ),
    );
  }
}

class _DesktopLivePreviewCard extends StatelessWidget {
  const _DesktopLivePreviewCard({
    required this.channel,
    required this.programme,
    required this.now,
    required this.accentColor,
    required this.width,
    required this.onTap,
  });

  final DesktopLiveChannel channel;
  final DesktopLiveProgramme programme;
  final DateTime now;
  final Color accentColor;
  final double width;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final live = programme.isLiveAt(now);
    final artwork = programme.artworkAsset ?? channel.heroArtwork;
    return Container(
      key: const Key('desktop-live-preview'),
      width: width,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: Colors.white.withValues(alpha: 0.14)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.55),
            blurRadius: 28,
            offset: const Offset(0, 12),
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(9),
        child: AspectRatio(
          aspectRatio: 16 / 9,
          child: Stack(
            fit: StackFit.expand,
            children: [
              Image.asset(
                artwork,
                fit: BoxFit.cover,
                errorBuilder: (_, __, ___) =>
                    const ColoredBox(color: Color(0xFF17181D)),
              ),
              DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [
                      Colors.black.withValues(alpha: 0.15),
                      Colors.black.withValues(alpha: 0.72),
                    ],
                    stops: const [0.45, 1],
                  ),
                ),
              ),
              Positioned(
                left: 12,
                right: 12,
                bottom: 10,
                child: Row(
                  children: [
                    Container(
                      width: 7,
                      height: 7,
                      decoration: BoxDecoration(
                        color: live ? accentColor : Colors.white70,
                        shape: BoxShape.circle,
                      ),
                    ),
                    const SizedBox(width: 7),
                    Expanded(
                      child: Text(
                        '${live ? 'LIVE' : 'PREVIEW'} \u00b7 ${programme.title}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 11.5,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              Positioned.fill(
                child: Material(
                  color: Colors.transparent,
                  child: InkWell(onTap: onTap),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
