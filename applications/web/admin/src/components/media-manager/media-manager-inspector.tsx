"use client";

import Link from "next/link";
import { useState, type JSX } from "react";
import type {
  CategoryDto,
  ContentCollectionDto,
  TagDto,
  TitleDetailDto,
} from "@tongdontv/react-shared-models";
import { BadgeTag, Button } from "@tongdontv/react-design-system";
import { computeCompleteness, extractMediaBadges } from "./media-manager-types";

type InspectorTab = "details" | "cast" | "media" | "artwork" | "trailer";

interface MediaManagerInspectorProps {
  title: TitleDetailDto | null;
  categories: readonly CategoryDto[];
  tags: readonly TagDto[];
  collections: readonly ContentCollectionDto[];
  onOpenImageChooser?: (kind: "poster" | "fanart") => void;
  onClose?: () => void;
}

export function MediaManagerInspector({
  title,
  categories,
  tags,
  collections,
  onOpenImageChooser,
  onClose,
}: MediaManagerInspectorProps): JSX.Element {
  const [tab, setTab] = useState<InspectorTab>("details");
  const [lightboxUrl, setLightboxUrl] = useState<{
    url: string;
    label: string;
  } | null>(null);

  if (!title) {
    return (
      <aside className="mm-inspector-pane">
        <p className="admin-muted-small" data-testid="mm-inspector-empty">
          Select a movie or TV show on the left to inspect its metadata, cast, media
          files, artwork, and trailers.
        </p>
      </aside>
    );
  }

  const m = title.metadata;
  const completeness = computeCompleteness(title);
  const badges = extractMediaBadges(title);
  const categoryName = categories.find((c) => c.id === m?.categoryId)?.name;

  const actors = (title.castCrew ?? []).filter(
    (c) => !/director|writer|producer/i.test(c.role),
  );
  const directors = (title.castCrew ?? []).filter((c) =>
    /director/i.test(c.role),
  );
  const writers = (title.castCrew ?? []).filter((c) => /writer/i.test(c.role));
  const producers = (title.castCrew ?? []).filter((c) =>
    /producer/i.test(c.role),
  );

  const artworkSlots = [
    { label: "Poster", url: m?.posterUrl },
    { label: "Fanart", url: m?.backdropUrl },
    { label: "Thumbnail", url: m?.thumbnailUrl },
  ];

  return (
    <aside className="mm-inspector-pane" data-testid="mm-inspector">
      <div className="mm-inspector-header">
        <div>
          <h2 className="mm-inspector-title">{title.title}</h2>
          <div className="admin-muted-small">
            {m?.originalTitle && m.originalTitle !== title.title
              ? `${m.originalTitle} · `
              : ""}
            <code>{title.slug}</code> · Completeness {completeness.score}/5
          </div>
        </div>
        <div className="mm-command-actions">
          <Link href={`/content/${title.id}`} className="td-btn td-btn--primary">
            Edit Media
          </Link>
          {onClose ? (
            <Button type="button" variant="secondary" onClick={onClose}>
              Collapse
            </Button>
          ) : null}
        </div>
      </div>

        {/* tinyMediaManager v5 5-tab Inspector */}
        <nav aria-label="Inspector tabs" className="admin-tabs" role="tablist">
          {(
            [
              ["details", "Details"],
              ["cast", "Cast"],
              ["media", "Media files"],
              ["artwork", "Artwork"],
              ["trailer", "Trailer"],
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
          <div className="admin-stack-md" data-testid="mm-inspector-details">
            <div className="mm-details-hero">
              <div className="admin-stack-xs">
                {m?.posterUrl ? (
                  <button
                    type="button"
                    aria-label="Zoom Poster"
                    className="mm-poster-btn"
                    onClick={() =>
                      setLightboxUrl({ url: m.posterUrl!, label: `${title.title} — Poster` })
                    }
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={m.posterUrl}
                      alt={`${title.title} poster`}
                      style={{ width: "100%", display: "block" }}
                    />
                  </button>
                ) : (
                  <div className="admin-muted-small">No poster</div>
                )}
                {m?.backdropUrl ? (
                  <button
                    type="button"
                    aria-label="Zoom Fanart"
                    className="mm-poster-btn"
                    onClick={() =>
                      setLightboxUrl({ url: m.backdropUrl!, label: `${title.title} — Fanart` })
                    }
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={m.backdropUrl}
                      alt={`${title.title} fanart`}
                      style={{ width: "100%", display: "block" }}
                    />
                  </button>
                ) : null}
              </div>

              <div className="admin-stack-sm">
                <div className="admin-row-actions">
                  {m?.year ? <BadgeTag tone="neutral">{m.year}</BadgeTag> : null}
                  <BadgeTag tone="info">
                    {(title.maturityRating ?? "NR").toUpperCase()}
                  </BadgeTag>
                  {badges.runtimeLabel ? (
                    <BadgeTag tone="neutral">{badges.runtimeLabel}</BadgeTag>
                  ) : null}
                  {badges.ratingLabel ? (
                    <BadgeTag tone="success">
                      TMDb {badges.ratingLabel}
                      {m?.voteCount ? ` (${m.voteCount})` : ""}
                    </BadgeTag>
                  ) : null}
                  {badges.resolution ? (
                    <BadgeTag tone="info">{badges.resolution}</BadgeTag>
                  ) : null}
                  {badges.audio ? (
                    <BadgeTag tone="neutral">{badges.audio}</BadgeTag>
                  ) : null}
                </div>

                <div className="mm-meta-grid">
                  <div className="mm-meta-item">
                    <span className="mm-meta-label">Release</span>
                    <span>{m?.releaseDate ?? "—"}</span>
                  </div>
                  <div className="mm-meta-item">
                    <span className="mm-meta-label">Language</span>
                    <span>{m?.originalLanguage?.toUpperCase() ?? "—"}</span>
                  </div>
                  <div className="mm-meta-item">
                    <span className="mm-meta-label">Genres</span>
                    <span>{(title.genres ?? []).join(", ") || "—"}</span>
                  </div>
                  <div className="mm-meta-item">
                    <span className="mm-meta-label">IDs</span>
                    <span>
                      TMDb {m?.tmdbId ?? "—"} · IMDb {m?.imdbId ?? "—"}
                    </span>
                  </div>
                  <div className="mm-meta-item">
                    <span className="mm-meta-label">Production</span>
                    <span>{(m?.productionCompanies ?? []).join(", ") || "—"}</span>
                  </div>
                  <div className="mm-meta-item">
                    <span className="mm-meta-label">Country</span>
                    <span>
                      {(m?.productionCountries ?? m?.originCountries ?? []).join(", ") || "—"}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {m?.tagline ? (
              <div className="admin-muted-small">
                <em>&ldquo;{m.tagline}&rdquo;</em>
              </div>
            ) : null}

            <div className="mm-plot-box">
              {title.synopsis?.trim() || "No synopsis set."}
            </div>

            <div className="admin-stack-xs">
              <div className="admin-muted-small">
                <strong>Category:</strong> {categoryName ?? "—"} ·{" "}
                <strong>Movie set:</strong>{" "}
                {m?.collectionName ||
                  (m?.collectionIds ?? [])
                    .map((id) => collections.find((c) => c.id === id)?.title ?? id)
                    .join(", ") ||
                  "—"}
              </div>
              <div className="admin-row-actions">
                <strong className="admin-muted-small">Tags:</strong>
                {(m?.tagIds ?? []).length === 0 ? (
                  <span className="admin-muted-small">None</span>
                ) : (
                  (m?.tagIds ?? []).map((tid) => {
                    const t = tags.find((x) => x.id === tid);
                    return (
                      <BadgeTag key={tid} tone="info">
                        {t?.name ?? tid}
                      </BadgeTag>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        ) : null}

        {tab === "cast" ? (
          <div className="admin-stack-sm" data-testid="mm-inspector-cast">
            <div className="admin-muted-small">
              <strong>Directors:</strong>{" "}
              {directors.map((d) => d.name).join(", ") || "—"}
            </div>
            <div className="admin-muted-small">
              <strong>Writers:</strong>{" "}
              {writers.map((w) => w.name).join(", ") || "—"}
            </div>
            <div className="admin-muted-small">
              <strong>Producers:</strong>{" "}
              {producers.map((p) => p.name).join(", ") || "—"}
            </div>
            {actors.length === 0 ? (
              <p className="admin-muted-small">No cast members recorded.</p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Actor</th>
                      <th>Role</th>
                    </tr>
                  </thead>
                  <tbody>
                    {actors.map((a, idx) => (
                      <tr key={`${a.name}-${idx}`}>
                        <td>{a.name}</td>
                        <td>{a.role}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}

        {tab === "media" ? (
          <div className="admin-stack-sm" data-testid="mm-inspector-media">
            <div>
              <strong>Video Sources ({m?.videoSources?.length ?? 0})</strong>
              {(m?.videoSources ?? []).length === 0 ? (
                <p className="admin-muted-small">No video sources attached.</p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Quality</th>
                        <th>Language</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(m?.videoSources ?? []).map((v) => (
                        <tr key={v.id}>
                          <td>{v.name}</td>
                          <td>{v.quality}</td>
                          <td>{v.language}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div>
              <strong>Audio ({m?.audioSources?.length ?? 0}) &amp; Subtitles ({m?.subtitleSources?.length ?? 0})</strong>
              <p className="admin-muted-small">
                {(m?.subtitleSources ?? []).map((s) => s.label).join(", ") ||
                  "No subtitle tracks."}
              </p>
            </div>
            <Link href={`/content/${title.id}?section=assets`}>
              Manage &amp; Upload Media Files →
            </Link>
          </div>
        ) : null}

        {tab === "artwork" ? (
          <div className="admin-stack-sm" data-testid="mm-inspector-artwork">
            {onOpenImageChooser ? (
              <div className="admin-row-actions">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => onOpenImageChooser("poster")}
                >
                  Choose Poster
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => onOpenImageChooser("fanart")}
                >
                  Choose Fanart
                </Button>
              </div>
            ) : null}
            <div className="mm-artwork-grid">
              {artworkSlots.map((slot) => (
                <div key={slot.label} className="admin-stack-xs">
                  <strong className="admin-muted-small">{slot.label}</strong>
                  {slot.url ? (
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxUrl({
                          url: slot.url!,
                          label: `${title.title} — ${slot.label}`,
                        })
                      }
                      style={{
                        padding: 0,
                        border: "none",
                        background: "transparent",
                        cursor: "zoom-in",
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={slot.url}
                        alt={`${title.title} ${slot.label}`}
                        style={{ width: "100%", borderRadius: 8, display: "block" }}
                      />
                    </button>
                  ) : (
                    <span className="admin-muted-small">Missing</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {tab === "trailer" ? (
          <div className="admin-stack-sm" data-testid="mm-inspector-trailer">
            {m?.trailerUrl ? (
              <div className="admin-stack-xs">
                <strong>Primary Trailer</strong>
                <a href={m.trailerUrl} target="_blank" rel="noreferrer">
                  {m.trailerUrl}
                </a>
              </div>
            ) : (
              <p className="admin-muted-small">No trailer URL linked.</p>
            )}
          </div>
        ) : null}
      {/* Click-to-zoom Artwork Lightbox */}
      {lightboxUrl ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxUrl.label}
          data-testid="mm-artwork-lightbox"
          className="mm-modal-backdrop"
          onClick={() => setLightboxUrl(null)}
        >
          <div
            className="admin-stack-sm"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: "86vw", maxHeight: "86vh", textAlign: "center" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxUrl.url}
              alt={lightboxUrl.label}
              style={{ maxWidth: "100%", maxHeight: "75vh", borderRadius: 12 }}
            />
            <div className="admin-row-actions" style={{ justifyContent: "center" }}>
              <span className="admin-muted-small">{lightboxUrl.label}</span>
              <Button type="button" onClick={() => setLightboxUrl(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </aside>
  );
}
