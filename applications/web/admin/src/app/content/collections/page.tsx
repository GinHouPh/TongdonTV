"use client";

import { useEffect, useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type { ContentCollectionDto } from "@tongdontv/react-shared-models";
import { Button, Card, Input, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import { parseCsvList } from "@/lib/content-helpers";

/**
 * Categories & Collections — its own routed surface (Content Studio >
 * Categories & Collections), extracted from the per-library list pages so
 * library pages stay list-only. Curate genres, editorial rails & franchises;
 * attach title IDs and set display order.
 */
export default function CollectionsPage(): JSX.Element {
  const [collections, setCollections] = useState<ContentCollectionDto[]>([]);
  const [collectionsLoaded, setCollectionsLoaded] = useState(false);
  const [loadingCollections, setLoadingCollections] = useState(false);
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

  async function loadCollections() {
    setErrorMessage(null);
    setLoadingCollections(true);
    try {
      const res = await createAdminApiClient().adminListCollections();
      setCollections(res.data);
      setCollectionsLoaded(true);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to load collections.",
      );
    } finally {
      setLoadingCollections(false);
    }
  }

  useEffect(() => {
    void loadCollections();
  }, []);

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
        const res = await createAdminApiClient().adminUpdateCollection(
          editingCollection.id,
          payload,
        );
        setCollections((prev) =>
          prev.map((c) => (c.id === editingCollection.id ? res.data : c)),
        );
        setStatusMessage(`Updated collection ${res.data.title}.`);
        setEditingCollection(null);
      } else {
        const res = await createAdminApiClient().adminCreateCollection(payload);
        setCollections((prev) => [...prev, res.data]);
        setCollectionsLoaded(true);
        setStatusMessage(`Created collection ${res.data.title}.`);
      }
      setCollectionTitle("");
      setCollectionSlug("");
      setCollectionTitleIdsCsv("");
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Failed to save collection.");
    } finally {
      setSavingCollection(false);
    }
  }

  async function handleDeleteCollection(col: ContentCollectionDto) {
    setErrorMessage(null);
    setStatusMessage(null);
    setDeletingId(col.id);
    try {
      await createAdminApiClient().adminDeleteCollection(col.id);
      setCollections((prev) => prev.filter((c) => c.id !== col.id));
      setStatusMessage(`Deleted collection ${col.title}.`);
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Delete collection failed.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <AdminShell
      title="Categories & Collections"
      requiredRoles={["content_editor", "reviewer_publisher", "super_admin"]}
    >
      <div className="admin-stack-lg" data-testid="collections-page">
        {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
        {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}

        <div className="admin-grid-2">
          <Card title="Categories & Collections">
            <div className="admin-stack-md">
              <div>
                <Button
                  variant="secondary"
                  loading={loadingCollections}
                  hint="Fetch curated genres, editorial rails & franchises"
                  onClick={() => void loadCollections()}
                >
                  Load Categories &amp; Collections
                </Button>
              </div>
              {collectionsLoaded ? (
                collections.length === 0 ? (
                  <p style={{ margin: 0 }}>No collections created yet.</p>
                ) : (
                  <ul className="admin-clean-list">
                    {collections.map((col) => (
                      <li key={col.id} className="admin-clean-list-row">
                        <span>
                          <strong>{col.title}</strong> ({col.slug} · {col.kind} ·{" "}
                          {col.titleIds.length} title(s))
                        </span>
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
                    ))}
                  </ul>
                )
              ) : null}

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
                  <Button
                    type="submit"
                    loading={savingCollection}
                    hint="Persist collection items & order"
                  >
                    Save Collection
                  </Button>
                  {editingCollection ? (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        setEditingCollection(null);
                        setCollectionTitle("");
                        setCollectionSlug("");
                        setCollectionTitleIdsCsv("");
                      }}
                    >
                      Cancel Collection Edit
                    </Button>
                  ) : null}
                </div>
              </form>
            </div>
          </Card>
        </div>
      </div>
    </AdminShell>
  );
}
