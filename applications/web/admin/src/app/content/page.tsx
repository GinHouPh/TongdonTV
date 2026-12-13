"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  CastCrewMemberDto,
  ContentCollectionDto,
  MediaAssetItemDto,
  TitleDetailDto,
  TitleType,
} from "@tongdontv/react-shared-models";
import {
  BadgeTag,
  Button,
  Card,
  FooterMetaStrip,
  Input,
  Skeleton,
  Toast,
  type BadgeTone,
} from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import { useBookmarkableFilters } from "@/lib/url-filters";
import { useAdminSessionStore } from "@/stores/admin-session-store";

const DEFAULT_CONTENT_FILTERS = {
  q: "",
  type: "all",
  maturity: "all",
};

const TITLE_TYPES: readonly TitleType[] = [
  "movie",
  "series",
  "season",
  "episode",
  "short",
  "trailer",
  "audio",
];

function parseCsvList(raw: string): string[] {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseCastCrewLines(raw: string): CastCrewMemberDto[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [nameRaw, roleRaw] = line.split(":");
      return {
        name: (nameRaw ?? "").trim() || "Unknown",
        role: (roleRaw ?? "").trim() || "Cast",
      };
    });
}

function formatCastCrewLines(list?: CastCrewMemberDto[]): string {
  if (!list || list.length === 0) return "";
  return list.map((m) => `${m.name}:${m.role}`).join("\n");
}

function statusBadgeTone(status?: string): BadgeTone {
  switch (status) {
    case "published":
      return "success";
    case "review":
    case "approved":
    case "scheduled":
      return "info";
    case "archived":
    case "unpublished":
      return "coral";
    default:
      return "neutral";
  }
}

const ASSET_KINDS = [
  "video_source",
  "audio",
  "subtitle",
  "poster",
  "backdrop",
  "tv_artwork",
] as const;

export default function ContentStudioPage(): JSX.Element {
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const { filters, setFilter, resetFilters } = useBookmarkableFilters(DEFAULT_CONTENT_FILTERS);

  const [titles, setTitles] = useState<TitleDetailDto[]>([]);
  const [loadingTitles, setLoadingTitles] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [assetKind, setAssetKind] = useState<(typeof ASSET_KINDS)[number]>("video_source");

  const [slug, setSlug] = useState("");
  const [titleText, setTitleText] = useState("");
  const [createType, setCreateType] = useState<TitleType>("movie");
  const [parentTitleId, setParentTitleId] = useState("");
  const [maturityRating, setMaturityRating] = useState("pg13");
  const [synopsis, setSynopsis] = useState("");
  const [genresText, setGenresText] = useState("");
  const [castCrewText, setCastCrewText] = useState("");
  const [relatedIdsText, setRelatedIdsText] = useState("");

  const [editingTitle, setEditingTitle] = useState<TitleDetailDto | null>(null);
  const [editTitleText, setEditTitleText] = useState("");
  const [editSlug, setEditSlug] = useState("");
  const [editType, setEditType] = useState<TitleType>("movie");
  const [editParentId, setEditParentId] = useState("");
  const [editMaturity, setEditMaturity] = useState("pg13");
  const [editSynopsis, setEditSynopsis] = useState("");
  const [editGenresText, setEditGenresText] = useState("");
  const [editCastCrewText, setEditCastCrewText] = useState("");
  const [editRelatedIdsText, setEditRelatedIdsText] = useState("");

  const [assetsTarget, setAssetsTarget] = useState<TitleDetailDto | null>(null);
  const [titleAssets, setTitleAssets] = useState<MediaAssetItemDto[]>([]);
  const [loadingAssets, setLoadingAssets] = useState(false);

  const [collections, setCollections] = useState<ContentCollectionDto[]>([]);
  const [collectionsLoaded, setCollectionsLoaded] = useState(false);
  const [loadingCollections, setLoadingCollections] = useState(false);
  const [savingCollection, setSavingCollection] = useState(false);
  const [editingCollection, setEditingCollection] = useState<ContentCollectionDto | null>(null);
  const [collectionTitle, setCollectionTitle] = useState("");
  const [collectionSlug, setCollectionSlug] = useState("");
  const [collectionKind, setCollectionKind] = useState("genre");
  const [collectionSortOrder, setCollectionSortOrder] = useState("1");
  const [collectionTitleIdsCsv, setCollectionTitleIdsCsv] = useState("");

  const [territoryTarget, setTerritoryTarget] = useState<TitleDetailDto | null>(null);
  const [countryCode, setCountryCode] = useState("US");
  const [accessType, setAccessType] = useState<"svod" | "tvod" | "avod" | "free">("svod");
  const [isTerritoryAllowed, setIsTerritoryAllowed] = useState(true);
  const [schedulePublishAt, setSchedulePublishAt] = useState("");

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refreshTitles = useCallback(async () => {
    setLoadingTitles(true);
    setLoadError(null);
    try {
      const res = await createAdminApiClient().adminListTitles({ page: 1, limit: 50 });
      setTitles(res.data);
    } catch (err) {
      setLoadError(
        err instanceof ApiClientError ? err.message : "Unable to load editorial titles.",
      );
    } finally {
      setLoadingTitles(false);
    }
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    setLoadingTitles(true);
    setLoadError(null);
    createAdminApiClient()
      .adminListTitles({ page: 1, limit: 50 })
      .then((res) => {
        if (active) setTitles(res.data);
      })
      .catch((err) => {
        if (active) {
          setLoadError(
            err instanceof ApiClientError ? err.message : "Unable to load editorial titles.",
          );
        }
      })
      .finally(() => {
        if (active) setLoadingTitles(false);
      });
    return () => {
      active = false;
    };
  }, [accessToken]);

  const filteredTitles = useMemo(() => {
    const query = filters.q.trim().toLowerCase();
    return titles.filter((item) => {
      if (query) {
        const hay = `${item.title} ${item.slug} ${item.synopsis ?? ""}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      if (filters.type !== "all" && item.type !== filters.type) return false;
      if (filters.maturity !== "all" && item.maturityRating !== filters.maturity) return false;
      return true;
    });
  }, [titles, filters]);

  const hasActiveFilters =
    Boolean(filters.q.trim()) || filters.type !== "all" || filters.maturity !== "all";

  function toggleSelected(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function openEditForm(item: TitleDetailDto) {
    setEditingTitle(item);
    setEditTitleText(item.title);
    setEditSlug(item.slug);
    setEditType(item.type);
    setEditParentId(item.parentTitleId ?? "");
    setEditMaturity(item.maturityRating);
    setEditSynopsis(item.synopsis ?? "");
    setEditGenresText((item.genres ?? []).join(", "));
    setEditCastCrewText(formatCastCrewLines(item.castCrew));
    setEditRelatedIdsText((item.relatedTitleIds ?? []).join(", "));
    setErrorMessage(null);
    setStatusMessage(null);
  }

  async function openAssetsManager(item: TitleDetailDto) {
    setAssetsTarget(item);
    setLoadingAssets(true);
    setErrorMessage(null);
    try {
      const res = await createAdminApiClient().adminListTitleAssets(item.id);
      setTitleAssets(res.data);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Unable to load media assets.",
      );
    } finally {
      setLoadingAssets(false);
    }
  }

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
    setBusy(true);
    try {
      await createAdminApiClient().adminDeleteCollection(col.id);
      setCollections((prev) => prev.filter((c) => c.id !== col.id));
      setStatusMessage(`Deleted collection ${col.title}.`);
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Delete collection failed.");
    } finally {
      setBusy(false);
    }
  }

  function openTerritoryForm(item: TitleDetailDto) {
    setTerritoryTarget(item);
    setCountryCode("US");
    setAccessType("svod");
    setIsTerritoryAllowed(true);
    setErrorMessage(null);
    setStatusMessage(null);
  }

  async function handleCreateTitle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    if (!slug.trim() || !titleText.trim()) {
      setErrorMessage("Slug and Title are required.");
      return;
    }
    setBusy(true);
    try {
      const genres = parseCsvList(genresText);
      const castCrew = parseCastCrewLines(castCrewText);
      const relatedTitleIds = parseCsvList(relatedIdsText);
      const created = await createAdminApiClient().adminCreateTitle({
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
      setStatusMessage(`Created draft title ${created.data.title}`);
      setSlug("");
      setTitleText("");
      setParentTitleId("");
      setSynopsis("");
      setGenresText("");
      setCastCrewText("");
      setRelatedIdsText("");
      await refreshTitles();
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Create title failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateTitle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingTitle) return;
    setErrorMessage(null);
    setStatusMessage(null);
    if (!editSlug.trim() || !editTitleText.trim()) {
      setErrorMessage("Edit slug and title are required.");
      return;
    }
    setBusy(true);
    try {
      const genres = parseCsvList(editGenresText);
      const castCrew = parseCastCrewLines(editCastCrewText);
      const relatedTitleIds = parseCsvList(editRelatedIdsText);
      const res = await createAdminApiClient().adminUpdateTitle(editingTitle.id, {
        slug: editSlug.trim(),
        type: editType,
        ...(editParentId.trim() ? { parentTitleId: editParentId.trim() } : { parentTitleId: null }),
        title: editTitleText.trim(),
        synopsis: editSynopsis.trim() || null,
        maturityRating: editMaturity.trim() || "pg13",
        genres,
        castCrew,
        relatedTitleIds,
        version: editingTitle.version ?? 1,
      });
      setTitles((prev) => prev.map((t) => (t.id === res.data.id ? res.data : t)));
      setStatusMessage(`Updated title ${res.data.title} (v${res.data.version ?? 1}).`);
      setEditingTitle(null);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        setErrorMessage("Version conflict: refresh titles to load latest version before saving.");
      } else {
        setErrorMessage(err instanceof ApiClientError ? err.message : "Update title failed.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveTerritory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!territoryTarget) return;
    setErrorMessage(null);
    setStatusMessage(null);
    const code = countryCode.trim().toUpperCase();
    if (code.length !== 2) {
      setErrorMessage("Territory country code must be 2 letters (e.g., US).");
      return;
    }
    setBusy(true);
    try {
      const res = await createAdminApiClient().adminUpsertTerritoryRight(territoryTarget.id, {
        countryCode: code,
        accessType,
        isAllowed: isTerritoryAllowed,
      });
      setStatusMessage(
        `Territory ${res.data.countryCode} (${res.data.accessType}) saved for ${territoryTarget.title}.`,
      );
      setTerritoryTarget(null);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Saving territory right failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleTransition(id: string, title: string, targetStatus: string) {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const publishAt =
        targetStatus === "scheduled" && schedulePublishAt.trim()
          ? schedulePublishAt.trim()
          : undefined;
      const res = await createAdminApiClient().adminTransitionTitle(id, {
        targetStatus,
        ...(publishAt ? { publishAt } : {}),
      });
      setTitles((prev) => prev.map((t) => (t.id === id ? { ...t, ...res.data } : t)));
      setStatusMessage(`Title ${title} moved to ${targetStatus}.`);
    } catch (err) {
      if (err instanceof ApiClientError) {
        const blockers = Array.isArray(err.details?.blockers)
          ? ` (${err.details.blockers.join(", ")})`
          : "";
        setErrorMessage(`${err.message}${blockers}`);
      } else {
        setErrorMessage("Transition failed.");
      }
    }
  }

  async function handleBulkSubmitReview() {
    if (selectedIds.length === 0) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setBusy(true);
    let succeeded = 0;
    let blocked = 0;
    const blockerNotes: string[] = [];

    for (const id of selectedIds) {
      try {
        await createAdminApiClient().adminTransitionTitle(id, { targetStatus: "review" });
        succeeded += 1;
      } catch (err) {
        blocked += 1;
        if (err instanceof ApiClientError) {
          blockerNotes.push(`${id}: ${err.message}`);
        }
      }
    }

    setBusy(false);
    setSelectedIds([]);
    setStatusMessage(`Bulk transition: ${succeeded} succeeded, ${blocked} blocked.`);
    if (blockerNotes.length > 0) {
      setErrorMessage(blockerNotes.join(" · "));
    }
  }

  async function handleUploadSource(id: string, title: string) {
    setErrorMessage(null);
    setStatusMessage(null);
    const ext =
      assetKind === "poster" || assetKind === "backdrop" || assetKind === "tv_artwork"
        ? "jpg"
        : assetKind === "subtitle"
          ? "vtt"
          : "mp4";
    const contentType =
      ext === "jpg" ? "image/jpeg" : ext === "vtt" ? "text/vtt" : "video/mp4";
    try {
      const res = await createAdminApiClient().adminCreateAssetUploadUrl({
        titleId: id,
        kind: assetKind,
        filename: `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${assetKind}.${ext}`,
        contentType,
        byteSize: 1024000,
        checksum: `sha256:${id.slice(0, 8)}:${assetKind}`,
      });
      setStatusMessage(`Upload queued (${assetKind}) for ${title}: ${res.storageKey}`);
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Asset upload init failed.");
    }
  }

  async function handlePreview(id: string, title: string) {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const grant = await createAdminApiClient().adminPreviewPlayback(id, "hls");
      setPreviewUrl(grant.streamUrl);
      setStatusMessage(`Preview authorized for ${title} until ${grant.expiresAt}.`);
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Preview authorization failed.");
    }
  }

  return (
    <AdminShell
      title="Content Studio"
      requiredRoles={["content_editor", "reviewer_publisher", "super_admin"]}
    >
      <div className="admin-stack-lg">
        {/* StreamIt-Inspired Studio Action & Filter Toolbar */}
        <section className="td-card admin-studio-toolbar" data-testid="content-toolbar">
          <div className="admin-toolbar-group">
            <BadgeTag tone={selectedIds.length > 0 ? "coral" : "neutral"}>
              {selectedIds.length} selected
            </BadgeTag>
            <Button
              variant="secondary"
              disabled={selectedIds.length === 0 || busy}
              hint="Submit all selected titles for editorial review"
              onClick={() => void handleBulkSubmitReview()}
            >
              Submit Selected for Review
            </Button>
            <a
              href="#create-editorial-draft"
              className="admin-header-cta"
              title="Create new editorial draft"
              data-hint="Create new editorial draft"
              data-hint-pos="bottom"
            >
              + New Draft
            </a>
          </div>

          <div className="admin-toolbar-group">
            <Input
              label="Search titles"
              name="contentSearch"
              value={filters.q}
              onChange={(e) => setFilter("q", e.target.value)}
              placeholder="Search title, slug, synopsis"
            />
            <label htmlFor="content-type-filter" className="td-field">
              <span className="td-label">Filter by type</span>
              <select
                id="content-type-filter"
                className="td-input"
                value={filters.type}
                onChange={(e) => setFilter("type", e.target.value)}
              >
                <option value="all">All types</option>
                {TITLE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label htmlFor="content-maturity-filter" className="td-field">
              <span className="td-label">Filter by maturity</span>
              <select
                id="content-maturity-filter"
                className="td-input"
                value={filters.maturity}
                onChange={(e) => setFilter("maturity", e.target.value)}
              >
                <option value="all">All ratings</option>
                <option value="g">g</option>
                <option value="pg">pg</option>
                <option value="pg13">pg13</option>
                <option value="tv14">tv14</option>
                <option value="r">r</option>
              </select>
            </label>
            <label htmlFor="upload-asset-kind" className="td-field">
              <span className="td-label">Upload asset kind</span>
              <select
                id="upload-asset-kind"
                className="td-input"
                value={assetKind}
                onChange={(e) => setAssetKind(e.target.value as (typeof ASSET_KINDS)[number])}
              >
                {ASSET_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </label>
            {hasActiveFilters ? (
              <Button variant="ghost" onClick={resetFilters}>
                Clear filters
              </Button>
            ) : null}
          </div>
        </section>

        {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
        {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}

        {/* Structured StreamIt-Inspired Editorial Catalog List */}
        <Card title="Editorial Catalog">
          <div className="admin-stack-md">
            <div className="admin-section-header">
              <FooterMetaStrip
                items={[
                  `Showing ${filteredTitles.length} of ${titles.length} title(s)`,
                  "WF-001 gate: metadata + asset + territory",
                ]}
              />
              <label htmlFor="schedule-publish-at" className="td-field">
                <span className="td-label">Schedule publishAt (ISO, optional)</span>
                <input
                  id="schedule-publish-at"
                  type="text"
                  className="td-input"
                  value={schedulePublishAt}
                  onChange={(e) => setSchedulePublishAt(e.target.value)}
                  placeholder="2026-12-20T00:00:00Z"
                />
              </label>
            </div>

            {loadingTitles ? (
              <Skeleton height={80} label="Loading editorial catalog" />
            ) : loadError ? (
              <Toast tone="danger" message={loadError} />
            ) : filteredTitles.length === 0 ? (
              <div className="admin-stack-sm">
                <p>No titles match current filters.</p>
                <div>
                  <Button variant="secondary" onClick={resetFilters}>
                    Clear title filters
                  </Button>
                </div>
              </div>
            ) : (
              <div className="admin-catalog-list" data-testid="content-catalog-table">
                {filteredTitles.map((item) => {
                  const initials = item.title
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((w) => w[0]?.toUpperCase() ?? "")
                    .join("");
                  return (
                    <article key={item.id} className="admin-media-row">
                      <div className="admin-media-row-head">
                        <div className="admin-media-identity">
                          <label className="admin-checkbox-wrap">
                            <input
                              type="checkbox"
                              aria-label={`Select ${item.title}`}
                              checked={selectedIds.includes(item.id)}
                              onChange={() => toggleSelected(item.id)}
                            />
                          </label>
                          <div className="admin-media-thumb" aria-hidden="true">
                            <span>{initials || "TD"}</span>
                          </div>
                          <div className="admin-media-details">
                            <div className="admin-media-title-row">
                              <strong className="admin-media-title">{item.title}</strong>
                              <BadgeTag tone={statusBadgeTone(item.editorialStatus)}>
                                {item.editorialStatus ?? "draft"}
                              </BadgeTag>
                              <BadgeTag tone="neutral">{item.type}</BadgeTag>
                            </div>
                            {item.genres && item.genres.length > 0 ? (
                              <div className="admin-media-genres">{item.genres.join(", ")}</div>
                            ) : null}
                            <div className="admin-media-meta">
                              ({item.slug} · {item.type} · {item.maturityRating} · v
                              {item.version ?? 1} · {item.editorialStatus ?? "draft"})
                            </div>
                          </div>
                        </div>
                        <span className="admin-media-gate-hint">
                          WF-001 gate: metadata + packaged asset + territory rights required
                        </span>
                      </div>

                      <div className="admin-media-actions">
                        <Button variant="ghost" hint={`Edit metadata for ${item.title}`} onClick={() => openEditForm(item)}>
                          Edit {item.title}
                        </Button>
                        <Button variant="ghost" hint={`Manage video & image assets for ${item.title}`} onClick={() => void openAssetsManager(item)}>
                          Assets {item.title}
                        </Button>
                        <Button variant="ghost" hint={`Configure territory rights for ${item.title}`} onClick={() => openTerritoryForm(item)}>
                          Territory Rights {item.title}
                        </Button>
                        <Button
                          variant="secondary"
                          hint={`Queue source media upload for ${item.title}`}
                          onClick={() => void handleUploadSource(item.id, item.title)}
                        >
                          Queue Upload {item.title}
                        </Button>
                        <Button
                          variant="secondary"
                          hint={`Submit ${item.title} for reviewer inspection`}
                          onClick={() => void handleTransition(item.id, item.title, "review")}
                        >
                          Submit Review {item.title}
                        </Button>
                        <Button
                          variant="secondary"
                          hint={`Approve ${item.title} for scheduling or publish`}
                          onClick={() => void handleTransition(item.id, item.title, "approved")}
                        >
                          Approve {item.title}
                        </Button>
                        <Button
                          variant="secondary"
                          hint={`Schedule release window for ${item.title}`}
                          onClick={() => void handleTransition(item.id, item.title, "scheduled")}
                        >
                          Schedule {item.title}
                        </Button>
                        <Button
                          hint={`Publish ${item.title} live to catalog`}
                          onClick={() => void handleTransition(item.id, item.title, "published")}
                        >
                          Publish {item.title}
                        </Button>
                        <Button
                          variant="ghost"
                          hint={`Archive ${item.title} from active catalog`}
                          onClick={() => void handleTransition(item.id, item.title, "archived")}
                        >
                          Archive {item.title}
                        </Button>
                        <Button
                          variant="ghost"
                          hint={`Preview playback & metadata for ${item.title}`}
                          onClick={() => void handlePreview(item.id, item.title)}
                        >
                          Preview {item.title}
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </Card>

        {editingTitle ? (
          <Card title={`Edit Title: ${editingTitle.title} (v${editingTitle.version ?? 1})`}>
            <form onSubmit={(e) => void handleUpdateTitle(e)} className="admin-form-grid-2">
              <label htmlFor="edit-title-type" className="td-field">
                <span className="td-label">Edit title type</span>
                <select
                  id="edit-title-type"
                  className="td-input"
                  value={editType}
                  onChange={(e) => setEditType(e.target.value as TitleType)}
                >
                  {TITLE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
              <Input
                label="Edit parent title ID"
                name="editParentTitleId"
                value={editParentId}
                onChange={(e) => setEditParentId(e.target.value)}
              />
              <Input
                label="Edit title name"
                name="editTitle"
                value={editTitleText}
                onChange={(e) => setEditTitleText(e.target.value)}
              />
              <Input
                label="Edit URL slug"
                name="editSlug"
                value={editSlug}
                onChange={(e) => setEditSlug(e.target.value)}
              />
              <Input
                label="Edit maturity rating"
                name="editMaturityRating"
                value={editMaturity}
                onChange={(e) => setEditMaturity(e.target.value)}
              />
              <Input
                label="Edit synopsis"
                name="editSynopsis"
                value={editSynopsis}
                onChange={(e) => setEditSynopsis(e.target.value)}
              />
              <Input
                label="Edit genres (comma-separated)"
                name="editGenres"
                value={editGenresText}
                onChange={(e) => setEditGenresText(e.target.value)}
              />
              <Input
                label="Edit related title IDs (comma-separated UUIDs)"
                name="editRelatedIds"
                value={editRelatedIdsText}
                onChange={(e) => setEditRelatedIdsText(e.target.value)}
              />
              <label htmlFor="edit-cast-crew" className="td-field admin-col-span-2">
                <span className="td-label">Edit cast &amp; crew (Name:Role per line)</span>
                <textarea
                  id="edit-cast-crew"
                  rows={2}
                  className="td-input"
                  value={editCastCrewText}
                  onChange={(e) => setEditCastCrewText(e.target.value)}
                />
              </label>
              <div className="admin-toolbar-group admin-col-span-2">
                <Button type="submit" loading={busy}>
                  Save Title Changes
                </Button>
                <Button type="button" variant="ghost" onClick={() => setEditingTitle(null)}>
                  Cancel Edit
                </Button>
              </div>
            </form>
          </Card>
        ) : null}

        {assetsTarget ? (
          <Card title={`Media Assets: ${assetsTarget.title}`}>
            {loadingAssets ? (
              <Skeleton height={44} />
            ) : titleAssets.length === 0 ? (
              <p style={{ margin: "0 0 8px" }}>No assets uploaded yet for {assetsTarget.title}.</p>
            ) : (
              <ul className="admin-clean-list">
                {titleAssets.map((a) => (
                  <li key={a.id} className="admin-clean-list-row">
                    <span>
                      <strong>{a.kind}</strong> · {a.storageKey} · {a.processingStatus}
                      {a.durationSeconds ? ` · ${a.durationSeconds}s` : ""}
                    </span>
                    <BadgeTag tone={a.processingStatus === "ready" ? "success" : "info"}>
                      {a.processingStatus}
                    </BadgeTag>
                  </li>
                ))}
              </ul>
            )}
            <div className="admin-toolbar-group" style={{ marginTop: "12px" }}>
              <Button
                variant="secondary"
                onClick={() => void handleUploadSource(assetsTarget.id, assetsTarget.title)}
              >
                Queue {assetKind} Upload
              </Button>
              <Button variant="ghost" onClick={() => setAssetsTarget(null)}>
                Close Assets Manager
              </Button>
            </div>
          </Card>
        ) : null}

        {territoryTarget ? (
          <Card title={`Territory Rights: ${territoryTarget.title}`}>
            <form onSubmit={(e) => void handleSaveTerritory(e)} className="admin-form-grid-2">
              <Input
                label="Territory country code"
                name="countryCode"
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                placeholder="US"
              />
              <label htmlFor="territory-access-type" className="td-field">
                <span className="td-label">Access type</span>
                <select
                  id="territory-access-type"
                  className="td-input"
                  value={accessType}
                  onChange={(e) =>
                    setAccessType(e.target.value as "svod" | "tvod" | "avod" | "free")
                  }
                >
                  <option value="svod">svod</option>
                  <option value="tvod">tvod</option>
                  <option value="avod">avod</option>
                  <option value="free">free</option>
                </select>
              </label>
              <label className="admin-checkbox-label admin-col-span-2">
                <input
                  type="checkbox"
                  checked={isTerritoryAllowed}
                  onChange={(e) => setIsTerritoryAllowed(e.target.checked)}
                />
                <span>Allowed in territory (uncheck to geo-block)</span>
              </label>
              <div className="admin-toolbar-group admin-col-span-2">
                <Button type="submit" loading={busy}>
                  Save Territory Right
                </Button>
                <Button type="button" variant="ghost" onClick={() => setTerritoryTarget(null)}>
                  Cancel Territory
                </Button>
              </div>
            </form>
          </Card>
        ) : null}

        {previewUrl ? (
          <Card title="Admin Preview Player">
            <video
              aria-label="Admin preview player"
              src={previewUrl}
              controls
              style={{ width: "100%", maxHeight: "360px", background: "#000", borderRadius: "8px" }}
            />
          </Card>
        ) : null}

        <div className="admin-grid-2">
          <div id="create-editorial-draft">
            <Card title="Create Editorial Draft">
              <form onSubmit={(e) => void handleCreateTitle(e)} className="admin-form-grid-2">
                <label htmlFor="create-title-type" className="td-field">
                  <span className="td-label">New title type</span>
                  <select
                    id="create-title-type"
                    className="td-input"
                    value={createType}
                    onChange={(e) => setCreateType(e.target.value as TitleType)}
                  >
                    {TITLE_TYPES.map((t) => (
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
                  <Button type="submit" loading={busy}>
                    Create Draft Title
                  </Button>
                </div>
              </form>
            </Card>
          </div>

          <Card title="Categories & Collections">
            <div className="admin-stack-md">
              <div>
                <Button
                  variant="secondary"
                  loading={loadingCollections}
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
                  <Button type="submit" loading={savingCollection}>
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
