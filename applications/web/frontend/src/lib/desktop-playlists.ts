import type { TitleSummaryDto } from "@tongdontv/react-shared-models";

export type DesktopPlaylistKind = "custom" | "smart";
export type DesktopPlaylistSort = "recentlyUpdated" | "nameAsc" | "mostMovies";
export type DesktopPlaylistFilter = "all" | "custom" | "smart" | "favorites";

export interface DesktopPlaylistEntry {
  title: TitleSummaryDto;
  year?: number | undefined;
  genres: string[];
  runtimeMinutes?: number | undefined;
  rating?: number | undefined;
}

export interface DesktopPlaylist {
  id: string;
  name: string;
  kind: DesktopPlaylistKind;
  description: string;
  items: DesktopPlaylistEntry[];
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
}

const STORAGE_KEY = "tongdon_web_playlists_v1";

export function playlistEntryFromTitle(
  title: TitleSummaryDto,
  extras?: { genres?: string[]; runtimeMinutes?: number; rating?: number; year?: number },
): DesktopPlaylistEntry {
  return {
    title,
    genres: extras?.genres ?? [],
    runtimeMinutes: extras?.runtimeMinutes,
    rating: extras?.rating,
    year: extras?.year,
  };
}

export function playlistTotalRuntimeMinutes(playlist: DesktopPlaylist): number | null {
  if (playlist.items.length === 0) return null;
  let total = 0;
  let hasAny = false;
  for (const item of playlist.items) {
    if (item.runtimeMinutes && item.runtimeMinutes > 0) {
      total += item.runtimeMinutes;
      hasAny = true;
    }
  }
  return hasAny ? total : null;
}

export function formatRuntimeLabel(minutes: number | null): string {
  if (!minutes || minutes <= 0) return "0m";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function shuffleDesktopPlaylistEntries(
  items: DesktopPlaylistEntry[],
): DesktopPlaylistEntry[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

export function buildDesktopSeedPlaylists(catalog: TitleSummaryDto[]): DesktopPlaylist[] {
  const now = new Date().toISOString();
  const entries = catalog.map((t) => playlistEntryFromTitle(t));
  return [
    {
      id: "seed-watch-later",
      name: "Watch Later",
      kind: "custom",
      description: "Saved titles queued for your next session.",
      items: entries.slice(0, 4),
      favorite: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "seed-top-picks",
      name: "Top Picks",
      kind: "smart",
      description: "Curated highlights from the TongdonTV catalog.",
      items: entries.slice(0, 6),
      favorite: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "seed-weekend-queue",
      name: "Weekend Queue",
      kind: "custom",
      description: "Long-form movies and bingeable series.",
      items: entries.slice(1, 5),
      favorite: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "seed-new-releases",
      name: "New Releases",
      kind: "smart",
      description: "Freshly published arrivals.",
      items: entries.slice(0, 5),
      favorite: false,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function loadDesktopPlaylistsFromStorage(): DesktopPlaylist[] | null {
  if (typeof window === "undefined") return null;
  try {
    const storage = window.localStorage;
    if (!storage || typeof storage.getItem !== "function") return null;
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { version?: number; playlists?: DesktopPlaylist[] };
    if (parsed?.version === 1 && Array.isArray(parsed.playlists)) {
      return parsed.playlists;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveDesktopPlaylistsToStorage(playlists: DesktopPlaylist[]): void {
  if (typeof window === "undefined") return;
  try {
    const storage = window.localStorage;
    if (!storage || typeof storage.setItem !== "function") return;
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, playlists }));
  } catch {
    // Ignore storage quota errors
  }
}
