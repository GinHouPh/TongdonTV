"use client";

import Link from "next/link";
import { useState, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  CastCrewMemberDto,
  CategoryDto,
  ContentCollectionDto,
  TagDto,
  TitleDetailDto,
} from "@tongdontv/react-shared-models";
import { Button, Input, Toast } from "@tongdontv/react-design-system";
import { createAdminApiClient } from "@/lib/api";
import { PREP_MATURITY_RATINGS } from "@/components/import/prep/prep-types";

type EditModalTab =
  | "details"
  | "details2"
  | "cast"
  | "artwork"
  | "urls"
  | "media";

interface EditMovieModalProps {
  title: TitleDetailDto;
  categories: readonly CategoryDto[];
  tags: readonly TagDto[];
  collections: readonly ContentCollectionDto[];
  onClose: () => void;
  onSaved: (updated: TitleDetailDto) => void;
}

export function EditMovieModal({
  title,
  categories,
  tags,
  collections,
  onClose,
  onSaved,
}: EditMovieModalProps): JSX.Element {
  const m = title.metadata;
  const [tab, setTab] = useState<EditModalTab>("details");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Tab 1: Details
  const [editTitle, setEditTitle] = useState(title.title);
  const [originalTitle, setOriginalTitle] = useState(m?.originalTitle ?? "");
  const [tagline, setTagline] = useState(m?.tagline ?? "");
  const [synopsis, setSynopsis] = useState(title.synopsis ?? "");
  const [year, setYear] = useState(m?.year ? String(m.year) : "");
  const [releaseDate, setReleaseDate] = useState(m?.releaseDate ?? "");
  const [production, setProduction] = useState(
    (m?.productionCompanies ?? []).join(", "),
  );
  const [country, setCountry] = useState(
    (m?.productionCountries ?? m?.originCountries ?? []).join(", "),
  );
  const [language, setLanguage] = useState(m?.originalLanguage ?? "");
  const [maturityRating, setMaturityRating] = useState(title.maturityRating);
  const [rating, setRating] = useState(
    typeof m?.rating === "number" ? String(m.rating) : "",
  );

  // Tab 2: Details 2
  const [slug, setSlug] = useState(title.slug);
  const [runtimeMinutes, setRuntimeMinutes] = useState(
    m?.runtimeMinutes ? String(m.runtimeMinutes) : "",
  );
  const [categoryId, setCategoryId] = useState(m?.categoryId ?? "");
  const [collectionIds, setCollectionIds] = useState<string[]>(
    m?.collectionIds ?? [],
  );
  const [collectionName, setCollectionName] = useState(m?.collectionName ?? "");
  const [genresText, setGenresText] = useState((title.genres ?? []).join(", "));
  const [tagIds, setTagIds] = useState<string[]>(m?.tagIds ?? []);
  const [tmdbId, setTmdbId] = useState(m?.tmdbId ?? "");
  const [imdbId, setImdbId] = useState(m?.imdbId ?? "");

  // Tab 3: Cast & Crew
  const [castCrew, setCastCrew] = useState<CastCrewMemberDto[]>(
    title.castCrew ?? [],
  );
  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberRole, setNewMemberRole] = useState("Actor");

  // Tab 4 & 5: Artwork & Trailer URLs
  const [posterUrl, setPosterUrl] = useState(m?.posterUrl ?? "");
  const [backdropUrl, setBackdropUrl] = useState(m?.backdropUrl ?? "");
  const [thumbnailUrl, setThumbnailUrl] = useState(m?.thumbnailUrl ?? "");
  const [trailerUrl, setTrailerUrl] = useState(m?.trailerUrl ?? "");

  function toggleTag(id: string) {
    setTagIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function toggleCollection(id: string) {
    setCollectionIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function addCastMember() {
    if (!newMemberName.trim()) return;
    setCastCrew((prev) => [
      ...prev,
      { name: newMemberName.trim(), role: newMemberRole.trim() || "Actor" },
    ]);
    setNewMemberName("");
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const parsedYear = year.trim() ? Number(year.trim()) : null;
      const parsedRuntime = runtimeMinutes.trim()
        ? Number(runtimeMinutes.trim())
        : null;
      const parsedRating = rating.trim() ? Number(rating.trim()) : null;

      const res = await createAdminApiClient().adminUpdateTitle(title.id, {
        slug: slug.trim(),
        type: title.type,
        title: editTitle.trim(),
        synopsis: synopsis.trim() || null,
        maturityRating,
        genres: genresText
          .split(/[,;]/)
          .map((g) => g.trim())
          .filter(Boolean),
        castCrew,
        metadata: {
          originalTitle: originalTitle.trim() || null,
          tagline: tagline.trim() || null,
          year: parsedYear && !Number.isNaN(parsedYear) ? parsedYear : null,
          releaseDate: releaseDate.trim() || null,
          runtimeMinutes:
            parsedRuntime && !Number.isNaN(parsedRuntime) ? parsedRuntime : null,
          rating: parsedRating && !Number.isNaN(parsedRating) ? parsedRating : null,
          originalLanguage: language.trim() || null,
          productionCompanies: production
            .split(/[,;]/)
            .map((p) => p.trim())
            .filter(Boolean),
          productionCountries: country
            .split(/[,;]/)
            .map((c) => c.trim())
            .filter(Boolean),
          categoryId: categoryId || null,
          tagIds,
          collectionIds,
          collectionName: collectionName.trim() || null,
          tmdbId: tmdbId.trim() || null,
          imdbId: imdbId.trim() || null,
          posterUrl: posterUrl.trim() || null,
          backdropUrl: backdropUrl.trim() || null,
          thumbnailUrl: thumbnailUrl.trim() || null,
          trailerUrl: trailerUrl.trim() || null,
        },
        version: title.version ?? 1,
      });
      onSaved(res.data);
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to save changes.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Edit movie: ${title.title}`}
      data-testid="edit-movie-modal"
      className="mm-modal-backdrop"
    >
      <div className="mm-modal-dialog">
          <div className="admin-stack-md">
            <div className="admin-row-actions">
              <strong>Edit Movie — {title.title}</strong>
              <Button type="button" variant="secondary" onClick={onClose}>
                Cancel
              </Button>
            </div>

            <nav aria-label="Edit movie tabs" className="admin-tabs" role="tablist">
              {(
                [
                  ["details", "Details"],
                  ["details2", "Details 2"],
                  ["cast", "Cast & crew"],
                  ["artwork", "Extra artwork"],
                  ["urls", "Artwork/Trailer URLs"],
                  ["media", "Media files"],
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

            {error ? <Toast tone="danger" message={error} /> : null}

            {tab === "details" ? (
              <div className="admin-stack-sm">
                <Input
                  label="Title"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                />
                <Input
                  label="Original title"
                  value={originalTitle}
                  onChange={(e) => setOriginalTitle(e.target.value)}
                />
                <Input
                  label="Tagline"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                />
                <label className="td-field">
                  <span className="td-label">Plot / Synopsis</span>
                  <textarea
                    className="admin-textarea"
                    rows={3}
                    value={synopsis}
                    onChange={(e) => setSynopsis(e.target.value)}
                  />
                </label>
                <div className="admin-row-actions">
                  <Input
                    label="Year"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                  />
                  <Input
                    label="Release date"
                    placeholder="YYYY-MM-DD"
                    value={releaseDate}
                    onChange={(e) => setReleaseDate(e.target.value)}
                  />
                  <Input
                    label="Rating (0-10)"
                    value={rating}
                    onChange={(e) => setRating(e.target.value)}
                  />
                  <label className="td-field">
                    <span className="td-label">Certification</span>
                    <select
                      className="admin-select"
                      value={maturityRating}
                      onChange={(e) => setMaturityRating(e.target.value)}
                    >
                      {PREP_MATURITY_RATINGS.map((r) => (
                        <option key={r} value={r}>
                          {r.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="admin-row-actions">
                  <Input
                    label="Production"
                    value={production}
                    onChange={(e) => setProduction(e.target.value)}
                  />
                  <Input
                    label="Country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                  />
                  <Input
                    label="Spoken language"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                  />
                </div>
              </div>
            ) : null}

            {tab === "details2" ? (
              <div className="admin-stack-sm">
                <div className="admin-row-actions">
                  <Input
                    label="Slug"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                  />
                  <Input
                    label="Runtime (min)"
                    value={runtimeMinutes}
                    onChange={(e) => setRuntimeMinutes(e.target.value)}
                  />
                  <Input
                    label="TMDb ID"
                    value={tmdbId}
                    onChange={(e) => setTmdbId(e.target.value)}
                  />
                  <Input
                    label="IMDb ID"
                    value={imdbId}
                    onChange={(e) => setImdbId(e.target.value)}
                  />
                </div>
                <div className="admin-row-actions">
                  <label className="td-field">
                    <span className="td-label">Category</span>
                    <select
                      className="admin-select"
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                    >
                      <option value="">None</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Input
                    label="Movie set name"
                    value={collectionName}
                    onChange={(e) => setCollectionName(e.target.value)}
                  />
                </div>
                <Input
                  label="Genres (comma separated)"
                  value={genresText}
                  onChange={(e) => setGenresText(e.target.value)}
                />
                <div>
                  <strong className="admin-muted-small">Tags</strong>
                  <div className="admin-row-actions">
                    {tags.map((t) => (
                      <label key={t.id} className="admin-muted-small">
                        <input
                          type="checkbox"
                          checked={tagIds.includes(t.id)}
                          onChange={() => toggleTag(t.id)}
                        />{" "}
                        {t.name}
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <strong className="admin-muted-small">Collections</strong>
                  <div className="admin-row-actions">
                    {collections.map((c) => (
                      <label key={c.id} className="admin-muted-small">
                        <input
                          type="checkbox"
                          checked={collectionIds.includes(c.id)}
                          onChange={() => toggleCollection(c.id)}
                        />{" "}
                        {c.title}
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

            {tab === "cast" ? (
              <div className="admin-stack-sm">
                <div className="admin-row-actions">
                  <Input
                    label="Member name"
                    value={newMemberName}
                    onChange={(e) => setNewMemberName(e.target.value)}
                  />
                  <Input
                    label="Role"
                    value={newMemberRole}
                    onChange={(e) => setNewMemberRole(e.target.value)}
                  />
                  <Button type="button" variant="secondary" onClick={addCastMember}>
                    + Add
                  </Button>
                </div>
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Role</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {castCrew.map((c, idx) => (
                        <tr key={`${c.name}-${idx}`}>
                          <td>{c.name}</td>
                          <td>{c.role}</td>
                          <td>
                            <Button
                              type="button"
                              variant="secondary"
                              onClick={() =>
                                setCastCrew((prev) =>
                                  prev.filter((_, i) => i !== idx),
                                )
                              }
                            >
                              Remove
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}

            {tab === "artwork" ? (
              <div className="admin-row-actions">
                {posterUrl ? (
                  <div>
                    <div className="admin-muted-small">Poster</div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={posterUrl} alt="Poster" style={{ maxHeight: 160, borderRadius: 8 }} />
                  </div>
                ) : null}
                {backdropUrl ? (
                  <div>
                    <div className="admin-muted-small">Fanart</div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={backdropUrl} alt="Fanart" style={{ maxHeight: 160, borderRadius: 8 }} />
                  </div>
                ) : null}
                {thumbnailUrl ? (
                  <div>
                    <div className="admin-muted-small">Thumbnail</div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={thumbnailUrl} alt="Thumbnail" style={{ maxHeight: 160, borderRadius: 8 }} />
                  </div>
                ) : null}
              </div>
            ) : null}

            {tab === "urls" ? (
              <div className="admin-stack-sm">
                <Input
                  label="Poster URL"
                  value={posterUrl}
                  onChange={(e) => setPosterUrl(e.target.value)}
                />
                <Input
                  label="Fanart / Backdrop URL"
                  value={backdropUrl}
                  onChange={(e) => setBackdropUrl(e.target.value)}
                />
                <Input
                  label="Thumbnail URL"
                  value={thumbnailUrl}
                  onChange={(e) => setThumbnailUrl(e.target.value)}
                />
                <Input
                  label="Trailer URL"
                  value={trailerUrl}
                  onChange={(e) => setTrailerUrl(e.target.value)}
                />
              </div>
            ) : null}

            {tab === "media" ? (
              <div className="admin-stack-sm">
                <p className="admin-muted-small">
                  Video sources: {m?.videoSources?.length ?? 0} · Audio tracks:{" "}
                  {m?.audioSources?.length ?? 0} · Subtitles:{" "}
                  {m?.subtitleSources?.length ?? 0}
                </p>
                <Link href={`/content/${title.id}?section=assets`}>
                  Open Presigned Upload &amp; Stream Manager →
                </Link>
              </div>
            ) : null}

            <div className="admin-row-actions" style={{ justifyContent: "flex-end" }}>
              <Button type="button" variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button type="button" disabled={saving} onClick={handleSave}>
                {saving ? "Saving…" : "OK (Save Changes)"}
              </Button>
            </div>
          </div>
      </div>
    </div>
  );
}
