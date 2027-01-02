"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type JSX, type ReactNode } from "react";
import { ThemeSwatchPicker, Toast } from "@tongdontv/react-design-system";
import {
  AdminBrandMark,
  AdminIcon,
  BellIcon,
  PaletteSwatchIcon,
  SearchIcon,
  SignOutIcon,
  type AdminIconName,
} from "@/components/admin-icons";
import {
  ADMIN_NAVIGATION_TREE,
  hasRoleAccess,
  parseNavQuery,
  resolveActiveLevel2,
  resolveActiveLevel3,
  resolveDockModuleByRoute,
  type Level1DockModule,
  type Level2NavItem,
  type Level3NavItem,
} from "@/lib/admin-navigation";
import { createAdminApiClient } from "@/lib/api";
import { ADMIN_MFA_REQUIRED } from "@/lib/auth-policy";
import { useLocationSearch } from "@/lib/use-location-search";
import { useAdminSessionStore } from "@/stores/admin-session-store";

export interface AdminShellProps {
  title: string;
  requiredRoles?: readonly string[];
  /** Optional explicit Level-2 nav item ID override (e.g. /content/[id] matching loaded title type). */
  activeLevel2Id?: string;
  /** Optional explicit Level-3 nav item ID override (e.g. /content/[id] matching series/season/episode). */
  activeLevel3Id?: string;
  children: ReactNode;
}

const LEVEL2_ICON_BY_ID: Record<string, AdminIconName> = {
  // Dashboard
  "dash-overview": "dashboard",
  "dash-business": "finance",
  "dash-streaming": "reports",
  // Content Studio
  "cnt-movies": "movies",
  "cnt-tv": "tv",
  "cnt-live": "live",
  "cnt-videos": "videos",
  "cnt-shorts": "shorts",
  "cnt-import": "import",
  "cnt-person": "persons",
  "cnt-publishing": "publishing",
  // App Experience
  "exp-builder": "builder",
  "exp-nav": "navigation",
  "exp-themes": "appearance",
  "exp-fonts": "fonts",
  "cnt-media-manager": "media_manager",
  // Streaming Infra
  "inf-jobs": "jobs",
  "inf-providers": "providers",
  "inf-health": "health",
  // Customers
  "cus-lookup": "customers",
  "cus-support": "support",
  // Subscriptions
  "sub-active": "entitlements",
  "sub-plans": "subscriptions",
  "sub-entitlements": "entitlements",
  // Finance
  "fin-refunds": "finance",
  "fin-invoices": "invoices",
  // Rights & Geo
  "rgt-geo": "geo",
  "rgt-licensing": "licensing",
  // Administration
  "adm-users": "admin",
  "adm-rbac": "rbac",
  "adm-security": "security",
  "adm-audit": "audit",
  // Live Streaming
  "liv-dashboard": "live",
  "liv-epg": "epg",
  // Monetization
  "mon-models": "monetization",
  "mon-ads": "ads",
  // Marketing
  "mkt-campaigns": "marketing",
  "mkt-comms": "notifications",
  // Discovery
  "dsc-search": "discovery",
  "dsc-moderation": "moderation",
  // Reports & BI
  "rep-standard": "reports",
  "rep-custom": "custom_reports",
  // System Settings
  "sys-general": "settings",
  "sys-ops": "backups",
};

export function getLevel2Icon(itemId: string, fallback: AdminIconName): AdminIconName {
  if (LEVEL2_ICON_BY_ID[itemId]) return LEVEL2_ICON_BY_ID[itemId]!;
  if (itemId.includes("business") || itemId.includes("invoices") || itemId.includes("fin")) return "finance";
  if (itemId.includes("streaming") || itemId.includes("rep")) return "reports";
  if (itemId.includes("collections")) return "discovery";
  if (itemId.includes("assets") || itemId.includes("library")) return "assets";
  if (itemId.includes("jobs") || itemId.includes("health")) return "infra";
  if (itemId.includes("providers") || itemId.includes("general") || itemId.includes("ops")) return "settings";
  if (itemId.includes("users") || itemId.includes("admins")) return "admin";
  if (itemId.includes("rbac") || itemId.includes("security") || itemId.includes("rgt")) return "rights";
  if (itemId.includes("audit")) return "audit";
  if (itemId.includes("exp")) return "experience";
  if (itemId.includes("sub")) return "subscriptions";
  if (itemId.includes("cus")) return "customers";
  return fallback;
}

export function getLevel3Icon(item: Level3NavItem, fallback: AdminIconName): AdminIconName {
  const id = item.id.toLowerCase();
  const label = item.label.toLowerCase();
  if (id.endsWith("-collections") || label === "collections") return "collections";
  if (id.endsWith("-genres") || label === "genres") return "genres";
  if (id.endsWith("-tags") || label === "tags" || label === "tag") return "tags";
  if (id.endsWith("-categories") || label === "category" || label === "categories") return "categories";
  if (id.endsWith("-create") || id.endsWith("-hierarchy") || id.endsWith("-channels") || label.startsWith("create ")) {
    return "create_draft";
  }
  if (id.endsWith("-seasons") || label === "seasons") return "seasons";
  if (id.endsWith("-episodes") || label === "episodes") return "episodes";
  if (id.endsWith("-schedule") || label.includes("epg")) return "epg";
  if (id === "cnt-imp-prep") return "import_prep";
  if (id === "cnt-mm-movies") return "movies";
  if (id === "cnt-mm-tv") return "tv";
  if (id === "cnt-mm-sets") return "collections";
  if (id === "cnt-mm-live") return "live";
  if (id === "cnt-mm-videos") return "videos";
  if (id === "cnt-mm-persons") return "persons";
  if (id === "cnt-mm-publishing") return "publishing";
  if (id === "cnt-imp-movies") return "movies";
  if (id === "cnt-imp-tv") return "tv";
  if (id === "cnt-imp-live") return "live";
  if (id === "cnt-imp-videos") return "videos";
  if (id === "cnt-imp-shorts") return "shorts";
  if (id === "cnt-pub-review") return "review";
  if (id === "cnt-pub-approve") return "approve";
  if (id === "cnt-pub-published") return "published";
  if (id.endsWith("-list") || id.endsWith("-overview")) return fallback;
  const key = `${id} ${label}`;
  if (key.includes("health")) return "health";
  if (key.includes("job")) return "jobs";
  if (key.includes("revenue") || key.includes("invoice") || key.includes("fin")) return "finance";
  if (key.includes("csv") || key.includes("report") || key.includes("kpi")) return "reports";
  if (key.includes("audit")) return "audit";
  if (key.includes("telemetry") || key.includes("session")) return "live";
  if (key.includes("logo") || key.includes("style")) return "appearance";
  if (key.includes("footer")) return "builder";
  if (key.includes("menu")) return "categories";
  if (key.includes("history") || key.includes("rollback")) return "audit";
  if (key.includes("preview")) return "review";
  if (key.includes("studio") || key.includes("builder")) return "builder";
  if (key.includes("page")) return "navigation";
  if (key.includes("theme") || key.includes("appearance")) return "appearance";
  if (key.includes("font")) return "fonts";
  if (key.includes("sub") || key.includes("plan")) return "subscriptions";
  if (key.includes("customer") || key.includes("user") || key.includes("person")) return "persons";
  if (key.includes("admin") || key.includes("operator") || key.includes("role")) return "admin";
  if (key.includes("rbac")) return "rbac";
  if (key.includes("security")) return "security";
  if (key.includes("geo") || key.includes("right")) return "geo";
  if (key.includes("provider")) return "providers";
  if (key.includes("setting") || key.includes("config")) return "settings";
  return fallback;
}

function getContextAction(
  dockId: string,
  activeLevel2Id?: string,
  pathname: string = "",
): { label: string; href: string } {
  switch (dockId) {
    case "content": {
      // CR-038: "+ New Title" is scoped to the active library (never silently
      // Movies) and Person gets its own creation entry.
      if (activeLevel2Id === "cnt-person" || pathname.startsWith("/content/person")) {
        return { label: "+ New Person", href: "/content/persons/new" };
      }
      const libraryByLevel2: Record<string, string> = {
        "cnt-movies": "movies",
        "cnt-tv": "tv",
        "cnt-live": "live",
        "cnt-videos": "videos",
        "cnt-shorts": "shorts",
      };
      const library =
        libraryByLevel2[activeLevel2Id ?? ""] ??
        (pathname.includes("/tv")
          ? "tv"
          : pathname.includes("/live")
            ? "live"
            : pathname.includes("/videos")
              ? "videos"
              : pathname.includes("/shorts")
                ? "shorts"
                : "movies");
      return { label: "+ New Title", href: `/content/new?library=${library}` };
    }
    case "experience":
      return { label: "10-Foot Preview", href: "/experience/studio?platform=tv" };
    case "infra":
      return { label: "Inspect Jobs", href: "/jobs" };
    case "finance":
    case "customers":
    case "subscriptions":
      return { label: "Lookup Customer", href: "/finance" };
    case "administration":
      return { label: "Invite Operator", href: "/settings/admins" };
    case "dashboard":
      return { label: "Analytics (7d)", href: "/dashboard?range=7d" };
    default:
      return { label: "System Health", href: "/dashboard#system-health" };
  }
}

export function AdminShell({
  title,
  requiredRoles,
  activeLevel2Id,
  activeLevel3Id,
  children,
}: AdminShellProps): JSX.Element {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const search = useLocationSearch();
  const navQuery = useMemo(() => parseNavQuery(search), [search]);
  const locationKey = `${pathname}${search}`;
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const roles = useAdminSessionStore((s) => s.roles);
  const mfaVerified = useAdminSessionStore((s) => s.mfaVerified);
  const user = useAdminSessionStore((s) => s.user);
  const clearSession = useAdminSessionStore((s) => s.clearSession);
  const hydrating = useAdminSessionStore((s) => s.hydrating);
  const isAuthenticated = Boolean(accessToken) && (!ADMIN_MFA_REQUIRED || mfaVerified);

  // CR-048: Redirect unauthenticated or MFA-pending sessions directly to /login
  // instead of landing on the dashboard shell in an unauthorized state.
  useEffect(() => {
    if (hydrating || isAuthenticated) return;
    const nextPath = locationKey && locationKey.startsWith("/") ? locationKey : "/dashboard";
    const target =
      nextPath === "/login" || nextPath.startsWith("/login?")
        ? "/login"
        : `/login?next=${encodeURIComponent(nextPath)}`;
    router.replace(target);
  }, [hydrating, isAuthenticated, locationKey, router]);

  // Sign out: revoke the refresh token server-side (best-effort) and clear
  // the persisted session so it does not come back on the next refresh.
  async function handleSignOut() {
    const { refreshToken } = useAdminSessionStore.getState();
    clearSession();
    if (refreshToken) {
      try {
        await createAdminApiClient().logout(refreshToken);
      } catch {
        // Already revoked/expired — local session is gone either way.
      }
    }
  }

  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [subSidebarOpen, setSubSidebarOpen] = useState(true);
  const [dockOverrideId, setDockOverrideId] = useState<string | null>(null);
  const [selectedLevel3Id, setSelectedLevel3Id] = useState<string | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [themePickerOpen, setThemePickerOpen] = useState(false);
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  const [quickJumpQuery, setQuickJumpQuery] = useState("");

  // CR-043: reset transient dock/L3 overrides on any location change, including
  // query-only navigation (`?from=`, `?library=`), so active nav derives from
  // the live URL instead of stale snapshots.
  useEffect(() => {
    setDockOverrideId(null);
    setSelectedLevel3Id(null);
  }, [locationKey]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setQuickJumpOpen((prev) => !prev);
      }
      if (event.key === "Escape") {
        setQuickJumpOpen(false);
        setNotificationsOpen(false);
        setThemePickerOpen(false);
      }
    }
    function handlePointerDown(event: PointerEvent) {
      const target = event.target as HTMLElement | null;
      if (target && !target.closest(".admin-popover-anchor")) {
        setNotificationsOpen(false);
        setThemePickerOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("pointerdown", handlePointerDown);
    };
  }, []);

  const visibleDockModules = useMemo<readonly Level1DockModule[]>(() => {
    const filtered = ADMIN_NAVIGATION_TREE.filter((mod) =>
      hasRoleAccess(roles, mod.requiredRoles),
    );
    return filtered.length > 0 ? filtered : [ADMIN_NAVIGATION_TREE[0]!];
  }, [roles]);

  const routeResolvedDock = useMemo(
    () => resolveDockModuleByRoute(pathname, navQuery.module),
    [pathname, navQuery.module],
  );

  const activeDock: Level1DockModule = useMemo(() => {
    if (dockOverrideId) {
      const override = visibleDockModules.find((m) => m.id === dockOverrideId);
      if (override) return override;
    }
    const found = visibleDockModules.find((m) => m.id === routeResolvedDock.id);
    return found ?? visibleDockModules[0]!;
  }, [dockOverrideId, visibleDockModules, routeResolvedDock]);

  const visibleLevel2Items = useMemo<readonly Level2NavItem[]>(() => {
    return activeDock.level2.filter((item) => hasRoleAccess(roles, item.requiredRoles));
  }, [activeDock, roles]);

  const activeLevel2: Level2NavItem = useMemo(() => {
    if (activeLevel2Id) {
      const explicit = visibleLevel2Items.find((item) => item.id === activeLevel2Id);
      if (explicit) return explicit;
    }
    const matched = resolveActiveLevel2(activeDock, pathname, navQuery);
    if (visibleLevel2Items.some((item) => item.id === matched.id)) {
      return matched;
    }
    return visibleLevel2Items[0] ?? activeDock.level2[0]!;
  }, [activeLevel2Id, activeDock, pathname, navQuery, visibleLevel2Items]);

  const activeLevel3: Level3NavItem | null = useMemo(() => {
    if (activeLevel3Id) {
      const explicit = activeLevel2.level3.find((item) => item.id === activeLevel3Id);
      if (explicit) return explicit;
    }
    return resolveActiveLevel3(activeLevel2.level3, pathname, search, selectedLevel3Id);
  }, [activeLevel3Id, activeLevel2, selectedLevel3Id, pathname, search]);

  const hasPermission =
    !requiredRoles ||
    requiredRoles.length === 0 ||
    roles.includes("super_admin") ||
    roles.some((r) => requiredRoles.includes(r));

  const quickJumpItems = useMemo(() => {
    const q = quickJumpQuery.trim().toLowerCase();
    const list: Array<{ l1: string; l2: string; href: string; status: string }> = [];
    for (const mod of visibleDockModules) {
      for (const l2 of mod.level2) {
        if (!hasRoleAccess(roles, l2.requiredRoles)) continue;
        if (!q || mod.label.toLowerCase().includes(q) || l2.label.toLowerCase().includes(q)) {
          list.push({
            l1: mod.label,
            l2: l2.label,
            href: l2.href,
            status: l2.status,
          });
        }
      }
    }
    return list;
  }, [visibleDockModules, roles, quickJumpQuery]);

  const showSubSidebar = subSidebarOpen && activeLevel2.level3.length > 0;
  const contextAction = getContextAction(activeDock.id, activeLevel2.id, pathname);
  const operatorInitials = (user?.email ?? "OP").slice(0, 2).toUpperCase();

  function handleSelectDock(mod: Level1DockModule) {
    setDockOverrideId(mod.id);
    setSelectedLevel3Id(null);
    setSubSidebarOpen(true);
  }

  function handleSelectLevel3(item: Level3NavItem) {
    setSelectedLevel3Id(item.id);
  }

  if (!isAuthenticated) {
    return (
      <main id="admin-main-content" tabIndex={-1} className="admin-auth-main login-backdrop">
        <div className="admin-auth-redirect-card" role="status" aria-live="polite">
          <div className="admin-auth-redirect-head">
            <AdminBrandMark />
            <div>
              <p className="admin-page-eyebrow">TongdonTV Operator Console</p>
              <h1 className="admin-auth-redirect-title">
                {hydrating ? "Restoring operator session" : "Sign-in required"}
              </h1>
            </div>
          </div>
          <p className="admin-auth-redirect-copy">
            {hydrating
              ? "Verifying your encrypted session credentials…"
              : "Redirecting to the enterprise operator sign-in portal…"}
          </p>
          {!hydrating ? (
            <Link href="/login" className="admin-header-cta">
              Continue to Sign in
            </Link>
          ) : null}
        </div>
      </main>
    );
  }

  return (
    <div
      className="admin-workspace studio-backdrop"
      data-sidebar-collapsed={sidebarCollapsed ? "true" : "false"}
      data-subsidebar-open={showSubSidebar ? "true" : "false"}
    >
      <a href="#admin-main-content" className="admin-skip-link">
        Skip to main content
      </a>

      {/* Level 2: Full-Height, Full-Rounded Collapsible Sidebar (Logo acts as toggle) */}
      <aside
        aria-label="Level 2 module sidebar"
        className="admin-sidebar"
        data-collapsed={sidebarCollapsed ? "true" : "false"}
      >
        <div className="admin-sidebar-top">
          <button
            type="button"
            className="admin-logo-toggle"
            aria-expanded={!sidebarCollapsed}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            data-hint={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            data-hint-pos="right"
            onClick={() => setSidebarCollapsed((prev) => !prev)}
          >
            <AdminBrandMark />
            {!sidebarCollapsed ? (
              <span className="admin-logo-text">
                <span className="admin-logo-name">TongdonTV</span>
              </span>
            ) : null}
          </button>
        </div>

        {!sidebarCollapsed ? (
          <div className="admin-sidebar-module-meta">
            <span className="admin-sidebar-module-label">{activeDock.label}</span>
            <span className={`admin-status-pill admin-status-pill--${activeDock.status}`}>
              {activeDock.status}
            </span>
          </div>
        ) : null}

        <nav aria-label="Module sub-navigation" className="admin-sidebar-nav">
          {visibleLevel2Items.map((item) => {
            const isItemActive = item.id === activeLevel2.id;
            const iconName = getLevel2Icon(item.id, activeDock.icon);
            return (
              <Link
                key={item.id}
                href={item.href}
                aria-label={sidebarCollapsed ? item.label : undefined}
                aria-current={isItemActive ? "page" : undefined}
                className="admin-sidebar-link"
                data-active={isItemActive ? "true" : "false"}
                title={sidebarCollapsed ? item.label : undefined}
                onClick={() => {
                  setSelectedLevel3Id(null);
                  setSubSidebarOpen(true);
                }}
              >
                <span className="admin-sidebar-link-icon" aria-hidden="true">
                  <AdminIcon name={iconName} />
                </span>
                {!sidebarCollapsed ? (
                  <>
                    <span className="admin-sidebar-link-label">{item.label}</span>
                    {item.status === "planned" ? (
                      <span className="admin-mini-badge">Planned</span>
                    ) : null}
                  </>
                ) : (
                  <span
                    className="admin-notch-float-label"
                    aria-hidden="true"
                    data-active={isItemActive ? "true" : "false"}
                  >
                    {item.label}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="admin-sidebar-footer">
          <Link
            href="/dashboard#system-health"
            className="admin-sidebar-health-link"
            title="Operational Health Check"
            data-hint="Operational Health Check"
            data-hint-pos="right"
          >
            <span className="admin-health-dot" aria-hidden="true" />
            {!sidebarCollapsed ? <span>System Health</span> : <span className="sr-only">System Health</span>}
          </Link>
        </div>
      </aside>

      {/* Level 3: Stacked Liquid Notch Sub-Sidebar just below Main Sidebar */}
      {showSubSidebar ? (
        <aside
          aria-label="Level 3 sub-sidebar"
          className="admin-subsidebar"
          data-collapsed={sidebarCollapsed ? "true" : "false"}
        >
          <div className="admin-subsidebar-head">
            {!sidebarCollapsed ? (
              <div>
                <p className="admin-subsidebar-title">{activeLevel2.label}</p>
              </div>
            ) : null}
            <button
              type="button"
              className="admin-close-btn"
              aria-label="Close sub-sidebar"
              title="Close sub-sidebar"
              data-hint="Close sub-sidebar"
              data-hint-pos="right"
              onClick={() => setSubSidebarOpen(false)}
            >
              ×
            </button>
          </div>
          <nav aria-label="Section sub-navigation" className="admin-subsidebar-nav">
            {activeLevel2.level3.map((item) => {
              const isL3Active = activeLevel3?.id === item.id;
              const l3Icon = getLevel3Icon(item, getLevel2Icon(activeLevel2.id, activeDock.icon));
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  aria-label={sidebarCollapsed ? item.label : undefined}
                  className="admin-subsidebar-item"
                  data-active={isL3Active ? "true" : "false"}
                  title={sidebarCollapsed ? item.label : undefined}
                  onClick={() => handleSelectLevel3(item)}
                >
                  <span className="admin-subsidebar-item-icon" aria-hidden="true">
                    <AdminIcon name={l3Icon} />
                  </span>
                  {!sidebarCollapsed ? (
                    <span className="admin-subsidebar-item-title">{item.label}</span>
                  ) : (
                    <span
                      className="admin-notch-float-label"
                      aria-hidden="true"
                      data-active={isL3Active ? "true" : "false"}
                    >
                      {item.label}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </aside>
      ) : null}

      {/* Right Column: Header starts strictly AFTER Main Sidebar + Sub-Sidebar */}
      <div className="admin-right-pane">
        <header className="admin-header">
          <div className="admin-header-left">
            <div className="admin-header-title-group">
              <nav aria-label="Breadcrumb" className="admin-breadcrumbs">
                <span className="admin-crumb">{activeDock.label}</span>
                <span className="admin-crumb-sep" aria-hidden="true">
                  /
                </span>
                <span className="admin-crumb admin-crumb--l2">{activeLevel2.label}</span>
                {activeLevel3 ? (
                  <>
                    <span className="admin-crumb-sep" aria-hidden="true">
                      /
                    </span>
                    <span className="admin-crumb admin-crumb--active">{activeLevel3.label}</span>
                  </>
                ) : null}
              </nav>
              {/* CR-038: header is breadcrumbs-only — the duplicated H1 title
                  row was removed; `title` stays for document semantics. */}
              <h1 className="sr-only">
                {dockOverrideId && activeDock.id !== routeResolvedDock.id
                  ? activeDock.label
                  : title}
              </h1>
            </div>
          </div>

          <div className="admin-header-actions">
            <button
              type="button"
              className="admin-header-chip-btn"
              aria-label="Quick module jump"
              title="Quick module jump (Ctrl+K)"
              data-hint="Quick module jump"
              data-hint-pos="bottom"
              onClick={() => setQuickJumpOpen((prev) => !prev)}
            >
              <SearchIcon />
              <span>Quick Jump</span>
              <kbd className="admin-kbd">Ctrl+K</kbd>
            </button>

            <Link
              href={contextAction.href}
              className="admin-header-cta"
              title={contextAction.label}
              data-hint={contextAction.label}
              data-hint-pos="bottom"
            >
              {contextAction.label}
            </Link>

            <div className="admin-popover-anchor">
              <button
                type="button"
                className="admin-icon-btn"
                aria-label="Theme swatches"
                title="Theme swatches"
                data-hint="Theme swatches"
                data-hint-pos="bottom"
                aria-expanded={themePickerOpen}
                onClick={() => {
                  setThemePickerOpen((prev) => !prev);
                  setNotificationsOpen(false);
                }}
              >
                <PaletteSwatchIcon />
              </button>
              {themePickerOpen ? (
                <div role="region" aria-label="Studio theme selector" className="admin-popover admin-popover--wide">
                  <div className="admin-popover-head">
                    <strong>Studio Theme</strong>
                    <button
                      type="button"
                      className="admin-close-btn"
                      aria-label="Close theme selector"
                      onClick={() => setThemePickerOpen(false)}
                    >
                      ×
                    </button>
                  </div>
                  <ThemeSwatchPicker />
                </div>
              ) : null}
            </div>

            <div className="admin-popover-anchor">
              <button
                type="button"
                className="admin-icon-btn"
                aria-label="Notifications"
                title="Notifications"
                data-hint="Notifications"
                data-hint-pos="bottom"
                aria-expanded={notificationsOpen}
                onClick={() => {
                  setNotificationsOpen((prev) => !prev);
                  setThemePickerOpen(false);
                }}
              >
                <BellIcon />
                <span className="admin-notif-dot" aria-hidden="true" />
              </button>
              {notificationsOpen ? (
                <div role="region" aria-label="Operator notifications" className="admin-popover">
                  <div className="admin-popover-head">
                    <strong>Notifications</strong>
                    <button
                      type="button"
                      className="admin-close-btn"
                      aria-label="Close notifications"
                      title="Close notifications"
                      data-hint="Close notifications"
                      data-hint-pos="bottom"
                      onClick={() => setNotificationsOpen(false)}
                    >
                      ×
                    </button>
                  </div>
                  <ul className="admin-notif-list">
                    <li>
                      <span className="admin-status-pill admin-status-pill--live">Ready</span>
                      <span>API, PostgreSQL &amp; Redis operational</span>
                    </li>
                    <li>
                      <span className="admin-status-pill admin-status-pill--partial">SDUI</span>
                      <span>ADR-010 workspace active for {activeDock.label}</span>
                    </li>
                  </ul>
                </div>
              ) : null}
            </div>

            {accessToken ? (
              <div className="admin-profile-pill">
                <span className="admin-avatar" aria-hidden="true">
                  {operatorInitials}
                </span>
                <div className="admin-profile-meta">
                  <span className="admin-profile-email">{user?.email ?? "operator"}</span>
                  <span className="admin-profile-role">
                    {roles[0] ?? "operator"} ·{" "}
                    {ADMIN_MFA_REQUIRED ? (mfaVerified ? "MFA Verified" : "MFA Pending") : "Password Auth"}
                  </span>
                </div>
                <button
                  type="button"
                  className="admin-icon-btn admin-signout-btn"
                  aria-label="Sign out"
                  title="Sign out"
                  data-hint="Sign out"
                  data-hint-pos="bottom"
                  onClick={() => void handleSignOut()}
                >
                  <SignOutIcon />
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="admin-header-cta"
                title="Operator Sign in"
                data-hint="Sign in to Admin Console"
                data-hint-pos="bottom"
              >
                Operator Sign in
              </Link>
            )}
          </div>
        </header>

        {quickJumpOpen ? (
          <div role="dialog" aria-label="Quick module jump" className="admin-quickjump-panel">
            <div className="admin-popover-head">
              <label htmlFor="admin-quickjump-input" className="sr-only">
                Search admin modules
              </label>
              <input
                id="admin-quickjump-input"
                type="search"
                value={quickJumpQuery}
                onChange={(e) => setQuickJumpQuery(e.target.value)}
                placeholder="Jump to any module or section..."
                className="admin-quickjump-input"
              />
              <button
                type="button"
                className="admin-close-btn"
                aria-label="Close quick jump"
                onClick={() => setQuickJumpOpen(false)}
              >
                ×
              </button>
            </div>
            <div className="admin-quickjump-list">
              {quickJumpItems.map((entry) => (
                <Link
                  key={`${entry.l1}-${entry.l2}`}
                  href={entry.href}
                  className="admin-quickjump-link"
                  onClick={() => setQuickJumpOpen(false)}
                >
                  <span>
                    <strong>{entry.l2}</strong>
                    <span className="admin-quickjump-parent"> · {entry.l1}</span>
                  </span>
                  <span className={`admin-status-pill admin-status-pill--${entry.status}`}>
                    {entry.status}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        ) : null}

        <main id="admin-main-content" tabIndex={-1} className="admin-main">
          {!hasPermission ? (
            <Toast
              tone="danger"
              message={`403 Forbidden: role (${roles.join(", ") || "none"}) lacks permission. Requires ${requiredRoles?.join(" or ")}.`}
            />
          ) : (
            children
          )}
        </main>

        {/* Level 1: Middle-Bottom Floating Rounded Dock centered cleanly inside right workspace pane */}
        <nav aria-label="Level 1 modules dock" className="admin-dock">
          {visibleDockModules.map((mod) => {
            const isActive = mod.id === activeDock.id;
            return (
              <Link
                key={mod.id}
                href={mod.defaultHref}
                role="button"
                aria-label={mod.label}
                aria-pressed={isActive}
                data-active={isActive ? "true" : "false"}
                data-show-label={isActive ? "true" : "false"}
                data-tooltip={mod.label}
                className="admin-dock-item"
                onClick={() => handleSelectDock(mod)}
              >
                <span className="admin-dock-icon">
                  <AdminIcon name={mod.icon} />
                </span>
                {isActive ? <span className="admin-dock-label">{mod.label}</span> : null}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
