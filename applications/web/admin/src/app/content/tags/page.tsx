"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type JSX,
} from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type { TagDto, TagWriteDto } from "@tongdontv/react-shared-models";
import { Button, Card, Input, Skeleton, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import { MEDIA_LIBRARIES, type MediaLibraryConfig } from "@/lib/content-helpers";
import {
  TaxonomyLibraryChips,
  libraryLabel,
  parseFromParam,
} from "@/app/content/taxonomy-library-chips";
import { useAdminSessionStore } from "@/stores/admin-session-store";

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

export default function TagsPage(): JSX.Element {
  return (
    <Suspense fallback={null}>
      <TagsPageInner />
    </Suspense>
  );
}

function TagsPageInner(): JSX.Element {
  const pathname = usePathname() ?? "/content/tags";
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeFrom = parseFromParam(searchParams?.get("from") ?? null);
  // CR-043: Person owns its Tag view (`?from=persons`, shows the full shared
  // tag list without a library-usage filter); the five media libraries use
  // their own usage filter.
  const isPersonScope = activeFrom === "persons";
  const mediaLibrary =
    activeFrom && !isPersonScope
      ? MEDIA_LIBRARIES.find((lib) => lib.id === activeFrom) ?? null
      : null;
  const fromSuffix = activeFrom ? `?from=${activeFrom}` : "";
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const [tags, setTags] = useState<TagDto[]>([]);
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
  // CR-037: per-library usage chips (?from=<libraryId> scoping).
  const [usageByTagId, setUsageByTagId] = useState<Map<
    string,
    Partial<Record<MediaLibraryConfig["id"], number>>
  > | null>(null);

  function selectLibraryScope(id: MediaLibraryConfig["id"] | null) {
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    if (id) params.set("from", id);
    else params.delete("from");
    const qs = params.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
  }

  const loadTags = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await createAdminApiClient().adminListTags();
      setTags(res.data);
    } catch (err) {
      setError(describeApiError(err, "Unable to load tags."));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadUsage = useCallback(async () => {
    try {
      const client = createAdminApiClient();
      const pages = MEDIA_LIBRARIES.map(async (lib) => {
        const res = await client.adminListTitles({
          type: lib.types.join(","),
          page: 1,
          limit: 500,
        });
        return { lib, titles: res.data };
      });
      const results = await Promise.allSettled(pages);
      const usage = new Map<string, Partial<Record<MediaLibraryConfig["id"], number>>>();
      for (const r of results) {
        if (r.status !== "fulfilled") continue;
        for (const title of r.value.titles) {
          for (const tagId of title.metadata?.tagIds ?? []) {
            const per = usage.get(tagId) ?? {};
            per[r.value.lib.id] = (per[r.value.lib.id] ?? 0) + 1;
            usage.set(tagId, per);
          }
        }
      }
      setUsageByTagId(usage);
    } catch {
      setUsageByTagId(null);
    }
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    void loadTags();
    void loadUsage();
  }, [accessToken, loadTags, loadUsage]);

  const libraryCounts = useMemo(() => {
    if (!usageByTagId) return null;
    const counts: Partial<Record<MediaLibraryConfig["id"], number>> = {};
    for (const per of usageByTagId.values()) {
      for (const lib of MEDIA_LIBRARIES) {
        if ((per[lib.id] ?? 0) > 0) counts[lib.id] = (counts[lib.id] ?? 0) + 1;
      }
    }
    return counts;
  }, [usageByTagId]);

  const filteredTags = useMemo(() => {
    const query = q.trim().toLowerCase();
    let items = tags;
    if (activeFrom && !isPersonScope) {
      items = items.filter(
        (t) => (usageByTagId?.get(t.id)?.[activeFrom as MediaLibraryConfig["id"]] ?? 0) > 0,
      );
    }
    if (!query) return items;
    return items.filter(
      (t) => t.name.toLowerCase().includes(query) || t.slug.toLowerCase().includes(query),
    );
  }, [tags, q, activeFrom, isPersonScope, usageByTagId]);

  function resetForm() {
    setEditingId(null);
    setName("");
    setSlug("");
    setSlugTouched(false);
  }

  function startEdit(tag: TagDto) {
    setEditingId(tag.id);
    setName(tag.name);
    setSlug(tag.slug);
    setSlugTouched(true);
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
      setError("Tag name is required.");
      return;
    }
    setBusy(true);
    try {
      const client = createAdminApiClient();
      const payload: TagWriteDto = { name: name.trim() };
      const trimmedSlug = slug.trim();
      if (trimmedSlug) payload.slug = trimmedSlug;
      if (editingId) {
        await client.adminUpdateTag(editingId, payload);
        setStatusMessage(`Updated tag ${payload.name}.`);
      } else {
        await client.adminCreateTag(payload);
        setStatusMessage(`Added tag ${payload.name}.`);
      }
      resetForm();
      await loadTags();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        setError("That slug is already used by another tag.");
      } else {
        setError(describeApiError(err, "Unable to save tag."));
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(tag: TagDto) {
    if (!window.confirm(`Delete tag "${tag.name}"?`)) return;
    setError(null);
    setStatusMessage(null);
    try {
      await createAdminApiClient().adminDeleteTag(tag.id);
      if (editingId === tag.id) resetForm();
      setStatusMessage(`Deleted tag ${tag.name}.`);
      await loadTags();
    } catch (err) {
      setError(describeApiError(err, "Delete failed."));
    }
  }

  async function handleBulkDelete() {
    if (selectedIds.size === 0) return;
    if (!window.confirm(`Delete ${selectedIds.size} selected tags?`)) return;
    setError(null);
    setStatusMessage(null);
    try {
      const res = await createAdminApiClient().adminBulkDeleteTags(Array.from(selectedIds));
      const deleted = res.data.filter((r) => r.status === "deleted").length;
      setStatusMessage(`Deleted ${deleted} of ${res.data.length} selected tags.`);
      setSelectedIds(new Set());
      await loadTags();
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
      prev.size === filteredTags.length
        ? new Set()
        : new Set(filteredTags.map((t) => t.id)),
    );
  }

  return (
    <AdminShell
      title="Tag"
      requiredRoles={["content_editor", "reviewer_publisher", "super_admin"]}
    >
      <div className="admin-stack-lg" data-testid="tags-page">
        <div className="admin-toolbar-group">
          {isPersonScope ? (
            <>
              <Link href="/content/persons" className="admin-header-chip-btn">
                &laquo; Persons
              </Link>
              <Link href="/content/categories" className="admin-header-chip-btn">
                Categories
              </Link>
            </>
          ) : (
            <>
              {mediaLibrary ? (
                <Link href={mediaLibrary.route} className="admin-header-chip-btn">
                  &laquo; {mediaLibrary.label}
                </Link>
              ) : (
                <Link href="/content" className="admin-header-chip-btn">
                  &laquo; Content Studio
                </Link>
              )}
              <Link href={`/content/collections${fromSuffix}`} className="admin-header-chip-btn">
                Collections
              </Link>
              <Link href={`/content/genres${fromSuffix}`} className="admin-header-chip-btn">
                Genres
              </Link>
            </>
          )}
        </div>

        <TaxonomyLibraryChips
          counts={libraryCounts}
          activeFrom={activeFrom}
          onSelect={selectLibraryScope}
          noun="tags"
        />
        <p className="admin-muted-small" style={{ margin: 0 }}>
          Showing tags for <strong>{libraryLabel(activeFrom)}</strong>. Tags are created here
          and only assigned on media and person edit pages.
        </p>

        {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
        {error ? <Toast tone="danger" message={error} /> : null}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(260px, 0.85fr) minmax(0, 1.35fr)",
            gap: 16,
            alignItems: "start",
          }}
        >
          <Card title={editingId ? "Edit Tag" : "Add Tag"}>
            <form onSubmit={(e) => void handleSubmit(e)} className="admin-stack-md">
              <Input
                label="Name *"
                name="tagName"
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                required
              />
              <Input
                label="Slug"
                name="tagSlug"
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value);
                }}
                placeholder="auto-generated from name"
              />
              <div className="admin-edit-footer">
                {editingId ? (
                  <Button variant="ghost" onClick={resetForm}>
                    Cancel
                  </Button>
                ) : null}
                <Button type="submit" loading={busy}>
                  {editingId ? "Save Tag" : "Add Tag"}
                </Button>
              </div>
            </form>
          </Card>

          <Card title="Tags">
            <div className="admin-stack-md">
              <div className="admin-toolbar-group" style={{ flexWrap: "wrap", gap: 8 }}>
                <input
                  aria-label="Search tags"
                  className="td-input"
                  placeholder="Search tags…"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  style={{ maxWidth: 260 }}
                />
                <label className="admin-checkbox-label">
                  <input
                    type="checkbox"
                    aria-label="Select all tags"
                    checked={filteredTags.length > 0 && selectedIds.size === filteredTags.length}
                    onChange={toggleAll}
                  />
                  <span>Select all ({filteredTags.length})</span>
                </label>
                <Button
                  variant="secondary"
                  disabled={selectedIds.size === 0}
                  onClick={() => void handleBulkDelete()}
                >
                  Bulk delete ({selectedIds.size})
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    void loadTags();
                    void loadUsage();
                  }}
                >
                  Refresh
                </Button>
              </div>

              {loading && tags.length === 0 ? (
                <Skeleton height={80} label="Loading tags" />
              ) : filteredTags.length === 0 ? (
                <p style={{ margin: 0 }}>
                  {q.trim()
                    ? "No tags match your search."
                    : activeFrom
                      ? `No tags assigned in ${libraryLabel(activeFrom)} yet.`
                      : "No tags yet. Add one on the left."}
                </p>
              ) : (
                <ul className="admin-clean-list" data-testid="tags-list">
                  {filteredTags.map((tag) => {
                    const per = usageByTagId?.get(tag.id);
                    const usageText = per
                      ? MEDIA_LIBRARIES.filter((lib) => (per[lib.id] ?? 0) > 0)
                          .map((lib) => `${lib.label}: ${per[lib.id]}`)
                          .join(" · ")
                      : null;
                    return (
                      <li key={tag.id} className="admin-clean-list-row">
                        <div style={{ display: "flex", gap: 10, alignItems: "center", minWidth: 0 }}>
                          <input
                            type="checkbox"
                            aria-label={`Select ${tag.name}`}
                            checked={selectedIds.has(tag.id)}
                            onChange={() => toggleSelected(tag.id)}
                          />
                          <div style={{ minWidth: 0 }}>
                            <strong>#{tag.name}</strong>{" "}
                            <code style={{ fontSize: "0.78rem" }}>{tag.slug}</code>
                            {usageText ? (
                              <div className="admin-muted-small">{usageText}</div>
                            ) : null}
                          </div>
                        </div>
                        <div className="admin-toolbar-group">
                          <Button variant="ghost" onClick={() => startEdit(tag)}>
                            Edit
                          </Button>
                          <Button variant="ghost" onClick={() => void handleDelete(tag)}>
                            Delete
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </Card>
        </div>
      </div>
    </AdminShell>
  );
}
