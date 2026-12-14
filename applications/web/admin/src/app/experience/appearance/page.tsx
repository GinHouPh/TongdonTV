"use client";

import { useCallback, useEffect, useState, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  ExperiencePlatform,
  ExperiencePopupDto,
  ExperienceThemePresetDto,
} from "@tongdontv/react-shared-models";
import { Button, Card, Input, Skeleton, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import { EXPERIENCE_PLATFORMS, asPlatformTarget } from "@/lib/experience-helpers";
import { useAdminSessionStore } from "@/stores/admin-session-store";

const THEME_PRESETS: readonly ExperienceThemePresetDto[] = [
  {
    presetName: "Editorial Crimson Dark",
    accentColor: "#D90429",
    surfaceMode: "dark",
    bannerText: "",
  },
  {
    presetName: "Midnight Sapphire Dark",
    accentColor: "#2563EB",
    surfaceMode: "dark",
    bannerText: "",
  },
  {
    presetName: "Daylight Clean",
    accentColor: "#D90429",
    surfaceMode: "light",
    bannerText: "",
  },
];

export default function ExperienceAppearancePage(): JSX.Element {
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const [platform, setPlatform] = useState<ExperiencePlatform>("all");
  const [theme, setTheme] = useState<ExperienceThemePresetDto>(THEME_PRESETS[0]!);
  const [popups, setPopups] = useState<ExperiencePopupDto[]>([]);
  const [version, setVersion] = useState(0);
  const [status, setStatus] = useState<"draft" | "published">("draft");

  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadAppearance = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await createAdminApiClient().adminGetExperienceAppearance(platform);
      setTheme(res.theme);
      setPopups(res.popups ?? []);
      setVersion(res.version ?? 0);
      setStatus(res.status ?? "draft");
    } catch (err) {
      setLoadError(
        err instanceof ApiClientError ? err.message : "Failed to load appearance configuration.",
      );
    } finally {
      setLoading(false);
    }
  }, [platform]);

  useEffect(() => {
    if (!accessToken) return;
    void loadAppearance();
  }, [accessToken, loadAppearance]);

  function addPopup() {
    setPopups((prev) => [
      ...prev,
      {
        id: `pop-${Date.now().toString(36)}`,
        title: "Premiere Announcement",
        message: "Watch our newest original film this weekend.",
        ctaLabel: "Watch Trailer",
        ctaHref: "/browse",
        validFrom: null,
        validUntil: null,
        isActive: true,
      },
    ]);
  }

  function updatePopup(index: number, patch: Partial<ExperiencePopupDto>) {
    setPopups((prev) => prev.map((p, idx) => (idx === index ? { ...p, ...patch } : p)));
  }

  async function saveAppearance(publish: boolean) {
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const saved = await createAdminApiClient().adminUpdateExperienceAppearance({
        platform,
        theme,
        popups,
        publish,
      });
      setTheme(saved.theme);
      setPopups(saved.popups);
      setVersion(saved.version);
      setStatus(saved.status);
      setStatusMessage(
        publish
          ? `Appearance & popups published (v${saved.version}).`
          : `Appearance draft saved (v${saved.version}).`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to save appearance settings.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminShell title="Themes & Popups" requiredRoles={["content_editor", "super_admin"]}>
      <div style={{ display: "grid", gap: "16px" }}>
        <Card title="Design Token Theme &amp; Announcement Strip">
          {loading ? (
            <div aria-busy="true" style={{ display: "grid", gap: "8px" }}>
              <Skeleton height={48} />
              <Skeleton height={48} />
            </div>
          ) : loadError ? (
            <div style={{ display: "grid", gap: "10px" }}>
              <Toast tone="danger" message={loadError} />
              <Button variant="secondary" onClick={() => void loadAppearance()}>
                Retry
              </Button>
            </div>
          ) : (
            <div style={{ display: "grid", gap: "14px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
                <label htmlFor="appearance-platform-select" style={{ display: "grid", gap: "6px" }}>
                  <span>Target platform</span>
                  <select
                    id="appearance-platform-select"
                    value={platform}
                    onChange={(e) => setPlatform(asPlatformTarget(e.target.value))}
                  >
                    {EXPERIENCE_PLATFORMS.map((p) => (
                      <option key={p} value={p}>
                        {p === "all" ? "All Platforms" : p.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </label>

                <span className={`admin-status-pill admin-status-pill--${status === "published" ? "live" : "partial"}`}>
                  {status.toUpperCase()} · v{version}
                </span>
              </div>

              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {THEME_PRESETS.map((preset) => (
                  <Button
                    key={preset.presetName}
                    type="button"
                    variant={theme.presetName === preset.presetName ? "primary" : "secondary"}
                    onClick={() =>
                      setTheme((prev) => ({
                        ...preset,
                        bannerText: prev.bannerText,
                        ...(prev.bannerHref ? { bannerHref: prev.bannerHref } : {}),
                      }))
                    }
                  >
                    {preset.presetName}
                  </Button>
                ))}
              </div>

              <div className="exp-section-fields">
                <Input
                  label="Theme preset name"
                  name="presetName"
                  value={theme.presetName}
                  onChange={(e) => setTheme({ ...theme, presetName: e.target.value })}
                />
                <Input
                  label="Accent color hex"
                  name="accentColor"
                  value={theme.accentColor}
                  onChange={(e) => setTheme({ ...theme, accentColor: e.target.value })}
                />
                <label style={{ display: "grid", gap: "6px" }}>
                  <span>Surface mode</span>
                  <select
                    value={theme.surfaceMode}
                    onChange={(e) =>
                      setTheme({ ...theme, surfaceMode: e.target.value as "dark" | "light" })
                    }
                  >
                    <option value="dark">Dark Surface</option>
                    <option value="light">Light Surface</option>
                  </select>
                </label>
                <Input
                  label="Announcement banner text"
                  name="bannerText"
                  value={theme.bannerText}
                  onChange={(e) => setTheme({ ...theme, bannerText: e.target.value })}
                />
              </div>

              <div
                className="exp-theme-preview-strip"
                style={{
                  borderColor: theme.accentColor,
                  background: theme.surfaceMode === "light" ? "#f4f4f6" : "#141414",
                  color: theme.surfaceMode === "light" ? "#111114" : "#f4f4f6",
                }}
              >
                <span
                  style={{
                    width: "14px",
                    height: "14px",
                    borderRadius: "999px",
                    background: theme.accentColor,
                    display: "inline-block",
                  }}
                />
                <strong>{theme.presetName}</strong>
                <span>
                  {theme.bannerText.trim() || "No active announcement strip"}
                </span>
              </div>
            </div>
          )}
        </Card>

        <Card title="Scheduled Popups &amp; Campaign Modals">
          <div style={{ display: "grid", gap: "12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
              <span style={{ color: "var(--text-muted)" }}>
                Configure promotional modals delivered to consumer apps on launch.
              </span>
              <Button type="button" variant="secondary" onClick={addPopup}>
                Add Popup Modal
              </Button>
            </div>

            {popups.length === 0 ? (
              <p style={{ margin: 0, color: "var(--text-muted)" }}>
                No scheduled popups. Click Add Popup Modal to create one.
              </p>
            ) : (
              <div style={{ display: "grid", gap: "10px" }}>
                {popups.map((popup, idx) => (
                  <div key={popup.id} className="exp-section-card">
                    <div className="exp-section-fields">
                      <label style={{ display: "grid", gap: "4px" }}>
                        <span>Popup title</span>
                        <input
                          value={popup.title}
                          onChange={(e) => updatePopup(idx, { title: e.target.value })}
                        />
                      </label>
                      <label style={{ display: "grid", gap: "4px" }}>
                        <span>Message</span>
                        <input
                          value={popup.message}
                          onChange={(e) => updatePopup(idx, { message: e.target.value })}
                        />
                      </label>
                      <label style={{ display: "grid", gap: "4px" }}>
                        <span>CTA label</span>
                        <input
                          value={popup.ctaLabel}
                          onChange={(e) => updatePopup(idx, { ctaLabel: e.target.value })}
                        />
                      </label>
                      <label style={{ display: "grid", gap: "4px" }}>
                        <span>CTA href</span>
                        <input
                          value={popup.ctaHref}
                          onChange={(e) => updatePopup(idx, { ctaHref: e.target.value })}
                        />
                      </label>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <label style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <input
                          type="checkbox"
                          checked={popup.isActive}
                          onChange={(e) => updatePopup(idx, { isActive: e.target.checked })}
                        />
                        <span>Active</span>
                      </label>
                      <button
                        type="button"
                        className="admin-header-chip-btn"
                        onClick={() => setPopups((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}
            {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}

            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              <Button
                type="button"
                variant="secondary"
                loading={busy}
                onClick={() => void saveAppearance(false)}
              >
                Save Draft
              </Button>
              <Button type="button" loading={busy} onClick={() => void saveAppearance(true)}>
                Publish Appearance
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </AdminShell>
  );
}
