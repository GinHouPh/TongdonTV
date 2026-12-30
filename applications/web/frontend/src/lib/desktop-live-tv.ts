import type { LiveTvChannelScheduleDto } from "@tongdontv/react-shared-models";

export interface DesktopLiveProgramme {
  id: string;
  channelId: string;
  title: string;
  description: string;
  episode?: string | undefined;
  start: Date;
  end: Date;
  isMovie: boolean;
  artworkAsset: string;
}

export interface DesktopLiveChannel {
  id: string;
  name: string;
  slug: string;
  logoLabel: string;
  monogram: string;
  category: string;
  heroArtwork: string;
  genres: string[];
  programmes: DesktopLiveProgramme[];
}

export interface DesktopLiveTvGuideConfig {
  channelIds?: string[] | undefined;
  genres?: string[] | undefined;
  maxChannels?: number | undefined;
  showMoviesTab?: boolean | undefined;
  pinHeroToFirstChannel?: boolean | undefined;
}

const LIVE_STILLS = [
  "/mock/still_01.webp",
  "/mock/still_02.webp",
  "/mock/still_03.webp",
  "/mock/still_04.webp",
  "/mock/still_ghost_relay.webp",
] as const;

export function isProgrammeLiveAt(p: DesktopLiveProgramme, now: Date): boolean {
  const t = now.getTime();
  return t >= p.start.getTime() && t < p.end.getTime();
}

export function isProgrammePastAt(p: DesktopLiveProgramme, now: Date): boolean {
  return now.getTime() >= p.end.getTime();
}

export function programmeProgressAt(p: DesktopLiveProgramme, now: Date): number {
  const span = p.end.getTime() - p.start.getTime();
  if (span <= 0) return 0;
  return Math.min(1, Math.max(0, (now.getTime() - p.start.getTime()) / span));
}

export function channelProgrammeAt(
  channel: DesktopLiveChannel,
  moment: Date,
): DesktopLiveProgramme | null {
  return (
    channel.programmes.find((p) => isProgrammeLiveAt(p, moment)) ??
    channel.programmes.find((p) => p.start.getTime() >= moment.getTime()) ??
    channel.programmes[0] ??
    null
  );
}

export function desktopLiveHeroArtworkForCategory(category: string): string {
  const c = category.toLowerCase();
  if (c.includes("movie") || c.includes("cinema")) return "/mock/banner_movies.webp";
  if (c.includes("drama") || c.includes("stor")) return "/mock/banner_dramas.webp";
  if (c.includes("kid")) return "/mock/banner_shorts.webp";
  if (c.includes("news")) return "/mock/banner_videos.webp";
  return "/mock/banner_live_tv.webp";
}

export function desktopLiveChannelsFromSchedule(
  channels: LiveTvChannelScheduleDto[],
): DesktopLiveChannel[] {
  return channels.map((ch, cIdx) => {
    const programmes: DesktopLiveProgramme[] = (ch.programmes ?? [])
      .map((p, pIdx) => ({
        id: p.id,
        channelId: ch.channelId,
        title: p.title,
        description: p.description ?? "",
        episode: p.episode ?? undefined,
        start: new Date(p.start),
        end: new Date(p.end),
        isMovie: Boolean(p.isMovie),
        artworkAsset: LIVE_STILLS[(cIdx + pIdx) % LIVE_STILLS.length]!,
      }))
      .sort((a, b) => a.start.getTime() - b.start.getTime());

    return {
      id: ch.channelId,
      name: ch.name,
      slug: ch.slug,
      logoLabel: ch.channelNumber ? `${ch.channelNumber} · ${ch.name}` : ch.name,
      monogram: ch.name.slice(0, 2).toUpperCase(),
      category: ch.category || "Live",
      heroArtwork: ch.artworkUrl || desktopLiveHeroArtworkForCategory(ch.category || ""),
      genres: ch.genres ?? [],
      programmes,
    };
  });
}

const SEED_CHANNELS = [
  { id: "one", name: "Tongdon One", logoLabel: "TONGDON 1", monogram: "T1", category: "Entertainment", genres: ["Drama", "Variety"], isMovie: false },
  { id: "cinema", name: "Tongdon Cinema", logoLabel: "CINEMA", monogram: "TC", category: "Movies", genres: ["Action", "Sci-Fi"], isMovie: true },
  { id: "stories", name: "Tongdon Stories", logoLabel: "STORIES", monogram: "TS", category: "Drama", genres: ["Drama", "Romance"], isMovie: false },
  { id: "news", name: "Tongdon News", logoLabel: "NEWS 24", monogram: "TN", category: "News", genres: ["News", "Documentary"], isMovie: false },
  { id: "kids", name: "Tongdon Kids", logoLabel: "KIDS", monogram: "TK", category: "Kids", genres: ["Animation", "Family"], isMovie: false },
] as const;

/** Builds a deterministic 29-hour mock schedule (-2h before midnight to +27h). */
export function buildDesktopLiveTvSchedule(now: Date): DesktopLiveChannel[] {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const startBase = midnight.getTime() - 2 * 3600_000;

  return SEED_CHANNELS.map((ch, cIdx) => {
    const programmes: DesktopLiveProgramme[] = [];
    for (let slot = 0; slot < 15; slot++) {
      const start = new Date(startBase + slot * 2 * 3600_000);
      const end = new Date(start.getTime() + 2 * 3600_000);
      programmes.push({
        id: `${ch.id}-slot-${slot}`,
        channelId: ch.id,
        title: ch.isMovie ? `${ch.name} Feature #${slot + 1}` : `${ch.name} Hour ${slot + 1}`,
        description: `Scheduled broadcast on ${ch.name}.`,
        episode: ch.isMovie ? undefined : `Episode ${slot + 1}`,
        start,
        end,
        isMovie: ch.isMovie || slot % 5 === 4,
        artworkAsset: LIVE_STILLS[(cIdx + slot) % LIVE_STILLS.length]!,
      });
    }
    return {
      id: ch.id,
      name: ch.name,
      slug: `live-${ch.id}`,
      logoLabel: ch.logoLabel,
      monogram: ch.monogram,
      category: ch.category,
      heroArtwork: desktopLiveHeroArtworkForCategory(ch.category),
      genres: [...ch.genres],
      programmes,
    };
  });
}

export function buildDesktopLiveTvGuideChannels({
  now,
  config = {},
  available,
}: {
  now: Date;
  config?: DesktopLiveTvGuideConfig | undefined;
  available?: DesktopLiveChannel[] | undefined;
}): DesktopLiveChannel[] {
  let list = available && available.length > 0 ? available : buildDesktopLiveTvSchedule(now);

  if (config.channelIds?.length) {
    const allowed = new Set(config.channelIds.map((id) => id.toLowerCase()));
    list = list.filter((ch) => allowed.has(ch.id.toLowerCase()) || allowed.has(ch.slug.toLowerCase()));
  }

  if (config.genres?.length) {
    const wants = config.genres.map((g) => g.toLowerCase());
    list = list.filter((ch) =>
      ch.genres.some((g) => wants.some((w) => g.toLowerCase().includes(w))),
    );
  }

  if (config.maxChannels && config.maxChannels > 0) {
    list = list.slice(0, config.maxChannels);
  }

  return list;
}
