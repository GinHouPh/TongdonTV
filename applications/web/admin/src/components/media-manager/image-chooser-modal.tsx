"use client";

import { useEffect, useState, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  MetadataImportSearchResultDto,
  TitleDetailDto,
} from "@tongdontv/react-shared-models";
import { Button, Input, Toast } from "@tongdontv/react-design-system";
import { createAdminApiClient } from "@/lib/api";

export type ImageChooserKind = "poster" | "fanart";

interface ImageChooserModalProps {
  title: TitleDetailDto;
  kind: ImageChooserKind;
  onClose: () => void;
  onSaved: (updated: TitleDetailDto) => void;
}

export function ImageChooserModal({
  title,
  kind,
  onClose,
  onSaved,
}: ImageChooserModalProps): JSX.Element {
  const [candidates, setCandidates] = useState<MetadataImportSearchResultDto[]>([]);
  const [selectedUrl, setSelectedUrl] = useState(
    kind === "poster"
      ? title.metadata?.posterUrl ?? ""
      : title.metadata?.backdropUrl ?? "",
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    createAdminApiClient()
      .adminSearchMetadataImport({
        source: "tmdb",
        query: title.title,
        mediaType: title.type === "series" ? "series" : "movie",
      })
      .then((res) => {
        if (!active) return;
        setCandidates(res.data.filter((r) => Boolean(r.posterUrl)));
      })
      .catch(() => {
        if (active) setCandidates([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [title.title, title.type]);

  async function handleSave() {
    if (!selectedUrl.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await createAdminApiClient().adminUpdateTitle(title.id, {
        slug: title.slug,
        type: title.type,
        title: title.title,
        maturityRating: title.maturityRating,
        metadata:
          kind === "poster"
            ? { posterUrl: selectedUrl.trim() }
            : { backdropUrl: selectedUrl.trim() },
        version: title.version ?? 1,
      });
      onSaved(res.data);
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to save image.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={kind === "poster" ? "Choose poster" : "Choose fanart"}
      data-testid="image-chooser-modal"
      className="mm-modal-backdrop"
    >
      <div className="mm-modal-dialog mm-modal-dialog--md">
          <div className="admin-stack-md">
            <div className="admin-row-actions">
              <strong>
                {kind === "poster" ? "Choose Poster" : "Choose Fanart"} — {title.title}
              </strong>
              <Button type="button" variant="secondary" onClick={onClose}>
                Cancel
              </Button>
            </div>

            {error ? <Toast tone="danger" message={error} /> : null}

            {loading ? (
              <p className="admin-muted-small">Loading artwork candidates from TMDb…</p>
            ) : candidates.length === 0 ? (
              <p className="admin-muted-small">
                No provider candidates found. Paste an image URL below.
              </p>
            ) : (
              <div
                data-testid="image-chooser-grid"
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))",
                  gap: "0.75rem",
                }}
              >
                {candidates.map((c) => {
                  const isPicked = selectedUrl === c.posterUrl;
                  return (
                    <button
                      key={`${c.source}:${c.externalId}`}
                      type="button"
                      aria-label={`Pick artwork from ${c.title}`}
                      onClick={() => setSelectedUrl(c.posterUrl ?? "")}
                      style={{
                        padding: 4,
                        borderRadius: 10,
                        border: isPicked
                          ? "2px solid var(--theme-accent, #e11d48)"
                          : "1px solid rgba(255,255,255,0.12)",
                        background: "transparent",
                        cursor: "pointer",
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={c.posterUrl}
                        alt={c.title}
                        style={{ width: "100%", borderRadius: 6, display: "block" }}
                      />
                    </button>
                  );
                })}
              </div>
            )}

            <Input
              label="Insert image URL here"
              placeholder="https://..."
              value={selectedUrl}
              onChange={(e) => setSelectedUrl(e.target.value)}
            />

            <div className="admin-row-actions" style={{ justifyContent: "flex-end" }}>
              <Button type="button" variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button
                type="button"
                disabled={saving || !selectedUrl.trim()}
                onClick={handleSave}
              >
                {saving ? "Saving…" : "OK (Use Selected Image)"}
              </Button>
            </div>
          </div>
      </div>
    </div>
  );
}
