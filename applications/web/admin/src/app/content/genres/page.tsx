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
import type { GenreDto, GenreWriteDto } from "@tongdontv/react-shared-models";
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
    .replace(/[̀-ͯ]/g, "")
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

type UsageByGenre = Map<string, Partial<Record<MediaLibraryConfig["id"], number>>>;

/**
 * CR-037: Genres are managed here (from each library menu) so media edit
 * mode only *assigns* existing genres. Reachable from every library menu via
 * `?from=<libraryId>`; the chip row shows per-library usage counts.
 */
export default function GenresPage(): JSX.Element {
  return (
    <Suspense fallback={null}>
      <GenresPageInner />
    </Suspense>
  );
}

function GenresPageInner(): JSX.Element {
  const pathname = usePathname() ?? "/content/genres";
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawFrom = parseFromParam(searchParams?.get("from") ?? null);
  // CR-043: Genres are shared library taxonomy; `?from=persons` (legacy) is
  // unscoped — Person owns no Genres scope.
  const activeFrom = rawFrom === "persons" ? null : rawFrom;
  const mediaLibrary = activeFrom
    ? MEDIA_LIBRARIES.find((lib) => lib.id === activeFrom) ?? null
    : null;
  const fromSuffix = activeFrom ? `?from=${activeFrom}` : "";
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const [genres, setGenres] = useState<GenreDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [q, setQ] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [usageByGenre, setUsageByGenre] = useState<UsageByGenre | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState("");

  function selectLibraryScope(id: MediaLibraryConfig["id"] | null) {
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    if (id) params.set("from", id);
    else params.delete("from");
    const qs = params.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
  }

  const loadGenres = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await createAdminApiClient().adminListGenres();
      setGenres(res.data);
    } catch (err) {
      setError(describeApiError(err, "Unable to load genres."));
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
      const usage: UsageByGenre = new Map();
      for (const r of results) {
        if (r.status !== "fulfilled") continue;
        for (const title of r.value.titles) {
          for (const g of title.genres ?? []) {
            const per = usage.get(g) ?? {};
            per[r.value.lib.id] = (per[r.value.lib.id] ?? 0) + 1;
            usage.set(g, per);
          }
        }
      }
      setUsageByGenre(usage);
    } catch {
      setUsageByGenre(null);
    }
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    void loadGenres();
    void loadUsage();
  }, [accessToken, loadGenres, loadUsage]);

  const libraryCounts = useMemo(() => {
    if (!usageByGenre) return null;
    const counts: Partial<Record<MediaLibraryConfig["id"], number>> = {};
    for (const per of usageByGenre.values()) {
      for (const lib of MEDIA_LIBRARIES) {
        if ((per[lib.id] ?? 0) > 0) counts[lib.id] = (counts[lib.id] ?? 0) + 1;
      }
    }
    return counts;
  }, [usageByGenre]);

  const filteredGenres = useMemo(() => {
    const query = q.trim().toLowerCase();
    let items = genres;
    if (activeFrom) {
      items = items.filter((g) => (usageByGenre?.get(g.name)?.[activeFrom as MediaLibraryConfig["id"]] ?? 0) > 0);
    }
    if (!query) return items;
    return items.filter(
      (g) => g.name.toLowerCase().includes(query) || g.slug.toLowerCase().includes(query),
    );
  }, [genres, q, activeFrom, usageByGenre]);

  function resetForm() {
    setEditingId(null);
    setName("");
    setSlug("");
    setSlugTouched(false);
    setDescription("");
  }

  function startEdit(genre: GenreDto) {
    setEditingId(genre.id);
    setName(genre.name);
    setSlug(genre.slug);
    setSlugTouched(true);
    setDescription(genre.description ?? "");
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
      setError("Genre name is required.");
      return;
    }
    setBusy(true);
    try {
      const client = createAdminApiClient();
      const payload: GenreWriteDto = {
        name: name.trim(),
        description: description.trim() || null,
      };
      const trimmedSlug = slug.trim();
      if (trimmedSlug) payload.slug = trimmedSlug;
      if (editingId) {
        await client.adminUpdateGenre(editingId, payload);
        setStatusMessage(`Updated genre ${payload.name}.`);
      } else {
        await client.adminCreateGenre(payload);
        setStatusMessage(`Added genre ${payload.name}.`);
      }
      resetForm();
      await loadGenres();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        setError("That slug is already used by another genre.");
      } else {
        setError(describeApiError(err, "Unable to save genre."));
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(genre: GenreDto) {
    if (!window.confirm(`Delete genre "${genre.name}"?`)) return;
    setError(null);
    setStatusMessage(null);
    try {
      await createAdminApiClient().adminDeleteGenre(genre.id);
      if (editingId === genre.id) resetForm();
      setStatusMessage(`Deleted genre ${genre.name}.`);
      await loadGenres();
    } catch (err) {
      setError(describeApiError(err, "Delete failed."));
    }
  }

  async function handleBulkDelete() {
    if (selectedIds.size === 0) return;
    if (!window.confirm(`Delete ${selectedIds.size} selected genres?`)) return;
    setError(null);
    setStatusMessage(null);
    try {
      const res = await createAdminApiClient().adminBulkDeleteGenres(Array.from(selectedIds));
      const deleted = res.data.filter((r) => r.status === "deleted").length;
      setStatusMessage(`Deleted ${deleted} of ${res.data.length} selected genres.`);
      setSelectedIds(new Set());
      await loadGenres();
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
      prev.size === filteredGenres.length
        ? new Set()
        : new Set(filteredGenres.map((g) => g.id)),
    );
  }

  return (
    <AdminShell
      title="Genres"
      requiredRoles={["content_editor", "reviewer_publisher", "super_admin"]}
    >
      <div className="admin-stack-lg" data-testid="genres-page">
        <div className="admin-toolbar-group">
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
          <Link href={`/content/tags${fromSuffix}`} className="admin-header-chip-btn">
            Tags
          </Link>
        </div>

        <TaxonomyLibraryChips
          counts={libraryCounts}
          activeFrom={activeFrom}
          onSelect={selectLibraryScope}
          noun="genres"
        />
        <p className="admin-muted-small" style={{ margin: 0 }}>
          Showing genres for <strong>{libraryLabel(activeFrom)}</strong>. Genres are created
          here and only assigned on media edit pages.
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
          <Card title={editingId ? "Edit Genre" : "Add Genre"}>
            <form onSubmit={(e) => void handleSubmit(e)} className="admin-stack-md">
              <Input
                label="Name *"
                name="genreName"
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                required
              />
              <Input
                label="Slug"
                name="genreSlug"
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value);
                }}
                placeholder="auto-generated from name"
              />
              <Input
                label="Description"
                name="genreDescription"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional note for editors"
              />
              <div className="admin-edit-footer">
                {editingId ? (
                  <Button variant="ghost" onClick={resetForm}>
                    Cancel
                  </Button>
                ) : null}
                <Button type="submit" loading={busy}>
                  {editingId ? "Save Genre" : "Add Genre"}
                </Button>
              </div>
            </form>
          </Card>

          <Card title="Genres">
            <div className="admin-stack-md">
              <div className="admin-toolbar-group" style={{ flexWrap: "wrap", gap: 8 }}>
                <input
                  aria-label="Search genres"
                  className="td-input"
                  placeholder="Search genres…"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  style={{ maxWidth: 260 }}
                />
                <label className="admin-checkbox-label">
                  <input
                    type="checkbox"
                    aria-label="Select all genres"
                    checked={filteredGenres.length > 0 && selectedIds.size === filteredGenres.length}
                    onChange={toggleAll}
                  />
                  <span>Select all ({filteredGenres.length})</span>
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
                    void loadGenres();
                    void loadUsage();
                  }}
                >
                  Refresh
                </Button>
              </div>

              {loading && genres.length === 0 ? (
                <Skeleton height={80} label="Loading genres" />
              ) : filteredGenres.length === 0 ? (
                <p style={{ margin: 0 }}>
                  {q.trim()
                    ? "No genres match your search."
                    : activeFrom
                      ? `No genres assigned in ${libraryLabel(activeFrom)} yet.`
                      : "No genres yet. Add one on the left."}
                </p>
              ) : (
                <ul className="admin-clean-list" data-testid="genres-list">
                  {filteredGenres.map((genre) => {
                    const per = usageByGenre?.get(genre.name);
                    const usageText = per
                      ? MEDIA_LIBRARIES.filter((lib) => (per[lib.id] ?? 0) > 0)
                          .map((lib) => `${lib.label}: ${per[lib.id]}`)
                          .join(" · ")
                      : null;
                    return (
                      <li key={genre.id} className="admin-clean-list-row">
                        <div style={{ display: "flex", gap: 10, alignItems: "center", minWidth: 0 }}>
                          <input
                            type="checkbox"
                            aria-label={`Select ${genre.name}`}
                            checked={selectedIds.has(genre.id)}
                            onChange={() => toggleSelected(genre.id)}
                          />
                          <div style={{ minWidth: 0 }}>
                            <strong>{genre.name}</strong>{" "}
                            <code style={{ fontSize: "0.78rem" }}>{genre.slug}</code>
                            {usageText ? (
                              <div className="admin-muted-small">{usageText}</div>
                            ) : null}
                          </div>
                        </div>
                        <div className="admin-toolbar-group">
                          <Button variant="ghost" onClick={() => startEdit(genre)}>
                            Edit
                          </Button>
                          <Button variant="ghost" onClick={() => void handleDelete(genre)}>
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
