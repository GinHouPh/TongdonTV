"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  ExperienceHeaderActionDto,
  ExperienceHeaderConfigDto,
  ExperienceNavItemDto,
  ExperiencePageSummaryDto,
  ExperiencePlatform,
} from "@tongdontv/react-shared-models";
import { Button, Card, Input, Skeleton, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { ExperienceLayoutTransferControls } from "@/components/experience-layout-transfer";
import { NavIconPicker } from "@/components/nav-icon-picker";
import { createAdminApiClient } from "@/lib/api";
import {
  CORE_PAGE_TABS,
  DEFAULT_HEADER_CONFIG,
  EXPERIENCE_PLATFORMS,
  asPlatformTarget,
  sanitizePageSlug,
} from "@/lib/experience-helpers";
import { useAdminSessionStore } from "@/stores/admin-session-store";

export default function ExperiencePagesManagerPage(): JSX.Element {
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const [platform, setPlatform] = useState<ExperiencePlatform>("all");
  const [pages, setPages] = useState<ExperiencePageSummaryDto[]>([]);
  const [navItems, setNavItems] = useState<ExperienceNavItemDto[]>([]);
  const [header, setHeader] = useState<ExperienceHeaderConfigDto>(DEFAULT_HEADER_CONFIG);
  const [selectedSlugs, setSelectedSlugs] = useState<Set<string>>(new Set());
  const [customLinkLabel, setCustomLinkLabel] = useState("");
  const [customLinkSlug, setCustomLinkSlug] = useState("");
  const [navVersion, setNavVersion] = useState(0);
  const [navStatus, setNavStatus] = useState<"draft" | "published">("draft");
  const [newSlug, setNewSlug] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const browsablePages = useMemo(() => {
    const bySlug = new Map<string, { slug: string; label: string; status: string }>();
    for (const core of CORE_PAGE_TABS) {
      bySlug.set(core.slug, { slug: core.slug, label: core.label, status: "core" });
    }
    for (const p of pages) {
      const existing = bySlug.get(p.pageSlug);
      bySlug.set(p.pageSlug, {
        slug: p.pageSlug,
        label: existing?.label ?? (p.pageName?.trim() || p.pageSlug),
        status: p.status,
      });
    }
    return Array.from(bySlug.values());
  }, [pages]);

  const itemById = useMemo(
    () => new Map(navItems.map((i) => [i.id, i])),
    [navItems],
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const client = createAdminApiClient();
    try {
      const [pagesRes, navRes] = await Promise.all([
        platform === "all"
          ? client.adminListExperiencePages()
          : client.adminListExperiencePages(platform),
        client.adminGetExperienceNavigation(platform),
      ]);
      setPages(pagesRes.data ?? []);
      setNavItems(navRes.items ?? []);
      setHeader(navRes.header ?? DEFAULT_HEADER_CONFIG);
      setNavVersion(navRes.version ?? 0);
      setNavStatus(navRes.status ?? "draft");
    } catch (err) {
      setLoadError(
        err instanceof ApiClientError ? err.message : "Failed to load header & menu configuration.",
      );
    } finally {
      setLoading(false);
    }
  }, [platform]);

  useEffect(() => {
    if (!accessToken) return;
    void loadData();
  }, [accessToken, loadData]);

  function togglePageChoice(slug: string) {
    setSelectedSlugs((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  }

  function addSelectedPagesToMenu() {
    if (selectedSlugs.size === 0) return;
    const additions: ExperienceNavItemDto[] = [];
    for (const slug of selectedSlugs) {
      const pageMeta = browsablePages.find((b) => b.slug === slug);
      additions.push({
        id: `nav-${slug}-${Date.now().toString(36)}`,
        parentId: null,
        label: pageMeta?.label ?? slug,
        targetPageSlug: slug,
        sortOrder: navItems.length + additions.length,
        isActive: true,
        platforms: ["web", "mobile", "desktop", "tv"],
      });
    }
    setNavItems((prev) => [...prev, ...additions]);
    setSelectedSlugs(new Set());
  }

  function addCustomMenuLink() {
    if (!customLinkLabel.trim()) return;
    setNavItems((prev) => [
      ...prev,
      {
        id: `nav-${Date.now().toString(36)}`,
        parentId: null,
        label: customLinkLabel.trim(),
        targetPageSlug: sanitizePageSlug(customLinkSlug || customLinkLabel),
        sortOrder: prev.length,
        isActive: true,
        platforms: ["web", "mobile", "desktop", "tv"],
      },
    ]);
    setCustomLinkLabel("");
    setCustomLinkSlug("");
  }

  function addBlankNavItem() {
    setNavItems((prev) => [
      ...prev,
      {
        id: `nav-${Date.now().toString(36)}`,
        parentId: null,
        label: "New Page",
        targetPageSlug: pages[0]?.pageSlug ?? "home",
        sortOrder: prev.length,
        isActive: true,
        platforms: ["web", "mobile", "desktop", "tv"],
      },
    ]);
  }

  function updateNavItem(index: number, patch: Partial<ExperienceNavItemDto>) {
    setNavItems((prev) => prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)));
  }

  function indentSubItem(index: number) {
    if (index <= 0) return;
    const prevTop = [...navItems]
      .slice(0, index)
      .reverse()
      .find((i) => !i.parentId);
    const parentCandidate = prevTop ?? navItems[index - 1];
    if (!parentCandidate) return;
    updateNavItem(index, { parentId: parentCandidate.id });
  }

  function outdentItem(index: number) {
    updateNavItem(index, { parentId: null });
  }

  function moveNavItem(index: number, direction: -1 | 1) {
    setNavItems((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      if (moved) copy.splice(target, 0, moved);
      return copy.map((item, idx) => ({ ...item, sortOrder: idx }));
    });
  }

  function togglePlatform(index: number, targetPlatform: ExperiencePlatform) {
    const item = navItems[index];
    if (!item) return;
    const exists = item.platforms.includes(targetPlatform);
    const nextPlatforms = exists
      ? item.platforms.filter((p) => p !== targetPlatform)
      : [...item.platforms, targetPlatform];
    updateNavItem(index, {
      platforms: nextPlatforms.length > 0 ? nextPlatforms : ["all"],
    });
  }

  function updateHeaderAction(index: number, patch: Partial<ExperienceHeaderActionDto>) {
    setHeader((prev) => ({
      ...prev,
      actions: prev.actions.map((a, idx) => (idx === index ? { ...a, ...patch } : a)),
    }));
  }

  function addCustomAction() {
    setHeader((prev) => ({
      ...prev,
      actions: [
        ...prev.actions,
        {
          id: `act-${Date.now().toString(36)}`,
          kind: "custom",
          label: "Subscribe",
          href: "/plans",
          enabled: true,
          sortOrder: prev.actions.length,
        },
      ],
    }));
  }

  async function saveNavigation(publish: boolean) {
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const saved = await createAdminApiClient().adminUpdateExperienceNavigation({
        platform,
        publish,
        items: navItems.map((item, idx) => ({
          id: item.id,
          parentId: item.parentId ?? null,
          label: item.label,
          targetPageSlug: sanitizePageSlug(item.targetPageSlug),
          icon: item.icon && item.icon.trim().length > 0 ? item.icon.trim() : null,
          sortOrder: idx,
          isActive: item.isActive,
          platforms: item.platforms,
        })),
        header,
      });
      setNavItems(saved.items);
      if (saved.header) setHeader(saved.header);
      setNavVersion(saved.version);
      setNavStatus(saved.status);
      setStatusMessage(
        publish
          ? `Navigation menu published (v${saved.version}).`
          : `Navigation draft saved (v${saved.version}).`,
      );
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Failed to save header & menu.");
    } finally {
      setBusy(false);
    }
  }

  function handleOpenNewPage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newSlug.trim() || typeof window === "undefined") return;
    window.location.href = `/experience/studio?platform=${encodeURIComponent(platform)}&pageSlug=${encodeURIComponent(sanitizePageSlug(newSlug))}`;
  }

  const topLevelPreviewItems = navItems.filter((i) => i.isActive && !i.parentId);

  return (
    <AdminShell title="Header & Menus" requiredRoles={["content_editor", "super_admin"]}>
      <div className="exp-pages-fullwidth" style={{ display: "grid", gap: "16px" }}>
        {/* Live 3-Part Client Header Preview */}
        <Card title="Live 3-Part Client Header Preview (Logo · Navigation Tree · Action Area)">
          <div style={{ display: "grid", gap: "12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <label htmlFor="pages-platform-select" style={{ display: "grid", gap: "4px" }}>
                <span>Target platform</span>
                <select
                  id="pages-platform-select"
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

              <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <ExperienceLayoutTransferControls
                  platform={platform}
                  exportLabel="Export Header &amp; Menu"
                  importLabel="Import Layouts"
                  onImported={loadData}
                  onStatus={(msg) => {
                    setErrorMessage(null);
                    setStatusMessage(msg);
                  }}
                  onError={(msg) => {
                    setStatusMessage(null);
                    setErrorMessage(msg);
                  }}
                />
                <span className={`admin-status-pill admin-status-pill--${navStatus === "published" ? "live" : "partial"}`}>
                  {navStatus.toUpperCase()} · v{navVersion}
                </span>
              </div>
            </div>

            <div
              data-testid="client-header-preview"
              className="exp-client-header-preview"
              style={{
                minHeight: `${header.heightPx ?? 64}px`,
                background: header.styleVariant === "transparent_overlay" ? "rgba(12,12,12,0.55)" : "#141414",
              }}
            >
              {/* Part 1: Logo */}
              <div
                className={`exp-client-logo-box exp-client-logo-box--${header.logoShape}`}
              >
                <strong>{header.logoText || "TongdonTV"}</strong>
              </div>

              {/* Part 2: Hierarchical Nav */}
              <div
                className="exp-client-nav-strip"
                style={{ justifyContent: header.alignment === "center" ? "center" : "flex-start" }}
              >
                {topLevelPreviewItems.length === 0 ? (
                  <span style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
                    No active menu items yet
                  </span>
                ) : (
                  topLevelPreviewItems.map((item) => {
                    const childCount = navItems.filter((c) => c.isActive && c.parentId === item.id).length;
                    return (
                      <span key={item.id} className="admin-header-chip-btn">
                        {item.label}
                        {childCount > 0 ? ` ▾ (${childCount})` : ""}
                      </span>
                    );
                  })
                )}
              </div>

              {/* Part 3: Action Menus */}
              <div className="exp-client-actions-strip">
                {header.actions
                  .filter((a) => a.enabled)
                  .map((a) => (
                    <span key={a.id} className="exp-section-type-badge">
                      {a.label}
                    </span>
                  ))}
              </div>
            </div>
          </div>
        </Card>

        {loading ? (
          <Card title="Loading Studio">
            <div aria-busy="true" style={{ display: "grid", gap: "8px" }}>
              <Skeleton height={44} />
              <Skeleton height={44} />
            </div>
          </Card>
        ) : loadError ? (
          <Card title="Load Error">
            <div style={{ display: "grid", gap: "10px" }}>
              <Toast tone="danger" message={loadError} />
              <Button variant="secondary" onClick={() => void loadData()}>
                Retry
              </Button>
            </div>
          </Card>
        ) : (
          <div className="exp-wp-grid">
            {/* LEFT PANE: WordPress-style Created Pages Browser & Custom Links */}
            <Card title="Created Pages Browser">
              <div data-testid="wp-pages-browser" style={{ display: "grid", gap: "12px" }}>
                <div style={{ display: "grid", gap: "6px" }}>
                  <strong style={{ fontSize: "0.85rem" }}>Pages (Click to add to Menu)</strong>
                  <div
                    data-testid="wp-pages-list"
                    style={{
                      display: "grid",
                      gap: "6px",
                      maxHeight: "min(46vh, 420px)",
                      overflowY: "auto",
                      paddingRight: "4px",
                    }}
                  >
                    {browsablePages.map((p) => (
                      <div key={p.slug} className="exp-picker-row">
                        <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                          <input
                            type="checkbox"
                            checked={selectedSlugs.has(p.slug)}
                            onChange={() => togglePageChoice(p.slug)}
                          />
                          <span>
                            <strong>{p.label}</strong>{" "}
                            <code style={{ fontSize: "0.78rem" }}>/{p.slug}</code>
                          </span>
                        </label>
                        <Link
                          href={`/experience/studio?platform=${encodeURIComponent(platform)}&pageSlug=${encodeURIComponent(p.slug)}`}
                          className="admin-header-chip-btn"
                        >
                          Edit
                        </Link>
                      </div>
                    ))}
                  </div>
                  <Button type="button" variant="secondary" onClick={addSelectedPagesToMenu}>
                    Add Selected to Menu
                  </Button>
                </div>

                <div style={{ borderTop: "1px solid var(--border)", paddingTop: "10px", display: "grid", gap: "8px" }}>
                  <strong style={{ fontSize: "0.85rem" }}>Add Custom Menu Link</strong>
                  <Input
                    label="Custom label"
                    name="customLinkLabel"
                    value={customLinkLabel}
                    onChange={(e) => setCustomLinkLabel(e.target.value)}
                    placeholder="e.g. Genre"
                  />
                  <Input
                    label="Target slug or route"
                    name="customLinkSlug"
                    value={customLinkSlug}
                    onChange={(e) => setCustomLinkSlug(e.target.value)}
                    placeholder="e.g. genre"
                  />
                  <Button type="button" variant="secondary" onClick={addCustomMenuLink}>
                    Add Custom Link
                  </Button>
                </div>

                <form
                  onSubmit={handleOpenNewPage}
                  style={{ borderTop: "1px solid var(--border)", paddingTop: "10px", display: "grid", gap: "8px" }}
                >
                  <Input
                    label="Create new page in Studio"
                    name="newSlug"
                    placeholder="e.g. kids"
                    value={newSlug}
                    onChange={(e) => setNewSlug(e.target.value)}
                  />
                  <Button type="submit" variant="secondary">
                    Open Page Builder
                  </Button>
                </form>
              </div>
            </Card>

            {/* MIDDLE PANE: WordPress Hierarchical Menu Builder */}
            <Card title="Menu Structure (Drag / Reorder / Sub-Items)">
              <div style={{ display: "grid", gap: "12px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <span style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                    Organize top-level links and nested sub-menus for client navigation.
                  </span>
                  <Button type="button" variant="secondary" onClick={addBlankNavItem}>
                    Add Navigation Link
                  </Button>
                </div>

                {navItems.length === 0 ? (
                  <p style={{ margin: 0, color: "var(--text-muted)" }}>
                    Menu is empty. Select pages on the left or click Add Navigation Link.
                  </p>
                ) : (
                  <div style={{ display: "grid", gap: "8px" }}>
                    {navItems.map((item, idx) => {
                      const parentItem = item.parentId ? itemById.get(item.parentId) : undefined;
                      return (
                        <div
                          key={item.id}
                          className={`exp-section-card${parentItem ? " exp-nav-subitem" : ""}`}
                        >
                          {parentItem ? (
                            <div style={{ fontSize: "0.75rem", color: "var(--accent-text)" }}>
                              ↳ Sub-item under <strong>{parentItem.label}</strong>
                            </div>
                          ) : null}
                          <div className="exp-section-fields">
                            <label style={{ display: "grid", gap: "4px" }}>
                              <span>Menu Label</span>
                              <input
                                value={item.label}
                                onChange={(e) => updateNavItem(idx, { label: e.target.value })}
                              />
                            </label>
                            <label style={{ display: "grid", gap: "4px" }}>
                              <span>Target Page Slug</span>
                              <input
                                value={item.targetPageSlug}
                                onChange={(e) => updateNavItem(idx, { targetPageSlug: e.target.value })}
                              />
                            </label>
                            <div style={{ display: "grid", gap: "4px" }}>
                              <span>Menu Icon</span>
                              <NavIconPicker
                                value={item.icon}
                                itemLabel={item.label}
                                onChange={(nextIcon) => updateNavItem(idx, { icon: nextIcon })}
                              />
                            </div>
                          </div>

                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                              {(["web", "desktop", "mobile", "tv"] as ExperiencePlatform[]).map((plat) => (
                                <label key={plat} style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "0.8rem" }}>
                                  <input
                                    type="checkbox"
                                    checked={item.platforms.includes(plat) || item.platforms.includes("all")}
                                    onChange={() => togglePlatform(idx, plat)}
                                  />
                                  <span>{plat.toUpperCase()}</span>
                                </label>
                              ))}
                              <label style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "0.8rem" }}>
                                <input
                                  type="checkbox"
                                  checked={item.isActive}
                                  onChange={(e) => updateNavItem(idx, { isActive: e.target.checked })}
                                />
                                <span>Active</span>
                              </label>
                            </div>
                            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                              <button
                                type="button"
                                className="admin-header-chip-btn"
                                onClick={() => indentSubItem(idx)}
                                disabled={idx === 0 || Boolean(item.parentId)}
                              >
                                Make Sub-Item
                              </button>
                              <button
                                type="button"
                                className="admin-header-chip-btn"
                                onClick={() => outdentItem(idx)}
                                disabled={!item.parentId}
                              >
                                Outdent
                              </button>
                              <button
                                type="button"
                                className="admin-header-chip-btn"
                                onClick={() => moveNavItem(idx, -1)}
                                disabled={idx === 0}
                              >
                                Up
                              </button>
                              <button
                                type="button"
                                className="admin-header-chip-btn"
                                onClick={() => moveNavItem(idx, 1)}
                                disabled={idx === navItems.length - 1}
                              >
                                Down
                              </button>
                              <button
                                type="button"
                                className="admin-header-chip-btn"
                                onClick={() =>
                                  setNavItems((prev) => prev.filter((_, i) => i !== idx))
                                }
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}
                {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}

                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
                  <Button
                    type="button"
                    variant="secondary"
                    loading={busy}
                    onClick={() => void saveNavigation(false)}
                  >
                    Save Draft
                  </Button>
                  <Button
                    type="button"
                    loading={busy}
                    onClick={() => void saveNavigation(true)}
                  >
                    Publish Navigation
                  </Button>
                  <ExperienceLayoutTransferControls
                    platform={platform}
                    exportLabel="Export Header &amp; Menu"
                    importLabel="Import Layouts"
                    onImported={loadData}
                    onStatus={(msg) => {
                      setErrorMessage(null);
                      setStatusMessage(msg);
                    }}
                    onError={(msg) => {
                      setStatusMessage(null);
                      setErrorMessage(msg);
                    }}
                  />
                </div>
              </div>
            </Card>

            {/* RIGHT PANE: Header Logo, Design Style & Quick Action Menus */}
            <Card title="Logo, Header Style &amp; Actions">
              <div style={{ display: "grid", gap: "12px" }}>
                <label style={{ display: "grid", gap: "4px" }}>
                  <span>Logo shape</span>
                  <select
                    value={header.logoShape}
                    onChange={(e) =>
                      setHeader((prev) => ({
                        ...prev,
                        logoShape: e.target.value as "square" | "rectangle",
                      }))
                    }
                  >
                    <option value="rectangle">Rectangle Wide Wordmark</option>
                    <option value="square">Square Compact Mark</option>
                  </select>
                </label>

                <Input
                  label="Logo brand text"
                  name="logoText"
                  value={header.logoText}
                  onChange={(e) => setHeader((prev) => ({ ...prev, logoText: e.target.value }))}
                />

                <Input
                  label="Logo image URL (optional)"
                  name="logoUrl"
                  value={header.logoUrl ?? ""}
                  onChange={(e) => setHeader((prev) => ({ ...prev, logoUrl: e.target.value }))}
                  placeholder="https://cdn.example/logo.svg"
                />

                <label style={{ display: "grid", gap: "4px" }}>
                  <span>Header bar style</span>
                  <select
                    value={header.styleVariant}
                    onChange={(e) =>
                      setHeader((prev) => ({
                        ...prev,
                        styleVariant: e.target.value as "solid" | "transparent_overlay" | "sticky",
                      }))
                    }
                  >
                    <option value="solid">Solid Dark Bar</option>
                    <option value="transparent_overlay">Transparent Over Hero</option>
                    <option value="sticky">Sticky Top Bar</option>
                  </select>
                </label>

                <div style={{ borderTop: "1px solid var(--border)", paddingTop: "10px", display: "grid", gap: "8px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong style={{ fontSize: "0.85rem" }}>Action Menus Area</strong>
                    <Button type="button" variant="secondary" onClick={addCustomAction}>
                      + Custom Action
                    </Button>
                  </div>
                  {header.actions.map((act, idx) => (
                    <div key={act.id} className="exp-picker-row">
                      <label style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <input
                          type="checkbox"
                          checked={act.enabled}
                          onChange={(e) => updateHeaderAction(idx, { enabled: e.target.checked })}
                        />
                        <input
                          aria-label={`Action ${act.kind} label`}
                          value={act.label}
                          onChange={(e) => updateHeaderAction(idx, { label: e.target.value })}
                          style={{ width: "110px" }}
                        />
                      </label>
                      <span className="exp-section-type-badge">{act.kind}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
