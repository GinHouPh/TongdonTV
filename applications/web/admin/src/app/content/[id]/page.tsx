"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type { MediaAssetItemDto, TitleDetailDto, TitleType } from "@tongdontv/react-shared-models";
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
import {
  ASSET_KINDS,
  mediaLibraryForType,
  buildAssetUploadMeta,
  formatCastCrewLines,
  parseCastCrewLines,
  parseCsvList,
  statusBadgeTone,
  type AssetKindOption,
} from "@/lib/content-helpers";
import { useAdminSessionStore } from "@/stores/admin-session-store";

type EditTab = "metadata" | "assets" | "territories" | "publishing";

const EDIT_TABS: readonly { id: EditTab; label: string }[] = [
  { id: "metadata", label: "Metadata & Cast" },
  { id: "assets", label: "Media Assets & Quality" },
  { id: "territories", label: "Territory Rights" },
  { id: "publishing", label: "Publishing & WF-001" },
];

function tabFromSectionParam(raw: string | null): EditTab {
  return raw === "assets" || raw === "territories" || raw === "publishing" ? raw : "metadata";
}

// useSearchParams requires a Suspense boundary for static prerendering in
// Next.js — the default export wraps the editor (deep-scan build fix).
export default function ContentEditPage(): JSX.Element {
  return (
    <Suspense fallback={null}>
      <ContentEditPageInner />
    </Suspense>
  );
}

function ContentEditPageInner(): JSX.Element {
  const params = useParams<{ id?: string }>();
  const searchParams = useSearchParams();
  const [streamUrl, setStreamUrl] = useState("");
  const [channelNumber, setChannelNumber] = useState("");
  const rawId = params?.id;
  const titleId = Array.isArray(rawId) ? rawId[0] ?? "" : rawId ?? "";
  const accessToken = useAdminSessionStore((s) => s.accessToken);

  // Deep-link support: /content/[id]?section=assets|territories|publishing (deep-scan fix).
  const sectionParam = searchParams?.get("section") ?? null;
  const [activeTab, setActiveTab] = useState<EditTab>(() => tabFromSectionParam(sectionParam));
  useEffect(() => {
    setActiveTab(tabFromSectionParam(sectionParam));
  }, [sectionParam]);
  const [titleRecord, setTitleRecord] = useState<TitleDetailDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [editTitleText, setEditTitleText] = useState("");
  const [editSlug, setEditSlug] = useState("");
  const [editType, setEditType] = useState<TitleType>("movie");
  const [editParentId, setEditParentId] = useState("");
  const [editMaturity, setEditMaturity] = useState("pg13");
  const [editSynopsis, setEditSynopsis] = useState("");
  const [editGenresText, setEditGenresText] = useState("");
  const [editCastCrewText, setEditCastCrewText] = useState("");
  const [editRelatedIdsText, setEditRelatedIdsText] = useState("");

  const [titleAssets, setTitleAssets] = useState<MediaAssetItemDto[]>([]);
  const [loadingAssets, setLoadingAssets] = useState(false);
  const [assetKind, setAssetKind] = useState<AssetKindOption>("video_source");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [countryCode, setCountryCode] = useState("US");
  const [accessType, setAccessType] = useState<"svod" | "tvod" | "avod" | "free">("svod");
  const [isTerritoryAllowed, setIsTerritoryAllowed] = useState(true);
  const [savedTerritories, setSavedTerritories] = useState<string[]>([]);

  const [schedulePublishAt, setSchedulePublishAt] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const hydrateTitleFields = useCallback((item: TitleDetailDto) => {
    setTitleRecord(item);
    setEditTitleText(item.title);
    setEditSlug(item.slug);
    setEditType(item.type);
    setEditParentId(item.parentTitleId ?? "");
    setEditMaturity(item.maturityRating);
    setEditSynopsis(item.synopsis ?? "");
    setEditGenresText((item.genres ?? []).join(", "));
    setEditCastCrewText(formatCastCrewLines(item.castCrew));
    setEditRelatedIdsText((item.relatedTitleIds ?? []).join(", "));
    // Live TV fields (now first-class DTO fields, deep-scan fix).
    setStreamUrl(item.streamUrl ?? "");
    setChannelNumber(item.channelNumber ?? "");
  }, []);

  const loadTitleAndAssets = useCallback(async () => {
    if (!titleId) return;
    setLoading(true);
    setLoadingAssets(true);
    setLoadError(null);
    const client = createAdminApiClient();
    try {
      // Single-title read (deep-scan fix): no more full-list paging scan.
      let found: TitleDetailDto;
      try {
        const res = await client.adminGetTitle(titleId);
        found = res.data;
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 404) {
          setLoadError(`Title ${titleId} was not found in the editorial catalog.`);
          return;
        }
        throw err;
      }
      hydrateTitleFields(found);

      const assetsRes = await client.adminListTitleAssets(titleId);
      setTitleAssets(assetsRes.data);
    } catch (err) {
      setLoadError(
        err instanceof ApiClientError ? err.message : "Unable to load media record.",
      );
    } finally {
      setLoading(false);
      setLoadingAssets(false);
    }
  }, [titleId, hydrateTitleFields]);

  useEffect(() => {
    if (!accessToken || !titleId) return;
    void loadTitleAndAssets();
  }, [accessToken, titleId, loadTitleAndAssets]);

  async function refreshAssetsOnly() {
    if (!titleId) return;
    setLoadingAssets(true);
    try {
      const assetsRes = await createAdminApiClient().adminListTitleAssets(titleId);
      setTitleAssets(assetsRes.data);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Unable to refresh media assets.",
      );
    } finally {
      setLoadingAssets(false);
    }
  }

  async function handleUpdateTitle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!titleRecord) return;
    setErrorMessage(null);
    setStatusMessage(null);
    if (!editSlug.trim() || !editTitleText.trim()) {
      setErrorMessage("Edit slug and title are required.");
      return;
    }
    setBusy(true);
    try {
      const res = await createAdminApiClient().adminUpdateTitle(titleRecord.id, {
        slug: editSlug.trim(),
        type: editType,
        ...(editParentId.trim() ? { parentTitleId: editParentId.trim() } : { parentTitleId: null }),
        title: editTitleText.trim(),
        synopsis: editSynopsis.trim() || null,
        maturityRating: editMaturity.trim() || "pg13",
        genres: parseCsvList(editGenresText),
        castCrew: parseCastCrewLines(editCastCrewText),
        relatedTitleIds: parseCsvList(editRelatedIdsText),
        // Live TV fields persist only for live_tv titles; empty clears them.
        ...(editType === "live_tv"
          ? {
              streamUrl: streamUrl.trim() || null,
              channelNumber: channelNumber.trim() || null,
            }
          : {}),
        version: titleRecord.version ?? 1,
      });
      hydrateTitleFields(res.data);
      setStatusMessage(`Updated title ${res.data.title} (v${res.data.version ?? 1}).`);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        setErrorMessage("Version conflict: reload the latest version before saving.");
      } else {
        setErrorMessage(err instanceof ApiClientError ? err.message : "Update title failed.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleUploadAsset() {
    if (!titleRecord) return;
    setErrorMessage(null);
    setStatusMessage(null);
    const { filename, contentType } = buildAssetUploadMeta(
      titleRecord.id,
      titleRecord.title,
      assetKind,
    );
    try {
      const res = await createAdminApiClient().adminCreateAssetUploadUrl({
        titleId: titleRecord.id,
        kind: assetKind,
        filename,
        contentType,
        byteSize: 1024000,
        checksum: `sha256:${titleRecord.id.slice(0, 8)}:${assetKind}`,
      });
      setStatusMessage(`Upload queued (${assetKind}) for ${titleRecord.title}: ${res.storageKey}`);
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Asset upload init failed.");
    }
  }

  async function handleSaveTerritory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!titleRecord) return;
    setErrorMessage(null);
    setStatusMessage(null);
    const code = countryCode.trim().toUpperCase();
    if (code.length !== 2) {
      setErrorMessage("Territory country code must be 2 letters (e.g., US).");
      return;
    }
    setBusy(true);
    try {
      const res = await createAdminApiClient().adminUpsertTerritoryRight(titleRecord.id, {
        countryCode: code,
        accessType,
        isAllowed: isTerritoryAllowed,
      });
      const entry = `${res.data.countryCode} (${res.data.accessType}, ${res.data.isAllowed ? "allowed" : "blocked"})`;
      setSavedTerritories((prev) => [entry, ...prev.filter((x) => !x.startsWith(`${res.data.countryCode} (`))]);
      setStatusMessage(
        `Territory ${res.data.countryCode} (${res.data.accessType}) saved for ${titleRecord.title}.`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Saving territory right failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleTransition(targetStatus: string) {
    if (!titleRecord) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setBusy(true);
    try {
      const publishAt =
        targetStatus === "scheduled" && schedulePublishAt.trim()
          ? schedulePublishAt.trim()
          : undefined;
      const res = await createAdminApiClient().adminTransitionTitle(titleRecord.id, {
        targetStatus,
        ...(publishAt ? { publishAt } : {}),
      });
      setTitleRecord((prev) => (prev ? { ...prev, ...res.data } : prev));
      setStatusMessage(`Title ${titleRecord.title} moved to ${targetStatus}.`);
    } catch (err) {
      if (err instanceof ApiClientError) {
        const blockers = Array.isArray(err.details?.blockers)
          ? ` (${err.details.blockers.join(", ")})`
          : "";
        setErrorMessage(`${err.message}${blockers}`);
      } else {
        setErrorMessage("Transition failed.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handlePreview() {
    if (!titleRecord) return;
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const grant = await createAdminApiClient().adminPreviewPlayback(titleRecord.id, "hls");
      setPreviewUrl(grant.streamUrl);
      setStatusMessage(`Preview authorized for ${titleRecord.title} until ${grant.expiresAt}.`);
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Preview authorization failed.");
    }
  }

  const readyAssetCount = titleAssets.filter((a) => a.processingStatus === "ready").length;

  return (
    <AdminShell
      title={titleRecord ? `Edit Media: ${titleRecord.title}` : "Edit Media"}
      requiredRoles={["content_editor", "reviewer_publisher", "super_admin"]}
    >
      <div className="admin-stack-lg">
        {/* StreamIt-Inspired Top << Back Bar & Media Identity Header */}
        <section className="td-card admin-edit-hero">
          <div className="admin-edit-hero-left">
            <Link
              href={titleRecord ? mediaLibraryForType(titleRecord.type).route : "/content"}
              className="admin-back-link"
              data-hint="Return to the media library"
            >
              &laquo; Back to {titleRecord ? mediaLibraryForType(titleRecord.type).label : "Content Studio"}
            </Link>
            {titleRecord ? (
              <div className="admin-media-title-row">
                <strong className="admin-hero-title">{titleRecord.title}</strong>
                <BadgeTag tone="neutral">{titleRecord.type}</BadgeTag>
                <BadgeTag tone={statusBadgeTone(titleRecord.editorialStatus)}>
                  {titleRecord.editorialStatus ?? "draft"}
                </BadgeTag>
                <BadgeTag tone="neutral">v{titleRecord.version ?? 1}</BadgeTag>
              </div>
            ) : null}
          </div>

          {titleRecord ? (
            <div className="admin-toolbar-group">
              <Button
                variant="secondary"
                hint="Reload latest title metadata and assets"
                onClick={() => void loadTitleAndAssets()}
              >
                Reload Latest
              </Button>
              <Button
                variant="ghost"
                hint="Authorize preview playback stream"
                onClick={() => void handlePreview()}
              >
                Preview Stream
              </Button>
            </div>
          ) : null}
        </section>

        {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
        {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}

        {loading ? (
          <Card title="Loading Media">
            <Skeleton height={140} label="Loading media details" />
          </Card>
        ) : loadError ? (
          <Toast tone="danger" message={loadError} />
        ) : titleRecord ? (
          <>
            {/* StreamIt-Inspired Multi-Tab Navigation Strip */}
            <nav
              aria-label="Edit media sections"
              role="tablist"
              className="admin-tabs"
              onKeyDown={(e) => {
                // APG tab pattern: Left/Right arrows move between tabs (deep-scan fix).
                if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                const currentIndex = EDIT_TABS.findIndex((t) => t.id === activeTab);
                const dir = e.key === "ArrowRight" ? 1 : -1;
                const nextIndex =
                  (currentIndex + dir + EDIT_TABS.length) % EDIT_TABS.length;
                const nextTab = EDIT_TABS[nextIndex]!;
                setActiveTab(nextTab.id);
                document.getElementById(`tab-${nextTab.id}`)?.focus();
              }}
            >
              {EDIT_TABS.map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    id={`tab-${tab.id}`}
                    aria-selected={selected}
                    aria-controls={`panel-${tab.id}`}
                    tabIndex={selected ? 0 : -1}
                    className="admin-tab"
                    data-active={selected ? "true" : "false"}
                    onClick={() => setActiveTab(tab.id)}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>

            {activeTab === "metadata" ? (
              <section
                id="panel-metadata"
                role="tabpanel"
                aria-labelledby="tab-metadata"
                className="td-card"
              >
                <Card title={`Metadata & Cast (v${titleRecord.version ?? 1})`}>
                  <form onSubmit={(e) => void handleUpdateTitle(e)} className="admin-form-grid-2">
                    <label htmlFor="edit-title-type" className="td-field">
                      <span className="td-label">Edit title type</span>
                      <select
                        id="edit-title-type"
                        className="td-input"
                        value={editType}
                        onChange={(e) => setEditType(e.target.value as TitleType)}
                      >
                        {mediaLibraryForType(titleRecord.type).types.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </label>
                    {(editType === "season" || editType === "episode") ? (
                      <Input
                        label="Parent series/season ID"
                        name="editParentTitleId"
                        value={editParentId}
                        onChange={(e) => setEditParentId(e.target.value)}
                        placeholder="UUID of the parent series or season"
                      />
                    ) : null}
                    {editType === "live_tv" ? (
                      <>
                        <Input
                          label="Live stream URL"
                          name="editStreamUrl"
                          value={streamUrl}
                          onChange={(e) => setStreamUrl(e.target.value)}
                          placeholder="https://…/playlist.m3u8"
                        />
                        <Input
                          label="Channel number"
                          name="editChannelNumber"
                          value={channelNumber}
                          onChange={(e) => setChannelNumber(e.target.value)}
                          placeholder="e.g. 101"
                        />
                      </>
                    ) : null}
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
                        rows={3}
                        className="td-input"
                        value={editCastCrewText}
                        onChange={(e) => setEditCastCrewText(e.target.value)}
                      />
                    </label>
                    <div className="admin-edit-footer admin-col-span-2">
                      <Link
                        href={mediaLibraryForType(titleRecord.type).route}
                        className="admin-header-chip-btn"
                      >
                        Cancel
                      </Link>
                      <Button type="submit" loading={busy} hint="Persist metadata changes">
                        Save Title Changes
                      </Button>
                    </div>
                  </form>
                </Card>
              </section>
            ) : null}

            {activeTab === "assets" ? (
              <section
                id="panel-assets"
                role="tabpanel"
                aria-labelledby="tab-assets"
                className="td-card"
              >
                <Card title={`Media Assets: ${titleRecord.title}`}>
                  <div className="admin-stack-md">
                    <div className="admin-filter-row">
                      <label htmlFor="upload-asset-kind" className="td-field">
                        <span className="td-label">Upload asset kind</span>
                        <select
                          id="upload-asset-kind"
                          className="td-input"
                          value={assetKind}
                          onChange={(e) => setAssetKind(e.target.value as AssetKindOption)}
                        >
                          {ASSET_KINDS.map((k) => (
                            <option key={k} value={k}>
                              {k}
                            </option>
                          ))}
                        </select>
                      </label>
                      <Button
                        variant="secondary"
                        hint={`Queue ${assetKind} upload for ${titleRecord.title}`}
                        onClick={() => void handleUploadAsset()}
                      >
                        Queue Upload ({assetKind})
                      </Button>
                      <Button variant="ghost" onClick={() => void refreshAssetsOnly()}>
                        Refresh Assets
                      </Button>
                    </div>

                    {loadingAssets ? (
                      <Skeleton height={44} />
                    ) : titleAssets.length === 0 ? (
                      <p style={{ margin: 0 }}>
                        No assets uploaded yet for {titleRecord.title}.
                      </p>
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

                    {previewUrl ? (
                      <video
                        aria-label="Admin preview player"
                        src={previewUrl}
                        controls
                        style={{ width: "100%", maxHeight: "340px", background: "#000" }}
                      />
                    ) : null}
                  </div>
                </Card>
              </section>
            ) : null}

            {activeTab === "territories" ? (
              <section
                id="panel-territories"
                role="tabpanel"
                aria-labelledby="tab-territories"
                className="td-card"
              >
                <Card title={`Territory Rights: ${titleRecord.title}`}>
                  <div className="admin-stack-md">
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
                      <div className="admin-edit-footer admin-col-span-2">
                        <Button type="submit" loading={busy} hint="Upsert territory licensing rule">
                          Save Territory Right
                        </Button>
                      </div>
                    </form>

                    {savedTerritories.length > 0 ? (
                      <div className="admin-hero-badges">
                        {savedTerritories.map((entry) => (
                          <BadgeTag key={entry} tone="success">
                            {entry}
                          </BadgeTag>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </Card>
              </section>
            ) : null}

            {activeTab === "publishing" ? (
              <section
                id="panel-publishing"
                role="tabpanel"
                aria-labelledby="tab-publishing"
                className="td-card"
              >
                <Card title={`Editorial Workflow (WF-001): ${titleRecord.title}`}>
                  <div className="admin-stack-md">
                    <FooterMetaStrip
                      items={[
                        `Current state: ${titleRecord.editorialStatus ?? "draft"}`,
                        `Metadata: ${titleRecord.title && titleRecord.slug ? "ready" : "incomplete"}`,
                        `Ready assets: ${readyAssetCount} of ${titleAssets.length}`,
                      ]}
                    />

                    <Input
                      label="Schedule publishAt (ISO, optional)"
                      name="schedulePublishAt"
                      value={schedulePublishAt}
                      onChange={(e) => setSchedulePublishAt(e.target.value)}
                      placeholder="2026-12-20T00:00:00Z"
                    />

                    <div className="admin-toolbar-group">
                      <Button
                        variant="secondary"
                        disabled={busy}
                        hint="Move draft to editorial review"
                        onClick={() => void handleTransition("review")}
                      >
                        Submit Review
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={busy}
                        hint="Mark reviewed title approved"
                        onClick={() => void handleTransition("approved")}
                      >
                        Approve
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={busy}
                        hint="Schedule future release timestamp"
                        onClick={() => void handleTransition("scheduled")}
                      >
                        Schedule
                      </Button>
                      <Button
                        disabled={busy}
                        hint="Publish title live to catalog"
                        onClick={() => void handleTransition("published")}
                      >
                        Publish
                      </Button>
                      {/* CR-032 deep-scan fix: Archive affordance removed from the UI
                          (backend `archived` enum retained for stored rows only). */}
                    </div>
                  </div>
                </Card>
              </section>
            ) : null}
          </>
        ) : null}
      </div>
    </AdminShell>
  );
}
