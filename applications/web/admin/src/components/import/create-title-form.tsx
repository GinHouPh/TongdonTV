"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type { TitleType } from "@tongdontv/react-shared-models";
import { Button, Card, Input, Toast } from "@tongdontv/react-design-system";
import { createAdminApiClient } from "@/lib/api";
import {
  parseCastCrewLines,
  parseCsvList,
  type MediaLibraryConfig,
} from "@/lib/content-helpers";

interface CreateTitleFormProps {
  /** Library whose types the form offers (scoped to one MediaLibraryConfig). */
  library: MediaLibraryConfig;
  /** Optional completion hook (e.g. refresh the library table after create). */
  onCreated?: () => void | Promise<void>;
}

/**
 * Manual "create a draft by hand" form for one media library. Extracted from
 * the library page into its own page (/content/new?library=…) so the "+ New
 * Title" action routes to a dedicated screen instead of scrolling the list
 * page. Creates a draft only; publishing stays on the title editor.
 */
export function CreateTitleForm({ library, onCreated }: CreateTitleFormProps): JSX.Element {
  const [slug, setSlug] = useState("");
  const [titleText, setTitleText] = useState("");
  const [createType, setCreateType] = useState<TitleType>(library.defaultCreateType);
  const [parentTitleId, setParentTitleId] = useState("");
  const [maturityRating, setMaturityRating] = useState("pg13");
  const [synopsis, setSynopsis] = useState("");
  const [genresText, setGenresText] = useState("");
  const [castCrewText, setCastCrewText] = useState("");
  const [relatedIdsText, setRelatedIdsText] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [created, setCreated] = useState<{ id: string; title: string; slug: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setCreateType(library.defaultCreateType);
  }, [library.id, library.defaultCreateType]);

  async function handleCreateTitle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setCreated(null);
    if (!slug.trim() || !titleText.trim()) {
      setErrorMessage("Slug and Title are required.");
      return;
    }
    setBusy(true);
    try {
      const genres = parseCsvList(genresText);
      const castCrew = parseCastCrewLines(castCrewText);
      const relatedTitleIds = parseCsvList(relatedIdsText);
      const res = await createAdminApiClient().adminCreateTitle({
        slug: slug.trim(),
        type: createType,
        ...(parentTitleId.trim() ? { parentTitleId: parentTitleId.trim() } : {}),
        title: titleText.trim(),
        ...(synopsis.trim() ? { synopsis: synopsis.trim() } : {}),
        maturityRating: maturityRating.trim() || "pg13",
        ...(genres.length > 0 ? { genres } : {}),
        ...(castCrew.length > 0 ? { castCrew } : {}),
        ...(relatedTitleIds.length > 0 ? { relatedTitleIds } : {}),
      });
      setCreated({ id: res.data.id, title: res.data.title, slug: res.data.slug });
      setStatusMessage(`Created draft title ${res.data.title}`);
      setSlug("");
      setTitleText("");
      setParentTitleId("");
      setSynopsis("");
      setGenresText("");
      setCastCrewText("");
      setRelatedIdsText("");
      await onCreated?.();
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Create title failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title={`Create ${library.label} Draft`} data-testid="create-title-form">
      {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
      {created ? (
        <p data-testid="created-draft-link">
          Draft created: <Link href={`/content/${created.id}`}>Open {created.title}</Link>{" "}
          <Link href={library.route}>Back to {library.label}</Link>
        </p>
      ) : null}
      {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}
      <form onSubmit={(e) => void handleCreateTitle(e)} className="admin-form-grid-2">
        <label htmlFor="create-title-type" className="td-field">
          <span className="td-label">New title type</span>
          <select
            id="create-title-type"
            className="td-input"
            value={createType}
            onChange={(e) => setCreateType(e.target.value as TitleType)}
          >
            {library.types.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <Input
          label="Parent title ID (optional)"
          name="parentTitleId"
          value={parentTitleId}
          onChange={(e) => setParentTitleId(e.target.value)}
          placeholder="UUID of Series or Season"
        />
        <Input
          label="Title name"
          name="title"
          value={titleText}
          onChange={(e) => setTitleText(e.target.value)}
          placeholder="Night Sky"
        />
        <Input
          label="URL slug"
          name="slug"
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          placeholder="night-sky"
        />
        <Input
          label="Maturity rating"
          name="maturityRating"
          value={maturityRating}
          onChange={(e) => setMaturityRating(e.target.value)}
        />
        <Input
          label="Synopsis"
          name="synopsis"
          value={synopsis}
          onChange={(e) => setSynopsis(e.target.value)}
        />
        <Input
          label="Genres (comma-separated)"
          name="genres"
          value={genresText}
          onChange={(e) => setGenresText(e.target.value)}
          placeholder="sci-fi, drama"
        />
        <Input
          label="Related Title IDs (comma-separated UUIDs)"
          name="relatedTitleIds"
          value={relatedIdsText}
          onChange={(e) => setRelatedIdsText(e.target.value)}
        />
        <label htmlFor="create-cast-crew" className="td-field admin-col-span-2">
          <span className="td-label">Cast &amp; Crew (Name:Role per line)</span>
          <textarea
            id="create-cast-crew"
            rows={2}
            className="td-input"
            value={castCrewText}
            onChange={(e) => setCastCrewText(e.target.value)}
            placeholder="Aria Lin:Director"
          />
        </label>
        <div className="admin-col-span-2">
          <Button type="submit" loading={busy} hint="Save new draft title to catalog">
            Create Draft Title
          </Button>
        </div>
      </form>
    </Card>
  );
}
