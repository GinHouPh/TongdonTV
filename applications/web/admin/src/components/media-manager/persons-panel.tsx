"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  CategoryDto,
  PersonDto,
  PersonStatus,
  TagDto,
} from "@tongdontv/react-shared-models";
import { BadgeTag, Button, Input, Toast } from "@tongdontv/react-design-system";
import { createAdminApiClient } from "@/lib/api";
import { slugifyTitle } from "@/components/import/prep/prep-types";
import {
  MmDeleteIcon,
  MmDraftIcon,
  MmEditIcon,
  MmGridIcon,
  MmListIcon,
  MmPlusIcon,
  MmPublishIcon,
} from "./media-manager-icons";

interface PersonsPanelProps {
  categories?: readonly CategoryDto[];
  tags?: readonly TagDto[];
}

export function PersonsPanel({
  categories = [],
  tags = [],
}: PersonsPanelProps): JSX.Element {
  const [persons, setPersons] = useState<PersonDto[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");

  // Filters, sort & pagination
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | PersonStatus>("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [sort, setSort] = useState<"name" | "createdAt" | "updatedAt" | "status">("name");
  const [order, setOrder] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [newName, setNewName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selected = persons.find((p) => p.id === selectedId) ?? null;
  const [editName, setEditName] = useState("");
  const [editSlug, setEditSlug] = useState("");
  const [editBio, setEditBio] = useState("");
  const [editStatus, setEditStatus] = useState<PersonStatus>("draft");
  const [editThumbnailUrl, setEditThumbnailUrl] = useState("");
  const [editKnownAs, setEditKnownAs] = useState("");
  const [editBirthDate, setEditBirthDate] = useState("");
  const [editPlaceOfBirth, setEditPlaceOfBirth] = useState("");
  const [editCategoryId, setEditCategoryId] = useState("");
  const [editTagIds, setEditTagIds] = useState<string[]>([]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const categoryNameById = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  );

  const loadPersons = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await createAdminApiClient().adminListPersons({
        ...(debouncedQuery ? { q: debouncedQuery } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(categoryFilter ? { categoryId: categoryFilter } : {}),
        ...(tagFilter ? { tagId: tagFilter } : {}),
        sort,
        order,
        page,
        limit: 50,
      });
      setPersons(res.data);
      setTotal(res.pagination?.total ?? res.data.length);
      setTotalPages(Math.max(1, res.pagination?.pages ?? 1));
      setCheckedIds(new Set());
      if (res.data.length > 0) {
        setSelectedId((prev) =>
          prev && res.data.some((p) => p.id === prev) ? prev : res.data[0]!.id,
        );
      } else {
        setSelectedId(null);
      }
    } catch {
      setError("Failed to load persons directory.");
    } finally {
      setLoading(false);
    }
  }, [debouncedQuery, statusFilter, categoryFilter, tagFilter, sort, order, page]);

  useEffect(() => {
    void loadPersons();
  }, [loadPersons]);

  useEffect(() => {
    if (!selected) return;
    setEditName(selected.name);
    setEditSlug(selected.slug);
    setEditBio(selected.biography ?? "");
    setEditStatus(selected.status);
    setEditThumbnailUrl(selected.thumbnailUrl ?? "");
    setEditKnownAs(selected.knownAs ?? "");
    setEditBirthDate(selected.birthDate ?? "");
    setEditPlaceOfBirth(selected.placeOfBirth ?? "");
    setEditCategoryId(selected.categoryId ?? "");
    setEditTagIds(selected.tagIds ?? []);
  }, [selected]);

  async function handleCreate() {
    const name = newName.trim();
    if (!name) return;
    setSaving(true);
    setError(null);
    try {
      const res = await createAdminApiClient().adminCreatePerson({
        name,
        slug: slugifyTitle(name),
        status: "draft",
      });
      setNewName("");
      setSelectedId(res.data.id);
      setStatusMessage(`Created "${res.data.name}".`);
      await loadPersons();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to create person.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSave() {
    if (!selected) return;
    setSaving(true);
    setError(null);
    try {
      await createAdminApiClient().adminUpdatePerson(selected.id, {
        name: editName.trim(),
        slug: editSlug.trim(),
        biography: editBio.trim() || null,
        status: editStatus,
        thumbnailUrl: editThumbnailUrl.trim() || null,
        knownAs: editKnownAs.trim() || null,
        birthDate: editBirthDate.trim() || null,
        placeOfBirth: editPlaceOfBirth.trim() || null,
        categoryId: editCategoryId || null,
        tagIds: editTagIds,
      });
      setStatusMessage(`Saved "${editName.trim()}".`);
      await loadPersons();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to save person.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus(person: PersonDto) {
    const nextStatus: PersonStatus =
      person.status === "published" ? "draft" : "published";
    setError(null);
    try {
      await createAdminApiClient().adminUpdatePerson(person.id, {
        status: nextStatus,
      });
      setStatusMessage(`${person.name} moved to ${nextStatus}.`);
      await loadPersons();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Status update failed.",
      );
    }
  }

  async function handleBulkStatus(targetStatus: PersonStatus) {
    if (checkedIds.size === 0) return;
    setError(null);
    try {
      const api = createAdminApiClient();
      const ids = Array.from(checkedIds);
      await Promise.all(
        ids.map((id) => api.adminUpdatePerson(id, { status: targetStatus })),
      );
      setStatusMessage(`Updated ${ids.length} person(s) to ${targetStatus}.`);
      await loadPersons();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Bulk status update failed.",
      );
    }
  }

  async function handleDelete(person: PersonDto) {
    setError(null);
    try {
      await createAdminApiClient().adminDeletePerson(person.id);
      setStatusMessage(`Deleted "${person.name}".`);
      if (selectedId === person.id) setSelectedId(null);
      await loadPersons();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to delete person.",
      );
    }
  }

  async function handleBulkDelete() {
    if (checkedIds.size === 0) return;
    setError(null);
    try {
      const res = await createAdminApiClient().adminBulkDeletePersons(
        Array.from(checkedIds),
      );
      const deleted = res.data.filter((r) => r.status === "deleted").length;
      setStatusMessage(`Deleted ${deleted} person(s).`);
      await loadPersons();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Bulk delete failed.",
      );
    }
  }

  return (
    <div className="mm-shell" data-testid="mm-persons-panel">
      {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
      {error ? <Toast tone="danger" message={error} /> : null}

      <div className="mm-command-bar">
        <div className="mm-command-actions">
          <Input
            label="New person"
            placeholder="e.g. Christopher Nolan"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <button
            type="button"
            className="admin-icon-action"
            disabled={saving || !newName.trim()}
            aria-label="Add Person"
            title="Add Person"
            data-hint="Add Person"
            data-hint-pos="bottom"
            onClick={handleCreate}
          >
            <MmPlusIcon />
          </button>
          <span className="mm-bar-divider" aria-hidden="true" />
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
        </div>

        <div className="mm-command-actions">
          <button
            type="button"
            className="admin-icon-action"
            disabled={checkedIds.size === 0}
            aria-label={`Publish (${checkedIds.size})`}
            title={`Publish (${checkedIds.size})`}
            data-hint={`Publish (${checkedIds.size})`}
            data-hint-pos="bottom"
            onClick={() => void handleBulkStatus("published")}
          >
            <MmPublishIcon />
          </button>
          <button
            type="button"
            className="admin-icon-action"
            disabled={checkedIds.size === 0}
            aria-label="Set Draft"
            title="Set Draft"
            data-hint="Set Draft"
            data-hint-pos="bottom"
            onClick={() => void handleBulkStatus("draft")}
          >
            <MmDraftIcon />
          </button>
          <button
            type="button"
            className="admin-icon-action"
            disabled={checkedIds.size === 0}
            aria-label={`Delete (${checkedIds.size})`}
            title={`Delete (${checkedIds.size})`}
            data-hint={`Delete (${checkedIds.size})`}
            data-hint-pos="bottom"
            onClick={handleBulkDelete}
          >
            <MmDeleteIcon />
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

      <div className="mm-filter-bar">
        <Input
          label="Search persons"
          placeholder="Filter by name…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <label className="td-field">
          <span className="td-label">Status</span>
          <select
            aria-label="Filter person status"
            className="admin-select"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as "" | PersonStatus);
              setPage(1);
            }}
          >
            <option value="">All</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
          </select>
        </label>
        <label className="td-field">
          <span className="td-label">Category</span>
          <select
            aria-label="Filter person category"
            className="admin-select"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="td-field">
          <span className="td-label">Tag</span>
          <select
            aria-label="Filter person tag"
            className="admin-select"
            value={tagFilter}
            onChange={(e) => {
              setTagFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All tags</option>
            {tags.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label className="td-field">
          <span className="td-label">Sort</span>
          <select
            aria-label="Sort persons"
            className="admin-select"
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
          >
            <option value="name">Name</option>
            <option value="createdAt">Created</option>
            <option value="updatedAt">Updated</option>
            <option value="status">Status</option>
          </select>
        </label>
        <Button
          type="button"
          variant="ghost"
          onClick={() => setOrder((o) => (o === "asc" ? "desc" : "asc"))}
        >
          {order === "asc" ? "Asc ↑" : "Desc ↓"}
        </Button>
      </div>

      <div
        className={`mm-split-pane${inspectorOpen ? "" : " mm-split-pane--full"}`}
      >
        <div className="mm-list-pane">
          {loading ? (
            <p className="admin-muted-small" style={{ padding: "16px" }}>
              Loading persons…
            </p>
          ) : persons.length === 0 ? (
            <p className="admin-muted-small" style={{ padding: "16px" }}>
              No persons found.
            </p>
          ) : viewMode === "grid" ? (
            <div className="mm-table-scroll" style={{ padding: "12px" }}>
              <div className="mm-person-grid" data-testid="mm-persons-grid">
                {persons.map((p) => (
                  <article
                    key={p.id}
                    className="mm-person-card"
                    data-selected={p.id === selectedId ? "true" : "false"}
                    style={{
                      cursor: "pointer",
                      borderColor:
                        p.id === selectedId
                          ? "var(--theme-accent, #e11d48)"
                          : undefined,
                    }}
                    onClick={() => {
                      setSelectedId(p.id);
                      setInspectorOpen(true);
                    }}
                  >
                    <div className="mm-person-media">
                      <div
                        className="mm-person-check"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Select ${p.name}`}
                          checked={checkedIds.has(p.id)}
                          onChange={(e) =>
                            setCheckedIds((prev) => {
                              const next = new Set(prev);
                              if (e.target.checked) next.add(p.id);
                              else next.delete(p.id);
                              return next;
                            })
                          }
                        />
                      </div>
                      <div className="mm-person-status-float">
                        <BadgeTag
                          tone={p.status === "published" ? "success" : "neutral"}
                        >
                          {p.status}
                        </BadgeTag>
                      </div>
                      {p.thumbnailUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.thumbnailUrl} alt={p.name} />
                      ) : (
                        <span aria-hidden="true" className="mm-person-initials">
                          {p.name.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="mm-person-body">
                      <h3 className="mm-person-name">{p.name}</h3>
                      <div className="mm-person-sub">
                        {p.knownAs || p.slug}
                      </div>
                      <div className="mm-person-badges">
                        <BadgeTag tone="info">
                          {p.categoryId
                            ? categoryNameById.get(p.categoryId) ?? "Category"
                            : "Uncategorised"}
                        </BadgeTag>
                      </div>
                      <div
                        className="mm-person-actions"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => void handleToggleStatus(p)}
                        >
                          {p.status === "published" ? "Set Draft" : "Publish"}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => void handleDelete(p)}
                        >
                          Delete
                        </Button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ) : (
            <div className="mm-table-scroll">
              <table className="mm-table" data-testid="mm-persons-table">
                <thead>
                  <tr>
                    <th style={{ width: 32 }} />
                    <th>Person</th>
                    <th>Category</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {persons.map((p) => (
                    <tr
                      key={p.id}
                      data-selected={p.id === selectedId ? "true" : "false"}
                      onClick={() => {
                        setSelectedId(p.id);
                        setInspectorOpen(true);
                      }}
                    >
                      <td onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          aria-label={`Select ${p.name}`}
                          checked={checkedIds.has(p.id)}
                          onChange={(e) =>
                            setCheckedIds((prev) => {
                              const next = new Set(prev);
                              if (e.target.checked) next.add(p.id);
                              else next.delete(p.id);
                              return next;
                            })
                          }
                        />
                      </td>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          {p.thumbnailUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={p.thumbnailUrl}
                              alt={p.name}
                              style={{ width: 28, height: 34, objectFit: "cover", borderRadius: 6 }}
                            />
                          ) : null}
                          <div className="mm-title-cell">
                            <strong>{p.name}</strong>
                            <span className="mm-title-sub">{p.knownAs || p.slug}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <BadgeTag tone="info">
                          {p.categoryId
                            ? categoryNameById.get(p.categoryId) ?? "Category"
                            : "Uncategorised"}
                        </BadgeTag>
                      </td>
                      <td>
                        <BadgeTag
                          tone={p.status === "published" ? "success" : "neutral"}
                        >
                          {p.status}
                        </BadgeTag>
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div className="mm-command-actions">
                          <Link
                            href={`/content/persons/${p.id}`}
                            className="admin-icon-action"
                            aria-label={`Edit ${p.name}`}
                            title="Full Profile"
                            data-hint="Edit"
                            data-hint-pos="bottom"
                          >
                            <MmEditIcon />
                          </Link>
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => void handleToggleStatus(p)}
                          >
                            {p.status === "published" ? "Set Draft" : "Publish"}
                          </Button>
                          <button
                            type="button"
                            className="admin-icon-action"
                            aria-label={`Delete ${p.name}`}
                            title="Delete"
                            data-hint="Delete"
                            data-hint-pos="bottom"
                            onClick={() => void handleDelete(p)}
                          >
                            <MmDeleteIcon />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="mm-footer-bar">
            <span>
              {persons.length} of {total || persons.length} person(s) ·{" "}
              {checkedIds.size} selected
            </span>
            {totalPages > 1 ? (
              <div className="mm-command-actions">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Prev
                </Button>
                <span>
                  {page}/{totalPages}
                </span>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            ) : null}
          </div>
        </div>

        {inspectorOpen ? (
          <aside className="mm-inspector-pane">
            {!selected ? (
              <p className="admin-muted-small">
                Select a person on the left to edit their profile and biography.
              </p>
            ) : (
              <div className="admin-stack-md" data-testid="mm-person-inspector">
                <div className="mm-inspector-header">
                  <h2 className="mm-inspector-title">{selected.name}</h2>
                  <div className="mm-command-actions">
                    <Link href={`/content/persons/${selected.id}`}>Full Profile →</Link>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setInspectorOpen(false)}
                    >
                      Collapse
                    </Button>
                  </div>
                </div>
              <div className="admin-row-actions">
                <Input
                  label="Name"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                />
                <Input
                  label="Slug"
                  value={editSlug}
                  onChange={(e) => setEditSlug(e.target.value)}
                />
              </div>
              <div className="admin-row-actions">
                <label className="td-field">
                  <span className="td-label">Status</span>
                  <select
                    className="admin-select"
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as PersonStatus)}
                  >
                    <option value="draft">draft</option>
                    <option value="published">published</option>
                  </select>
                </label>
                <label className="td-field">
                  <span className="td-label">Category</span>
                  <select
                    className="admin-select"
                    value={editCategoryId}
                    onChange={(e) => setEditCategoryId(e.target.value)}
                  >
                    <option value="">Uncategorised</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="admin-row-actions">
                <Input
                  label="Known as"
                  value={editKnownAs}
                  onChange={(e) => setEditKnownAs(e.target.value)}
                />
                <Input
                  label="Birth date"
                  placeholder="YYYY-MM-DD"
                  value={editBirthDate}
                  onChange={(e) => setEditBirthDate(e.target.value)}
                />
                <Input
                  label="Place of birth"
                  value={editPlaceOfBirth}
                  onChange={(e) => setEditPlaceOfBirth(e.target.value)}
                />
              </div>
              <Input
                label="Thumbnail / Headshot URL"
                value={editThumbnailUrl}
                onChange={(e) => setEditThumbnailUrl(e.target.value)}
              />
              {tags.length > 0 ? (
                <div className="admin-row-actions">
                  {tags.map((t) => (
                    <label key={t.id} className="admin-muted-small">
                      <input
                        type="checkbox"
                        checked={editTagIds.includes(t.id)}
                        onChange={() =>
                          setEditTagIds((prev) =>
                            prev.includes(t.id)
                              ? prev.filter((x) => x !== t.id)
                              : [...prev, t.id],
                          )
                        }
                      />{" "}
                      {t.name}
                    </label>
                  ))}
                </div>
              ) : null}
              <label className="td-field">
                <span className="td-label">Biography</span>
                <textarea
                  className="admin-textarea"
                  rows={4}
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                />
              </label>
              <Button type="button" disabled={saving} onClick={handleSave}>
                {saving ? "Saving…" : "Save Person"}
              </Button>
            </div>
            )}
          </aside>
        ) : null}
      </div>
    </div>
  );
}
