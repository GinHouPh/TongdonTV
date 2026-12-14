"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  ExperienceNavItemDto,
  ExperiencePageSummaryDto,
  ExperiencePlatform,
} from "@tongdontv/react-shared-models";
import { Button, Card, Input, Skeleton, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import { EXPERIENCE_PLATFORMS, asPlatformTarget, sanitizePageSlug } from "@/lib/experience-helpers";
import { useAdminSessionStore } from "@/stores/admin-session-store";

export default function ExperiencePagesManagerPage(): JSX.Element {
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const [platform, setPlatform] = useState<ExperiencePlatform>("all");
  const [pages, setPages] = useState<ExperiencePageSummaryDto[]>([]);
  const [navItems, setNavItems] = useState<ExperienceNavItemDto[]>([]);
  const [navVersion, setNavVersion] = useState(0);
  const [navStatus, setNavStatus] = useState<"draft" | "published">("draft");
  const [newSlug, setNewSlug] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const client = createAdminApiClient();
    try {
      const [pagesRes, navRes] = await Promise.all([
        client.adminListExperiencePages(platform),
        client.adminGetExperienceNavigation(platform),
      ]);
      setPages(pagesRes.data ?? []);
      setNavItems(navRes.items ?? []);
      setNavVersion(navRes.version ?? 0);
      setNavStatus(navRes.status ?? "draft");
    } catch (err) {
      setLoadError(err instanceof ApiClientError ? err.message : "Failed to load pages & navigation.");
    } finally {
      setLoading(false);
    }
  }, [platform]);

  useEffect(() => {
    if (!accessToken) return;
    void loadData();
  }, [accessToken, loadData]);

  function addNavItem() {
    const id = `nav-${Date.now().toString(36)}`;
    setNavItems((prev) => [
      ...prev,
      {
        id,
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

  async function saveNavigation(publish: boolean) {
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const saved = await createAdminApiClient().adminUpdateExperienceNavigation({
        platform,
        publish,
        items: navItems.map((item, idx) => ({
          ...item,
          targetPageSlug: sanitizePageSlug(item.targetPageSlug),
          sortOrder: idx,
        })),
      });
      setNavItems(saved.items);
      setNavVersion(saved.version);
      setNavStatus(saved.status);
      setStatusMessage(
        publish
          ? `Navigation menu published (v${saved.version}).`
          : `Navigation draft saved (v${saved.version}).`,
      );
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Failed to save navigation.");
    } finally {
      setBusy(false);
    }
  }

  function handleOpenNewPage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newSlug.trim() || typeof window === "undefined") return;
    window.location.href = `/experience?platform=${encodeURIComponent(platform)}&pageSlug=${encodeURIComponent(sanitizePageSlug(newSlug))}`;
  }

  return (
    <AdminShell title="Pages & Navigation" requiredRoles={["content_editor", "super_admin"]}>
      <div style={{ display: "grid", gap: "16px" }}>
        <Card title="Multi-Page SDUI Slugs">
          <div style={{ display: "grid", gap: "14px" }}>
            <div style={{ display: "flex", gap: "12px", alignItems: "flex-end", flexWrap: "wrap" }}>
              <label htmlFor="pages-platform-select" style={{ display: "grid", gap: "6px" }}>
                <span>Filter by platform</span>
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

              <form onSubmit={handleOpenNewPage} style={{ display: "flex", gap: "8px", alignItems: "flex-end" }}>
                <Input
                  label="Create new page slug"
                  name="newSlug"
                  placeholder="e.g. kids"
                  value={newSlug}
                  onChange={(e) => setNewSlug(e.target.value)}
                />
                <Button type="submit" variant="secondary">
                  Open Builder
                </Button>
              </form>
            </div>

            {loading ? (
              <div aria-busy="true" style={{ display: "grid", gap: "8px" }}>
                <Skeleton height={44} />
                <Skeleton height={44} />
              </div>
            ) : loadError ? (
              <div style={{ display: "grid", gap: "10px" }}>
                <Toast tone="danger" message={loadError} />
                <Button variant="secondary" onClick={() => void loadData()}>
                  Retry
                </Button>
              </div>
            ) : pages.length === 0 ? (
              <p style={{ margin: 0, color: "var(--text-muted)" }}>
                No custom SDUI pages saved yet for {platform}. Open /movies or /kids in the Experience Builder to author your first page.
              </p>
            ) : (
              <div className="admin-table-scroll">
                <table className="admin-table-clean">
                  <thead>
                    <tr>
                      <th>Page Slug</th>
                      <th>Platform</th>
                      <th>Status</th>
                      <th>Version</th>
                      <th>Sections</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pages.map((p) => (
                      <tr key={`${p.pageSlug}-${p.platform}`}>
                        <td>
                          <code>/{p.pageSlug}</code>
                        </td>
                        <td>{p.platform}</td>
                        <td>
                          <span className={`admin-status-pill admin-status-pill--${p.status === "published" ? "live" : "partial"}`}>
                            {p.status}
                          </span>
                        </td>
                        <td>v{p.version}</td>
                        <td>{p.sectionCount}</td>
                        <td>
                          <Link
                            href={`/experience?platform=${encodeURIComponent(p.platform)}&pageSlug=${encodeURIComponent(p.pageSlug)}`}
                            className="admin-header-chip-btn"
                          >
                            Edit Page
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Card>

        <Card title="Cross-Client Navigation Menu Builder">
          <div style={{ display: "grid", gap: "14px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
              <span className={`admin-status-pill admin-status-pill--${navStatus === "published" ? "live" : "partial"}`}>
                {navStatus.toUpperCase()} · v{navVersion}
              </span>
              <Button type="button" variant="secondary" onClick={addNavItem}>
                Add Navigation Link
              </Button>
            </div>

            {navItems.length === 0 ? (
              <p style={{ margin: 0, color: "var(--text-muted)" }}>
                No navigation links configured. Add links to drive Web, Desktop, Mobile, and TV menus.
              </p>
            ) : (
              <div style={{ display: "grid", gap: "10px" }}>
                {navItems.map((item, idx) => (
                  <div key={item.id} className="exp-section-card">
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
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                        {(["web", "desktop", "mobile", "tv"] as ExperiencePlatform[]).map((plat) => (
                          <label key={plat} style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "0.85rem" }}>
                            <input
                              type="checkbox"
                              checked={item.platforms.includes(plat) || item.platforms.includes("all")}
                              onChange={() => togglePlatform(idx, plat)}
                            />
                            <span>{plat.toUpperCase()}</span>
                          </label>
                        ))}
                        <label style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "0.85rem" }}>
                          <input
                            type="checkbox"
                            checked={item.isActive}
                            onChange={(e) => updateNavItem(idx, { isActive: e.target.checked })}
                          />
                          <span>Active</span>
                        </label>
                      </div>
                      <div style={{ display: "flex", gap: "6px" }}>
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
                ))}
              </div>
            )}

            <div className="exp-preview-hero">
              <span className="exp-section-type-badge">CLIENT NAV PREVIEW</span>
              <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                {navItems
                  .filter((i) => i.isActive)
                  .map((i) => (
                    <span key={i.id} className="admin-header-chip-btn">
                      {i.label} → /{i.targetPageSlug}
                    </span>
                  ))}
              </div>
            </div>

            {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}
            {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}

            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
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
            </div>
          </div>
        </Card>
      </div>
    </AdminShell>
  );
}
