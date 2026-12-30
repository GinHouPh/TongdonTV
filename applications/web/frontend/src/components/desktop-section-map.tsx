"use client";

import { useEffect, useRef, useState, type JSX } from "react";

export interface DesktopSectionMapEntry {
  id: string;
  title: string;
  type: string;
}

export interface DesktopSectionMapProps {
  entries: DesktopSectionMapEntry[];
  accentColor: string;
}

export function DesktopSectionMap({
  entries,
  accentColor,
}: DesktopSectionMapProps): JSX.Element | null {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(entries[0]?.id ?? null);
  const hideTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (entries.length === 0) return;

    const updateActive = () => {
      const scrollBottom = window.scrollY + window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;
      if (scrollBottom >= docHeight - 2) {
        setActiveId(entries[entries.length - 1]?.id ?? null);
        return;
      }

      const threshold = Math.min(190, Math.max(80, window.innerHeight * 0.28));
      let bestId = entries[0]?.id ?? null;
      for (const entry of entries) {
        const el = document.getElementById(`desktop-section-${entry.id}`);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= threshold) {
          bestId = entry.id;
        }
      }
      setActiveId(bestId);
    };

    updateActive();
    window.addEventListener("scroll", updateActive, { passive: true });
    window.addEventListener("resize", updateActive, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateActive);
      window.removeEventListener("resize", updateActive);
    };
  }, [entries]);

  if (entries.length === 0) return null;

  const cancelHide = () => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  };

  const scheduleHide = () => {
    if (pinned) return;
    cancelHide();
    hideTimerRef.current = window.setTimeout(() => {
      setOpen(false);
    }, 260);
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(`desktop-section-${id}`);
    if (!el) return;
    const targetTop = Math.max(0, window.scrollY + el.getBoundingClientRect().top - 64);
    window.scrollTo({ top: targetTop, behavior: "smooth" });
    setActiveId(id);
  };

  const isExpanded = open || pinned;

  return (
    <aside
      className="desktop-section-map-root"
      aria-label="Page sections"
      onMouseEnter={() => {
        cancelHide();
        setOpen(true);
      }}
      onMouseLeave={scheduleHide}
    >
      <div
        className="desktop-section-map-edge"
        data-testid="desktop-section-map-edge"
        aria-hidden="true"
      />
      {isExpanded ? (
        <div
          className="desktop-section-map-panel"
          data-testid="desktop-section-map-panel"
        >
          <div className="desktop-section-map-head">
            <span>Sections</span>
            <button
              type="button"
              data-testid="desktop-section-map-pin"
              className={`desktop-section-map-pin ${pinned ? "is-pinned" : ""}`}
              style={pinned ? { color: accentColor } : undefined}
              onClick={() => setPinned((p) => !p)}
              title={pinned ? "Unpin section map" : "Pin section map"}
            >
              {pinned ? "Pinned" : "Pin"}
            </button>
          </div>
          <div className="desktop-section-map-list">
            {entries.map((entry) => {
              const active = activeId === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  className={`desktop-section-map-item ${active ? "is-active" : ""}`}
                  style={active ? { borderLeftColor: accentColor, color: "var(--studio-ink-primary, #fff)" } : undefined}
                  onClick={() => scrollToSection(entry.id)}
                >
                  <span>{entry.title || entry.type}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </aside>
  );
}
