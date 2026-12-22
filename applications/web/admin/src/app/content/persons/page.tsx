"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type { CategoryDto, PersonDto, TagDto } from "@tongdontv/react-shared-models";
import { BadgeTag, Button, Card, Skeleton, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import { useAdminSessionStore } from "@/stores/admin-session-store";

type ViewMode = "grid" | "list";

export default function PersonsListPage(): JSX.Element {
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const [persons, setPersons] = useState<PersonDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [tags, setTags] = useState<TagDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [tagId, setTagId] = useState("");
  const [sort, setSort] = useState<"name" | "createdAt" | "updatedAt" | "status">("name");
  const [order, setOrder] = useState<"asc" | "desc">("asc");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [quickView, setQuickView] = useState<PersonDto | null>(null);

  const loadPersons = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const client = createAdminApiClient();
      const res = await client.adminListPersons({
        ...(q.trim() ? { q: q.trim() } : {}),
        ...(status ? { status: status as "draft" | "published" } : {}),
        ...(categoryId ? { categoryId } : {}),
        ...(tagId ? { tagId } : {}),
        sort,
        order,
        page: 1,
        limit: 100,
      });
      setPersons(res.data);
      setSelectedIds(new Set());
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Unable to load persons.");
    } finally {
      setLoading(false);
    }
  }, [q, status, categoryId, tagId, sort, order]);

  useEffect(() => {
    if (!accessToken) return;
    void loadPersons();
  }, [accessToken, loadPersons]);

  useEffect(() => {
    if (!accessToken) return;
    const client = createAdminApiClient();
    void Promise.all([client.adminListCategories(), client.adminListTags()])
      .then(([cats, tgs]) => {
        setCategories(cats.data);
        setTags(tgs.data);
      })
      .catch(() => undefined);
  }, [accessToken]);

  const categoryName = useMemo(() => {
    const map = new Map(categories.map((c) => [c.id, c.name]));
    return (id: string | null) => (id ? map.get(id) ?? "Unknown category" : "Uncategorised");
  }, [categories]);

  const tagNames = useMemo(() => {
    const map = new Map(tags.map((t) => [t.id, t.name]));
    return (ids: string[]) => ids.map((id) => map.get(id) ?? id);
  }, [tags]);

  async function handleDelete(person: PersonDto) {
    if (!window.confirm(`Delete "${person.name}"? This cannot be undone.`)) return;
    setError(null);
    setStatusMessage(null);
    try {
      await createAdminApiClient().adminDeletePerson(person.id);
      setStatusMessage(`Deleted ${person.name}.`);
      await loadPersons();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Delete failed.");
    }
  }

  async function handleBulkDelete() {
    if (selectedIds.size === 0) return;
    if (!window.confirm(`Delete ${selectedIds.size} selected person(s)?`)) return;
    setError(null);
    setStatusMessage(null);
    try {
      const res = await createAdminApiClient().adminBulkDeletePersons(Array.from(selectedIds));
      const deleted = res.data.filter((r) => r.status === "deleted").length;
      setStatusMessage(`Deleted ${deleted} of ${res.data.length} selected person(s).`);
      await loadPersons();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Bulk delete failed.");
    }
  }

  function toggleSelected(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelectedIds((prev) => (prev.size === persons.length ? new Set() : new Set(persons.map((p) => p.id))));
  }

  return (
    <AdminShell
      title="Person"
      requiredRoles={["content_editor", "reviewer_publisher", "super_admin"]}
    >
      <div className="admin-stack-lg" data-testid="persons-list-page">
        <Card title="Person Directory">
          <div className="admin-stack-md">
            <div className="admin-toolbar-group">
              <Link href="/content/categories" className="admin-header-chip-btn">
                Categories
              </Link>
              <Link href="/content/tags?from=persons" className="admin-header-chip-btn">
                Tags
              </Link>
              <Link href="/content/persons/new" className="admin-header-chip-btn">
                + Add Person
              </Link>
            </div>
            <div className="admin-toolbar-group" style={{ flexWrap: "wrap", gap: "8px" }}>
              <input
                aria-label="Search persons"
                className="td-input"
                placeholder="Search name, known as, excerpt…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                style={{ maxWidth: 260 }}
              />
              <select
                aria-label="Filter by status"
                className="td-input"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                style={{ maxWidth: 150 }}
              >
                <option value="">All statuses</option>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
              <select
                aria-label="Filter by category"
                className="td-input"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                style={{ maxWidth: 190 }}
              >
                <option value="">All categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter by tag"
                className="td-input"
                value={tagId}
                onChange={(e) => setTagId(e.target.value)}
                style={{ maxWidth: 170 }}
              >
                <option value="">All tags</option>
                {tags.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Sort persons"
                className="td-input"
                value={sort}
                onChange={(e) => setSort(e.target.value as typeof sort)}
                style={{ maxWidth: 150 }}
              >
                <option value="name">Sort: Name</option>
                <option value="createdAt">Sort: Created</option>
                <option value="updatedAt">Sort: Updated</option>
                <option value="status">Sort: Status</option>
              </select>
              <Button variant="ghost" onClick={() => setOrder((o) => (o === "asc" ? "desc" : "asc"))}>
                {order === "asc" ? "Asc ↑" : "Desc ↓"}
              </Button>
              <Button
                variant={viewMode === "grid" ? "primary" : "secondary"}
                onClick={() => setViewMode("grid")}
              >
                Grid view
              </Button>
              <Button
                variant={viewMode === "list" ? "primary" : "secondary"}
                onClick={() => setViewMode("list")}
              >
                List view
              </Button>
            </div>

            <div className="admin-toolbar-group">
              <label className="admin-checkbox-label">
                <input
                  type="checkbox"
                  aria-label="Select all persons"
                  checked={persons.length > 0 && selectedIds.size === persons.length}
                  onChange={toggleAll}
                />
                <span>Select all ({persons.length})</span>
              </label>
              <Button
                variant="secondary"
                disabled={selectedIds.size === 0}
                onClick={() => void handleBulkDelete()}
              >
                Bulk delete ({selectedIds.size})
              </Button>
              <Button variant="ghost" onClick={() => void loadPersons()}>
                Refresh
              </Button>
            </div>

            {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
            {error ? <Toast tone="danger" message={error} /> : null}

            {loading ? (
              <Skeleton height={80} label="Loading persons" />
            ) : persons.length === 0 ? (
              <p style={{ margin: 0 }}>
                No persons yet. Add one, or import a movie/TV title with cast &amp; crew to populate
                this directory automatically.
              </p>
            ) : viewMode === "grid" ? (
              <div
                data-testid="persons-grid"
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))",
                  gap: "12px",
                }}
              >
                {persons.map((person) => (
                  <article
                    key={person.id}
                    className="td-card"
                    style={{ padding: "12px", display: "grid", gap: "8px" }}
                  >
                    <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                      <input
                        type="checkbox"
                        aria-label={`Select ${person.name}`}
                        checked={selectedIds.has(person.id)}
                        onChange={() => toggleSelected(person.id)}
                      />
                      {person.thumbnailUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={person.thumbnailUrl}
                          alt={person.name}
                          style={{ width: 48, height: 60, objectFit: "cover", borderRadius: 6 }}
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          style={{
                            width: 48,
                            height: 60,
                            borderRadius: 6,
                            display: "grid",
                            placeItems: "center",
                            background: "rgba(255,255,255,0.08)",
                            fontWeight: 700,
                          }}
                        >
                          {person.name.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                      <div style={{ minWidth: 0 }}>
                        <strong style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {person.name}
                        </strong>
                        <span className="admin-muted-small">{person.knownAs ?? person.slug}</span>
                      </div>
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
                      <BadgeTag tone={person.status === "published" ? "success" : "neutral"}>
                        {person.status}
                      </BadgeTag>
                      <BadgeTag tone="info">{categoryName(person.categoryId)}</BadgeTag>
                      {tagNames(person.tagIds).slice(0, 2).map((name) => (
                        <BadgeTag key={name} tone="neutral">
                          #{name}
                        </BadgeTag>
                      ))}
                    </div>
                    <div className="admin-toolbar-group">
                      <Link href={`/content/persons/${person.id}`} className="admin-header-chip-btn">
                        Edit
                      </Link>
                      <Button variant="ghost" onClick={() => setQuickView(person)}>
                        Quick view
                      </Button>
                      <Button variant="ghost" onClick={() => void handleDelete(person)}>
                        Delete
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table className="admin-table" data-testid="persons-table">
                  <thead>
                    <tr>
                      <th aria-label="Select" />
                      <th>Person</th>
                      <th>Status</th>
                      <th>Category</th>
                      <th>Tags</th>
                      <th>Author</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {persons.map((person) => (
                      <tr key={person.id}>
                        <td>
                          <input
                            type="checkbox"
                            aria-label={`Select ${person.name}`}
                            checked={selectedIds.has(person.id)}
                            onChange={() => toggleSelected(person.id)}
                          />
                        </td>
                        <td>
                          <strong>{person.name}</strong>
                          <div className="admin-muted-small">{person.slug}</div>
                        </td>
                        <td>
                          <BadgeTag tone={person.status === "published" ? "success" : "neutral"}>
                            {person.status}
                          </BadgeTag>
                        </td>
                        <td>{categoryName(person.categoryId)}</td>
                        <td>{tagNames(person.tagIds).join(", ") || "—"}</td>
                        <td>{person.author ?? "—"}</td>
                        <td>
                          <div className="admin-toolbar-group">
                            <Link href={`/content/persons/${person.id}`} className="admin-header-chip-btn">
                              Edit
                            </Link>
                            <Button variant="ghost" onClick={() => setQuickView(person)}>
                              Quick view
                            </Button>
                            <Button variant="ghost" onClick={() => void handleDelete(person)}>
                              Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Card>

        {quickView ? (
          <Card title={`Quick View: ${quickView.name}`}>
            <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 8 }}>
              <Button variant="ghost" onClick={() => setQuickView(null)}>
                Close
              </Button>
            </div>
            <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
              {quickView.thumbnailUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={quickView.thumbnailUrl}
                  alt={quickView.name}
                  style={{ width: 140, maxHeight: 190, objectFit: "cover", borderRadius: 8 }}
                />
              ) : null}
              <div style={{ display: "grid", gap: "4px", minWidth: 220, flex: 1 }}>
                <strong>{quickView.name}</strong>
                {quickView.knownAs ? <span>Known as: {quickView.knownAs}</span> : null}
                <span>{quickView.excerpt || "No excerpt yet."}</span>
                <span className="admin-muted-small">
                  {categoryName(quickView.categoryId)} ·{" "}
                  {quickView.placeOfBirth || "Birthplace unknown"}
                  {quickView.birthDate ? ` · Born ${quickView.birthDate}` : ""}
                  {quickView.deathDate ? ` · Died ${quickView.deathDate}` : ""}
                </span>
                <div className="admin-toolbar-group">
                  <Link href={`/content/persons/${quickView.id}`} className="admin-header-chip-btn">
                    Open full editor
                  </Link>
                </div>
              </div>
            </div>
          </Card>
        ) : null}
      </div>
    </AdminShell>
  );
}
