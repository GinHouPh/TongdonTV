"use client";

import { useEffect, useMemo, useRef, useState, type JSX, type ReactNode } from "react";
import { useSafeNavigate } from "@/lib/safe-navigate";
import type { ExperienceBootstrapDto } from "@tongdontv/react-shared-models";
import {
  buildDesktopNavigation,
  desktopAccentColor,
} from "@/lib/desktop-experience";
import {
  DesktopAnnouncementBar,
  DesktopExperienceFooter,
  DesktopHeader,
  DesktopPopupModal,
} from "@/components/desktop-chrome";
import { DesktopSectionMap, type DesktopSectionMapEntry } from "@/components/desktop-section-map";

export interface DesktopShellProps {
  bootstrap?: ExperienceBootstrapDto | null;
  activePageSlug: string;
  sectionEntries?: DesktopSectionMapEntry[];
  fullBleedLead?: boolean;
  children: ReactNode;
}

const shownPopupIds = new Set<string>();

export function DesktopShell({
  bootstrap,
  activePageSlug,
  sectionEntries = [],
  fullBleedLead = false,
  children,
}: DesktopShellProps): JSX.Element {
  const navigate = useSafeNavigate();
  const [headerVisible, setHeaderVisible] = useState(true);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [activePopupId, setActivePopupId] = useState<string | null>(null);
  const lastScrollYRef = useRef(0);

  const navigation = useMemo(
    () => buildDesktopNavigation(bootstrap?.navigation),
    [bootstrap?.navigation],
  );
  const accentColor = useMemo(
    () => desktopAccentColor(bootstrap?.appearance),
    [bootstrap?.appearance],
  );

  const bannerText = bootstrap?.appearance?.theme?.bannerText ?? "";
  const showBanner = bannerText.trim().length > 0 && !bannerDismissed;
  const topClearance = fullBleedLead ? 0 : 64 + (showBanner ? 42 : 0);

  // Auto-hide floating header on downward scroll (> 0.25px), reveal on upward scroll or top.
  useEffect(() => {
    lastScrollYRef.current = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const delta = y - lastScrollYRef.current;
      lastScrollYRef.current = y;
      if (y <= 0) {
        setHeaderVisible(true);
      } else if (delta > 0.25) {
        setHeaderVisible(false);
      } else if (delta < -0.25) {
        setHeaderVisible(true);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Session-deduplicated popups from Experience Appearance.
  useEffect(() => {
    const popups = bootstrap?.appearance?.popups ?? [];
    const nextPopup = popups.find((p) => p.isActive && !shownPopupIds.has(p.id));
    if (nextPopup) {
      shownPopupIds.add(nextPopup.id);
      setActivePopupId(nextPopup.id);
    }
  }, [bootstrap?.appearance?.popups]);

  const activePopup = useMemo(
    () => (bootstrap?.appearance?.popups ?? []).find((p) => p.id === activePopupId) ?? null,
    [bootstrap?.appearance?.popups, activePopupId],
  );

  // Global Desktop keyboard shortcuts (Ctrl+1..5, Ctrl+K, Escape).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        const key = e.key.toLowerCase();
        if (key === "k" || key === "2") {
          e.preventDefault();
          navigate("/search");
        } else if (key === "1") {
          e.preventDefault();
          navigate("/browse");
        } else if (key === "3") {
          e.preventDefault();
          navigate("/account");
        } else if (key === "4") {
          e.preventDefault();
          navigate("/browse");
        } else if (key === "5") {
          e.preventDefault();
          navigate("/playlists");
        }
      } else if (e.key === "Escape" && activePopupId) {
        setActivePopupId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navigate, activePopupId]);

  return (
    <div className="desktop-shell-root" data-testid="desktop-shell-frame">
      <div className={`desktop-floating-chrome ${headerVisible ? "is-visible" : "is-hidden"}`}>
        <DesktopHeader
          header={bootstrap?.navigation?.header}
          navigation={navigation}
          activePageSlug={activePageSlug}
          accentColor={accentColor}
          visible={headerVisible}
        />
        {showBanner ? (
          <DesktopAnnouncementBar
            text={bannerText}
            href={bootstrap?.appearance?.theme?.bannerHref}
            accentColor={accentColor}
            onDismiss={() => setBannerDismissed(true)}
          />
        ) : null}
      </div>

      <main style={{ paddingTop: `${topClearance}px` }}>
        {children}
      </main>

      <DesktopSectionMap entries={sectionEntries} accentColor={accentColor} />
      <DesktopExperienceFooter footer={bootstrap?.appearance?.footer} />
      <DesktopPopupModal
        popup={activePopup}
        onDismiss={() => setActivePopupId(null)}
        onAction={(href) => navigate(href)}
      />
    </div>
  );
}
