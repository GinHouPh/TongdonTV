"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type JSX } from "react";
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
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | PersonStatus>("");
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
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);

  const loadPersons = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await createAdminApiClient().adminListPersons({
        ...(debouncedQuery ? { q: debouncedQuery } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        limit: 100,
      });
      setPersons(res.data);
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
  }, [debouncedQuery, statusFilter]);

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
            onChange={(e) => setStatusFilter(e.target.value as "" | PersonStatus)}
          >
            <option value="">All</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
          </select>
        </label>
        <Input
          label="New person"
          placeholder="e.g. Christopher Nolan"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
        />
        <Button
          type="button"
          disabled={saving || !newName.trim()}
          onClick={handleCreate}
        >
          + Add Person
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={checkedIds.size === 0}
          onClick={handleBulkDelete}
        >
          Delete ({checkedIds.size})
        </Button>
      </div>

      <div className="mm-split-pane">
        <div className="mm-list-pane">
          {loading ? (
            <p className="admin-muted-small" style={{ padding: "16px" }}>
              Loading persons…
            </p>
          ) : persons.length === 0 ? (
            <p className="admin-muted-small" style={{ padding: "16px" }}>
              No persons found.
            </p>
          ) : (
            <div className="mm-table-scroll">
              <table className="mm-table" data-testid="mm-persons-table">
                <thead>
                  <tr>
                    <th style={{ width: 32 }} />
                    <th>Person</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {persons.map((p) => (
                    <tr
                      key={p.id}
                      data-selected={p.id === selectedId ? "true" : "false"}
                      onClick={() => setSelectedId(p.id)}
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
                        <BadgeTag
                          tone={p.status === "published" ? "success" : "neutral"}
                        >
                          {p.status}
                        </BadgeTag>
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => void handleDelete(p)}
                        >
                          Delete
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="mm-footer-bar">
            <span>{persons.length} person(s)</span>
            <span>{checkedIds.size} selected</span>
          </div>
        </div>

        <aside className="mm-inspector-pane">
          {!selected ? (
            <p className="admin-muted-small">
              Select a person on the left to edit their profile and biography.
            </p>
          ) : (
            <div className="admin-stack-md" data-testid="mm-person-inspector">
              <div className="mm-inspector-header">
                <h2 className="mm-inspector-title">{selected.name}</h2>
                <Link href={`/content/persons/${selected.id}`}>Full Profile →</Link>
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
      </div>
    </div>
  );
}
