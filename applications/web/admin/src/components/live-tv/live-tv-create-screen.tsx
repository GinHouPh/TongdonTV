"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  CategoryDto,
  ContentCollectionDto,
  GenreDto,
  TagDto,
} from "@tongdontv/react-shared-models";
import {
  BadgeTag,
  Button,
  Card,
  FooterMetaStrip,
  Input,
  Skeleton,
  Toast,
} from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";

const MAX_TITLE_LENGTH = 255;
const MAX_SLUG_LENGTH = 160;
const MAX_CHANNEL_NUMBER_LENGTH = 32;
const MAX_MATURITY_LENGTH = 16;
const MAX_STREAM_URL_LENGTH = 2048;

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

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG_LENGTH);
}

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

interface CreatedChannel {
  id: string;
  title: string;
  slug: string;
}

/**
 * CR-042: dedicated "Create Channel & Stream" module for Live TV. Creates a
 * `live_tv` channel draft over the existing admin create-title endpoint,
 * including channel/stream fields and assign-only Category, Collections,
 * ordered Genres (first genre becomes the public guide category, falling back
 * to "Live") and Tags. Collections/Genres/Tags are kept for Live TV as part
 * of the shared CR-036/CR-037 taxonomy.
 */
export function LiveTvCreateScreen(): JSX.Element {
  const [titleText, setTitleText] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [channelNumber, setChannelNumber] = useState("");
  const [streamUrl, setStreamUrl] = useState("");
  const [synopsis, setSynopsis] = useState("");
  const [maturityRating, setMaturityRating] = useState("pg13");

  const [categoryId, setCategoryId] = useState("");
  const [selectedCollectionIds, setSelectedCollectionIds] = useState<string[]>([]);
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);

  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [collections, setCollections] = useState<ContentCollectionDto[]>([]);
  const [genres, setGenres] = useState<GenreDto[]>([]);
  const [tags, setTags] = useState<TagDto[]>([]);
  const [taxonomyLoading, setTaxonomyLoading] = useState(true);
  const [taxonomyError, setTaxonomyError] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedChannel | null>(null);

  async function loadTaxonomy() {
    setTaxonomyLoading(true);
    setTaxonomyError(null);
    try {
      const client = createAdminApiClient();
      const [categoriesRes, collectionsRes, genresRes, tagsRes] = await Promise.all([
        client.adminListCategories(),
        client.adminListCollections(),
        client.adminListGenres(),
        client.adminListTags(),
      ]);
      setCategories(categoriesRes.data);
      setCollections(collectionsRes.data);
      setGenres(genresRes.data);
      setTags(tagsRes.data);
    } catch (err) {
      setTaxonomyError(describeApiError(err, "Unable to load Live TV taxonomy."));
    } finally {
      setTaxonomyLoading(false);
    }
  }

  useEffect(() => {
    void loadTaxonomy();
  }, []);

  function handleTitleChange(value: string) {
    setTitleText(value);
    if (!slugTouched) setSlug(slugify(value));
  }

  function handleSlugChange(value: string) {
    setSlugTouched(true);
    setSlug(value);
  }

  function toggleId(list: string[], id: string, setter: (next: string[]) => void) {
    setter(list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
  }

  function toggleGenre(name: string) {
    setSelectedGenres((current) =>
      current.includes(name) ? current.filter((item) => item !== name) : [...current, name],
    );
  }

  function resetForm() {
    setTitleText("");
    setSlug("");
    setSlugTouched(false);
    setChannelNumber("");
    setStreamUrl("");
    setSynopsis("");
    setMaturityRating("pg13");
    setCategoryId("");
    setSelectedCollectionIds([]);
    setSelectedGenres([]);
    setSelectedTagIds([]);
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatusMessage(null);
    setErrorMessage(null);
    setCreated(null);

    const trimmedTitle = titleText.trim();
    const trimmedSlug = slug.trim();
    const trimmedStreamUrl = streamUrl.trim();
    const trimmedMaturity = maturityRating.trim() || "pg13";

    if (!trimmedTitle || !trimmedSlug) {
      setErrorMessage("Channel name and URL slug are required.");
      return;
    }
    if (trimmedTitle.length > MAX_TITLE_LENGTH) {
      setErrorMessage(`Channel name must be ${MAX_TITLE_LENGTH} characters or fewer.`);
      return;
    }
    if (trimmedSlug.length > MAX_SLUG_LENGTH) {
      setErrorMessage(`URL slug must be ${MAX_SLUG_LENGTH} characters or fewer.`);
      return;
    }
    if (channelNumber.trim().length > MAX_CHANNEL_NUMBER_LENGTH) {
      setErrorMessage(
        `Channel number must be ${MAX_CHANNEL_NUMBER_LENGTH} characters or fewer.`,
      );
      return;
    }
    if (trimmedMaturity.length > MAX_MATURITY_LENGTH) {
      setErrorMessage(`Maturity rating must be ${MAX_MATURITY_LENGTH} characters or fewer.`);
      return;
    }
    if (trimmedStreamUrl && !isHttpUrl(trimmedStreamUrl)) {
      setErrorMessage("Stream URL must be a valid http(s) URL.");
      return;
    }
    if (trimmedStreamUrl.length > MAX_STREAM_URL_LENGTH) {
      setErrorMessage(`Stream URL must be ${MAX_STREAM_URL_LENGTH} characters or fewer.`);
      return;
    }

    setBusy(true);
    try {
      const res = await createAdminApiClient().adminCreateTitle({
        slug: trimmedSlug,
        type: "live_tv",
        title: trimmedTitle,
        ...(synopsis.trim() ? { synopsis: synopsis.trim() } : {}),
        maturityRating: trimmedMaturity,
        ...(channelNumber.trim() ? { channelNumber: channelNumber.trim() } : {}),
        ...(trimmedStreamUrl ? { streamUrl: trimmedStreamUrl } : {}),
        genres: selectedGenres,
        metadata: {
          categoryId: categoryId || null,
          collectionIds: selectedCollectionIds,
          tagIds: selectedTagIds,
        },
      });
      setCreated({ id: res.data.id, title: res.data.title, slug: res.data.slug });
      setStatusMessage(`Created Live TV channel ${res.data.title}`);
      resetForm();
    } catch (err) {
      setErrorMessage(describeApiError(err, "Create channel failed."));
    } finally {
      setBusy(false);
    }
  }

  const guideCategory = selectedGenres[0] ?? "Live";

  return (
    <AdminShell
      title="Create Channel & Stream"
      requiredRoles={["content_editor", "reviewer_publisher", "super_admin"]}
    >
      <div className="admin-stack-lg" data-testid="live-tv-create-page">
        <div className="admin-toolbar-group">
          <Link href="/content/live" className="admin-header-chip-btn">
            &laquo; Live TV Library
          </Link>
          <Link href="/content/live/schedule" className="admin-header-chip-btn">
            Schedule &amp; EPG
          </Link>
        </div>

        <p className="admin-muted-small" style={{ margin: 0 }}>
          Create a Live TV channel draft with its stream source and catalog taxonomy. The first
          selected genre becomes the channel&apos;s public guide category; Collections, Genres
          and Tags are shared across all libraries.
        </p>

        {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
        {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}
        {created ? (
          <div className="admin-stack-sm" data-testid="live-tv-created-channel">
            <p style={{ margin: 0 }}>
              Channel created: <strong>{created.title}</strong>{" "}
              <span className="admin-muted-small">/{created.slug}</span>
            </p>
            <div className="admin-toolbar-group">
              <Link href={`/content/${created.id}`} className="admin-header-chip-btn">
                Edit channel
              </Link>
              <Link
                href={`/content/live/schedule?channel=${created.id}`}
                className="admin-header-chip-btn"
              >
                Open schedule
              </Link>
              <Link href="/content/live" className="admin-header-chip-btn">
                Back to Live TV
              </Link>
            </div>
          </div>
        ) : null}

        <form onSubmit={(e) => void handleCreate(e)} className="admin-stack-lg" noValidate>
          <Card title="Channel & Stream">
            <div className="admin-form-grid-2">
              <Input
                label="Channel name"
                name="channel-title"
                value={titleText}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Tongdon News"
                maxLength={MAX_TITLE_LENGTH}
              />
              <Input
                label="URL slug"
                name="channel-slug"
                value={slug}
                onChange={(e) => handleSlugChange(e.target.value)}
                placeholder="tongdon-news"
                maxLength={MAX_SLUG_LENGTH}
              />
              <Input
                label="Channel number"
                name="channel-number"
                value={channelNumber}
                onChange={(e) => setChannelNumber(e.target.value)}
                placeholder="e.g. 101"
                maxLength={MAX_CHANNEL_NUMBER_LENGTH}
              />
              <Input
                label="Stream URL"
                name="stream-url"
                type="url"
                value={streamUrl}
                onChange={(e) => setStreamUrl(e.target.value)}
                placeholder="https://…/playlist.m3u8"
              />
              <label htmlFor="live-tv-maturity-rating" className="td-field">
                <span className="td-label">Maturity rating</span>
                <input
                  id="live-tv-maturity-rating"
                  name="maturityRating"
                  className="td-input"
                  value={maturityRating}
                  onChange={(e) => setMaturityRating(e.target.value)}
                  maxLength={MAX_MATURITY_LENGTH}
                  placeholder="pg13"
                />
              </label>
              <label htmlFor="live-tv-synopsis" className="td-field admin-col-span-2">
                <span className="td-label">Synopsis</span>
                <textarea
                  id="live-tv-synopsis"
                  name="synopsis"
                  className="td-input"
                  rows={3}
                  value={synopsis}
                  onChange={(e) => setSynopsis(e.target.value)}
                  placeholder="What viewers can expect from this channel"
                />
              </label>
            </div>
          </Card>

          <Card title="Taxonomy">
            <div className="admin-stack-md">
              <FooterMetaStrip
                items={[
                  "Assign existing Categories, Collections, Genres and Tags",
                  "Manage entries from the Live TV taxonomy pages",
                ]}
              />

              {taxonomyLoading ? (
                <Skeleton height={96} label="Loading Live TV taxonomy" />
              ) : taxonomyError ? (
                <div className="admin-stack-sm">
                  <Toast tone="danger" message={taxonomyError} />
                  <div>
                    <Button variant="secondary" onClick={() => void loadTaxonomy()}>
                      Retry taxonomy
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="admin-stack-md">
                  <div className="admin-stack-sm">
                    <label htmlFor="live-tv-category" className="td-field">
                      <span className="td-label">Category</span>
                      <select
                        id="live-tv-category"
                        className="td-input"
                        value={categoryId}
                        onChange={(e) => setCategoryId(e.target.value)}
                      >
                        <option value="">None</option>
                        {categories.map((category) => (
                          <option key={category.id} value={category.id}>
                            {category.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    {categories.length === 0 ? (
                      <span className="admin-muted-small">
                        No categories yet.{" "}
                        <Link href="/content/categories">Manage categories</Link>
                      </span>
                    ) : null}
                  </div>

                  <div className="admin-stack-sm">
                    <div className="admin-section-header">
                      <strong>Collections</strong>
                      <Link href="/content/collections?from=live" className="admin-muted-small">
                        Manage Live TV collections
                      </Link>
                    </div>
                    {collections.length === 0 ? (
                      <span className="admin-muted-small">
                        No collections yet.{" "}
                        <Link href="/content/collections?from=live">Create a collection</Link>
                      </span>
                    ) : (
                      <div
                        className="admin-toolbar-group"
                        role="group"
                        aria-label="Collections"
                      >
                        {collections.map((collection) => (
                          <label key={collection.id} className="admin-checkbox-label">
                            <input
                              type="checkbox"
                              checked={selectedCollectionIds.includes(collection.id)}
                              onChange={() =>
                                toggleId(
                                  selectedCollectionIds,
                                  collection.id,
                                  setSelectedCollectionIds,
                                )
                              }
                            />
                            <span>{collection.title}</span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="admin-stack-sm">
                    <div className="admin-section-header">
                      <strong>Genres (ordered)</strong>
                      <Link href="/content/genres?from=live" className="admin-muted-small">
                        Manage Live TV genres
                      </Link>
                    </div>
                    <p className="admin-muted-small" style={{ margin: 0 }}>
                      Click genres in order of importance. The first selected genre becomes the
                      public guide category.
                    </p>
                    {genres.length === 0 ? (
                      <span className="admin-muted-small">
                        No managed genres yet.{" "}
                        <Link href="/content/genres?from=live">Create a genre</Link>
                      </span>
                    ) : (
                      <div
                        className="admin-toolbar-group"
                        role="group"
                        aria-label="Genres"
                      >
                        {genres.map((genre) => {
                          const index = selectedGenres.indexOf(genre.name);
                          const selected = index >= 0;
                          return (
                            <button
                              key={genre.id}
                              type="button"
                              className="admin-header-chip-btn"
                              aria-pressed={selected}
                              onClick={() => toggleGenre(genre.name)}
                            >
                              {selected ? `✓ ${index + 1}. ` : "+ "}
                              {genre.name}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <div className="admin-toolbar-group" data-testid="live-tv-guide-category">
                      <BadgeTag tone={selectedGenres.length > 0 ? "info" : "neutral"}>
                        Guide category: {guideCategory}
                      </BadgeTag>
                      {selectedGenres.length > 0 ? (
                        <span className="admin-muted-small">
                          Order: {selectedGenres.join(" → ")}
                        </span>
                      ) : (
                        <span className="admin-muted-small">
                          No genres assigned — public guide category falls back to Live.
                        </span>
                      )}
                      {selectedGenres.length > 0 ? (
                        <Button
                          variant="ghost"
                          onClick={() => setSelectedGenres([])}
                          hint="Clear selected genres"
                        >
                          Clear genres
                        </Button>
                      ) : null}
                    </div>
                  </div>

                  <div className="admin-stack-sm">
                    <div className="admin-section-header">
                      <strong>Tags</strong>
                      <Link href="/content/tags?from=live" className="admin-muted-small">
                        Manage Live TV tags
                      </Link>
                    </div>
                    {tags.length === 0 ? (
                      <span className="admin-muted-small">
                        No tags yet. <Link href="/content/tags?from=live">Create a tag</Link>
                      </span>
                    ) : (
                      <div className="admin-toolbar-group" role="group" aria-label="Tags">
                        {tags.map((tag) => {
                          const selected = selectedTagIds.includes(tag.id);
                          return (
                            <button
                              key={tag.id}
                              type="button"
                              className="admin-header-chip-btn"
                              aria-pressed={selected}
                              onClick={() =>
                                toggleId(selectedTagIds, tag.id, setSelectedTagIds)
                              }
                            >
                              {selected ? "✓ " : "+ "}
                              {tag.name}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </Card>

          <div className="admin-row-actions">
            <Button
              type="submit"
              loading={busy}
              disabled={taxonomyLoading}
              hint="Save the new Live TV channel draft"
            >
              Create Channel
            </Button>
            <Link href="/content/live" className="admin-header-chip-btn">
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </AdminShell>
  );
}
