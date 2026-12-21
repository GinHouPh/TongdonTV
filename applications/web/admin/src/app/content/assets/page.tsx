"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type { MediaAssetItemDto, TitleDetailDto } from "@tongdontv/react-shared-models";
import { BadgeTag, Button, Card, Input, Skeleton, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { ImportDownloadIcon } from "@/components/admin-icons";
import { createAdminApiClient } from "@/lib/api";
import { ASSET_KINDS, buildAssetUploadMeta, type AssetKindOption } from "@/lib/content-helpers";
import { useAdminSessionStore } from "@/stores/admin-session-store";

/**
 * CR-038: Global Media & Assets Manager (replaces the dead
 * `/content?section=assets` link). Lists catalog titles, shows each title's
 * assets in a processing drawer, and uploads any asset kind through the
 * existing presigned multi-kind upload flow (`/admin/assets/upload-url`).
 */
function describeError(err: unknown, fallback: string): string {
  return err instanceof ApiClientError ? err.message : fallback;
}

export default function MediaAssetsManagerPage(): JSX.Element {
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const [titles, setTitles] = useState<TitleDetailDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [drawerTitle, setDrawerTitle] = useState<TitleDetailDto | null>(null);
  const [assets, setAssets] = useState<MediaAssetItemDto[]>([]);
  const [assetsLoading, setAssetsLoading] = useState(false);
  const [uploadKind, setUploadKind] = useState<AssetKindOption>("video_source");
  const [uploading, setUploading] = useState(false);

  const loadTitles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await createAdminApiClient().adminListTitles({ page: 1, limit: 100 });
      setTitles(res.data);
    } catch (err) {
      setError(describeError(err, "Unable to load catalog titles."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    void loadTitles();
  }, [accessToken, loadTitles]);

  const filteredTitles = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return titles;
    return titles.filter(
      (t) => t.title.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q),
    );
  }, [titles, query]);

  async function openDrawer(title: TitleDetailDto) {
    setDrawerTitle(title);
    setAssets([]);
    setAssetsLoading(true);
    setError(null);
    try {
      const res = await createAdminApiClient().adminListTitleAssets(title.id);
      setAssets(res.data);
    } catch (err) {
      setError(describeError(err, "Unable to load assets for this title."));
    } finally {
      setAssetsLoading(false);
    }
  }

  async function refreshAssets(titleId: string) {
    const res = await createAdminApiClient().adminListTitleAssets(titleId);
    setAssets(res.data);
  }

  async function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !drawerTitle) return;
    setUploading(true);
    setError(null);
    setStatusMessage(null);
    try {
      let checksum = `sha256:${drawerTitle.id.slice(0, 8)}:${uploadKind}`;
      try {
        const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
        checksum = `sha256:${[...new Uint8Array(digest)]
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("")}`;
      } catch {
        // Non-secure context: keep the placeholder checksum.
      }
      const meta = buildAssetUploadMeta(drawerTitle.id, drawerTitle.title, uploadKind);
      const res = await createAdminApiClient().adminCreateAssetUploadUrl({
        titleId: drawerTitle.id,
        kind: uploadKind,
        filename: file.name,
        contentType: file.type || meta.contentType,
        byteSize: file.size,
        checksum,
      });
      const put = await fetch(res.uploadUrl, {
        method: "PUT",
        headers: { "content-type": file.type || "application/octet-stream" },
        body: file,
      });
      if (!put.ok) {
        throw new Error(`Storage upload failed (${put.status}). The presigned URL may have expired.`);
      }
      setStatusMessage(
        `Uploaded ${file.name} (${uploadKind}) for ${drawerTitle.title}: ${res.storageKey}.` +
          (uploadKind === "video_source" ? " FFmpeg packaging has been queued." : ""),
      );
      await refreshAssets(drawerTitle.id);
    } catch (err) {
      setError(describeError(err, "Asset upload failed."));
    } finally {
      setUploading(false);
    }
  }

  return (
    <AdminShell
      title="Media Assets Manager"
      requiredRoles={["content_editor", "reviewer_publisher", "super_admin"]}
    >
      <div className="admin-stack-lg" data-testid="media-assets-manager">
        <Toast
          tone="info"
          message="Presigned multi-kind upload (video_source, audio, subtitle, poster, backdrop, tv_artwork). Asset processing runs asynchronously in the media queue."
        />

        {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
        {error ? <Toast tone="danger" message={error} /> : null}

        <Card title="Global Media & Assets">
          <div className="admin-stack-md">
            <div className="admin-toolbar-group">
              <input
                type="search"
                aria-label="Search titles for asset management"
                className="td-input"
                placeholder="Search title or slug..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                style={{ maxWidth: 320 }}
              />
              <Button variant="secondary" onClick={() => void loadTitles()} loading={loading}>
                Refresh
              </Button>
            </div>

            {loading ? (
              <Skeleton height={120} label="Loading catalog titles" />
            ) : filteredTitles.length === 0 ? (
              <p className="admin-muted-small">No titles found.</p>
            ) : (
              <div className="admin-table-scroll">
                <table className="admin-table-clean admin-media-table">
                  <thead>
                    <tr>
                      <th scope="col">Title</th>
                      <th scope="col">Type</th>
                      <th scope="col">Status</th>
                      <th scope="col">Assets</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTitles.map((t) => (
                      <tr key={t.id}>
                        <td>
                          <Link href={`/content/${t.id}`} className="admin-media-title-link">
                            {t.title}
                          </Link>
                        </td>
                        <td>
                          <BadgeTag tone="neutral">{t.type}</BadgeTag>
                        </td>
                        <td>
                          <BadgeTag tone="neutral">{t.editorialStatus ?? "draft"}</BadgeTag>
                        </td>
                        <td>
                          <Button
                            variant="secondary"
                            aria-label={`Open asset drawer for ${t.title}`}
                            onClick={() => void openDrawer(t)}
                          >
                            Open Drawer
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Card>

        {drawerTitle ? (
          <div className="admin-filter-drawer-backdrop">
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Asset Processing Drawer: ${drawerTitle.title}`}
              className="admin-filter-drawer"
              data-testid="asset-processing-drawer"
            >
              <div className="admin-popover-head">
                <h2 className="admin-section-title">Assets · {drawerTitle.title}</h2>
                <button
                  type="button"
                  className="admin-close-btn"
                  aria-label="Close asset drawer"
                  onClick={() => setDrawerTitle(null)}
                >
                  ×
                </button>
              </div>

              <div className="admin-stack-md">
                <label htmlFor="asset-upload-kind" className="td-field">
                  <span className="td-label">Asset kind</span>
                  <select
                    id="asset-upload-kind"
                    className="td-input"
                    value={uploadKind}
                    onChange={(e) => setUploadKind(e.target.value as AssetKindOption)}
                  >
                    {ASSET_KINDS.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="admin-header-chip-btn" style={{ cursor: "pointer" }}>
                  <ImportDownloadIcon />
                  <span>{uploading ? "Uploading…" : "Upload file"}</span>
                  <input
                    type="file"
                    aria-label="Upload asset file"
                    hidden
                    disabled={uploading}
                    onChange={(e) => void handleUpload(e)}
                  />
                </label>

                {assetsLoading ? (
                  <Skeleton height={80} label="Loading assets" />
                ) : assets.length === 0 ? (
                  <p className="admin-muted-small">No assets uploaded for this title yet.</p>
                ) : (
                  <div className="admin-stack-sm">
                    {assets.map((a) => (
                      <div key={a.id} className="exp-picker-row">
                        <div>
                          <strong>{a.kind}</strong>
                          <div className="admin-media-meta">{a.storageKey}</div>
                          <div className="admin-media-meta">
                            {a.processingStatus}
                            {a.durationSeconds ? ` · ${a.durationSeconds}s` : ""}
                          </div>
                        </div>
                        <BadgeTag tone="neutral">{a.processingStatus}</BadgeTag>
                      </div>
                    ))}
                  </div>
                )}

                <Input
                  label="Title"
                  name="assetDrawerTitle"
                  value={drawerTitle.title}
                  readOnly
                />
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </AdminShell>
  );
}
