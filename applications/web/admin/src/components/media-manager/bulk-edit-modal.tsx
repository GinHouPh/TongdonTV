"use client";

import { useState, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  CategoryDto,
  ContentCollectionDto,
  TagDto,
  TitleSummaryDto,
} from "@tongdontv/react-shared-models";
import { Button, Input, Toast } from "@tongdontv/react-design-system";
import { createAdminApiClient } from "@/lib/api";
import { PREP_MATURITY_RATINGS } from "@/components/import/prep/prep-types";

interface BulkEditModalProps {
  selectedTitles: readonly TitleSummaryDto[];
  categories: readonly CategoryDto[];
  tags: readonly TagDto[];
  collections: readonly ContentCollectionDto[];
  onClose: () => void;
  onApplied: () => void;
}

export function BulkEditModal({
  selectedTitles,
  categories,
  tags,
  collections,
  onClose,
  onApplied,
}: BulkEditModalProps): JSX.Element {
  const [maturityRating, setMaturityRating] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [addTagId, setAddTagId] = useState("");
  const [addCollectionId, setAddCollectionId] = useState("");
  const [addGenresText, setAddGenresText] = useState("");
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleApply() {
    setApplying(true);
    setError(null);
    const api = createAdminApiClient();
    const extraGenres = addGenresText
      .split(/[,;]/)
      .map((g) => g.trim())
      .filter(Boolean);

    try {
      for (const item of selectedTitles) {
        const detailRes = await api.adminGetTitle(item.id);
        const detail = detailRes.data;
        const m = detail.metadata;
        const mergedGenres = Array.from(
          new Set([...(detail.genres ?? []), ...extraGenres]),
        );
        const mergedTags = addTagId
          ? Array.from(new Set([...(m?.tagIds ?? []), addTagId]))
          : m?.tagIds;
        const mergedCollections = addCollectionId
          ? Array.from(new Set([...(m?.collectionIds ?? []), addCollectionId]))
          : m?.collectionIds;

        await api.adminUpdateTitle(detail.id, {
          slug: detail.slug,
          type: detail.type,
          title: detail.title,
          synopsis: detail.synopsis ?? null,
          maturityRating: maturityRating || detail.maturityRating,
          genres: mergedGenres,
          metadata: {
            categoryId: categoryId || m?.categoryId || null,
            ...(mergedTags ? { tagIds: mergedTags } : {}),
            ...(mergedCollections ? { collectionIds: mergedCollections } : {}),
          },
          version: detail.version ?? 1,
        });
      }
      onApplied();
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Bulk edit failed.",
      );
    } finally {
      setApplying(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bulk edit movies"
      data-testid="bulk-edit-modal"
      className="mm-modal-backdrop"
    >
      <div className="mm-modal-dialog mm-modal-dialog--sm">
          <div className="admin-stack-md">
            <strong>Bulk Edit ({selectedTitles.length} selected)</strong>
            {error ? <Toast tone="danger" message={error} /> : null}

            <label className="td-field">
              <span className="td-label">Set Maturity Rating</span>
              <select
                aria-label="Bulk maturity rating"
                className="admin-select"
                value={maturityRating}
                onChange={(e) => setMaturityRating(e.target.value)}
              >
                <option value="">(Keep existing)</option>
                {PREP_MATURITY_RATINGS.map((m) => (
                  <option key={m} value={m}>
                    {m.toUpperCase()}
                  </option>
                ))}
              </select>
            </label>

            <label className="td-field">
              <span className="td-label">Set Category</span>
              <select
                aria-label="Bulk category"
                className="admin-select"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                <option value="">(Keep existing)</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="td-field">
              <span className="td-label">Add Tag</span>
              <select
                aria-label="Bulk tag"
                className="admin-select"
                value={addTagId}
                onChange={(e) => setAddTagId(e.target.value)}
              >
                <option value="">(None)</option>
                {tags.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="td-field">
              <span className="td-label">Add to Movie Set / Collection</span>
              <select
                aria-label="Bulk collection"
                className="admin-select"
                value={addCollectionId}
                onChange={(e) => setAddCollectionId(e.target.value)}
              >
                <option value="">(None)</option>
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </label>

            <Input
              label="Append Genres (comma separated)"
              placeholder="e.g. Action, Sci-Fi"
              value={addGenresText}
              onChange={(e) => setAddGenresText(e.target.value)}
            />

            <div className="admin-row-actions" style={{ justifyContent: "flex-end" }}>
              <Button type="button" variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button type="button" disabled={applying} onClick={handleApply}>
                {applying ? "Applying…" : "Apply to Selected"}
              </Button>
            </div>
          </div>
      </div>
    </div>
  );
}
