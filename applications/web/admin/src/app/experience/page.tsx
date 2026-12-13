"use client";

import { useCallback, useEffect, useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type { HomeExperienceDto } from "@tongdontv/react-shared-models";
import { Button, Card, Input, Skeleton, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import { useBookmarkableFilters } from "@/lib/url-filters";
import { useAdminSessionStore } from "@/stores/admin-session-store";

type PlatformTarget = "all" | "web" | "mobile" | "desktop" | "tv";

const DEFAULT_EXPERIENCE_FILTERS = {
  platform: "web",
};

function asPlatformTarget(value: string): PlatformTarget {
  if (value === "all" || value === "web" || value === "mobile" || value === "desktop" || value === "tv") {
    return value;
  }
  return "web";
}

export default function ExperienceBuilderPage(): JSX.Element {
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const { filters, setFilter } = useBookmarkableFilters(DEFAULT_EXPERIENCE_FILTERS);
  const platform = asPlatformTarget(filters.platform);

  const [experience, setExperience] = useState<HomeExperienceDto>({ hero: null, rails: [] });
  const [loadingExperience, setLoadingExperience] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [railTitle, setRailTitle] = useState("Featured Tonight");
  const [titleIdsCsv, setTitleIdsCsv] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadExperience = useCallback(async () => {
    setLoadingExperience(true);
    setLoadError(null);
    try {
      const res = await createAdminApiClient().adminGetExperience();
      setExperience(res);
    } catch (err) {
      setLoadError(
        err instanceof ApiClientError ? err.message : "Failed to load CMS experience.",
      );
    } finally {
      setLoadingExperience(false);
    }
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    setLoadingExperience(true);
    setLoadError(null);
    createAdminApiClient()
      .adminGetExperience()
      .then((res) => {
        if (active) setExperience(res);
      })
      .catch((err) => {
        if (active) {
          setLoadError(
            err instanceof ApiClientError ? err.message : "Failed to load CMS experience.",
          );
        }
      })
      .finally(() => {
        if (active) setLoadingExperience(false);
      });
    return () => {
      active = false;
    };
  }, [accessToken]);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    const ids = titleIdsCsv
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    setBusy(true);
    try {
      const updated = await createAdminApiClient().adminUpdateExperience({
        platform,
        publish: true,
        layoutJson: {
          hero: ids[0] ? { titleId: ids[0] } : null,
          rails: [
            {
              id: "11111111-1111-4111-8111-111111111111",
              title: railTitle.trim() || "Featured",
              titleIds: ids,
            },
          ],
        },
      });
      setExperience(updated);
      setStatusMessage("Experience configuration published.");
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Failed to save experience.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminShell title="Experience Rail Builder" requiredRoles={["content_editor", "super_admin"]}>
      <div style={{ display: "grid", gap: "16px" }}>
        <Toast
          tone="info"
          message="DR-002: Placement does not publish. Unpublished or geo-blocked titles placed into rails are filtered automatically from public APIs."
        />
        <Card title="Homepage Rails Configuration">
          <form onSubmit={(e) => void handleSave(e)} style={{ display: "grid", gap: "12px" }}>
            <label htmlFor="platform-select" style={{ display: "grid", gap: "6px" }}>
              <span>Target platform</span>
              <select
                id="platform-select"
                value={platform}
                onChange={(e) => setFilter("platform", asPlatformTarget(e.target.value))}
                style={{ padding: "8px", borderRadius: "6px" }}
              >
                <option value="all">All Platforms</option>
                <option value="web">Consumer Web</option>
                <option value="mobile">Mobile</option>
                <option value="desktop">Desktop</option>
                <option value="tv">TV</option>
              </select>
            </label>
            <Input
              label="Featured rail title"
              name="railTitle"
              value={railTitle}
              onChange={(e) => setRailTitle(e.target.value)}
            />
            <Input
              label="Placed Title IDs (comma-separated UUIDs)"
              name="titleIds"
              value={titleIdsCsv}
              onChange={(e) => setTitleIdsCsv(e.target.value)}
            />
            {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}
            {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
            <Button type="submit" loading={busy}>
              Save &amp; Publish Experience
            </Button>
          </form>
        </Card>

        <Card title={`Device Layout Preview (${platform.toUpperCase()})`}>
          {loadingExperience ? (
            <div aria-busy="true" style={{ display: "grid", gap: "8px" }}>
              <Skeleton height={48} />
              <Skeleton height={48} />
            </div>
          ) : loadError ? (
            <div style={{ display: "grid", gap: "10px" }}>
              <Toast tone="danger" message={loadError} />
              <div>
                <Button variant="secondary" onClick={() => void loadExperience()}>
                  Retry Loading Experience
                </Button>
              </div>
            </div>
          ) : platform === "tv" ? (
            <div className="tv-safe-frame" data-testid="device-preview-tv">
              <strong>10-Foot TV Safe-Area Preview (5% overscan margin · D-Pad Focus)</strong>
              {experience.rails.length === 0 ? (
                <p style={{ margin: 0 }}>No TV rails published yet.</p>
              ) : (
                experience.rails.map((rail) => (
                  <div key={rail.id} style={{ display: "grid", gap: "8px" }}>
                    <div>
                      <strong>{rail.title}</strong>
                    </div>
                    <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                      {rail.items.map((item) => (
                        <div key={item.id} className="tv-focus-card" tabIndex={0}>
                          <strong>{item.title}</strong>
                          <div style={{ fontSize: "0.875rem", color: "var(--text-muted)" }}>
                            16:9 TV Card · {item.maturityRating}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div data-testid={`device-preview-${platform}`} style={{ display: "grid", gap: "8px" }}>
              <p style={{ margin: 0, color: "var(--text-muted)" }}>
                Rendering {platform} layout preview ({experience.rails.length} rail(s))
              </p>
              {experience.rails.length === 0 ? (
                <p style={{ margin: 0 }}>No rails published yet.</p>
              ) : (
                <ul>
                  {experience.rails.map((rail) => (
                    <li key={rail.id}>
                      <strong>{rail.title}</strong> — {rail.items.length} placed item(s)
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </Card>
      </div>
    </AdminShell>
  );
}
