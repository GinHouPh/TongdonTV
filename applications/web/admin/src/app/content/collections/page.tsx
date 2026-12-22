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
import type { ContentCollectionDto } from "@tongdontv/react-shared-models";
import { Button, Card, Input, Skeleton, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import { MEDIA_LIBRARIES, parseCsvList, type MediaLibraryConfig } from "@/lib/content-helpers";
import {
  TaxonomyLibraryChips,
  libraryLabel,
  parseFromParam,
} from "@/app/content/taxonomy-library-chips";
import { useAdminSessionStore } from "@/stores/admin-session-store";

/**
 * CR-037: Collections are managed here (from each library menu) so media edit
 * mode only *assigns* existing collections. Restored after CR-036 removed the
 * standalone surface — creation now lives on this menu-level page again,
 * with per-library usage counts and `?from=<libraryId>` scoping.
 */
export default function CollectionsPage(): JSX.Element {
  return (
    <Suspense fallback={null}>
      <CollectionsPageInner />
    </Suspense>
  );
}

function CollectionsPageInner(): JSX.Element {
  const pathname = usePathname() ?? "/content/collections";
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawFrom = parseFromParam(searchParams?.get("from") ?? null);
  // CR-043: Collections are shared library taxonomy; `?from=persons` (legacy)
  // is treated as unscoped — Person has no Collections scope.
  const activeFrom = rawFrom === "persons" ? null : rawFrom;
  const mediaLibrary = activeFrom
    ? MEDIA_LIBRARIES.find((lib) => lib.id === activeFrom) ?? null
    : null;
  const fromSuffix = activeFrom ? `?from=${activeFrom}` : "";
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const [collections, setCollections] = useState<ContentCollectionDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [savingCollection, setSavingCollection] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingCollection, setEditingCollection] = useState<ContentCollectionDto | null>(null);
  const [collectionTitle, setCollectionTitle] = useState("");
  const [collectionSlug, setCollectionSlug] = useState("");
  const [collectionKind, setCollectionKind] = useState("genre");
  const [collectionSortOrder, setCollectionSortOrder] = useState("1");
  const [collectionTitleIdsCsv, setCollectionTitleIdsCsv] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [usageIds, setUsageIds] = useState<Map<string, string[]> | null>(null);

  function selectLibraryScope(id: MediaLibraryConfig["id"] | null) {
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    if (id) params.set("from", id);
    else params.delete("from");
    const qs = params.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
  }

  const loadCollections = useCallback(async () => {
    setErrorMessage(null);
    setLoading(true);
    try {
      const res = await createAdminApiClient().adminListCollections();
      setCollections(res.data);
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Failed to load collections.");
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
      const map = new Map<string, string[]>();
      for (const r of results) {
        if (r.status !== "fulfilled") continue;
        for (const title of r.value.titles) {
          for (const cid of title.metadata?.collectionIds ?? []) {
            const arr = map.get(cid) ?? [];
            if (!arr.includes(r.value.lib.id)) arr.push(r.value.lib.id);
            map.set(cid, arr);
          }
        }
      }
      setUsageIds(map);
    } catch {
      setUsageIds(null);
    }
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    void loadCollections();
    void loadUsage();
  }, [accessToken, loadCollections, loadUsage]);

  const libraryCounts = useMemo(() => {
    if (!usageIds) return null;
    const counts: Partial<Record<MediaLibraryConfig["id"], number>> = {};
    for (const libs of usageIds.values()) {
      for (const id of libs) {
        const key = id as MediaLibraryConfig["id"];
        counts[key] = (counts[key] ?? 0) + 1;
      }
    }
    return counts;
  }, [usageIds]);

  const filteredCollections = useMemo(() => {
    if (!activeFrom) return collections;
    // Usage is derived from collection membership projected onto titles
    // (metadata.collectionIds); when unavailable, fall back to non-empty
    // collections so the page never shows a misleading empty state.
    return collections.filter((c) => {
      const usageLibs = usageIds?.get(c.id);
      if (usageLibs) return usageLibs.includes(activeFrom);
      return c.titleIds.length > 0;
    });
  }, [collections, activeFrom, usageIds]);

  async function handleSaveCollection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    if (!collectionTitle.trim() || !collectionSlug.trim()) {
      setErrorMessage("Collection title and slug are required.");
      return;
    }
    const payload = {
      slug: collectionSlug.trim(),
      title: collectionTitle.trim(),
      kind: collectionKind.trim() || "genre",
      sortOrder: Number.parseInt(collectionSortOrder, 10) || 0,
      isActive: true,
      titleIds: parseCsvList(collectionTitleIdsCsv),
    };
    setSavingCollection(true);
    try {
      if (editingCollection) {
        const res = await createAdminApiClient().adminUpdateCollection(editingCollection.id, payload);
        setCollections((prev) => prev.map((c) => (c.id === editingCollection.id ? res.data : c)));
        setStatusMessage(`Updated collection ${res.data.title}.`);
        setEditingCollection(null);
      } else {
        const res = await createAdminApiClient().adminCreateCollection(payload);
        setCollections((prev) => [...prev, res.data]);
        setStatusMessage(`Created collection ${res.data.title}.`);
      }
      setCollectionTitle("");
      setCollectionSlug("");
      setCollectionTitleIdsCsv("");
      await loadUsage();
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Failed to save collection.");
    } finally {
      setSavingCollection(false);
    }
  }

  async function handleDeleteCollection(col: ContentCollectionDto) {
    if (!window.confirm(`Delete collection "${col.title}"?`)) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setDeletingId(col.id);
    try {
      await createAdminApiClient().adminDeleteCollection(col.id);
      setCollections((prev) => prev.filter((c) => c.id !== col.id));
      setStatusMessage(`Deleted collection ${col.title}.`);
      await loadUsage();
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Delete collection failed.");
    } finally {
      setDeletingId(null);
    }
  }

  function resetForm() {
    setEditingCollection(null);
    setCollectionTitle("");
    setCollectionSlug("");
    setCollectionTitleIdsCsv("");
  }

  return (
    <AdminShell
      title="Collections"
      requiredRoles={["content_editor", "reviewer_publisher", "super_admin"]}
    >
      <div className="admin-stack-lg" data-testid="collections-page">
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
          <Link href={`/content/genres${fromSuffix}`} className="admin-header-chip-btn">
            Genres
          </Link>
          <Link href={`/content/tags${fromSuffix}`} className="admin-header-chip-btn">
            Tags
          </Link>
        </div>

        <TaxonomyLibraryChips
          counts={libraryCounts}
          activeFrom={activeFrom}
          onSelect={selectLibraryScope}
          noun="collections"
        />
        <p className="admin-muted-small" style={{ margin: 0 }}>
          Showing collections for <strong>{libraryLabel(activeFrom)}</strong>. Collections are
          created here and only assigned on media edit pages.
        </p>

        {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
        {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}

        <div className="admin-grid-2">
          <Card title={editingCollection ? "Edit Collection" : "Create Collection"}>
            <form onSubmit={(e) => void handleSaveCollection(e)} className="admin-form-grid-2">
              <Input
                label="Collection title"
                name="collectionTitle"
                value={collectionTitle}
                onChange={(e) => setCollectionTitle(e.target.value)}
              />
              <Input
                label="Collection slug"
                name="collectionSlug"
                value={collectionSlug}
                onChange={(e) => setCollectionSlug(e.target.value)}
              />
              <label htmlFor="collection-kind-select" className="td-field">
                <span className="td-label">Collection kind</span>
                <select
                  id="collection-kind-select"
                  className="td-input"
                  value={collectionKind}
                  onChange={(e) => setCollectionKind(e.target.value)}
                >
                  <option value="genre">Genre</option>
                  <option value="editorial">Editorial</option>
                  <option value="franchise">Franchise</option>
                  <option value="playlist">Playlist</option>
                </select>
              </label>
              <Input
                label="Sort order"
                name="collectionSortOrder"
                type="number"
                value={collectionSortOrder}
                onChange={(e) => setCollectionSortOrder(e.target.value)}
              />
              <div className="admin-col-span-2">
                <Input
                  label="Collection title IDs (comma-separated UUIDs)"
                  name="collectionTitleIds"
                  value={collectionTitleIdsCsv}
                  onChange={(e) => setCollectionTitleIdsCsv(e.target.value)}
                />
              </div>
              <div className="admin-toolbar-group admin-col-span-2">
                <Button type="submit" loading={savingCollection} hint="Persist collection items & order">
                  Save Collection
                </Button>
                {editingCollection ? (
                  <Button type="button" variant="ghost" onClick={resetForm}>
                    Cancel Collection Edit
                  </Button>
                ) : null}
              </div>
            </form>
          </Card>

          <Card title="Collections">
            <div className="admin-stack-md">
              <div className="admin-toolbar-group">
                <Button
                  variant="secondary"
                  loading={loading}
                  hint="Fetch curated genres, editorial rails & franchises"
                  onClick={() => {
                    void loadCollections();
                    void loadUsage();
                  }}
                >
                  Refresh Collections
                </Button>
              </div>
              {loading && collections.length === 0 ? (
                <Skeleton height={80} label="Loading collections" />
              ) : filteredCollections.length === 0 ? (
                <p style={{ margin: 0 }}>
                  {activeFrom
                    ? `No collections assigned in ${libraryLabel(activeFrom)} yet.`
                    : "No collections created yet."}
                </p>
              ) : (
                <ul className="admin-clean-list" data-testid="collections-list">
                  {filteredCollections.map((col) => {
                    const libs = usageIds?.get(col.id) ?? [];
                    const libLabel = libs.length
                      ? libs
                          .map((id) => MEDIA_LIBRARIES.find((l) => l.id === id)?.label ?? id)
                          .join(" · ")
                      : null;
                    return (
                      <li key={col.id} className="admin-clean-list-row">
                        <div style={{ minWidth: 0 }}>
                          <strong>{col.title}</strong>{" "}
                          <span className="admin-muted-small">
                            ({col.slug} · {col.kind} · {col.titleIds.length} title(s))
                          </span>
                          {libLabel ? (
                            <div className="admin-muted-small">Used in: {libLabel}</div>
                          ) : null}
                        </div>
                        <div className="admin-toolbar-group">
                          <Button
                            variant="ghost"
                            onClick={() => {
                              setEditingCollection(col);
                              setCollectionTitle(col.title);
                              setCollectionSlug(col.slug);
                              setCollectionKind(col.kind);
                              setCollectionSortOrder(String(col.sortOrder));
                              setCollectionTitleIdsCsv(col.titleIds.join(", "));
                            }}
                          >
                            Edit {col.slug}
                          </Button>
                          <Button
                            variant="ghost"
                            aria-label={`Delete collection ${col.slug}`}
                            loading={deletingId === col.id}
                            onClick={() => void handleDeleteCollection(col)}
                          >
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
