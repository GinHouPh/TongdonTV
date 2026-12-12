"use client";

import { useEffect, useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type { TitleSummaryDto } from "@tongdontv/react-shared-models";
import { Button, Card, Input, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import { useAdminSessionStore } from "@/stores/admin-session-store";

export default function ContentStudioPage(): JSX.Element {
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const [titles, setTitles] = useState<TitleSummaryDto[]>([]);
  const [slug, setSlug] = useState("");
  const [titleText, setTitleText] = useState("");
  const [maturityRating, setMaturityRating] = useState("pg13");
  const [synopsis, setSynopsis] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function refreshTitles() {
    const client = createAdminApiClient();
    const res = await client.adminListTitles({ page: 1, limit: 20 });
    setTitles(res.data);
  }

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    createAdminApiClient()
      .adminListTitles({ page: 1, limit: 20 })
      .then((res) => {
        if (active) setTitles(res.data);
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(
            err instanceof ApiClientError ? err.message : "Unable to load editorial titles.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [accessToken]);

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

  async function handleTransition(id: string, title: string, targetStatus: string) {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await createAdminApiClient().adminTransitionTitle(id, { targetStatus });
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

  async function handleUploadSource(id: string, title: string) {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await createAdminApiClient().adminCreateAssetUploadUrl({
        titleId: id,
        kind: "video_source",
        filename: `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.mp4`,
        contentType: "video/mp4",
        byteSize: 1024000,
        checksum: `sha256:${id.slice(0, 8)}`,
      });
      setStatusMessage(`Upload queued for ${title}: ${res.storageKey}`);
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

        <Card title="Catalog Titles & WF-001 Workflow">
          {titles.length === 0 ? (
            <p>No titles in workspace yet.</p>
          ) : (
            <div style={{ display: "grid", gap: "12px" }}>
              {titles.map((item) => (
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
                  <div>
                    <strong>{item.title}</strong> ({item.slug} · {item.maturityRating})
                  </div>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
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
                    <Button onClick={() => void handleTransition(item.id, item.title, "published")}>
                      Publish {item.title}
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
