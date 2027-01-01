"use client";

import { useEffect, useMemo, useState, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  CategoryDto,
  ContentCollectionDto,
  GenreDto,
  MetadataImportSearchResultDto,
  TagDto,
  TitleType,
} from "@tongdontv/react-shared-models";
import { BadgeTag, Button, Card, Input, Toast } from "@tongdontv/react-design-system";
import { createAdminApiClient } from "@/lib/api";
import { TITLE_TYPES } from "@/lib/content-helpers";
import {
  ImportedItemsPanel,
  ImportProgressBanner,
  type ImportedDraftRecord,
  type ImportProgressState,
} from "../import-progress";
import { PrepGatherPanel } from "./prep-gather-panel";
import {
  PREP_MATURITY_RATINGS,
  buildImportPayloadRows,
  createManualPrepItem,
  deduplicateSlug,
  fromSearchResult,
  slugifyTitle,
  toCsvString,
  toJsonString,
  validatePrepItems,
  type PrepItem,
} from "./prep-types";

const STORAGE_KEY = "tongdontv:admin:import-prep:v1";

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function PrepWorkbench(): JSX.Element {
  const [items, setItems] = useState<PrepItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());

  // Existing catalog taxonomies & collections
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [tags, setTags] = useState<TagDto[]>([]);
  const [genresList, setGenresList] = useState<GenreDto[]>([]);
  const [collections, setCollections] = useState<ContentCollectionDto[]>([]);

  // Bulk toolbar inputs
  const [bulkCategoryId, setBulkCategoryId] = useState<string>("");
  const [bulkTagId, setBulkTagId] = useState<string>("");
  const [bulkCollectionId, setBulkCollectionId] = useState<string>("");
  const [bulkGenre, setBulkGenre] = useState<string>("");
  const [bulkMaturity, setBulkMaturity] = useState<string>("");

  // Quick-create collection / tag / category
  const [newCollectionTitle, setNewCollectionTitle] = useState("");
  const [newTagName, setNewTagName] = useState("");
  const [newCategoryName, setNewCategoryName] = useState("");

  // Import execution state
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<ImportProgressState | null>(null);
  const [importedDrafts, setImportedDrafts] = useState<ImportedDraftRecord[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Restore saved queue from localStorage
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) setItems(parsed as PrepItem[]);
      }
    } catch {
      // ignore corrupted storage
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore quota errors
    }
  }, [items, hydrated]);

  // Load categories, tags, genres, collections
  useEffect(() => {
    let active = true;
    const api = createAdminApiClient();
    Promise.allSettled([
      api.adminListCategories(),
      api.adminListTags(),
      api.adminListGenres(),
      api.adminListCollections(),
    ]).then(([catRes, tagRes, genRes, colRes]) => {
      if (!active) return;
      if (catRes.status === "fulfilled") setCategories(catRes.value.data);
      if (tagRes.status === "fulfilled") setTags(tagRes.value.data);
      if (genRes.status === "fulfilled") setGenresList(genRes.value.data);
      if (colRes.status === "fulfilled") setCollections(colRes.value.data);
    });
    return () => {
      active = false;
    };
  }, []);

  const stagedKeys = useMemo(() => new Set(items.map((i) => i.key)), [items]);
  const validationMap = useMemo(() => validatePrepItems(items), [items]);
  const validItems = useMemo(
    () => items.filter((i) => validationMap.get(i.key)?.valid),
    [items, validationMap],
  );
  const collectionNameById = useMemo(
    () => new Map(collections.map((c) => [c.id, c.title])),
    [collections],
  );

  function handleStageSearchResults(results: MetadataImportSearchResultDto[]) {
    setItems((prev) => {
      const existingKeys = new Set(prev.map((p) => p.key));
      const existingSlugs = new Set(prev.map((p) => p.slug.toLowerCase()));
      const additions: PrepItem[] = [];
      for (const r of results) {
        const k = `${r.source}:${r.externalId}`;
        if (existingKeys.has(k)) continue;
        additions.push(fromSearchResult(r, existingSlugs));
        existingKeys.add(k);
      }
      return [...prev, ...additions];
    });
  }

  function handleQuickAddTitles(titles: string[], type: TitleType) {
    setItems((prev) => {
      const existingSlugs = new Set(prev.map((p) => p.slug.toLowerCase()));
      const additions = titles.map((t) =>
        createManualPrepItem(t, type, existingSlugs),
      );
      return [...prev, ...additions];
    });
  }

  function updateItem(key: string, patch: Partial<PrepItem>) {
    setItems((prev) =>
      prev.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );
  }

  function removeSelected() {
    if (selectedKeys.size === 0) return;
    setItems((prev) => prev.filter((i) => !selectedKeys.has(i.key)));
    setSelectedKeys(new Set());
  }

  function fixDuplicateSlugs() {
    setItems((prev) => {
      const taken = new Set<string>();
      return prev.map((item) => {
        const nextSlug = deduplicateSlug(item.slug || item.title, taken);
        taken.add(nextSlug);
        return { ...item, slug: nextSlug };
      });
    });
  }

  function applyBulkCategory() {
    if (!bulkCategoryId || selectedKeys.size === 0) return;
    setItems((prev) =>
      prev.map((i) =>
        selectedKeys.has(i.key) ? { ...i, categoryId: bulkCategoryId } : i,
      ),
    );
  }

  function applyBulkTag() {
    if (!bulkTagId || selectedKeys.size === 0) return;
    setItems((prev) =>
      prev.map((i) =>
        selectedKeys.has(i.key) && !i.tagIds.includes(bulkTagId)
          ? { ...i, tagIds: [...i.tagIds, bulkTagId] }
          : i,
      ),
    );
  }

  function applyBulkCollection() {
    if (!bulkCollectionId || selectedKeys.size === 0) return;
    const colName = collectionNameById.get(bulkCollectionId);
    setItems((prev) =>
      prev.map((i) =>
        selectedKeys.has(i.key) && !i.collectionIds.includes(bulkCollectionId)
          ? {
              ...i,
              collectionIds: [...i.collectionIds, bulkCollectionId],
              ...(colName && !i.collectionName ? { collectionName: colName } : {}),
            }
          : i,
      ),
    );
  }

  function applyBulkGenre() {
    const g = bulkGenre.trim();
    if (!g || selectedKeys.size === 0) return;
    setItems((prev) =>
      prev.map((i) =>
        selectedKeys.has(i.key) && !i.genres.includes(g)
          ? { ...i, genres: [...i.genres, g] }
          : i,
      ),
    );
    setBulkGenre("");
  }

  function applyBulkMaturity() {
    if (!bulkMaturity || selectedKeys.size === 0) return;
    setItems((prev) =>
      prev.map((i) =>
        selectedKeys.has(i.key) ? { ...i, maturityRating: bulkMaturity } : i,
      ),
    );
  }

  async function handleCreateCollection() {
    const title = newCollectionTitle.trim();
    if (!title) return;
    setErrorMessage(null);
    try {
      const res = await createAdminApiClient().adminCreateCollection({
        title,
        slug: slugifyTitle(title),
        kind: "collection",
      });
      setCollections((prev) => [...prev, res.data]);
      setBulkCollectionId(res.data.id);
      if (selectedKeys.size > 0) {
        setItems((prev) =>
          prev.map((i) =>
            selectedKeys.has(i.key)
              ? {
                  ...i,
                  collectionIds: [...i.collectionIds, res.data.id],
                  collectionName: i.collectionName || res.data.title,
                }
              : i,
          ),
        );
      }
      setNewCollectionTitle("");
      setStatusMessage(`Collection "${res.data.title}" created.`);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to create collection.",
      );
    }
  }

  async function handleCreateTag() {
    const name = newTagName.trim();
    if (!name) return;
    setErrorMessage(null);
    try {
      const res = await createAdminApiClient().adminCreateTag({
        name,
        slug: slugifyTitle(name),
      });
      setTags((prev) => [...prev, res.data]);
      setBulkTagId(res.data.id);
      setNewTagName("");
      setStatusMessage(`Tag "${res.data.name}" created.`);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to create tag.",
      );
    }
  }

  async function handleCreateCategory() {
    const name = newCategoryName.trim();
    if (!name) return;
    setErrorMessage(null);
    try {
      const res = await createAdminApiClient().adminCreateCategory({
        name,
        slug: slugifyTitle(name),
      });
      setCategories((prev) => [...prev, res.data]);
      setBulkCategoryId(res.data.id);
      setNewCategoryName("");
      setStatusMessage(`Category "${res.data.name}" created.`);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to create category.",
      );
    }
  }

  async function handleDirectImport() {
    if (validItems.length === 0) {
      setErrorMessage("No valid items in the prep queue to import.");
      return;
    }
    setErrorMessage(null);
    setStatusMessage(null);
    setImporting(true);
    setProgress({
      active: true,
      label: `Importing ${validItems.length} prepared title(s)…`,
      detail: "Creating drafts with categories, tags, and collections…",
      total: validItems.length,
    });

    try {
      const rows = buildImportPayloadRows(validItems);
      const res = await createAdminApiClient().adminImportTitlesCsv({ rows });
      const created = res.data.filter((r) => r.status === "created");
      const failed = res.data.length - created.length;

      setProgress({
        active: false,
        label: `Direct import complete: ${created.length} of ${res.data.length} created`,
        total: res.data.length,
        completed: created.length,
        failed,
      });
      setStatusMessage(
        `Imported ${created.length} title(s) as drafts${
          failed > 0 ? `, ${failed} failed` : ""
        }.`,
      );

      const titleBySlug = new Map(
        validItems.map((item) => [item.slug.toLowerCase(), item.title]),
      );
      setImportedDrafts((prev) => [
        ...created.map((r) => ({
          id: r.titleId ?? "",
          title: titleBySlug.get(r.slug.toLowerCase()) ?? r.slug,
          slug: r.slug,
          source: "csv" as const,
        })),
        ...prev,
      ]);
    } catch (err) {
      setProgress({
        active: false,
        label: "Direct import failed",
        total: validItems.length,
        completed: 0,
        failed: validItems.length,
      });
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Direct import failed.",
      );
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="admin-stack-md" data-testid="import-prep-workbench">
      {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
      {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}

      <PrepGatherPanel
        stagedKeys={stagedKeys}
        onStageSearchResults={handleStageSearchResults}
        onQuickAddTitles={handleQuickAddTitles}
      />

      <Card>
        <div className="admin-stack-md">
          <div className="admin-row-actions">
            <strong>2. Prepare, Categorize, Tag &amp; Group into Collections</strong>
            <span className="admin-muted-small">
              {items.length} staged · {validItems.length} ready · {selectedKeys.size} selected
            </span>
            <Button
              type="button"
              variant="secondary"
              disabled={items.length === 0}
              onClick={fixDuplicateSlugs}
            >
              Auto-fix Slugs
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={items.length === 0}
              onClick={() => {
                setItems([]);
                setSelectedKeys(new Set());
              }}
            >
              Clear Queue
            </Button>
          </div>

          {/* Quick-create inline taxonomy / collections */}
          <div className="admin-row-actions">
            <Input
              label="New category"
              aria-label="New category name"
              placeholder="New category…"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
            />
            <Button
              type="button"
              variant="secondary"
              disabled={!newCategoryName.trim()}
              onClick={handleCreateCategory}
            >
              + Category
            </Button>
            <Input
              label="New tag"
              aria-label="New tag name"
              placeholder="New tag…"
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
            />
            <Button
              type="button"
              variant="secondary"
              disabled={!newTagName.trim()}
              onClick={handleCreateTag}
            >
              + Tag
            </Button>
            <Input
              label="New collection"
              aria-label="New collection title"
              placeholder="New collection…"
              value={newCollectionTitle}
              onChange={(e) => setNewCollectionTitle(e.target.value)}
            />
            <Button
              type="button"
              variant="secondary"
              disabled={!newCollectionTitle.trim()}
              onClick={handleCreateCollection}
            >
              + Collection
            </Button>
          </div>

          {/* Bulk actions toolbar */}
          <div className="admin-row-actions" data-testid="prep-bulk-toolbar">
            <select
              aria-label="Bulk category"
              className="admin-select"
              value={bulkCategoryId}
              onChange={(e) => setBulkCategoryId(e.target.value)}
            >
              <option value="">Bulk Category…</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <Button
              type="button"
              variant="secondary"
              disabled={!bulkCategoryId || selectedKeys.size === 0}
              onClick={applyBulkCategory}
            >
              Apply Category
            </Button>

            <select
              aria-label="Bulk tag"
              className="admin-select"
              value={bulkTagId}
              onChange={(e) => setBulkTagId(e.target.value)}
            >
              <option value="">Bulk Tag…</option>
              {tags.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <Button
              type="button"
              variant="secondary"
              disabled={!bulkTagId || selectedKeys.size === 0}
              onClick={applyBulkTag}
            >
              Add Tag
            </Button>

            <select
              aria-label="Bulk collection"
              className="admin-select"
              value={bulkCollectionId}
              onChange={(e) => setBulkCollectionId(e.target.value)}
            >
              <option value="">Bulk Collection…</option>
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
            <Button
              type="button"
              variant="secondary"
              disabled={!bulkCollectionId || selectedKeys.size === 0}
              onClick={applyBulkCollection}
            >
              Add to Collection
            </Button>

            <Input
              label="Bulk genre"
              aria-label="Bulk genre"
              placeholder="Genre (e.g. Sci-Fi)"
              list="prep-genres-datalist"
              value={bulkGenre}
              onChange={(e) => setBulkGenre(e.target.value)}
            />
            <datalist id="prep-genres-datalist">
              {genresList.map((g) => (
                <option key={g.id} value={g.name} />
              ))}
            </datalist>
            <Button
              type="button"
              variant="secondary"
              disabled={!bulkGenre.trim() || selectedKeys.size === 0}
              onClick={applyBulkGenre}
            >
              Add Genre
            </Button>

            <select
              aria-label="Bulk maturity rating"
              className="admin-select"
              value={bulkMaturity}
              onChange={(e) => setBulkMaturity(e.target.value)}
            >
              <option value="">Maturity…</option>
              {PREP_MATURITY_RATINGS.map((m) => (
                <option key={m} value={m}>
                  {m.toUpperCase()}
                </option>
              ))}
            </select>
            <Button
              type="button"
              variant="secondary"
              disabled={!bulkMaturity || selectedKeys.size === 0}
              onClick={applyBulkMaturity}
            >
              Set Maturity
            </Button>

            <Button
              type="button"
              variant="secondary"
              disabled={selectedKeys.size === 0}
              onClick={removeSelected}
            >
              Remove Selected
            </Button>
          </div>

          {items.length === 0 ? (
            <p className="admin-muted-small" data-testid="prep-empty-state">
              Your prep queue is empty. Search TMDb/OMDb above or paste titles to start preparing a batch.
            </p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table" data-testid="prep-queue-table">
                <thead>
                  <tr>
                    <th style={{ width: 36 }}>
                      <input
                        type="checkbox"
                        aria-label="Select all staged items"
                        checked={items.length > 0 && selectedKeys.size === items.length}
                        onChange={(e) =>
                          setSelectedKeys(
                            e.target.checked
                              ? new Set(items.map((i) => i.key))
                              : new Set(),
                          )
                        }
                      />
                    </th>
                    <th>Title &amp; Slug</th>
                    <th>Type &amp; Maturity</th>
                    <th>Category &amp; Genres</th>
                    <th>Tags &amp; Collections</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const v = validationMap.get(item.key);
                    return (
                      <tr key={item.key}>
                        <td>
                          <input
                            type="checkbox"
                            aria-label={`Select staged ${item.title}`}
                            checked={selectedKeys.has(item.key)}
                            onChange={(e) =>
                              setSelectedKeys((prev) => {
                                const next = new Set(prev);
                                if (e.target.checked) next.add(item.key);
                                else next.delete(item.key);
                                return next;
                              })
                            }
                          />
                        </td>
                        <td>
                          <div className="admin-stack-xs">
                            <Input
                              label="Title"
                              aria-label={`Title for ${item.key}`}
                              value={item.title}
                              onChange={(e) =>
                                updateItem(item.key, { title: e.target.value })
                              }
                            />
                            <Input
                              label="Slug"
                              aria-label={`Slug for ${item.key}`}
                              value={item.slug}
                              onChange={(e) =>
                                updateItem(item.key, { slug: e.target.value })
                              }
                            />
                          </div>
                        </td>
                        <td>
                          <div className="admin-stack-xs">
                            <select
                              aria-label={`Type for ${item.key}`}
                              className="admin-select"
                              value={item.type}
                              onChange={(e) =>
                                updateItem(item.key, {
                                  type: e.target.value as TitleType,
                                })
                              }
                            >
                              {TITLE_TYPES.map((t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                            <select
                              aria-label={`Maturity for ${item.key}`}
                              className="admin-select"
                              value={item.maturityRating}
                              onChange={(e) =>
                                updateItem(item.key, {
                                  maturityRating: e.target.value,
                                })
                              }
                            >
                              {PREP_MATURITY_RATINGS.map((m) => (
                                <option key={m} value={m}>
                                  {m.toUpperCase()}
                                </option>
                              ))}
                            </select>
                          </div>
                        </td>
                        <td>
                          <div className="admin-stack-xs">
                            <select
                              aria-label={`Category for ${item.key}`}
                              className="admin-select"
                              value={item.categoryId ?? ""}
                              onChange={(e) =>
                                updateItem(item.key, {
                                  categoryId: e.target.value || null,
                                })
                              }
                            >
                              <option value="">No category</option>
                              {categories.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                            <Input
                              label="Genres"
                              aria-label={`Genres for ${item.key}`}
                              placeholder="Genres (comma separated)"
                              value={item.genres.join(", ")}
                              onChange={(e) =>
                                updateItem(item.key, {
                                  genres: e.target.value
                                    .split(/[,;]/)
                                    .map((g) => g.trim())
                                    .filter(Boolean),
                                })
                              }
                            />
                          </div>
                        </td>
                        <td>
                          <div className="admin-stack-xs">
                            <div className="admin-row-actions">
                              {item.tagIds.map((tid) => {
                                const t = tags.find((x) => x.id === tid);
                                return (
                                  <BadgeTag key={tid} tone="info">
                                    {t?.name ?? tid}
                                  </BadgeTag>
                                );
                              })}
                            </div>
                            <Input
                              label="Collection"
                              aria-label={`Collection name for ${item.key}`}
                              placeholder="Collection name…"
                              value={item.collectionName ?? ""}
                              onChange={(e) =>
                                updateItem(item.key, {
                                  collectionName: e.target.value,
                                })
                              }
                            />
                          </div>
                        </td>
                        <td>
                          {v?.valid ? (
                            <BadgeTag tone="success">Ready</BadgeTag>
                          ) : (
                            <div className="admin-stack-xs">
                              <BadgeTag tone="coral">Needs fix</BadgeTag>
                              <span className="admin-muted-small">
                                {v?.errors.join("; ")}
                              </span>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Card>

      <Card>
        <div className="admin-stack-sm">
          <strong>3. Export or Direct Import</strong>
          <div className="admin-row-actions" data-testid="prep-output-actions">
            <Button
              type="button"
              disabled={importing || validItems.length === 0}
              onClick={handleDirectImport}
            >
              {importing
                ? "Importing…"
                : `Direct Import (${validItems.length} Ready)`}
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={items.length === 0}
              onClick={() =>
                downloadFile(
                  "tongdontv-prepared-media.csv",
                  toCsvString(items, collectionNameById),
                  "text/csv;charset=utf-8",
                )
              }
            >
              Export CSV ({items.length})
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={items.length === 0}
              onClick={() =>
                downloadFile(
                  "tongdontv-prepared-media.json",
                  toJsonString(items),
                  "application/json;charset=utf-8",
                )
              }
            >
              Export JSON ({items.length})
            </Button>
          </div>
          {progress ? <ImportProgressBanner progress={progress} /> : null}
          <ImportedItemsPanel
            items={importedDrafts}
            onClear={() => setImportedDrafts([])}
          />
        </div>
      </Card>
    </div>
  );
}
