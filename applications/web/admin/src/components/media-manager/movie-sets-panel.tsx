"use client";

import { Fragment, useEffect, useMemo, useState, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  ContentCollectionDto,
  TitleSummaryDto,
} from "@tongdontv/react-shared-models";
import { BadgeTag, Button, Input, Toast } from "@tongdontv/react-design-system";
import { createAdminApiClient } from "@/lib/api";
import { slugifyTitle } from "@/components/import/prep/prep-types";
import {
  MmDeleteIcon,
  MmEditIcon,
  MmGridIcon,
  MmListIcon,
  MmPlusIcon,
} from "./media-manager-icons";

interface MovieSetsPanelProps {
  collections: readonly ContentCollectionDto[];
  allMovies: readonly TitleSummaryDto[];
  onCollectionsChanged: () => void | Promise<void>;
}

export function MovieSetsPanel({
  collections,
  allMovies,
  onCollectionsChanged,
}: MovieSetsPanelProps): JSX.Element {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [selectedId, setSelectedId] = useState<string | null>(
    collections[0]?.id ?? null,
  );
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [newSetTitle, setNewSetTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedCollection = useMemo(
    () => collections.find((c) => c.id === selectedId) ?? null,
    [collections, selectedId],
  );
  const [editTitle, setEditTitle] = useState("");
  const [editSlug, setEditSlug] = useState("");
  const [editKind, setEditKind] = useState("collection");
  const [editActive, setEditActive] = useState(true);
  const [editTitleIds, setEditTitleIds] = useState<string[]>([]);
  const [movieToAdd, setMovieToAdd] = useState("");

  useEffect(() => {
    if (!selectedId && collections.length > 0) {
      setSelectedId(collections[0]!.id);
    }
  }, [collections, selectedId]);

  useEffect(() => {
    if (!selectedCollection) return;
    setEditTitle(selectedCollection.title);
    setEditSlug(selectedCollection.slug);
    setEditKind(selectedCollection.kind);
    setEditActive(selectedCollection.isActive ?? true);
    setEditTitleIds(selectedCollection.titleIds ?? []);
    setMovieToAdd("");
  }, [selectedCollection]);

  const movieById = useMemo(
    () => new Map(allMovies.map((m) => [m.id, m])),
    [allMovies],
  );

  function toggleExpand(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleCreateSet() {
    const title = newSetTitle.trim();
    if (!title) return;
    setError(null);
    setSaving(true);
    try {
      const res = await createAdminApiClient().adminCreateCollection({
        title,
        slug: slugifyTitle(title),
        kind: "collection",
        isActive: true,
        titleIds: [],
      });
      setNewSetTitle("");
      setSelectedId(res.data.id);
      setInspectorOpen(true);
      setStatusMessage(`Created Movie Set "${res.data.title}".`);
      await onCollectionsChanged();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to create movie set.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveSet() {
    if (!selectedCollection) return;
    setError(null);
    setSaving(true);
    try {
      await createAdminApiClient().adminUpdateCollection(selectedCollection.id, {
        title: editTitle.trim(),
        slug: editSlug.trim(),
        kind: editKind,
        isActive: editActive,
        titleIds: editTitleIds,
      });
      setStatusMessage(`Saved "${editTitle.trim()}".`);
      await onCollectionsChanged();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to save movie set.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSet(col: ContentCollectionDto) {
    setError(null);
    try {
      await createAdminApiClient().adminDeleteCollection(col.id);
      setStatusMessage(`Deleted "${col.title}".`);
      if (selectedId === col.id) {
        setSelectedId(null);
        setInspectorOpen(false);
      }
      await onCollectionsChanged();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to delete movie set.",
      );
    }
  }

  function moveMember(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= editTitleIds.length) return;
    const copy = [...editTitleIds];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved!);
    setEditTitleIds(copy);
  }

  return (
    <div className="mm-shell" data-testid="mm-sets-panel">
      {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
      {error ? <Toast tone="danger" message={error} /> : null}

      <div className="mm-command-bar">
        <div className="mm-command-actions">
          <strong>Movie Sets &amp; Collections ({collections.length})</strong>
          <span className="mm-bar-divider" aria-hidden="true" />
          <Input
            label="New Movie Set"
            placeholder="e.g. The Matrix Collection"
            value={newSetTitle}
            onChange={(e) => setNewSetTitle(e.target.value)}
          />
          <button
            type="button"
            className="admin-icon-action"
            disabled={saving || !newSetTitle.trim()}
            aria-label="Create Movie Set"
            title="Create Movie Set"
            data-hint="Create Movie Set"
            data-hint-pos="bottom"
            onClick={handleCreateSet}
          >
            <MmPlusIcon />
          </button>
        </div>

        <div className="mm-command-actions">
          <button
            type="button"
            className="admin-icon-action"
            data-active={viewMode === "list" ? "true" : "false"}
            aria-label="List view"
            title="List view"
            data-hint="List view"
            data-hint-pos="bottom"
            onClick={() => setViewMode("list")}
          >
            <MmListIcon />
          </button>
          <button
            type="button"
            className="admin-icon-action"
            data-active={viewMode === "grid" ? "true" : "false"}
            aria-label="Grid view"
            title="Grid view"
            data-hint="Grid view"
            data-hint-pos="bottom"
            onClick={() => setViewMode("grid")}
          >
            <MmGridIcon />
          </button>
          <button
            type="button"
            className="admin-icon-action"
            data-active={inspectorOpen ? "true" : "false"}
            aria-label={inspectorOpen ? "Collapse Preview" : "Open Preview"}
            title={inspectorOpen ? "Collapse Preview" : "Open Preview"}
            data-hint={inspectorOpen ? "Collapse Preview" : "Open Preview"}
            data-hint-pos="bottom"
            onClick={() => setInspectorOpen((o) => !o)}
          >
            <MmEditIcon />
          </button>
        </div>
      </div>

      <div
        className={`mm-split-pane${inspectorOpen ? "" : " mm-split-pane--full"}`}
      >
        <div className="mm-list-pane">
          {collections.length === 0 ? (
            <p className="admin-muted-small" style={{ padding: "16px" }}>
              No Movie Sets yet. Create one above to start grouping movies.
            </p>
          ) : viewMode === "grid" ? (
            <div className="mm-table-scroll" style={{ padding: "12px" }}>
              <div className="mm-person-grid">
                {collections.map((c) => {
                  const isSelected = c.id === selectedId;
                  const memberIds = c.titleIds ?? [];
                  return (
                    <article
                      key={c.id}
                      className="mm-person-card"
                      data-selected={isSelected ? "true" : "false"}
                      style={{
                        cursor: "pointer",
                        borderColor: isSelected
                          ? "var(--theme-accent, #e11d48)"
                          : undefined,
                      }}
                      onClick={() => {
                        setSelectedId(c.id);
                        setInspectorOpen(true);
                      }}
                    >
                      <div className="mm-person-body">
                        <h3 className="mm-person-name">{c.title}</h3>
                        <div className="mm-person-sub">
                          {c.kind} · {memberIds.length} movies
                        </div>
                        <div className="mm-person-badges">
                          <BadgeTag tone={c.isActive ? "success" : "neutral"}>
                            {c.isActive ? "active" : "inactive"}
                          </BadgeTag>
                        </div>
                        <div
                          className="mm-person-actions"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            className="admin-icon-action"
                            aria-label={`Edit ${c.title}`}
                            title="Edit Movie Set"
                            data-hint="Edit"
                            data-hint-pos="bottom"
                            onClick={() => {
                              setSelectedId(c.id);
                              setInspectorOpen(true);
                            }}
                          >
                            <MmEditIcon />
                          </button>
                          <button
                            type="button"
                            className="admin-icon-action"
                            aria-label={`Delete ${c.title}`}
                            title="Delete"
                            data-hint="Delete"
                            data-hint-pos="bottom"
                            onClick={() => void handleDeleteSet(c)}
                          >
                            <MmDeleteIcon />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="mm-table-scroll">
              <table className="mm-table" data-testid="mm-sets-table">
                <thead>
                  <tr>
                    <th>Movie Set / Members</th>
                    <th>Type</th>
                    <th>Slug</th>
                    <th>Status</th>
                    <th>Count</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {collections.map((c) => {
                    const isExpanded = expandedIds.has(c.id);
                    const isSelected = c.id === selectedId;
                    const memberIds = c.titleIds ?? [];
                    return (
                      <Fragment key={c.id}>
                        <tr
                          data-selected={isSelected ? "true" : "false"}
                          onClick={() => {
                            setSelectedId(c.id);
                            setInspectorOpen(true);
                          }}
                        >
                          <td>
                            <div className="admin-row-actions">
                              <button
                                type="button"
                                aria-label={
                                  isExpanded
                                    ? `Collapse ${c.title}`
                                    : `Expand ${c.title}`
                                }
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleExpand(c.id);
                                }}
                                style={{
                                  background: "transparent",
                                  border: "none",
                                  color: "inherit",
                                  cursor: "pointer",
                                  padding: "2px 6px",
                                }}
                              >
                                {isExpanded ? "▾" : "▸"}
                              </button>
                              <strong>{c.title}</strong>
                            </div>
                          </td>
                          <td>
                            <BadgeTag tone="neutral">{c.kind}</BadgeTag>
                          </td>
                          <td>
                            <code>{c.slug}</code>
                          </td>
                          <td>
                            <BadgeTag tone={c.isActive ? "success" : "neutral"}>
                              {c.isActive ? "active" : "inactive"}
                            </BadgeTag>
                          </td>
                          <td>{memberIds.length}</td>
                          <td onClick={(e) => e.stopPropagation()}>
                            <div className="mm-command-actions">
                              <button
                                type="button"
                                className="admin-icon-action"
                                aria-label={`Edit ${c.title}`}
                                title="Edit Movie Set"
                                data-hint="Edit"
                                data-hint-pos="bottom"
                                onClick={() => {
                                  setSelectedId(c.id);
                                  setInspectorOpen(true);
                                }}
                              >
                                <MmEditIcon />
                              </button>
                              <button
                                type="button"
                                className="admin-icon-action"
                                aria-label={`Delete ${c.title}`}
                                title="Delete"
                                data-hint="Delete"
                                data-hint-pos="bottom"
                                onClick={() => void handleDeleteSet(c)}
                              >
                                <MmDeleteIcon />
                              </button>
                            </div>
                          </td>
                        </tr>
                        {isExpanded &&
                          memberIds.map((tid, idx) => {
                            const m = movieById.get(tid);
                            return (
                              <tr key={`${c.id}-${tid}`}>
                                <td colSpan={6} style={{ paddingLeft: "2.25rem" }}>
                                  <span className="admin-muted-small">
                                    #{idx + 1} · {m?.title ?? tid}
                                    {m?.metadata?.year ? ` (${m.metadata.year})` : ""}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <div className="mm-footer-bar">
            <span>{collections.length} movie set(s)</span>
          </div>
        </div>

        {inspectorOpen ? (
          <aside className="mm-inspector-pane">
            {!selectedCollection ? (
              <p className="admin-muted-small">
                Select a Movie Set on the left to edit its details and member order.
              </p>
            ) : (
              <div className="admin-stack-md" data-testid="mm-set-inspector">
                <div className="mm-inspector-header">
                  <h2 className="mm-inspector-title">
                    {selectedCollection.title}
                  </h2>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setInspectorOpen(false)}
                  >
                    Collapse
                  </Button>
                </div>
                <Input
                  label="Title"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                />
                <Input
                  label="Slug"
                  value={editSlug}
                  onChange={(e) => setEditSlug(e.target.value)}
                />
                <div className="admin-row-actions">
                  <label className="td-field">
                    <span className="td-label">Kind</span>
                    <select
                      className="admin-select"
                      value={editKind}
                      onChange={(e) => setEditKind(e.target.value)}
                    >
                      <option value="collection">collection</option>
                      <option value="category">category</option>
                      <option value="rail">rail</option>
                    </select>
                  </label>
                  <label className="admin-muted-small">
                    <input
                      type="checkbox"
                      checked={editActive}
                      onChange={(e) => setEditActive(e.target.checked)}
                    />{" "}
                    Active
                  </label>
                </div>

                <div className="admin-stack-xs">
                  <strong className="admin-muted-small">
                    Member Movies ({editTitleIds.length})
                  </strong>
                  <div className="admin-row-actions">
                    <select
                      aria-label="Add movie to set"
                      className="admin-select"
                      value={movieToAdd}
                      onChange={(e) => setMovieToAdd(e.target.value)}
                    >
                      <option value="">Select movie to add…</option>
                      {allMovies
                        .filter((m) => !editTitleIds.includes(m.id))
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.title}
                          </option>
                        ))}
                    </select>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={!movieToAdd}
                      onClick={() => {
                        if (!movieToAdd) return;
                        setEditTitleIds((prev) => [...prev, movieToAdd]);
                        setMovieToAdd("");
                      }}
                    >
                      + Add Movie
                    </Button>
                  </div>

                  {editTitleIds.length > 0 ? (
                    <div className="admin-table-wrap">
                      <table className="mm-table">
                        <tbody>
                          {editTitleIds.map((tid, idx) => {
                            const m = movieById.get(tid);
                            return (
                              <tr key={tid}>
                                <td>
                                  #{idx + 1} · {m?.title ?? tid}
                                </td>
                                <td>
                                  <div className="admin-row-actions">
                                    <Button
                                      type="button"
                                      variant="secondary"
                                      disabled={idx === 0}
                                      onClick={() => moveMember(idx, -1)}
                                    >
                                      ↑
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="secondary"
                                      disabled={idx === editTitleIds.length - 1}
                                      onClick={() => moveMember(idx, 1)}
                                    >
                                      ↓
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="secondary"
                                      onClick={() =>
                                        setEditTitleIds((prev) =>
                                          prev.filter((x) => x !== tid),
                                        )
                                      }
                                    >
                                      Remove
                                    </Button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : null}
                </div>

                <Button type="button" disabled={saving} onClick={handleSaveSet}>
                  {saving ? "Saving…" : "Save Movie Set"}
                </Button>
              </div>
            )}
          </aside>
        ) : null}
      </div>
    </div>
  );
}
