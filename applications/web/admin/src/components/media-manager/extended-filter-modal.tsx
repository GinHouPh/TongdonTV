"use client";

import { useState, type JSX } from "react";
import type { CategoryDto, TagDto } from "@tongdontv/react-shared-models";
import { Button, Input } from "@tongdontv/react-design-system";
import { PREP_MATURITY_RATINGS } from "@/components/import/prep/prep-types";
import {
  COMPLETENESS_FILTER_OPTIONS,
  DEFAULT_EXTENDED_FILTER,
  type CompletenessFilter,
  type ExtendedMovieFilter,
  type FilterPreset,
} from "./media-manager-types";

type FilterTab = "details" | "metadata" | "artwork";

interface ExtendedFilterModalProps {
  filter: ExtendedMovieFilter;
  presets: readonly FilterPreset[];
  categories: readonly CategoryDto[];
  tags: readonly TagDto[];
  onApply: (next: ExtendedMovieFilter) => void;
  onSavePreset: (name: string, filter: ExtendedMovieFilter) => void;
  onDeletePreset: (id: string) => void;
  onClose: () => void;
}

export function ExtendedFilterModal({
  filter,
  presets,
  categories,
  tags,
  onApply,
  onSavePreset,
  onDeletePreset,
  onClose,
}: ExtendedFilterModalProps): JSX.Element {
  const [tab, setTab] = useState<FilterTab>("details");
  const [draft, setDraft] = useState<ExtendedMovieFilter>(filter);
  const [presetName, setPresetName] = useState("");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Extended filter options"
      data-testid="extended-filter-modal"
      className="mm-modal-backdrop"
    >
      <div className="mm-modal-dialog mm-modal-dialog--md">
          <div className="admin-stack-md">
            <div className="admin-row-actions">
              <strong>Extended Filter Options</strong>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setDraft(DEFAULT_EXTENDED_FILTER)}
              >
                Clear Filters
              </Button>
            </div>

            <nav aria-label="Extended filter tabs" className="admin-tabs" role="tablist">
              {(
                [
                  ["details", "Details"],
                  ["metadata", "Metadata"],
                  ["artwork", "Artwork & Media"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  className="admin-tab"
                  data-active={tab === id ? "true" : "false"}
                  onClick={() => setTab(id)}
                >
                  {label}
                </button>
              ))}
            </nav>

            {tab === "details" ? (
              <div className="admin-stack-sm">
                <label className="admin-muted-small">
                  <input
                    type="checkbox"
                    checked={draft.duplicatesOnly}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, duplicatesOnly: e.target.checked }))
                    }
                  />{" "}
                  Show duplicate titles only
                </label>
                <label className="td-field">
                  <span className="td-label">Movie Set / Collection</span>
                  <select
                    className="admin-select"
                    value={draft.inCollection}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        inCollection: e.target.value as "any" | "yes" | "no",
                      }))
                    }
                  >
                    <option value="any">Any</option>
                    <option value="yes">In a movie set</option>
                    <option value="no">Not in a movie set</option>
                  </select>
                </label>
              </div>
            ) : null}

            {tab === "metadata" ? (
              <div className="admin-stack-sm">
                <div className="admin-row-actions">
                  <label className="td-field">
                    <span className="td-label">Year operator</span>
                    <select
                      className="admin-select"
                      value={draft.yearOp}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          yearOp: e.target.value as "eq" | "gte" | "lte",
                        }))
                      }
                    >
                      <option value="eq">=</option>
                      <option value="gte">&gt;=</option>
                      <option value="lte">&lt;=</option>
                    </select>
                  </label>
                  <Input
                    label="Year"
                    placeholder="e.g. 2010"
                    value={draft.year}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, year: e.target.value }))
                    }
                  />
                  <Input
                    label="Genre"
                    placeholder="e.g. Sci-Fi"
                    value={draft.genre}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, genre: e.target.value }))
                    }
                  />
                </div>

                <div className="admin-row-actions">
                  <label className="td-field">
                    <span className="td-label">Certification</span>
                    <select
                      className="admin-select"
                      value={draft.maturityRating}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, maturityRating: e.target.value }))
                      }
                    >
                      <option value="">Any</option>
                      {PREP_MATURITY_RATINGS.map((m) => (
                        <option key={m} value={m}>
                          {m.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="td-field">
                    <span className="td-label">Category</span>
                    <select
                      className="admin-select"
                      value={draft.categoryId}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, categoryId: e.target.value }))
                      }
                    >
                      <option value="">Any</option>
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
                      className="admin-select"
                      value={draft.tagId}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, tagId: e.target.value }))
                      }
                    >
                      <option value="">Any</option>
                      {tags.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="admin-row-actions">
                  <Input
                    label="Language (ISO)"
                    placeholder="e.g. en"
                    value={draft.language}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, language: e.target.value }))
                    }
                  />
                  <Input
                    label="TMDb ID"
                    value={draft.tmdbId}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, tmdbId: e.target.value }))
                    }
                  />
                  <Input
                    label="IMDb ID"
                    value={draft.imdbId}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, imdbId: e.target.value }))
                    }
                  />
                </div>
              </div>
            ) : null}

            {tab === "artwork" ? (
              <label className="td-field">
                <span className="td-label">Completeness</span>
                <select
                  className="admin-select"
                  value={draft.completeness}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      completeness: e.target.value as CompletenessFilter,
                    }))
                  }
                >
                  {COMPLETENESS_FILTER_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            {/* Filter Presets */}
            <div className="admin-stack-xs">
              <strong className="admin-muted-small">Saved Filter Presets</strong>
              <div className="admin-row-actions">
                <Input
                  label="Preset name"
                  placeholder="e.g. Missing Artwork 2024"
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                />
                <Button
                  type="button"
                  variant="secondary"
                  disabled={!presetName.trim()}
                  onClick={() => {
                    onSavePreset(presetName.trim(), draft);
                    setPresetName("");
                  }}
                >
                  Save Preset
                </Button>
              </div>
              {presets.length > 0 ? (
                <div className="admin-row-actions">
                  {presets.map((p) => (
                    <div key={p.id} className="admin-row-actions">
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => setDraft(p.filter)}
                      >
                        {p.name}
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        aria-label={`Delete preset ${p.name}`}
                        onClick={() => onDeletePreset(p.id)}
                      >
                        ×
                      </Button>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="admin-row-actions" style={{ justifyContent: "flex-end" }}>
              <Button type="button" variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button
                type="button"
                onClick={() => {
                  onApply(draft);
                  onClose();
                }}
              >
                Apply Filter
              </Button>
            </div>
          </div>
      </div>
    </div>
  );
}
