"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type JSX } from "react";
import { createPortal } from "react-dom";

export interface MaterialNavIconOption {
  key: string;
  label: string;
  keywords: string;
  path: string;
}

/** Curated 48 Material-style navigation icons aligned with Flutter Desktop `Icons.*`. */
export const MATERIAL_NAV_ICON_CATALOG: ReadonlyArray<MaterialNavIconOption> = [
  { key: "home", label: "Home", keywords: "home mix main house", path: "M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1v-9.5z" },
  { key: "movies", label: "Movies", keywords: "movies film cinema clapperboard", path: "M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm3 0l2 4h3L10 5H7zm6 0l2 4h3l-2-4h-3z" },
  { key: "tv", label: "TV Shows", keywords: "tv television series shows", path: "M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6zm5 14h8" },
  { key: "videos", label: "Videos", keywords: "videos play display clips", path: "M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5zm7 3v4l4-2-4-2zm-3 11h10" },
  { key: "shorts", label: "Shorts", keywords: "shorts reels fast bolt", path: "M13 2L4 14h6l-1 8 9-12h-6l1-8z" },
  { key: "live", label: "Live TV", keywords: "live broadcast stream antenna", path: "M4.9 6.9a10 10 0 0 0 0 10.2M19.1 6.9a10 10 0 0 1 0 10.2M8.5 10.5a5 5 0 0 0 0 3M15.5 10.5a5 5 0 0 1 0 3M12 12a1 1 0 1 0 0.01 0z" },
  { key: "genres", label: "Genres", keywords: "genres categories tags", path: "M12 3l4 7H8l4-7zM5 14a3 3 0 1 0 6 0 3 3 0 0 0-6 0zm9-2h6v6h-6v-6z" },
  { key: "dramas", label: "Dramas", keywords: "dramas theater masks", path: "M4 5h7v6a3.5 3.5 0 0 1-7 0V5zm9 3h7v6a3.5 3.5 0 0 1-7 0V8z" },
  { key: "kids", label: "Kids", keywords: "kids family child smile", path: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm-3 7h.01M15 10h.01M8.5 14a4.5 4.5 0 0 0 7 0" },
  { key: "sports", label: "Sports", keywords: "sports football soccer ball", path: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 4l3 2.5-1.2 3.5H10.2L9 9.5 12 7z" },
  { key: "news", label: "News", keywords: "news newspaper press", path: "M4 5h14v14H6a2 2 0 0 1-2-2V5zm14 4h2v8a2 2 0 0 1-2 2M8 9h6M8 13h6" },
  { key: "music", label: "Music", keywords: "music audio songs note", path: "M9 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zm10-2a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM9 17V6l10-2v11" },
  { key: "trending", label: "Trending", keywords: "trending popular hot fire", path: "M12 2c1 4-2 6-2 9a3 3 0 0 0 6 0c0-2-1-3-1-5 3 2 4 5 4 7a7 7 0 1 1-14 0c0-4 3-7 7-11z" },
  { key: "playlist", label: "Playlist", keywords: "playlist watchlist queue list", path: "M4 6h11M4 11h11M4 16h7m4-2v6l5-3-5-3z" },
  { key: "documentary", label: "Documentary", keywords: "documentary world globe nature", path: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm-8 9h16M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" },
  { key: "anime", label: "Anime", keywords: "anime sparkles fantasy", path: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3zm6 12l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8L18 15z" },
  { key: "search", label: "Search", keywords: "search discover find", path: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm5 12l4 4" },
  { key: "profile", label: "Profile", keywords: "profile account user person", path: "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 9a7 7 0 0 1 14 0" },
  { key: "apps", label: "Apps", keywords: "apps grid menu all", path: "M4 4h4v4H4V4zm6 0h4v4h-4V4zm6 0h4v4h-4V4zM4 10h4v4H4v-4zm6 0h4v4h-4v-4zm6 0h4v4h-4v-4zM4 16h4v4H4v-4zm6 0h4v4h-4v-4zm6 0h4v4h-4v-4z" },
  { key: "star", label: "Featured", keywords: "star featured top rated", path: "M12 3l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.8 6.2 20.9l1.1-6.5L2.6 9.8l6.5-.9L12 3z" },
  { key: "heart", label: "Favorites", keywords: "heart favorites love liked", path: "M12 20s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z" },
  { key: "bookmark", label: "Saved", keywords: "bookmark saved later", path: "M6 3h12v18l-6-4-6 4V3z" },
  { key: "bolt", label: "Flash", keywords: "bolt flash quick", path: "M13 2L4 14h6l-1 8 9-12h-6l1-8z" },
  { key: "fire", label: "Hot", keywords: "fire hot viral", path: "M12 3c2 3 5 5 5 9a5 5 0 1 1-10 0c0-3 2-5 5-9z" },
  { key: "trophy", label: "Awards", keywords: "trophy awards winners", path: "M7 4h10v5a5 5 0 0 1-10 0V4zm-3 2h3v3H4V6zm13 0h3v3h-3V6zm-5 8v5m-3 0h6" },
  { key: "gamepad", label: "Gaming", keywords: "gamepad esports games", path: "M6 8h12a4 4 0 0 1 4 4v3a3 3 0 0 1-5 2l-2-2H9l-2 2a3 3 0 0 1-5-2v-3a4 4 0 0 1 4-4zm2 4h3m-1.5-1.5v3m6.5-1h.01m2-1.5h.01" },
  { key: "podcasts", label: "Podcasts", keywords: "podcasts mic talk", path: "M12 14a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v5a3 3 0 0 0 3 3zm-6-3a6 6 0 0 0 12 0m-6 6v4m-3 0h6" },
  { key: "radio", label: "Radio", keywords: "radio stations", path: "M4 9h16v11H4V9zm3-5l10 5m-8 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 1h3" },
  { key: "camera", label: "Originals", keywords: "camera studio originals", path: "M3 8a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8zm13 2l5-2v8l-5-2v-4z" },
  { key: "ticket", label: "Events", keywords: "ticket premiere ppv events", path: "M4 7h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4V7z" },
  { key: "clock", label: "Recent", keywords: "clock recent latest", path: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 4v5l3 2" },
  { key: "history", label: "History", keywords: "history continue watching", path: "M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5m4 1v4l3 2" },
  { key: "download", label: "Downloads", keywords: "download offline", path: "M12 3v12m0 0l-4-4m4 4l4-4M4 19h16" },
  { key: "globe", label: "World", keywords: "globe international regional", path: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm-8 9h16M12 3v18" },
  { key: "compass", label: "Explore", keywords: "compass explore browse", path: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm3 6l-2 6-6 2 2-6 6-2z" },
  { key: "sparkles", label: "For You", keywords: "sparkles recommended ai", path: "M12 3l1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5L12 3z" },
  { key: "crown", label: "VIP", keywords: "crown vip premium plus", path: "M3 18h18l-2-10-4 4-3-6-3 6-4-4-2 10z" },
  { key: "gift", label: "Rewards", keywords: "gift promo offers", path: "M4 10h16v10H4V10zm8-7a2.5 2.5 0 0 1 0 5H9.5A2.5 2.5 0 0 1 12 3zm0 5v12" },
  { key: "shop", label: "Store", keywords: "shop store rent buy", path: "M5 8h14l-1 12H6L5 8zm3 0V6a4 4 0 0 1 8 0v2" },
  { key: "bell", label: "Alerts", keywords: "bell notifications", path: "M18 16H6l1-5a5 5 0 0 1 10 0l1 5zm-8 3a2 2 0 0 0 4 0" },
  { key: "settings", label: "Settings", keywords: "settings preferences gear", path: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm0-6v2m0 14v2m9-9h-2M5 12H3m15.4-6.4l-1.4 1.4M7 17l-1.4 1.4m12.8 0L17 17M7 7L5.6 5.6" },
  { key: "info", label: "About", keywords: "info about details", path: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 8v5m0-8h.01" },
  { key: "help", label: "Help", keywords: "help support faq", path: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm-2 6a2 2 0 1 1 3 1.7c-.7.4-1 .8-1 1.8m0 3.5h.01" },
  { key: "lock", label: "Private", keywords: "lock pin restricted", path: "M5 11h14v9H5v-9zm3 0V8a4 4 0 0 1 8 0v3" },
  { key: "shield", label: "Safety", keywords: "shield kids safe parental", path: "M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z" },
  { key: "users", label: "Community", keywords: "users watch party group", path: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm7 1a2.5 2.5 0 1 0 0-5M3 19a6 6 0 0 1 12 0m3 0a4.5 4.5 0 0 0-3-4.2" },
  { key: "layers", label: "Collections", keywords: "layers collections hubs", path: "M12 3l9 5-9 5-9-5 9-5zm-9 9l9 5 9-5m-9 4l9-5" },
  { key: "grid", label: "Catalog", keywords: "grid catalog directory", path: "M4 4h7v7H4V4zm9 0h7v7h-7V4zM4 13h7v7H4v-7zm9 0h7v7h-7v-7z" },
];

function isHttpUrl(value: string | null | undefined): boolean {
  if (!value) return false;
  return /^https?:\/\/.+/i.test(value.trim());
}

function SvgIcon({ path, size = 16 }: { path: string; size?: number }): JSX.Element {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}

export interface NavIconPickerProps {
  value: string | null | undefined;
  itemLabel: string;
  onChange: (nextIcon: string | null) => void;
}

export function NavIconPicker({ value, itemLabel, onChange }: NavIconPickerProps): JSX.Element {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"material" | "url">(() => (isHttpUrl(value) ? "url" : "material"));
  const [query, setQuery] = useState("");
  const [urlDraft, setUrlDraft] = useState(() => (isHttpUrl(value) ? (value ?? "") : ""));
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 320,
  });

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") return;
    const rect = trigger.getBoundingClientRect();
    const popoverWidth = Math.min(340, window.innerWidth - 24);
    const estimatedHeight = 320;
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow < estimatedHeight && rect.top > estimatedHeight
        ? Math.max(12, rect.top - estimatedHeight - 6)
        : Math.min(window.innerHeight - estimatedHeight - 12, rect.bottom + 6);
    const left = Math.max(
      12,
      Math.min(rect.right - popoverWidth, window.innerWidth - popoverWidth - 12),
    );
    setCoords({ top, left, width: popoverWidth });
  }, []);

  useEffect(() => {
    if (isHttpUrl(value)) {
      setUrlDraft(value ?? "");
    }
  }, [value]);

  useEffect(() => {
    if (!open) return;
    updatePosition();
    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!popoverRef.current || !popoverRef.current.contains(target))
      ) {
        setOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, updatePosition]);

  const filteredIcons = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return MATERIAL_NAV_ICON_CATALOG;
    return MATERIAL_NAV_ICON_CATALOG.filter(
      (opt) =>
        opt.key.includes(q) ||
        opt.label.toLowerCase().includes(q) ||
        opt.keywords.includes(q),
    );
  }, [query]);

  const activeMaterial = useMemo(
    () => MATERIAL_NAV_ICON_CATALOG.find((opt) => opt.key === value?.trim().toLowerCase()),
    [value],
  );
  const usingCustomUrl = isHttpUrl(value);

  return (
    <div ref={containerRef} style={{ position: "relative" }}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Menu icon for ${itemLabel}`}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="admin-header-chip-btn"
        style={{
          width: "100%",
          justifyContent: "flex-start",
          gap: "8px",
          padding: "7px 10px",
        }}
      >
        {usingCustomUrl ? (
          <img
            src={value ?? ""}
            alt=""
            width={16}
            height={16}
            style={{ width: 16, height: 16, objectFit: "contain", borderRadius: 3 }}
          />
        ) : activeMaterial ? (
          <SvgIcon path={activeMaterial.path} size={16} />
        ) : (
          <SvgIcon path={MATERIAL_NAV_ICON_CATALOG[15]?.path ?? ""} size={16} />
        )}
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {usingCustomUrl
            ? "Custom Icon URL"
            : activeMaterial
              ? activeMaterial.label
              : "Auto (from page / label)"}
        </span>
      </button>

      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={popoverRef}
              role="dialog"
              aria-label={`Choose icon for ${itemLabel}`}
              style={{
                position: "fixed",
                top: `${coords.top}px`,
                left: `${coords.left}px`,
                zIndex: 9999,
                width: `${coords.width}px`,
                maxWidth: "calc(100vw - 24px)",
                padding: "12px",
                borderRadius: "12px",
                background: "var(--surface-card, #141418)",
                border: "1px solid var(--border-subtle, rgba(255,255,255,0.12))",
                boxShadow: "0 16px 40px rgba(0, 0, 0, 0.55)",
                display: "grid",
                gap: "10px",
              }}
            >
          <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
            <button
              type="button"
              className="admin-header-chip-btn"
              onClick={() => setTab("material")}
              style={{
                flex: 1,
                fontWeight: tab === "material" ? 700 : 500,
                borderColor: tab === "material" ? "var(--accent, #e11d48)" : undefined,
              }}
            >
              Material Icons
            </button>
            <button
              type="button"
              className="admin-header-chip-btn"
              onClick={() => setTab("url")}
              style={{
                flex: 1,
                fontWeight: tab === "url" ? 700 : 500,
                borderColor: tab === "url" ? "var(--accent, #e11d48)" : undefined,
              }}
            >
              Custom URL
            </button>
            <button
              type="button"
              className="admin-header-chip-btn"
              onClick={() => {
                onChange(null);
                setOpen(false);
              }}
              title="Reset to automatic icon detection"
            >
              Auto
            </button>
          </div>

          {tab === "material" ? (
            <>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search Material icons..."
                aria-label="Search Material icons"
                style={{ width: "100%" }}
              />
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(6, minmax(0, 1fr))",
                  gap: "6px",
                  maxHeight: "210px",
                  overflowY: "auto",
                }}
              >
                {filteredIcons.map((opt) => {
                  const selected = value?.trim().toLowerCase() === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      title={opt.label}
                      aria-label={opt.label}
                      aria-pressed={selected}
                      onClick={() => {
                        onChange(opt.key);
                        setOpen(false);
                      }}
                      className="admin-icon-action"
                      style={{
                        width: "100%",
                        height: "38px",
                        borderRadius: "8px",
                        display: "grid",
                        placeItems: "center",
                        border: selected
                          ? "1.5px solid var(--accent, #e11d48)"
                          : "1px solid var(--border-subtle, rgba(255,255,255,0.08))",
                        background: selected ? "rgba(225, 29, 72, 0.16)" : "transparent",
                      }}
                    >
                      <SvgIcon path={opt.path} size={18} />
                    </button>
                  );
                })}
                {filteredIcons.length === 0 ? (
                  <p style={{ gridColumn: "1 / -1", fontSize: "0.78rem", color: "var(--text-muted)" }}>
                    No matching icons. Try Custom URL for any SVG/PNG icon.
                  </p>
                ) : null}
              </div>
            </>
          ) : (
            <div style={{ display: "grid", gap: "8px" }}>
              <label style={{ display: "grid", gap: "4px", fontSize: "0.78rem" }}>
                <span>Icon Image / SVG URL (https://...)</span>
                <input
                  type="url"
                  value={urlDraft}
                  onChange={(e) => setUrlDraft(e.target.value)}
                  placeholder="https://cdn.example.com/icons/anime.png"
                  aria-label="Custom icon URL"
                />
              </label>
              {isHttpUrl(urlDraft) ? (
                <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "0.78rem" }}>
                  <img
                    src={urlDraft.trim()}
                    alt="Custom icon preview"
                    width={24}
                    height={24}
                    style={{ width: 24, height: 24, objectFit: "contain", borderRadius: 4 }}
                  />
                  <span style={{ color: "var(--text-muted)" }}>Preview</span>
                </div>
              ) : null}
              <div style={{ display: "flex", gap: "6px", justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="admin-header-chip-btn"
                  onClick={() => {
                    setUrlDraft("");
                    onChange(null);
                    setOpen(false);
                  }}
                >
                  Clear
                </button>
                <button
                  type="button"
                  className="admin-header-chip-btn"
                  disabled={!isHttpUrl(urlDraft)}
                  onClick={() => {
                    onChange(urlDraft.trim());
                    setOpen(false);
                  }}
                >
                  Apply URL
                </button>
              </div>
            </div>
          )}
        </div>,
            document.body,
          )
        : null}
    </div>
  );
}
