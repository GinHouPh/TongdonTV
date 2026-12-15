"use client";

import { useCallback, useEffect, useState, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  ExperienceFooterConfigDto,
  ExperiencePlatform,
  ExperiencePopupDto,
  ExperienceThemePresetDto,
} from "@tongdontv/react-shared-models";
import { Button, Card, Input, Skeleton, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import {
  DEFAULT_FOOTER_CONFIG,
  EXPERIENCE_PLATFORMS,
  asPlatformTarget,
} from "@/lib/experience-helpers";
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
  const [footer, setFooter] = useState<ExperienceFooterConfigDto>(DEFAULT_FOOTER_CONFIG);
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
      setFooter(res.footer ?? DEFAULT_FOOTER_CONFIG);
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

  function addFooterColumn() {
    setFooter((prev) => ({
      ...prev,
      columns: [
        ...prev.columns,
        {
          id: `col-${Date.now().toString(36)}`,
          title: "Explore",
          links: [{ id: `lnk-${Date.now().toString(36)}`, label: "Help Center", href: "/p/help" }],
        },
      ],
    }));
  }

  function addFooterLink(colIndex: number) {
    setFooter((prev) => ({
      ...prev,
      columns: prev.columns.map((col, idx) =>
        idx === colIndex
          ? {
              ...col,
              links: [
                ...col.links,
                { id: `lnk-${Date.now().toString(36)}`, label: "New Link", href: "/p/home" },
              ],
            }
          : col,
      ),
    }));
  }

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
        footer,
        publish,
      });
      setTheme(saved.theme);
      setPopups(saved.popups);
      if (saved.footer) setFooter(saved.footer);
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
    <AdminShell title="Footer & Appearance" requiredRoles={["content_editor", "super_admin"]}>
      <div style={{ display: "grid", gap: "16px" }}>
        {/* Footer Builder Card */}
        <Card title="Client Footer Builder (Company Info &amp; Quick Links)">
          <div style={{ display: "grid", gap: "14px" }}>
            <div className="exp-section-fields">
              <Input
                label="Company / Brand Name"
                name="companyName"
                value={footer.companyName}
                onChange={(e) => setFooter({ ...footer, companyName: e.target.value })}
              />
              <Input
                label="Variable Copyright Text"
                name="copyrightText"
                value={footer.copyrightText}
                onChange={(e) => setFooter({ ...footer, copyrightText: e.target.value })}
              />
            </div>

            <Input
              label="Company Description / Tagline"
              name="companyDescription"
              value={footer.companyDescription}
              onChange={(e) => setFooter({ ...footer, companyDescription: e.target.value })}
            />

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
              <strong>Footer Link Columns ({footer.columns.length})</strong>
              <Button type="button" variant="secondary" onClick={addFooterColumn}>
                Add Footer Column
              </Button>
            </div>

            <div style={{ display: "grid", gap: "10px", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
              {footer.columns.map((col, colIdx) => (
                <div key={col.id} className="exp-section-card">
                  <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                    <input
                      aria-label={`Column ${colIdx + 1} heading`}
                      value={col.title}
                      onChange={(e) =>
                        setFooter((prev) => ({
                          ...prev,
                          columns: prev.columns.map((c, idx) =>
                            idx === colIdx ? { ...c, title: e.target.value } : c,
                          ),
                        }))
                      }
                      style={{ flex: 1 }}
                    />
                    <button
                      type="button"
                      className="admin-header-chip-btn"
                      onClick={() =>
                        setFooter((prev) => ({
                          ...prev,
                          columns: prev.columns.filter((_, idx) => idx !== colIdx),
                        }))
                      }
                    >
                      Remove
                    </button>
                  </div>

                  {col.links.map((lnk, lnkIdx) => (
                    <div key={lnk.id} style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                      <input
                        aria-label={`Link label ${colIdx + 1}-${lnkIdx + 1}`}
                        value={lnk.label}
                        onChange={(e) =>
                          setFooter((prev) => ({
                            ...prev,
                            columns: prev.columns.map((c, ci) =>
                              ci === colIdx
                                ? {
                                    ...c,
                                    links: c.links.map((l, li) =>
                                      li === lnkIdx ? { ...l, label: e.target.value } : l,
                                    ),
                                  }
                                : c,
                            ),
                          }))
                        }
                        style={{ flex: 1, minWidth: "90px" }}
                      />
                      <input
                        aria-label={`Link href ${colIdx + 1}-${lnkIdx + 1}`}
                        value={lnk.href}
                        onChange={(e) =>
                          setFooter((prev) => ({
                            ...prev,
                            columns: prev.columns.map((c, ci) =>
                              ci === colIdx
                                ? {
                                    ...c,
                                    links: c.links.map((l, li) =>
                                      li === lnkIdx ? { ...l, href: e.target.value } : l,
                                    ),
                                  }
                                : c,
                            ),
                          }))
                        }
                        style={{ flex: 1, minWidth: "90px" }}
                      />
                      <button
                        type="button"
                        className="admin-header-chip-btn"
                        onClick={() =>
                          setFooter((prev) => ({
                            ...prev,
                            columns: prev.columns.map((c, ci) =>
                              ci === colIdx
                                ? { ...c, links: c.links.filter((_, li) => li !== lnkIdx) }
                                : c,
                            ),
                          }))
                        }
                      >
                        ×
                      </button>
                    </div>
                  ))}

                  <Button type="button" variant="secondary" onClick={() => addFooterLink(colIdx)}>
                    + Add Footer Link
                  </Button>
                </div>
              ))}
            </div>

            <div data-testid="client-footer-preview" className="exp-client-footer-preview">
              <div>
                <strong>{footer.companyName}</strong>
                <p style={{ margin: "4px 0", fontSize: "0.82rem", color: "var(--text-muted)" }}>
                  {footer.companyDescription}
                </p>
                <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                  {footer.copyrightText}
                </span>
              </div>
              {footer.columns.map((col) => (
                <div key={col.id} style={{ display: "grid", gap: "4px", alignContent: "start" }}>
                  <strong style={{ fontSize: "0.82rem" }}>{col.title}</strong>
                  {col.links.map((l) => (
                    <span key={l.id} style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                      {l.label} ({l.href})
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </Card>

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
