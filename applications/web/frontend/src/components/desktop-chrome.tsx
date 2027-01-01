"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type JSX } from "react";
import type {
  ExperienceFooterConfigDto,
  ExperienceHeaderActionDto,
  ExperienceHeaderConfigDto,
  ExperiencePopupDto,
} from "@tongdontv/react-shared-models";
import { ThemeSwatchPicker } from "@tongdontv/react-design-system";
import {
  desktopHeaderActions,
  desktopLogoShowsText,
  desktopPageKindFor,
  type DesktopNavEntry,
} from "@/lib/desktop-experience";
import { useSessionStore } from "@/stores/session-store";

function NavIcon({ entry }: { entry: DesktopNavEntry }): JSX.Element {
  const kind = desktopPageKindFor(entry.pageSlug);
  const label = entry.label.toLowerCase();

  if (kind === "mix") {
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
      </svg>
    );
  }
  if (kind === "movies") {
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="M7 5v14M17 5v14M3 12h18" />
      </svg>
    );
  }
  if (kind === "tvShows") {
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <rect x="2" y="6" width="20" height="13" rx="2" />
        <path d="M8 21h8M12 19v2" />
      </svg>
    );
  }
  if (kind === "videos") {
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <path d="m10 9 5 3-5 3V9z" fill="currentColor" />
      </svg>
    );
  }
  if (kind === "shorts") {
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z" />
      </svg>
    );
  }
  if (kind === "liveTv") {
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <rect x="2" y="7" width="20" height="14" rx="2" />
        <path d="M8 3l4 4 4-4" />
        <circle cx="7" cy="12" r="1.5" fill="currentColor" />
      </svg>
    );
  }
  if (kind === "genres") {
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <rect x="3" y="3" width="8" height="8" rx="1.5" />
        <rect x="13" y="3" width="8" height="8" rx="1.5" />
        <rect x="3" y="13" width="8" height="8" rx="1.5" />
        <rect x="13" y="13" width="8" height="8" rx="1.5" />
      </svg>
    );
  }
  if (kind === "dramas") {
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
      </svg>
    );
  }
  if (label.includes("kid")) {
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M9 14s1.5 2 3 2 3-2 3-2M9 10h.01M15 10h.01" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  );
}

function ActionIcon({ kind }: { kind: ExperienceHeaderActionDto["kind"] }): JSX.Element {
  switch (kind) {
    case "search":
      return (
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
      );
    case "library":
      return (
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <path d="M9 8v8M15 8v8" />
        </svg>
      );
    case "playlist":
      return (
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M4 6h12M4 12h12M4 18h8M17 14l4 2.5-4 2.5V14z" />
        </svg>
      );
    case "account":
      return (
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20c0-3.5 3.6-6 8-6s8 2.5 8 6" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <rect x="4" y="4" width="16" height="16" rx="3" />
        </svg>
      );
  }
}

function extractRegionCode(label: string): string | null {
  const match = /\(([A-Za-z]{2})\)$/.exec(label.trim());
  return match?.[1] ? match[1].toUpperCase() : null;
}

export interface DesktopHeaderProps {
  header?: ExperienceHeaderConfigDto | null | undefined;
  navigation: DesktopNavEntry[];
  activePageSlug: string;
  accentColor: string;
  visible: boolean;
  onNavigate?: ((href: string) => void) | undefined;
}

export function DesktopHeader({
  header,
  navigation,
  activePageSlug,
  accentColor,
  visible,
  onNavigate,
}: DesktopHeaderProps): JSX.Element {
  const user = useSessionStore((s) => s.user);
  const accessToken = useSessionStore((s) => s.accessToken);
  const signOutEverywhere = useSessionStore((s) => s.signOutEverywhere);
  const [openMegaId, setOpenMegaId] = useState<string | null>(null);
  const [swatchOpen, setSwatchOpen] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  const logoText = header?.logoText?.trim() || "TongdonTV";
  const showLogoText = desktopLogoShowsText(header) && logoText.length > 0;
  const actions = useMemo(() => desktopHeaderActions(header), [header]);

  const activeMegaEntry = useMemo(
    () => navigation.find((n) => n.id === openMegaId && n.children.length > 0) ?? null,
    [navigation, openMegaId],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenMegaId(null);
        setSwatchOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const cancelCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scheduleMegaClose = () => {
    cancelCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setOpenMegaId(null);
    }, 180);
  };

  const handleLinkClick = (href: string) => {
    setOpenMegaId(null);
    setSwatchOpen(false);
    onNavigate?.(href);
  };

  return (
    <header
      data-testid="desktop-header"
      className={`desktop-header-wrap ${visible ? "is-visible" : "is-hidden"}`}
      onMouseLeave={scheduleMegaClose}
      onMouseEnter={cancelCloseTimer}
    >
      <div className="desktop-header-grid">
        {/* Capsule 1: Logo Pill */}
        <div className="desktop-header-left">
          <Link
            href={header?.logoHref || "/browse"}
            className="desktop-capsule desktop-logo-pill"
            data-testid="desktop-header-logo"
            onClick={() => handleLinkClick(header?.logoHref || "/browse")}
          >
            <span
              className="desktop-logo-mark"
              style={{ backgroundColor: accentColor }}
              aria-hidden="true"
            >
              {header?.logoUrl ? (
                <img src={header.logoUrl} alt={header.logoAlt || logoText} />
              ) : (
                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                  <path d="M8 5v14l11-7z" />
                </svg>
              )}
            </span>
            {showLogoText ? <span className="desktop-logo-text">{logoText}</span> : null}
          </Link>
        </div>

        {/* Capsule 2: Screen-Centered Navigation Pill */}
        <nav aria-label="Main navigation" className="desktop-header-center">
          <div className="desktop-capsule desktop-nav-pill" data-testid="desktop-header-nav">
            {navigation.map((entry) => {
              const isActive =
                entry.pageSlug === activePageSlug ||
                (activePageSlug === "home" && entry.pageSlug === "mix") ||
                entry.children.some((c) => c.pageSlug === activePageSlug);
              const hasChildren = entry.children.length > 0;

              return (
                <div
                  key={entry.id}
                  className="desktop-nav-item-wrap"
                  onMouseEnter={() => {
                    cancelCloseTimer();
                    setOpenMegaId(hasChildren ? entry.id : null);
                  }}
                >
                  <Link
                    href={entry.href}
                    data-testid={`desktop-nav-item-${entry.id}`}
                    className={`desktop-nav-btn ${isActive ? "is-active" : ""}`}
                    style={
                      isActive
                        ? {
                            backgroundColor: `color-mix(in srgb, ${accentColor} 18%, transparent)`,
                            borderColor: `color-mix(in srgb, ${accentColor} 48%, transparent)`,
                          }
                        : undefined
                    }
                    title={entry.label}
                    aria-expanded={hasChildren ? openMegaId === entry.id : undefined}
                    onClick={() => handleLinkClick(entry.href)}
                  >
                    <NavIcon entry={entry} />
                    {isActive ? <span className="desktop-nav-label">{entry.label}</span> : null}
                    {hasChildren && isActive ? (
                      <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                        <path d="m6 9 6 6 6-6" />
                      </svg>
                    ) : null}
                  </Link>
                </div>
              );
            })}
          </div>
        </nav>

        {/* Capsule 3: Right Actions & Studio Controls Pill */}
        <div className="desktop-header-right">
          <div className="desktop-capsule desktop-actions-pill" data-testid="desktop-header-actions">
            {actions.map((action) => {
              const href =
                action.href ||
                (action.kind === "search"
                  ? "/search"
                  : action.kind === "library"
                    ? "/browse"
                    : action.kind === "playlist"
                      ? "/playlists"
                      : "/account");
              return (
                <Link
                  key={action.id}
                  href={href}
                  className="desktop-action-btn"
                  title={action.label}
                  aria-label={action.label}
                  data-testid={`desktop-action-${action.kind}`}
                  onClick={() => handleLinkClick(href)}
                >
                  <ActionIcon kind={action.kind} />
                </Link>
              );
            })}

            <span className="desktop-actions-divider" aria-hidden="true" />

            <div className="consumer-popover-anchor">
              <button
                type="button"
                className="desktop-action-btn"
                title="Theme swatches"
                aria-label="Theme swatches"
                aria-expanded={swatchOpen}
                onClick={() => setSwatchOpen((v) => !v)}
              >
                <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" />
                  <circle cx="9" cy="10" r="1.3" fill="currentColor" />
                  <circle cx="14.5" cy="9.5" r="1.3" fill="currentColor" />
                  <circle cx="10.5" cy="15" r="1.3" fill="currentColor" />
                </svg>
              </button>
              {swatchOpen ? (
                <div role="region" aria-label="Studio theme selector" className="consumer-popover">
                  <div className="consumer-popover-head">
                    <strong>Studio Theme</strong>
                    <button
                      type="button"
                      className="consumer-swatch-btn"
                      onClick={() => setSwatchOpen(false)}
                    >
                      Close
                    </button>
                  </div>
                  <ThemeSwatchPicker onChange={() => setSwatchOpen(false)} />
                </div>
              ) : null}
            </div>

            {accessToken ? (
              <button
                type="button"
                className="desktop-auth-pill-btn"
                aria-label={`Sign out (${user?.email ?? "viewer"})`}
                title={`Sign out (${user?.email ?? "viewer"})`}
                onClick={signOutEverywhere}
              >
                Sign out
              </button>
            ) : (
              <Link href="/auth/login" className="desktop-auth-pill-btn">
                Sign in
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Screen-Centered Multi-Column Mega Menu */}
      {activeMegaEntry ? (
        <div
          className="desktop-mega-menu"
          data-testid={`desktop-mega-menu-${activeMegaEntry.id}`}
          style={{
            background: `linear-gradient(155deg, #17171e 0%, color-mix(in srgb, ${accentColor} 22%, #120f15) 100%)`,
          }}
        >
          <div className="desktop-mega-grid">
            {activeMegaEntry.children.map((child) => {
              const code = extractRegionCode(child.label);
              return (
                <Link
                  key={child.id}
                  href={child.href}
                  className="desktop-mega-tile"
                  data-testid={`desktop-nav-child-${child.id}`}
                  onClick={() => handleLinkClick(child.href)}
                >
                  {code ? <span className="desktop-mega-code">{code}</span> : null}
                  <span className="desktop-mega-tile-label">{child.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      ) : null}
    </header>
  );
}

export function DesktopAnnouncementBar({
  text,
  href,
  accentColor,
  onDismiss,
}: {
  text: string;
  href?: string | undefined;
  accentColor: string;
  onDismiss: () => void;
}): JSX.Element | null {
  if (!text.trim()) return null;
  return (
    <div
      className="desktop-announcement-bar"
      data-testid="desktop-theme-banner"
      style={{
        background: `linear-gradient(90deg, color-mix(in srgb, ${accentColor} 35%, #121218), rgba(20, 20, 26, 0.92))`,
      }}
    >
      <div className="desktop-announcement-content">
        {href ? (
          <Link href={href} className="desktop-announcement-link">
            {text}
          </Link>
        ) : (
          <span>{text}</span>
        )}
      </div>
      <button
        type="button"
        className="desktop-announcement-dismiss"
        aria-label="Dismiss announcement"
        data-testid="desktop-theme-banner-dismiss"
        onClick={onDismiss}
      >
        ×
      </button>
    </div>
  );
}

export function DesktopPopupModal({
  popup,
  onDismiss,
  onAction,
}: {
  popup: ExperiencePopupDto | null;
  onDismiss: () => void;
  onAction: (href: string) => void;
}): JSX.Element | null {
  if (!popup) return null;
  return (
    <div className="desktop-modal-backdrop" role="dialog" aria-modal="true" data-testid={`desktop-popup-${popup.id}`}>
      <div className="desktop-modal-card">
        <h3>{popup.title}</h3>
        <p>{popup.message}</p>
        <div className="desktop-modal-actions">
          <button type="button" className="desktop-btn-ghost" onClick={onDismiss}>
            Dismiss
          </button>
          {popup.ctaLabel?.trim() ? (
            <button
              type="button"
              className="desktop-btn-accent"
              onClick={() => {
                onDismiss();
                onAction(popup.ctaHref || "/browse");
              }}
            >
              {popup.ctaLabel}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function DesktopExperienceFooter({
  footer,
}: {
  footer?: ExperienceFooterConfigDto | null | undefined;
}): JSX.Element | null {
  if (!footer) return null;
  return (
    <footer className="desktop-footer" data-testid="desktop-footer">
      <div className="desktop-footer-grid">
        <div className="desktop-footer-brand">
          <strong>{footer.companyName || "TongdonTV"}</strong>
          {footer.companyDescription ? <p>{footer.companyDescription}</p> : null}
        </div>
        {footer.columns.map((col) => (
          <div key={col.id} className="desktop-footer-col">
            <h4>{col.title}</h4>
            <ul>
              {col.links.map((link) => (
                <li key={link.id}>
                  <Link href={link.href || "/browse"} data-testid={`desktop-footer-link-${link.id}`}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {footer.copyrightText ? (
        <div className="desktop-footer-copy">{footer.copyrightText}</div>
      ) : null}
    </footer>
  );
}
