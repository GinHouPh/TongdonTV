"use client";

import { useEffect, useState, type JSX, type ReactNode } from "react";
import {
  applyStudioMode,
  applyStudioSwatch,
  getStudioMode,
  hashPaletteForId,
  initStudioTheme,
  STUDIO_THEME_CHANGE_EVENT,
  THEME_MODES,
  THEME_SWATCHES,
  type StudioThemeMode,
  type ThemeSwatch,
} from "./theme-engine.js";

export interface CoverCardProps {
  seed: string;
  title: string;
  subtitle?: string | undefined;
  caption?: string | undefined;
  orientation?: "portrait" | "landscape";
  imageUrl?: string | null;
  accentHex?: string | null;
  watermark?: string | number | undefined;
  topLeftBadge?: ReactNode;
  topRightBadge?: ReactNode;
  actions?: ReactNode;
  active?: boolean;
  onClickTitle?: (() => void) | undefined;
}

/**
 * Clean-room borderless full-bleed CoverCard (`CR-023` — Portrait 3:4 & Landscape 16:10).
 */
export function CoverCard({
  seed,
  title,
  subtitle,
  caption,
  orientation = "portrait",
  imageUrl,
  accentHex,
  watermark,
  topLeftBadge,
  topRightBadge,
  actions,
  active = false,
  onClickTitle,
}: CoverCardProps): JSX.Element {
  const normalizedHex = accentHex
    ? accentHex.startsWith("#")
      ? accentHex
      : `#${accentHex}`
    : null;

  const background = normalizedHex
    ? `linear-gradient(155deg, color-mix(in srgb, ${normalizedHex} 88%, white) 0%, ${normalizedHex} 50%, color-mix(in srgb, ${normalizedHex} 52%, #121218) 100%)`
    : hashPaletteForId(seed);

  return (
    <article
      className={`studio-cover-card ${
        orientation === "portrait" ? "studio-cover-portrait" : "studio-cover-landscape"
      }`}
      style={{
        backgroundColor: "#121216",
        ...(active ? { outline: "2px solid rgba(255, 255, 255, 0.72)" } : {}),
      }}
    >
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          background,
          pointerEvents: "none",
        }}
      >
        {imageUrl ? (
          <img
            src={imageUrl}
            alt=""
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          <>
            <svg
              viewBox="0 0 200 200"
              preserveAspectRatio="xMidYMid slice"
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                opacity: 0.25,
                mixBlendMode: "screen",
              }}
            >
              <circle cx="160" cy="38" r="92" fill="none" stroke="white" strokeOpacity="0.22" />
              <circle cx="160" cy="38" r="62" fill="none" stroke="white" strokeOpacity="0.18" />
              <circle cx="160" cy="38" r="34" fill="none" stroke="white" strokeOpacity="0.24" />
              <path
                d="M -10 145 Q 48 110, 104 140 T 210 130"
                fill="none"
                stroke="white"
                strokeOpacity="0.22"
                strokeWidth="1.5"
              />
            </svg>

            {watermark !== undefined && watermark !== "" ? (
              <div
                className="font-mono"
                style={{
                  position: "absolute",
                  right: "10px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  fontSize: "54px",
                  fontWeight: 800,
                  lineHeight: 1,
                  color: "rgba(255, 255, 255, 0.12)",
                }}
              >
                {watermark}
              </div>
            ) : null}
          </>
        )}

        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(180deg, rgba(6, 6, 8, 0.18) 0%, rgba(6, 6, 8, 0.42) 50%, rgba(6, 6, 8, 0.62) 100%)",
          }}
        />
      </div>

      <div
        style={{
          position: "relative",
          zIndex: 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "6px",
        }}
      >
        <div>{topLeftBadge}</div>
        <div>{topRightBadge}</div>
      </div>

      <div
        style={{
          position: "relative",
          zIndex: 2,
          margin: "auto 0",
          padding: "6px 0",
        }}
      >
        {onClickTitle ? (
          <button
            type="button"
            onClick={onClickTitle}
            className="studio-cover-title-btn"
          >
            <span className="studio-cover-title">{title}</span>
          </button>
        ) : (
          <h3 className="studio-cover-title">{title}</h3>
        )}
        {subtitle ? <p className="studio-cover-subtitle">{subtitle}</p> : null}
        {caption ? <p className="studio-cover-caption">{caption}</p> : null}
      </div>

      {actions ? <div style={{ position: "relative", zIndex: 2 }}>{actions}</div> : null}
    </article>
  );
}

export type StudioViewMode = "list" | "thumbnail" | "grid";

export interface ViewModeToggleProps {
  value: StudioViewMode;
  onChange: (mode: StudioViewMode) => void;
}

export function ViewModeToggle({ value, onChange }: ViewModeToggleProps): JSX.Element {
  const modes: Array<{ id: StudioViewMode; label: string; hint: string }> = [
    { id: "list", label: "List", hint: "Compact row table" },
    { id: "thumbnail", label: "Thumbnail", hint: "Portrait cover cards" },
    { id: "grid", label: "Square Grid", hint: "Landscape grid cards" },
  ];

  return (
    <div role="tablist" aria-label="View mode" className="studio-view-toggle">
      {modes.map((mode) => {
        const active = value === mode.id;
        return (
          <button
            key={mode.id}
            type="button"
            role="tab"
            aria-selected={active}
            title={mode.hint}
            onClick={() => onChange(mode.id)}
            className={`studio-view-toggle__btn${active ? " is-active" : ""}`}
          >
            {mode.label}
          </button>
        );
      })}
    </div>
  );
}

export interface ThemeSwatchPickerProps {
  compact?: boolean;
  storageKey?: string;
  modeStorageKey?: string;
  onChange?: (swatch: ThemeSwatch) => void;
  onModeChange?: (mode: StudioThemeMode) => void;
}

export function ThemeSwatchPicker({
  compact = false,
  storageKey = "tongdon_studio_theme_swatch",
  modeStorageKey = "tongdon_studio_theme_mode",
  onChange,
  onModeChange,
}: ThemeSwatchPickerProps): JSX.Element {
  const [active, setActive] = useState<ThemeSwatch>(THEME_SWATCHES[0]!);
  const [mode, setMode] = useState<StudioThemeMode>("dark");
  const swatches = compact ? THEME_SWATCHES.slice(0, 10) : THEME_SWATCHES;

  useEffect(() => {
    setActive(initStudioTheme(storageKey, modeStorageKey));
    setMode(getStudioMode(modeStorageKey));

    function handleExternalThemeChange() {
      setActive(initStudioTheme(storageKey, modeStorageKey));
      setMode(getStudioMode(modeStorageKey));
    }

    window.addEventListener(STUDIO_THEME_CHANGE_EVENT, handleExternalThemeChange);
    return () => {
      window.removeEventListener(STUDIO_THEME_CHANGE_EVENT, handleExternalThemeChange);
    };
  }, [storageKey, modeStorageKey]);

  function handleSelect(id: string) {
    const next = applyStudioSwatch(id, storageKey, modeStorageKey);
    const updatedMode = getStudioMode(modeStorageKey);
    setActive(next);
    setMode(updatedMode);
    onChange?.(next);
  }

  function handleModeSelect(nextMode: StudioThemeMode) {
    const res = applyStudioMode(nextMode, storageKey, modeStorageKey);
    setMode(res.mode);
    setActive(res.swatch);
    onModeChange?.(res.mode);
  }

  return (
    <div className="studio-swatch-picker">
      <div className="studio-swatch-picker__mode-row">
        <span className="studio-swatch-picker__label">Appearance</span>
        <div role="tablist" aria-label="Appearance mode" className="studio-view-toggle">
          {THEME_MODES.map((m) => {
            const selected = m === mode;
            const label = m === "dark" ? "Dark" : "Light";
            return (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => handleModeSelect(m)}
                className={`studio-view-toggle__btn${selected ? " is-active" : ""}`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="studio-swatch-picker__header">
        <span className="studio-swatch-picker__label">Theme Accent</span>
        <span className="studio-swatch-picker__active">{active.name}</span>
      </div>

      <div className="studio-swatch-picker__grid" role="group" aria-label="Studio theme swatches">
        {swatches.map((swatch) => {
          const selected = swatch.id === active.id;
          return (
            <button
              key={swatch.id}
              type="button"
              aria-label={swatch.name}
              aria-pressed={selected}
              data-light-swatch={swatch.isLightSwatch ? "true" : undefined}
              title={swatch.name}
              onClick={() => handleSelect(swatch.id)}
              className={`studio-swatch-btn${selected ? " is-selected" : ""}`}
              style={{ background: swatch.swatchBg }}
            >
              {selected ? (
                <span aria-hidden="true" className="studio-swatch-btn__check">
                  ✓
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
