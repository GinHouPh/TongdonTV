"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type { CategoryDto, PersonDto, TagDto } from "@tongdontv/react-shared-models";
import { BadgeTag, Button, Skeleton, Toast } from "@tongdontv/react-design-system";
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
  const [busyBulk, setBusyBulk] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [status, setStatus] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [tagId, setTagId] = useState("");
  const [sort, setSort] = useState<"name" | "createdAt" | "updatedAt" | "status">("name");
  const [order, setOrder] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [quickView, setQuickView] = useState<PersonDto | null>(null);

  // Debounce search query (250ms) and reset to page 1 on filter change
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQ(q.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [q]);

  const loadPersons = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const client = createAdminApiClient();
      const res = await client.adminListPersons({
        ...(debouncedQ ? { q: debouncedQ } : {}),
        ...(status ? { status: status as "draft" | "published" } : {}),
        ...(categoryId ? { categoryId } : {}),
        ...(tagId ? { tagId } : {}),
        sort,
        order,
        page,
        limit: 50,
      });
      setPersons(res.data);
      setTotal(res.pagination?.total ?? res.data.length);
      setTotalPages(Math.max(1, res.pagination?.pages ?? 1));
      setSelectedIds(new Set());
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Unable to load persons.");
    } finally {
      setLoading(false);
    }
  }, [debouncedQ, status, categoryId, tagId, sort, order, page]);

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

  // Close Quick View on Escape
  useEffect(() => {
    if (!quickView) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setQuickView(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [quickView]);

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
    setBusyBulk(true);
    try {
      const res = await createAdminApiClient().adminBulkDeletePersons(Array.from(selectedIds));
      const deleted = res.data.filter((r) => r.status === "deleted").length;
      setStatusMessage(`Deleted ${deleted} of ${res.data.length} selected person(s).`);
      await loadPersons();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Bulk delete failed.");
    } finally {
      setBusyBulk(false);
    }
  }

  async function handleToggleStatus(person: PersonDto) {
    const nextStatus = person.status === "published" ? "draft" : "published";
    setError(null);
    setStatusMessage(null);
    try {
      await createAdminApiClient().adminUpdatePerson(person.id, {
        status: nextStatus,
      });
      setStatusMessage(
        `${person.name} moved to ${nextStatus}.`,
      );
      await loadPersons();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Status update failed.",
      );
    }
  }

  async function handleBulkStatus(targetStatus: "published" | "draft") {
    if (selectedIds.size === 0) return;
    setError(null);
    setStatusMessage(null);
    setBusyBulk(true);
    try {
      const client = createAdminApiClient();
      const ids = Array.from(selectedIds);
      await Promise.all(
        ids.map((id) => client.adminUpdatePerson(id, { status: targetStatus })),
      );
      setStatusMessage(`Updated ${ids.length} person(s) to ${targetStatus}.`);
      await loadPersons();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Bulk status update failed.");
    } finally {
      setBusyBulk(false);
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
    setSelectedIds((prev) =>
      prev.size === persons.length ? new Set() : new Set(persons.map((p) => p.id)),
    );
  }

  return (
    <AdminShell
      title="Person"
      requiredRoles={["content_editor", "reviewer_publisher", "super_admin"]}
    >
      <div className="mm-shell" data-testid="persons-list-page">
        <div className="mm-command-bar">
          <div className="mm-command-actions">
            <div>
              <strong>Person Directory</strong>
              <span className="admin-muted-small" style={{ marginLeft: 8 }}>
                {total} total · page {page} of {totalPages}
              </span>
            </div>
            <span className="mm-bar-divider" aria-hidden="true" />
            <Link href="/content/categories" className="admin-header-chip-btn">
              Categories
            </Link>
            <Link href="/content/tags?from=persons" className="admin-header-chip-btn">
              Tags
            </Link>
            <Link href="/content/persons/new" className="admin-header-chip-btn">
              + Add Person
            </Link>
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

          <div className="mm-command-actions">
            <label className="admin-checkbox-label">
              <input
                type="checkbox"
                aria-label="Select all persons"
                checked={persons.length > 0 && selectedIds.size === persons.length}
                onChange={toggleAll}
              />
              <span>Select all ({persons.length})</span>
            </label>
            <span className="mm-bar-divider" aria-hidden="true" />
            <Button
              variant="secondary"
              disabled={busyBulk || selectedIds.size === 0}
              onClick={() => void handleBulkStatus("published")}
            >
              Publish ({selectedIds.size})
            </Button>
            <Button
              variant="secondary"
              disabled={busyBulk || selectedIds.size === 0}
              onClick={() => void handleBulkStatus("draft")}
            >
              Set Draft
            </Button>
            <Button
              variant="secondary"
              disabled={busyBulk || selectedIds.size === 0}
              onClick={() => void handleBulkDelete()}
            >
              Bulk delete ({selectedIds.size})
            </Button>
            <Button variant="ghost" onClick={() => void loadPersons()}>
              Refresh
            </Button>
          </div>
        </div>

        <div className="mm-filter-bar">
          <label className="td-field">
            <span className="td-label">Search</span>
            <input
              aria-label="Search persons"
              className="td-input"
              placeholder="Search name, known as, excerpt…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
          <label className="td-field">
            <span className="td-label">Status</span>
            <select
              aria-label="Filter by status"
              className="admin-select"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
            </select>
          </label>
          <label className="td-field">
            <span className="td-label">Category</span>
            <select
              aria-label="Filter by category"
              className="admin-select"
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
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
              aria-label="Filter by tag"
              className="admin-select"
              value={tagId}
              onChange={(e) => {
                setTagId(e.target.value);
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
              <option value="name">Sort: Name</option>
              <option value="createdAt">Sort: Created</option>
              <option value="updatedAt">Sort: Updated</option>
              <option value="status">Sort: Status</option>
            </select>
          </label>
          <Button
            variant="ghost"
            onClick={() => setOrder((o) => (o === "asc" ? "desc" : "asc"))}
          >
            {order === "asc" ? "Asc ↑" : "Desc ↓"}
          </Button>
        </div>

        {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
        {error ? <Toast tone="danger" message={error} /> : null}

        {loading ? (
          <Skeleton height={80} label="Loading persons" />
        ) : persons.length === 0 ? (
          <div className="mm-list-pane" style={{ padding: "20px" }}>
            <p style={{ margin: 0 }}>
              No persons yet. Add one, or import a movie/TV title with cast &amp; crew to populate
              this directory automatically.
            </p>
          </div>
        ) : viewMode === "grid" ? (
          <div data-testid="persons-grid" className="mm-person-grid">
            {persons.map((person) => (
              <article key={person.id} className="mm-person-card">
                <div className="mm-person-media">
                  <div className="mm-person-check">
                    <input
                      type="checkbox"
                      aria-label={`Select ${person.name}`}
                      checked={selectedIds.has(person.id)}
                      onChange={() => toggleSelected(person.id)}
                    />
                  </div>
                  <div className="mm-person-status-float">
                    <BadgeTag tone={person.status === "published" ? "success" : "neutral"}>
                      {person.status}
                    </BadgeTag>
                  </div>
                  {person.thumbnailUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={person.thumbnailUrl} alt={person.name} />
                  ) : (
                    <span aria-hidden="true" className="mm-person-initials">
                      {person.name.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                </div>

                <div className="mm-person-body">
                  <div>
                    <h3 className="mm-person-name">{person.name}</h3>
                    <div className="mm-person-sub">
                      {person.knownAs ?? person.slug}
                    </div>
                  </div>

                  <div className="mm-person-badges">
                    <BadgeTag tone="info">{categoryName(person.categoryId)}</BadgeTag>
                    {tagNames(person.tagIds)
                      .slice(0, 2)
                      .map((name) => (
                        <BadgeTag key={name} tone="neutral">
                          #{name}
                        </BadgeTag>
                      ))}
                  </div>

                  <div className="mm-person-actions">
                    <Button
                      variant="secondary"
                      onClick={() => void handleToggleStatus(person)}
                    >
                      {person.status === "published" ? "Set Draft" : "Publish"}
                    </Button>
                    <Link
                      href={`/content/persons/${person.id}`}
                      className="admin-header-chip-btn"
                    >
                      Edit
                    </Link>
                    <Button variant="ghost" onClick={() => setQuickView(person)}>
                      Quick view
                    </Button>
                    <Button variant="ghost" onClick={() => void handleDelete(person)}>
                      Delete
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="mm-list-pane">
            <div className="mm-table-scroll">
              <table className="mm-table" data-testid="persons-table">
                <thead>
                  <tr>
                    <th aria-label="Select" style={{ width: 32 }} />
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
                        <div className="mm-title-cell">
                          <strong>{person.name}</strong>
                          <span className="mm-title-sub">{person.slug}</span>
                        </div>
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
                        <div className="mm-command-actions">
                          <Button
                            variant="ghost"
                            onClick={() => void handleToggleStatus(person)}
                          >
                            {person.status === "published" ? "Set Draft" : "Publish"}
                          </Button>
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
          </div>
        )}

        {totalPages > 1 ? (
          <div className="mm-footer-bar">
            <span>
              Page {page} of {totalPages} ({total} total)
            </span>
            <div className="mm-command-actions">
              <Button
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        ) : null}

        {quickView ? (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Quick View: ${quickView.name}`}
            className="mm-modal-backdrop"
            onClick={() => setQuickView(null)}
          >
            <div
              className="mm-modal-dialog mm-modal-dialog--md"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mm-inspector-header">
                <h2 className="mm-inspector-title">Quick View: {quickView.name}</h2>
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
                    style={{ width: 140, maxHeight: 190, objectFit: "cover", borderRadius: 10 }}
                  />
                ) : null}
                <div className="admin-stack-xs" style={{ minWidth: 220, flex: 1 }}>
                  <strong>{quickView.name}</strong>
                  {quickView.knownAs ? <span>Known as: {quickView.knownAs}</span> : null}
                  <span>{quickView.excerpt || "No excerpt yet."}</span>
                  <span className="admin-muted-small">
                    {categoryName(quickView.categoryId)} ·{" "}
                    {quickView.placeOfBirth || "Birthplace unknown"}
                    {quickView.birthDate ? ` · Born ${quickView.birthDate}` : ""}
                    {quickView.deathDate ? ` · Died ${quickView.deathDate}` : ""}
                  </span>
                  <div className="mm-command-actions">
                    <Link href={`/content/persons/${quickView.id}`} className="admin-header-chip-btn">
                      Open full editor
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </AdminShell>
  );
}
