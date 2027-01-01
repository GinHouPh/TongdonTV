"use client";

import Link from "next/link";
import { useMemo, useState, type JSX } from "react";
import type { TitleSummaryDto } from "@tongdontv/react-shared-models";
import {
  formatRuntimeLabel,
  playlistTotalRuntimeMinutes,
  type DesktopPlaylist,
  type DesktopPlaylistFilter,
  type DesktopPlaylistSort,
} from "@/lib/desktop-playlists";
import { DesktopMockArtwork } from "@/lib/desktop-mock-artwork";
import { useDesktopPlaylists } from "@/components/desktop-playlist-provider";
import { useSafeNavigate } from "@/lib/safe-navigate";

function PlaylistCollage({ playlist }: { playlist: DesktopPlaylist }): JSX.Element {
  const tiles = playlist.items.slice(0, 4);
  return (
    <div className="desktop-playlist-collage">
      {[0, 1, 2, 3].map((idx) => {
        const entry = tiles[idx];
        return entry ? (
          <img
            key={`${entry.title.id}-${idx}`}
            src={DesktopMockArtwork.posterFor(entry.title)}
            alt={entry.title.title}
          />
        ) : (
          <div key={idx} className="desktop-playlist-collage-empty" />
        );
      })}
    </div>
  );
}

export function DesktopPlaylistsPage({
  catalog = [],
}: {
  catalog?: TitleSummaryDto[] | undefined;
}): JSX.Element {
  const ctx = useDesktopPlaylists();
  const navigate = useSafeNavigate();
  const [openId, setOpenId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<DesktopPlaylistFilter>("all");
  const [sort, setSort] = useState<DesktopPlaylistSort>("recentlyUpdated");
  const [reorderMode, setReorderMode] = useState(false);

  const [editorMode, setEditorMode] = useState<{ mode: "create" } | { mode: "rename"; id: string } | null>(null);
  const [editorName, setEditorName] = useState("");
  const [editorDesc, setEditorDesc] = useState("");

  const [addMoviesOpen, setAddMoviesOpen] = useState(false);
  const [addSearch, setAddSearch] = useState("");
  const [selectedSlugs, setSelectedSlugs] = useState<Set<string>>(new Set());

  const [confirmAction, setConfirmAction] = useState<{ type: "delete" | "clear"; id: string } | null>(null);

  const playlists = useMemo(() => ctx?.playlists ?? [], [ctx?.playlists]);

  const filteredPlaylists = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = playlists.filter((pl) => {
      if (filter === "custom" && pl.kind !== "custom") return false;
      if (filter === "smart" && pl.kind !== "smart") return false;
      if (filter === "favorites" && !pl.favorite) return false;
      if (!q) return true;
      return (
        pl.name.toLowerCase().includes(q) ||
        pl.description.toLowerCase().includes(q) ||
        pl.items.some((i) => i.title.title.toLowerCase().includes(q))
      );
    });

    return list.sort((a, b) => {
      if (sort === "nameAsc") return a.name.localeCompare(b.name);
      if (sort === "mostMovies") return b.items.length - a.items.length;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [playlists, filter, query, sort]);

  const openPlaylist = useMemo(
    () => (openId ? playlists.find((p) => p.id === openId) ?? null : null),
    [playlists, openId],
  );

  if (!ctx) return <div />;

  const openCreateDialog = () => {
    setEditorName("");
    setEditorDesc("");
    setEditorMode({ mode: "create" });
  };

  const openRenameDialog = (pl: DesktopPlaylist) => {
    setEditorName(pl.name);
    setEditorDesc(pl.description);
    setEditorMode({ mode: "rename", id: pl.id });
  };

  return (
    <div className="desktop-playlists-root" data-testid="desktop-playlists-page">
      {openPlaylist ? (
        <div className="desktop-playlist-detail" data-testid="desktop-playlist-detail">
          <button
            type="button"
            className="desktop-btn-ghost"
            data-testid="desktop-playlist-back"
            onClick={() => {
              setOpenId(null);
              setReorderMode(false);
            }}
          >
            ← All Playlists
          </button>

          <div className="desktop-playlist-hero">
            <div className="desktop-playlist-hero-art" data-testid="desktop-playlist-hero-art">
              <PlaylistCollage playlist={openPlaylist} />
              {openPlaylist.items[0] ? (
                <button
                  type="button"
                  className="desktop-playlist-hero-play"
                  data-testid="desktop-playlist-hero-play"
                  aria-label="Play all"
                  onClick={() => navigate(`/watch/${openPlaylist.items[0]!.title.id}`)}
                >
                  ▶
                </button>
              ) : null}
            </div>

            <div className="desktop-playlist-hero-info">
              <span className="desktop-season-badge" data-testid="desktop-playlist-kind-chip">
                {openPlaylist.kind === "smart" ? "SMART PLAYLIST" : "CURATED PLAYLIST"}
              </span>
              <h1 data-testid="desktop-playlist-title">{openPlaylist.name}</h1>
              {openPlaylist.description ? (
                <p data-testid="desktop-playlist-description">{openPlaylist.description}</p>
              ) : null}
              <div className="desktop-playlist-meta" data-testid="desktop-playlist-meta">
                {openPlaylist.items.length} titles ·{" "}
                {formatRuntimeLabel(playlistTotalRuntimeMinutes(openPlaylist))}
              </div>

              <div className="desktop-vtb-ctas">
                <button
                  type="button"
                  className="desktop-btn-accent"
                  data-testid="desktop-playlist-play-all"
                  disabled={openPlaylist.items.length === 0}
                  onClick={() => {
                    if (openPlaylist.items[0]) {
                      navigate(`/watch/${openPlaylist.items[0].title.id}`);
                    }
                  }}
                >
                  Play All
                </button>
                <button
                  type="button"
                  className="desktop-btn-ghost"
                  data-testid="desktop-playlist-shuffle"
                  onClick={() => ctx.shufflePlaylist(openPlaylist.id)}
                >
                  Shuffle
                </button>
                <button
                  type="button"
                  className="desktop-btn-ghost"
                  data-testid="desktop-playlist-add-movies"
                  onClick={() => {
                    setAddSearch("");
                    setSelectedSlugs(new Set());
                    setAddMoviesOpen(true);
                  }}
                >
                  Add Movies
                </button>
                <button
                  type="button"
                  className="desktop-btn-ghost"
                  data-testid="desktop-playlist-favorite"
                  onClick={() => ctx.toggleFavorite(openPlaylist.id)}
                >
                  {openPlaylist.favorite ? "★ Favorited" : "☆ Favorite"}
                </button>
                <button
                  type="button"
                  className="desktop-btn-ghost"
                  onClick={() => openRenameDialog(openPlaylist)}
                >
                  Rename
                </button>
                <button
                  type="button"
                  className="desktop-btn-ghost"
                  onClick={() => setConfirmAction({ type: "delete", id: openPlaylist.id })}
                >
                  Delete
                </button>
              </div>
            </div>
          </div>

          <div className="desktop-playlist-queue-head">
            <h2>Up Next in Queue ({openPlaylist.items.length})</h2>
            <div className="desktop-vtb-ctas">
              <button
                type="button"
                className="desktop-btn-ghost"
                data-testid="desktop-playlist-clear"
                onClick={() => setConfirmAction({ type: "clear", id: openPlaylist.id })}
              >
                Clear
              </button>
              <button
                type="button"
                className="desktop-btn-ghost"
                data-testid="desktop-playlist-reorder"
                onClick={() => setReorderMode((r) => !r)}
              >
                {reorderMode ? "Done" : "Reorder"}
              </button>
            </div>
          </div>

          {openPlaylist.items.length === 0 ? (
            <div className="desktop-playlist-queue-empty" data-testid="desktop-playlist-queue-empty">
              <p>This playlist is empty.</p>
              <button
                type="button"
                className="desktop-btn-accent"
                onClick={() => {
                  setAddSearch("");
                  setSelectedSlugs(new Set());
                  setAddMoviesOpen(true);
                }}
              >
                Add Movies
              </button>
            </div>
          ) : (
            <div className="desktop-playlist-queue" data-testid="desktop-playlist-queue">
              {openPlaylist.items.map((entry, idx) => (
                <div
                  key={entry.title.id}
                  className="desktop-playlist-queue-row"
                  data-testid={`desktop-playlist-row-${idx}`}
                >
                  <span className="desktop-playlist-row-index">{idx + 1}</span>
                  <img
                    src={DesktopMockArtwork.posterFor(entry.title)}
                    alt={entry.title.title}
                  />
                  <div className="desktop-playlist-row-info">
                    <Link href={`/title/${entry.title.slug}`}>
                      <strong>{entry.title.title}</strong>
                    </Link>
                    <span>
                      {entry.year ? `${entry.year} · ` : ""}
                      {entry.genres.length ? `${entry.genres.join(", ")} · ` : ""}
                      {entry.title.maturityRating}
                    </span>
                  </div>
                  <span
                    className="desktop-playlist-row-duration"
                    data-testid={`desktop-playlist-row-duration-${idx}`}
                  >
                    {formatRuntimeLabel(entry.runtimeMinutes ?? null)}
                  </span>
                  <div className="desktop-playlist-row-actions">
                    {reorderMode ? (
                      <>
                        <button
                          type="button"
                          className="desktop-btn-ghost"
                          disabled={idx === 0}
                          onClick={() => ctx.reorderPlaylistItems(openPlaylist.id, idx, idx - 1)}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          className="desktop-btn-ghost"
                          disabled={idx === openPlaylist.items.length - 1}
                          onClick={() => ctx.reorderPlaylistItems(openPlaylist.id, idx, idx + 1)}
                        >
                          ↓
                        </button>
                      </>
                    ) : null}
                    <button
                      type="button"
                      className="desktop-btn-ghost"
                      onClick={() => ctx.removeItemFromPlaylist(openPlaylist.id, entry.title.slug)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="desktop-playlists-header">
            <div className="desktop-playlists-title-row">
              <h1>My Playlists</h1>
              <span className="desktop-count-badge" data-testid="desktop-playlist-count">
                {playlists.length}
              </span>
            </div>

            <div className="desktop-playlists-controls">
              <input
                type="search"
                placeholder="Search playlists..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                data-testid="desktop-playlist-search"
                className="desktop-playlist-search"
              />
              <select
                aria-label="Sort playlists"
                value={sort}
                onChange={(e) => setSort(e.target.value as DesktopPlaylistSort)}
                data-testid="desktop-playlist-sort"
                className="desktop-live-select"
              >
                <option value="recentlyUpdated">Recently Updated</option>
                <option value="nameAsc">Name (A-Z)</option>
                <option value="mostMovies">Most Titles</option>
              </select>
              <button
                type="button"
                className="desktop-btn-accent"
                data-testid="desktop-playlist-create"
                onClick={openCreateDialog}
              >
                Create Playlist
              </button>
            </div>
          </div>

          <div className="desktop-tag-chips" style={{ justifyContent: "flex-start" }}>
            {(["all", "custom", "smart", "favorites"] as const).map((f) => (
              <button
                key={f}
                type="button"
                data-testid={`desktop-playlist-filter-${f}`}
                className={`desktop-tag-chip ${filter === f ? "is-active" : ""}`}
                onClick={() => setFilter(f)}
              >
                {f === "all" ? "All" : f === "custom" ? "Custom" : f === "smart" ? "Smart" : "Favorites"}
              </button>
            ))}
          </div>

          <div className="desktop-playlists-grid">
            {filter === "all" && !query.trim() ? (
              <button
                type="button"
                className="desktop-playlist-create-tile"
                data-testid="desktop-playlist-create-tile"
                onClick={openCreateDialog}
              >
                <span>+ Create Playlist</span>
              </button>
            ) : null}

            {filteredPlaylists.map((pl) => (
              <article
                key={pl.id}
                className="desktop-playlist-card"
                data-testid={`desktop-playlist-card-${pl.id}`}
              >
                <div
                  role="button"
                  tabIndex={0}
                  className="desktop-playlist-card-art"
                  onClick={() => setOpenId(pl.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setOpenId(pl.id);
                    }
                  }}
                >
                  <PlaylistCollage playlist={pl} />
                  <span
                    className="desktop-playlist-duration"
                    data-testid={`desktop-playlist-duration-${pl.id}`}
                  >
                    {formatRuntimeLabel(playlistTotalRuntimeMinutes(pl))}
                  </span>
                  {pl.favorite ? <span className="desktop-playlist-fav-star">★</span> : null}
                </div>
                <div className="desktop-playlist-card-body">
                  <div>
                    <strong onClick={() => setOpenId(pl.id)} style={{ cursor: "pointer" }}>
                      {pl.name}
                    </strong>
                    <div className="desktop-title-card-sub">
                      {pl.items.length} titles · {pl.kind === "smart" ? "Smart Playlist" : "Curated"}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="desktop-btn-ghost"
                    data-testid={`desktop-playlist-menu-${pl.id}`}
                    onClick={() => setOpenId(pl.id)}
                  >
                    Open
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {/* Create / Rename Editor Dialog */}
      {editorMode ? (
        <div
          className="desktop-modal-backdrop"
          role="dialog"
          aria-modal="true"
          data-testid="desktop-playlist-editor-dialog"
        >
          <form
            className="desktop-modal-card"
            onSubmit={(e) => {
              e.preventDefault();
              if (!editorName.trim()) return;
              if (editorMode.mode === "create") {
                const created = ctx.createPlaylist(editorName, editorDesc);
                setOpenId(created.id);
              } else {
                ctx.renamePlaylist(editorMode.id, editorName, editorDesc);
              }
              setEditorMode(null);
            }}
          >
            <h3>{editorMode.mode === "create" ? "Create Playlist" : "Rename Playlist"}</h3>
            <input
              type="text"
              required
              placeholder="Playlist name"
              value={editorName}
              onChange={(e) => setEditorName(e.target.value)}
              data-testid="desktop-playlist-name-field"
            />
            <textarea
              placeholder="Description (optional)"
              value={editorDesc}
              onChange={(e) => setEditorDesc(e.target.value)}
              data-testid="desktop-playlist-description-field"
            />
            <div className="desktop-modal-actions">
              <button
                type="button"
                className="desktop-btn-ghost"
                onClick={() => setEditorMode(null)}
              >
                Cancel
              </button>
              <button type="submit" className="desktop-btn-accent">
                Save
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Add Movies Dialog */}
      {addMoviesOpen && openPlaylist ? (
        <div
          className="desktop-modal-backdrop"
          role="dialog"
          aria-modal="true"
          data-testid="desktop-playlist-add-dialog"
        >
          <div className="desktop-modal-card">
            <h3>Add Movies to {openPlaylist.name}</h3>
            <input
              type="search"
              placeholder="Search catalog..."
              value={addSearch}
              onChange={(e) => setAddSearch(e.target.value)}
              data-testid="desktop-playlist-add-search"
            />
            <div className="desktop-playlist-picker-list">
              {catalog
                .filter((t) => !addSearch.trim() || t.title.toLowerCase().includes(addSearch.toLowerCase()))
                .map((title) => {
                  const alreadyIn = openPlaylist.items.some(
                    (e) => e.title.slug.toLowerCase() === title.slug.toLowerCase(),
                  );
                  const checked = selectedSlugs.has(title.slug);
                  return (
                    <label
                      key={title.id}
                      className="desktop-playlist-picker-item"
                      data-testid={`desktop-playlist-add-option-${title.slug}`}
                    >
                      <span>{title.title}</span>
                      <input
                        type="checkbox"
                        disabled={alreadyIn}
                        checked={alreadyIn || checked}
                        onChange={() => {
                          setSelectedSlugs((prev) => {
                            const next = new Set(prev);
                            if (next.has(title.slug)) next.delete(title.slug);
                            else next.add(title.slug);
                            return next;
                          });
                        }}
                      />
                    </label>
                  );
                })}
            </div>
            <div className="desktop-modal-actions">
              <button
                type="button"
                className="desktop-btn-ghost"
                onClick={() => setAddMoviesOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="desktop-btn-accent"
                onClick={() => {
                  const chosen = catalog.filter((t) => selectedSlugs.has(t.slug));
                  ctx.addMoviesToPlaylist(openPlaylist.id, chosen);
                  setAddMoviesOpen(false);
                }}
              >
                Add Selected
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Delete / Clear Confirm Dialog */}
      {confirmAction ? (
        <div
          className="desktop-modal-backdrop"
          role="dialog"
          aria-modal="true"
          data-testid={
            confirmAction.type === "delete"
              ? "desktop-playlist-delete-dialog"
              : "desktop-playlist-clear-dialog"
          }
        >
          <div className="desktop-modal-card">
            <h3>{confirmAction.type === "delete" ? "Delete Playlist?" : "Clear Playlist?"}</h3>
            <p>
              {confirmAction.type === "delete"
                ? "This will permanently remove the playlist."
                : "This will remove all titles from the queue."}
            </p>
            <div className="desktop-modal-actions">
              <button
                type="button"
                className="desktop-btn-ghost"
                onClick={() => setConfirmAction(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="desktop-btn-accent"
                onClick={() => {
                  if (confirmAction.type === "delete") {
                    ctx.deletePlaylist(confirmAction.id);
                    setOpenId(null);
                  } else {
                    ctx.clearPlaylist(confirmAction.id);
                  }
                  setConfirmAction(null);
                }}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
