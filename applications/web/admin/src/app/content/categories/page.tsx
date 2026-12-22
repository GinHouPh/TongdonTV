"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type { CategoryDto, CategoryWriteDto } from "@tongdontv/react-shared-models";
import { Button, Card, Input, Skeleton, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import { useAdminSessionStore } from "@/stores/admin-session-store";

interface FlatCategory {
  category: CategoryDto;
  depth: number;
}

function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 160);
}

function describeApiError(err: unknown, fallback: string): string {
  if (!(err instanceof ApiClientError)) return fallback;
  const details = err.details as
    | { issues?: Array<{ path?: string; message?: string }> }
    | undefined;
  if (details?.issues && details.issues.length > 0) {
    return `${err.message}: ${details.issues
      .map((i) => `${i.path ? `${i.path} ` : ""}${i.message ?? ""}`.trim())
      .join("; ")}`;
  }
  return err.message;
}

function buildTree(categories: CategoryDto[]): FlatCategory[] {
  const byParent = new Map<string | null, CategoryDto[]>();
  const ids = new Set(categories.map((c) => c.id));
  for (const c of categories) {
    const parent = c.parentId && ids.has(c.parentId) ? c.parentId : null;
    const list = byParent.get(parent) ?? [];
    list.push(c);
    byParent.set(parent, list);
  }
  for (const list of byParent.values()) {
    list.sort((a, b) => a.name.localeCompare(b.name));
  }
  const out: FlatCategory[] = [];
  const visited = new Set<string>();
  const walk = (parentId: string | null, depth: number) => {
    for (const c of byParent.get(parentId) ?? []) {
      if (visited.has(c.id)) continue;
      visited.add(c.id);
      out.push({ category: c, depth });
      walk(c.id, depth + 1);
    }
  };
  walk(null, 0);
  // Guard: any category caught in a parent cycle still appears in the list.
  for (const c of categories) {
    if (!visited.has(c.id)) out.push({ category: c, depth: 0 });
  }
  return out;
}

export default function CategoriesPage(): JSX.Element {
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [q, setQ] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [parentId, setParentId] = useState("");
  const [description, setDescription] = useState("");

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await createAdminApiClient().adminListCategories();
      setCategories(res.data);
    } catch (err) {
      setError(describeApiError(err, "Unable to load categories."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    void loadCategories();
  }, [accessToken, loadCategories]);

  const tree = useMemo(() => buildTree(categories), [categories]);

  const descendantIds = useMemo(() => {
    if (!editingId) return new Set<string>();
    const result = new Set<string>();
    const queue = [editingId];
    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const c of categories) {
        if (c.parentId === current && !result.has(c.id)) {
          result.add(c.id);
          queue.push(c.id);
        }
      }
    }
    return result;
  }, [categories, editingId]);

  const parentOptions = useMemo(
    () =>
      tree.filter(
        ({ category }) =>
          category.id !== editingId &&
          !descendantIds.has(category.id),
      ),
    [tree, editingId, descendantIds],
  );

  const visibleTree = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return tree;
    const byId = new Map(categories.map((c) => [c.id, c]));
    const visible = new Set<string>();
    for (const c of categories) {
      const haystack = `${c.name} ${c.slug} ${c.description ?? ""}`.toLowerCase();
      if (!haystack.includes(query)) continue;
      let cursor: CategoryDto | undefined = c;
      const seen = new Set<string>();
      while (cursor && !seen.has(cursor.id)) {
        seen.add(cursor.id);
        visible.add(cursor.id);
        cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined;
      }
    }
    return tree.filter(({ category }) => visible.has(category.id));
  }, [tree, categories, q]);

  function resetForm() {
    setEditingId(null);
    setName("");
    setSlug("");
    setSlugTouched(false);
    setParentId("");
    setDescription("");
  }

  function startEdit(category: CategoryDto) {
    setEditingId(category.id);
    setName(category.name);
    setSlug(category.slug);
    setSlugTouched(true);
    setParentId(category.parentId ?? "");
    setDescription(category.description ?? "");
    setError(null);
    setStatusMessage(null);
  }

  function handleNameChange(value: string) {
    setName(value);
    if (!slugTouched) setSlug(slugify(value));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setStatusMessage(null);
    if (!name.trim()) {
      setError("Category name is required.");
      return;
    }
    setBusy(true);
    try {
      const client = createAdminApiClient();
      const payload: CategoryWriteDto = {
        name: name.trim(),
        parentId: parentId || null,
        description: description.trim() ? description.trim() : null,
      };
      const trimmedSlug = slug.trim();
      if (trimmedSlug) payload.slug = trimmedSlug;
      if (editingId) {
        await client.adminUpdateCategory(editingId, payload);
        setStatusMessage(`Updated category ${payload.name}.`);
      } else {
        await client.adminCreateCategory(payload);
        setStatusMessage(`Added category ${payload.name}.`);
      }
      resetForm();
      await loadCategories();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        setError("That slug is already used by another category.");
      } else {
        setError(describeApiError(err, "Unable to save category."));
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(category: CategoryDto) {
    if (!window.confirm(`Delete category "${category.name}"?`)) return;
    setError(null);
    setStatusMessage(null);
    try {
      await createAdminApiClient().adminDeleteCategory(category.id);
      if (editingId === category.id) resetForm();
      setStatusMessage(`Deleted category ${category.name}.`);
      await loadCategories();
    } catch (err) {
      setError(describeApiError(err, "Delete failed."));
    }
  }

  async function handleBulkDelete() {
    if (selectedIds.size === 0) return;
    if (!window.confirm(`Delete ${selectedIds.size} selected categories?`)) return;
    setError(null);
    setStatusMessage(null);
    try {
      const res = await createAdminApiClient().adminBulkDeleteCategories(Array.from(selectedIds));
      const deleted = res.data.filter((r) => r.status === "deleted").length;
      setStatusMessage(`Deleted ${deleted} of ${res.data.length} selected categories.`);
      setSelectedIds(new Set());
      await loadCategories();
    } catch (err) {
      setError(describeApiError(err, "Bulk delete failed."));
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
      prev.size === visibleTree.length
        ? new Set()
        : new Set(visibleTree.map(({ category }) => category.id)),
    );
  }

  return (
    <AdminShell
      title="Category"
      requiredRoles={["content_editor", "reviewer_publisher", "super_admin"]}
    >
      <div className="admin-stack-lg" data-testid="categories-page">
        <div className="admin-toolbar-group">
          <Link href="/content/persons" className="admin-header-chip-btn">
            &laquo; Persons
          </Link>
          <Link href="/content/tags?from=persons" className="admin-header-chip-btn">
            Tags
          </Link>
        </div>

        {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
        {error ? <Toast tone="danger" message={error} /> : null}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(260px, 0.85fr) minmax(0, 1.35fr)",
            gap: 16,
            alignItems: "start",
          }}
          className="admin-category-layout"
        >
          <Card title={editingId ? "Edit Category" : "Add Category"}>
            <form onSubmit={(e) => void handleSubmit(e)} className="admin-stack-md">
              <Input
                label="Name *"
                name="categoryName"
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                required
              />
              <Input
                label="Slug"
                name="categorySlug"
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value);
                }}
                placeholder="auto-generated from name"
              />
              <label htmlFor="category-parent" className="td-field">
                <span className="td-label">Parent Category</span>
                <select
                  id="category-parent"
                  className="td-input"
                  value={parentId}
                  onChange={(e) => setParentId(e.target.value)}
                >
                  <option value="">None (top level)</option>
                  {parentOptions.map(({ category, depth }) => (
                    <option key={category.id} value={category.id}>
                      {"— ".repeat(depth)}
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>
              <label htmlFor="category-description" className="td-field">
                <span className="td-label">Description</span>
                <textarea
                  id="category-description"
                  className="td-input"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </label>
              <div className="admin-edit-footer">
                {editingId ? (
                  <Button variant="ghost" onClick={resetForm}>
                    Cancel
                  </Button>
                ) : null}
                <Button type="submit" loading={busy}>
                  {editingId ? "Save Category" : "Add Category"}
                </Button>
              </div>
            </form>
          </Card>

          <Card title="Categories">
            <div className="admin-stack-md">
              <div className="admin-toolbar-group" style={{ flexWrap: "wrap", gap: 8 }}>
                <input
                  aria-label="Search categories"
                  className="td-input"
                  placeholder="Search categories…"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  style={{ maxWidth: 260 }}
                />
                <label className="admin-checkbox-label">
                  <input
                    type="checkbox"
                    aria-label="Select all categories"
                    checked={visibleTree.length > 0 && selectedIds.size === visibleTree.length}
                    onChange={toggleAll}
                  />
                  <span>Select all ({visibleTree.length})</span>
                </label>
                <Button
                  variant="secondary"
                  disabled={selectedIds.size === 0}
                  onClick={() => void handleBulkDelete()}
                >
                  Bulk delete ({selectedIds.size})
                </Button>
                <Button variant="ghost" onClick={() => void loadCategories()}>
                  Refresh
                </Button>
              </div>

              {loading && categories.length === 0 ? (
                <Skeleton height={80} label="Loading categories" />
              ) : visibleTree.length === 0 ? (
                <p style={{ margin: 0 }}>
                  {q.trim() ? "No categories match your search." : "No categories yet. Add one on the left."}
                </p>
              ) : (
                <ul className="admin-clean-list" data-testid="categories-tree">
                  {visibleTree.map(({ category, depth }) => (
                    <li
                      key={category.id}
                      className="admin-clean-list-row"
                      style={{ paddingLeft: 8 + depth * 22, alignItems: "flex-start" }}
                    >
                      <div style={{ display: "flex", gap: 10, alignItems: "flex-start", flex: 1, minWidth: 0 }}>
                        <input
                          type="checkbox"
                          aria-label={`Select ${category.name}`}
                          checked={selectedIds.has(category.id)}
                          onChange={() => toggleSelected(category.id)}
                        />
                        <div style={{ minWidth: 0 }}>
                          <strong>
                            {depth > 0 ? "↳ " : ""}
                            {category.name}
                          </strong>{" "}
                          <code style={{ fontSize: "0.78rem" }}>{category.slug}</code>
                          {category.description ? (
                            <div className="admin-muted-small">{category.description}</div>
                          ) : null}
                        </div>
                      </div>
                      <div className="admin-toolbar-group">
                        <Button variant="ghost" onClick={() => startEdit(category)}>
                          Edit
                        </Button>
                        <Button variant="ghost" onClick={() => void handleDelete(category)}>
                          Delete
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        </div>
      </div>
    </AdminShell>
  );
}
