"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type JSX,
  type ReactNode,
} from "react";
import type { TitleSummaryDto } from "@tongdontv/react-shared-models";
import {
  buildDesktopSeedPlaylists,
  loadDesktopPlaylistsFromStorage,
  playlistEntryFromTitle,
  saveDesktopPlaylistsToStorage,
  shuffleDesktopPlaylistEntries,
  type DesktopPlaylist,
} from "@/lib/desktop-playlists";

export interface DesktopPlaylistContextValue {
  playlists: DesktopPlaylist[];
  savedSlugs: Set<string>;
  openAddToPlaylist: (title: TitleSummaryDto) => void;
  createPlaylist: (name: string, description: string, initialTitle?: TitleSummaryDto) => DesktopPlaylist;
  renamePlaylist: (id: string, name: string, description: string) => void;
  deletePlaylist: (id: string) => void;
  toggleFavorite: (id: string) => void;
  addMoviesToPlaylist: (id: string, titles: TitleSummaryDto[]) => void;
  removeItemFromPlaylist: (id: string, slug: string) => void;
  reorderPlaylistItems: (id: string, fromIndex: number, toIndex: number) => void;
  clearPlaylist: (id: string) => void;
  shufflePlaylist: (id: string) => void;
  seedFromCatalog: (catalog: TitleSummaryDto[]) => void;
}

const DesktopPlaylistContext = createContext<DesktopPlaylistContextValue | null>(null);

export function DesktopPlaylistProvider({ children }: { children: ReactNode }): JSX.Element {
  const [playlists, setPlaylists] = useState<DesktopPlaylist[]>(() => {
    return loadDesktopPlaylistsFromStorage() ?? buildDesktopSeedPlaylists([]);
  });
  const [pendingTitle, setPendingTitle] = useState<TitleSummaryDto | null>(null);
  const [newName, setNewName] = useState("");

  useEffect(() => {
    saveDesktopPlaylistsToStorage(playlists);
  }, [playlists]);

  const savedSlugs = useMemo(() => {
    const set = new Set<string>();
    for (const pl of playlists) {
      for (const entry of pl.items) {
        set.add(entry.title.slug.toLowerCase());
      }
    }
    return set;
  }, [playlists]);

  const seedFromCatalog = useCallback((catalog: TitleSummaryDto[]) => {
    if (catalog.length === 0) return;
    setPlaylists((prev) => {
      const hasAnyItems = prev.some((p) => p.items.length > 0);
      if (hasAnyItems) return prev;
      return buildDesktopSeedPlaylists(catalog);
    });
  }, []);

  const createPlaylist = useCallback(
    (name: string, description: string, initialTitle?: TitleSummaryDto): DesktopPlaylist => {
      const now = new Date().toISOString();
      const created: DesktopPlaylist = {
        id: `pl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: name.trim(),
        kind: "custom",
        description: description.trim(),
        items: initialTitle ? [playlistEntryFromTitle(initialTitle)] : [],
        favorite: false,
        createdAt: now,
        updatedAt: now,
      };
      setPlaylists((prev) => [created, ...prev]);
      return created;
    },
    [],
  );

  const renamePlaylist = useCallback((id: string, name: string, description: string) => {
    const now = new Date().toISOString();
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === id ? { ...pl, name: name.trim(), description: description.trim(), updatedAt: now } : pl,
      ),
    );
  }, []);

  const deletePlaylist = useCallback((id: string) => {
    setPlaylists((prev) => prev.filter((pl) => pl.id !== id));
  }, []);

  const toggleFavorite = useCallback((id: string) => {
    setPlaylists((prev) =>
      prev.map((pl) => (pl.id === id ? { ...pl, favorite: !pl.favorite } : pl)),
    );
  }, []);

  const addMoviesToPlaylist = useCallback((id: string, titles: TitleSummaryDto[]) => {
    const now = new Date().toISOString();
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== id) return pl;
        const existing = new Set(pl.items.map((e) => e.title.slug.toLowerCase()));
        const added = titles
          .filter((t) => !existing.has(t.slug.toLowerCase()))
          .map((t) => playlistEntryFromTitle(t));
        if (added.length === 0) return pl;
        return { ...pl, items: [...pl.items, ...added], updatedAt: now };
      }),
    );
  }, []);

  const removeItemFromPlaylist = useCallback((id: string, slug: string) => {
    const now = new Date().toISOString();
    const target = slug.toLowerCase();
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === id
          ? {
              ...pl,
              items: pl.items.filter((e) => e.title.slug.toLowerCase() !== target),
              updatedAt: now,
            }
          : pl,
      ),
    );
  }, []);

  const reorderPlaylistItems = useCallback((id: string, fromIndex: number, toIndex: number) => {
    const now = new Date().toISOString();
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== id) return pl;
        if (fromIndex < 0 || toIndex < 0 || fromIndex >= pl.items.length || toIndex >= pl.items.length) {
          return pl;
        }
        const next = [...pl.items];
        const [moved] = next.splice(fromIndex, 1);
        if (!moved) return pl;
        next.splice(toIndex, 0, moved);
        return { ...pl, items: next, updatedAt: now };
      }),
    );
  }, []);

  const clearPlaylist = useCallback((id: string) => {
    const now = new Date().toISOString();
    setPlaylists((prev) =>
      prev.map((pl) => (pl.id === id ? { ...pl, items: [], updatedAt: now } : pl)),
    );
  }, []);

  const shufflePlaylist = useCallback((id: string) => {
    const now = new Date().toISOString();
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === id
          ? { ...pl, items: shuffleDesktopPlaylistEntries(pl.items), updatedAt: now }
          : pl,
      ),
    );
  }, []);

  const value = useMemo<DesktopPlaylistContextValue>(
    () => ({
      playlists,
      savedSlugs,
      openAddToPlaylist: (title) => {
        setNewName("");
        setPendingTitle(title);
      },
      createPlaylist,
      renamePlaylist,
      deletePlaylist,
      toggleFavorite,
      addMoviesToPlaylist,
      removeItemFromPlaylist,
      reorderPlaylistItems,
      clearPlaylist,
      shufflePlaylist,
      seedFromCatalog,
    }),
    [
      playlists,
      savedSlugs,
      createPlaylist,
      renamePlaylist,
      deletePlaylist,
      toggleFavorite,
      addMoviesToPlaylist,
      removeItemFromPlaylist,
      reorderPlaylistItems,
      clearPlaylist,
      shufflePlaylist,
      seedFromCatalog,
    ],
  );

  return (
    <DesktopPlaylistContext.Provider value={value}>
      {children}
      {pendingTitle ? (
        <div
          className="desktop-modal-backdrop"
          role="dialog"
          aria-modal="true"
          data-testid="desktop-add-to-playlist-dialog"
        >
          <div className="desktop-modal-card">
            <h3>Add &ldquo;{pendingTitle.title}&rdquo; to Playlist</h3>
            <div className="desktop-playlist-picker-list">
              {playlists.map((pl) => {
                const alreadyIn = pl.items.some(
                  (e) => e.title.slug.toLowerCase() === pendingTitle.slug.toLowerCase(),
                );
                return (
                  <button
                    key={pl.id}
                    type="button"
                    disabled={alreadyIn}
                    className="desktop-playlist-picker-item"
                    onClick={() => {
                      addMoviesToPlaylist(pl.id, [pendingTitle]);
                      setPendingTitle(null);
                    }}
                  >
                    <span>{pl.name}</span>
                    <span>{alreadyIn ? "Added" : `${pl.items.length} titles`}</span>
                  </button>
                );
              })}
            </div>
            <form
              className="desktop-playlist-quick-new"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newName.trim()) return;
                createPlaylist(newName, "", pendingTitle);
                setPendingTitle(null);
              }}
            >
              <input
                type="text"
                placeholder="New playlist name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                data-testid="desktop-add-to-playlist-new"
              />
              <button type="submit" className="desktop-btn-accent">
                Create &amp; Add
              </button>
            </form>
            <div className="desktop-modal-actions">
              <button
                type="button"
                className="desktop-btn-ghost"
                onClick={() => setPendingTitle(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </DesktopPlaylistContext.Provider>
  );
}

export function useDesktopPlaylists(): DesktopPlaylistContextValue | null {
  return useContext(DesktopPlaylistContext);
}
