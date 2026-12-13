"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type { TitleDetailDto } from "@tongdontv/react-shared-models";
import { Button, Card, Input, Skeleton, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import { useBookmarkableFilters } from "@/lib/url-filters";
import { useAdminSessionStore } from "@/stores/admin-session-store";

const DEFAULT_CONTENT_FILTERS = {
  q: "",
  type: "all",
  maturity: "all",
};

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
  const [maturityRating, setMaturityRating] = useState("pg13");
  const [synopsis, setSynopsis] = useState("");

  const [editingTitle, setEditingTitle] = useState<TitleDetailDto | null>(null);
  const [editTitleText, setEditTitleText] = useState("");
  const [editSlug, setEditSlug] = useState("");
  const [editMaturity, setEditMaturity] = useState("pg13");
  const [editSynopsis, setEditSynopsis] = useState("");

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
    setEditMaturity(item.maturityRating);
    setEditSynopsis(item.synopsis ?? "");
    setErrorMessage(null);
    setStatusMessage(null);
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
      const created = await createAdminApiClient().adminCreateTitle({
        slug: slug.trim(),
        type: "movie",
        title: titleText.trim(),
        ...(synopsis.trim() ? { synopsis: synopsis.trim() } : {}),
        maturityRating: maturityRating.trim() || "pg13",
      });
      setStatusMessage(`Created draft title ${created.data.title}`);
      setSlug("");
      setTitleText("");
      setSynopsis("");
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
      const res = await createAdminApiClient().adminUpdateTitle(editingTitle.id, {
        slug: editSlug.trim(),
        type: editingTitle.type,
        title: editTitleText.trim(),
        synopsis: editSynopsis.trim() || null,
        maturityRating: editMaturity.trim() || "pg13",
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
      <div style={{ display: "grid", gap: "20px" }}>
        <Card title="Create Editorial Draft">
          <form onSubmit={(e) => void handleCreateTitle(e)} style={{ display: "grid", gap: "12px" }}>
            <Input
              label="Title name"
              name="titleName"
              value={titleText}
              onChange={(e) => setTitleText(e.target.value)}
            />
            <Input
              label="URL slug"
              name="slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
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
            <Button type="submit" loading={busy}>
              Create Draft Title
            </Button>
          </form>
        </Card>

        {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}
        {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}

        {editingTitle ? (
          <Card title={`Edit Metadata: ${editingTitle.title} (v${editingTitle.version ?? 1})`}>
            <form onSubmit={(e) => void handleUpdateTitle(e)} style={{ display: "grid", gap: "12px" }}>
              <Input
                label="Edit title name"
                name="editTitleName"
                value={editTitleText}
                onChange={(e) => setEditTitleText(e.target.value)}
              />
              <Input
                label="Edit slug"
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
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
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

        {territoryTarget ? (
          <Card title={`Territory Rights: ${territoryTarget.title}`}>
            <form onSubmit={(e) => void handleSaveTerritory(e)} style={{ display: "grid", gap: "12px" }}>
              <Input
                label="Territory country code"
                name="countryCode"
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
              />
              <label htmlFor="territory-access-type" style={{ display: "grid", gap: "6px" }}>
                <span>Access type</span>
                <select
                  id="territory-access-type"
                  value={accessType}
                  onChange={(e) =>
                    setAccessType(e.target.value as "svod" | "tvod" | "avod" | "free")
                  }
                  style={{ padding: "8px", borderRadius: "6px" }}
                >
                  <option value="svod">SVOD</option>
                  <option value="tvod">TVOD</option>
                  <option value="avod">AVOD</option>
                  <option value="free">Free</option>
                </select>
              </label>
              <label style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <input
                  type="checkbox"
                  checked={isTerritoryAllowed}
                  onChange={(e) => setIsTerritoryAllowed(e.target.checked)}
                />
                <span>Allow territory</span>
              </label>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <Button type="submit" loading={busy}>
                  Save Territory Right
                </Button>
                <Button type="button" variant="ghost" onClick={() => setTerritoryTarget(null)}>
                  Cancel Rights
                </Button>
              </div>
            </form>
          </Card>
        ) : null}

        {previewUrl ? (
          <Card title="Audited Editorial Preview (<= 5 min TTL)">
            <video
              aria-label="Admin preview player"
              controls
              src={previewUrl}
              style={{ width: "100%", maxHeight: "360px", background: "#000" }}
            />
          </Card>
        ) : null}

        <Card title="Filter, Asset Kind & Bulk Actions">
          <div className="admin-filter-row">
            <Input
              label="Search titles"
              name="titleSearch"
              value={filters.q}
              onChange={(e) => setFilter("q", e.target.value)}
            />
            <label htmlFor="content-type-filter" style={{ display: "grid", gap: "6px" }}>
              <span>Content type</span>
              <select
                id="content-type-filter"
                value={filters.type}
                onChange={(e) => setFilter("type", e.target.value)}
                style={{ padding: "8px", borderRadius: "6px" }}
              >
                <option value="all">All types</option>
                <option value="movie">Movie</option>
                <option value="series">Series</option>
                <option value="episode">Episode</option>
              </select>
            </label>
            <label htmlFor="content-maturity-filter" style={{ display: "grid", gap: "6px" }}>
              <span>Maturity filter</span>
              <select
                id="content-maturity-filter"
                value={filters.maturity}
                onChange={(e) => setFilter("maturity", e.target.value)}
                style={{ padding: "8px", borderRadius: "6px" }}
              >
                <option value="all">All ratings</option>
                <option value="g">G</option>
                <option value="pg">PG</option>
                <option value="pg13">PG-13</option>
                <option value="r">R</option>
              </select>
            </label>
            <label htmlFor="upload-asset-kind" style={{ display: "grid", gap: "6px" }}>
              <span>Upload asset kind</span>
              <select
                id="upload-asset-kind"
                value={assetKind}
                onChange={(e) => setAssetKind(e.target.value as (typeof ASSET_KINDS)[number])}
                style={{ padding: "8px", borderRadius: "6px" }}
              >
                {ASSET_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {kind}
                  </option>
                ))}
              </select>
            </label>
            <Input
              label="Schedule publish at (ISO UTC)"
              name="schedulePublishAt"
              value={schedulePublishAt}
              onChange={(e) => setSchedulePublishAt(e.target.value)}
            />
            {hasActiveFilters ? (
              <Button variant="ghost" onClick={resetFilters}>
                Reset filters
              </Button>
            ) : null}
            <Button
              variant="secondary"
              disabled={selectedIds.length === 0 || busy}
              onClick={() => void handleBulkSubmitReview()}
            >
              Submit Selected for Review
            </Button>
          </div>
        </Card>

        <Card title="Catalog Titles & WF-001 Workflow">
          {loadingTitles ? (
            <div style={{ display: "grid", gap: "8px" }} aria-busy="true">
              <Skeleton height={36} />
              <Skeleton height={36} />
            </div>
          ) : loadError ? (
            <div style={{ display: "grid", gap: "12px" }}>
              <Toast tone="danger" message={loadError} />
              <div>
                <Button variant="secondary" onClick={() => void refreshTitles()}>
                  Retry Loading Titles
                </Button>
              </div>
            </div>
          ) : titles.length === 0 ? (
            <p>No titles in workspace yet.</p>
          ) : filteredTitles.length === 0 ? (
            <div style={{ display: "grid", gap: "10px" }}>
              <p>No titles match current filters.</p>
              <div>
                <Button variant="secondary" onClick={resetFilters}>
                  Clear title filters
                </Button>
              </div>
            </div>
          ) : (
            <div style={{ display: "grid", gap: "12px" }}>
              {filteredTitles.map((item) => (
                <div
                  key={item.id}
                  style={{
                    border: "1px solid rgba(255,255,255,0.14)",
                    borderRadius: "8px",
                    padding: "12px",
                    display: "grid",
                    gap: "8px",
                  }}
                >
                  <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
                    <label style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <input
                        type="checkbox"
                        aria-label={`Select ${item.title}`}
                        checked={selectedIds.includes(item.id)}
                        onChange={() => toggleSelected(item.id)}
                      />
                    </label>
                    <strong>{item.title}</strong>
                    <span>
                      ({item.slug} · {item.type} · {item.maturityRating} · v{item.version ?? 1} ·{" "}
                      {item.editorialStatus ?? "draft"})
                    </span>
                    <span style={{ color: "var(--text-muted)", fontSize: "0.875rem" }}>
                      WF-001 gate: metadata + packaged asset + territory rights required
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <Button variant="ghost" onClick={() => openEditForm(item)}>
                      Edit {item.title}
                    </Button>
                    <Button variant="ghost" onClick={() => openTerritoryForm(item)}>
                      Territory Rights {item.title}
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => void handleUploadSource(item.id, item.title)}
                    >
                      Queue Upload {item.title}
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => void handleTransition(item.id, item.title, "review")}
                    >
                      Submit Review {item.title}
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => void handleTransition(item.id, item.title, "approved")}
                    >
                      Approve {item.title}
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => void handleTransition(item.id, item.title, "scheduled")}
                    >
                      Schedule {item.title}
                    </Button>
                    <Button onClick={() => void handleTransition(item.id, item.title, "published")}>
                      Publish {item.title}
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => void handleTransition(item.id, item.title, "archived")}
                    >
                      Archive {item.title}
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => void handlePreview(item.id, item.title)}
                    >
                      Preview {item.title}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </AdminShell>
  );
}
