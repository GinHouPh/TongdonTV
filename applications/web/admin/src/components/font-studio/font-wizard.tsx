"use client";

import { useId, useMemo, useRef, useState, type ChangeEvent, type JSX, type ReactNode } from "react";
import {
  ALIGN_SELF_OPTIONS,
  DECORATION_LINE_OPTIONS,
  DECORATION_STYLE_OPTIONS,
  EASING_OPTIONS,
  ENTRANCE_OPTIONS,
  FONT_STYLE_OPTIONS,
  FONT_WEIGHT_OPTIONS,
  HOVER_EFFECT_OPTIONS,
  LOOP_OPTIONS,
  TEXT_ALIGN_OPTIONS,
  TEXT_OVERFLOW_OPTIONS,
  TEXT_TRANSFORM_OPTIONS,
  TRANSFORM_ORIGIN_OPTIONS,
  WHITE_SPACE_OPTIONS,
  WIDTH_MODE_OPTIONS,
  WORD_BREAK_OPTIONS,
} from "@/lib/font-studio/defaults";
import { applyPresetConfig, presetCategories } from "@/lib/font-studio/presets";
import { fontSourceLabel, type FontFamilyOption } from "@/lib/font-studio/fonts";
import { ACCEPTED_FONT_EXTENSIONS } from "@/lib/font-studio/file-utils";
import {
  FONT_STUDIO_KEYFRAMES_CSS,
  hoverEffectClass,
  typographyConfigToStyle,
} from "@/lib/font-studio/engine";
import { FONT_STUDIO_ROLES } from "@/lib/font-studio/defaults";
import type {
  CustomFontRecord,
  FontDescriptor,
  TypographyConfig,
  TypographyLayer,
  TypographyPreset,
} from "@/lib/font-studio/types";

export const WIZARD_TABS = [
  { id: "typography", label: "Typography" },
  { id: "formatting", label: "Formatting" },
  { id: "colour", label: "Colour" },
  { id: "effects", label: "Effects" },
  { id: "stroke", label: "Stroke" },
  { id: "background", label: "Background" },
  { id: "layout", label: "Layout" },
  { id: "transform", label: "Transform" },
  { id: "decorations", label: "Decorations" },
  { id: "animation", label: "Animation" },
  { id: "presets", label: "Presets" },
] as const;

export type WizardTabId = (typeof WIZARD_TABS)[number]["id"];

interface Option<T extends string | number> {
  value: T;
  label: string;
}

function SelectField<T extends string | number>({
  label,
  value,
  options,
  onChange,
  hint,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<Option<T>>;
  onChange: (value: T) => void;
  hint?: string | undefined;
}): JSX.Element {
  const id = useId();
  return (
    <div className="fs-field">
      <label className="fs-field-label" htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        className="fs-select"
        value={String(value)}
        onChange={(event) => {
          const raw = event.target.value;
          const matched = options.find((option) => String(option.value) === raw);
          if (matched) onChange(matched.value);
        }}
      >
        {options.map((option) => (
          <option key={String(option.value)} value={String(option.value)}>
            {option.label}
          </option>
        ))}
      </select>
      {hint ? <span className="fs-field-hint">{hint}</span> : null}
    </div>
  );
}

function RangeField({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "px",
  onChange,
  hint,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
  hint?: string | undefined;
}): JSX.Element {
  const id = useId();
  return (
    <div className="fs-field">
      <label className="fs-field-label" htmlFor={`${id}-num`}>
        {label}
      </label>
      <div className="fs-range-row">
        <input
          type="range"
          aria-label={`${label} slider`}
          min={min}
          max={max}
          step={step}
          value={Number.isFinite(value) ? value : min}
          onChange={(event) => onChange(Number(event.target.value))}
        />
        <div className="fs-number-wrap">
          <input
            id={`${id}-num`}
            type="number"
            min={min}
            max={max}
            step={step}
            value={Number.isFinite(value) ? value : 0}
            onChange={(event) => {
              const next = Number(event.target.value);
              if (event.target.value !== "" && Number.isFinite(next)) onChange(next);
            }}
          />
          <span className="fs-unit">{unit}</span>
        </div>
      </div>
      {hint ? <span className="fs-field-hint">{hint}</span> : null}
    </div>
  );
}

function hexForColorInput(value: string): string {
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed;
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    return `#${trimmed
      .slice(1)
      .split("")
      .map((ch) => `${ch}${ch}`)
      .join("")}`;
  }
  const rgb = trimmed.match(/^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  if (rgb) {
    const toHex = (part: string) => Number(part).toString(16).padStart(2, "0");
    return `#${toHex(rgb[1]!)}${toHex(rgb[2]!)}${toHex(rgb[3]!)}`;
  }
  return "#000000";
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}): JSX.Element {
  const id = useId();
  return (
    <div className="fs-field">
      <label className="fs-field-label" htmlFor={id}>
        {label}
      </label>
      <div className="fs-color-row">
        <input
          type="color"
          aria-label={`${label} picker`}
          value={hexForColorInput(value)}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
        />
        <input
          id={id}
          className="fs-text-input fs-mono"
          type="text"
          value={value}
          spellCheck={false}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
    </div>
  );
}

function ToggleField({
  label,
  checked,
  onChange,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  hint?: string | undefined;
}): JSX.Element {
  return (
    <div className="fs-field fs-field--toggle">
      <label className="fs-toggle">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span>{label}</span>
      </label>
      {hint ? <span className="fs-field-hint">{hint}</span> : null}
    </div>
  );
}

function TabSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}): JSX.Element {
  return (
    <div className="fs-tab-section">
      <div className="fs-tab-section-head">
        <h3>{title}</h3>
        {description ? <p>{description}</p> : null}
      </div>
      <div className="fs-fields">{children}</div>
    </div>
  );
}

export interface FontEditingWizardProps {
  layer: TypographyLayer;
  fonts: readonly FontDescriptor[];
  fontOptions: readonly FontFamilyOption[];
  customFonts: readonly CustomFontRecord[];
  presets: readonly TypographyPreset[];
  fontImportBusy: boolean;
  fontNotice: string | null;
  onPatch: (patch: Partial<TypographyConfig>) => void;
  onSampleTextChange: (text: string) => void;
  onImportFont: (file: File) => void;
  onRemoveCustomFont: (fontId: string) => void;
  onApplyPreset: (preset: TypographyPreset) => void;
  onDeletePreset: (presetId: string) => void;
  onUnlockLayer: () => void;
  activeTab: WizardTabId;
  onActiveTabChange: (tab: WizardTabId) => void;
}

/**
 * Right-hand 20% Editing Wizard with 11 context-sensitive tabs. Every control
 * patches the selected layer's TypographyConfig immediately, so the live
 * preview updates on the same keystroke / slider tick.
 */
export function FontEditingWizard({
  layer,
  fonts,
  fontOptions,
  customFonts,
  presets,
  fontImportBusy,
  fontNotice,
  onPatch,
  onSampleTextChange,
  onImportFont,
  onRemoveCustomFont,
  onApplyPreset,
  onDeletePreset,
  onUnlockLayer,
  activeTab,
  onActiveTabChange,
}: FontEditingWizardProps): JSX.Element {
  const config = layer.config;
  const locked = layer.locked;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [presetPreviewId, setPresetPreviewId] = useState<string | null>(null);

  const activeRole = FONT_STUDIO_ROLES.find((role) => role.id === layer.id);
  const sortedPresets = useMemo(() => {
    const categories = presetCategories(presets);
    return categories.flatMap((category) =>
      presets.filter((preset) => preset.category === category),
    );
  }, [presets]);

  const currentFamilyInOptions = fontOptions.some(
    (option) => option.family.toLowerCase() === config.fontFamily.toLowerCase(),
  );

  function handleFileChange(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0];
    if (file) onImportFont(file);
    event.target.value = "";
  }

  function renderFontOptions(): JSX.Element[] {
    const groups: Array<{ label: string; options: FontFamilyOption[] }> = [
      { label: "Discovered project & desktop fonts", options: fontOptions.filter((o) => o.source === "repo-assets" || o.source === "desktop-assets" || o.source === "public") },
      { label: "Imported fonts", options: fontOptions.filter((o) => o.source === "custom") },
      { label: "System fonts", options: fontOptions.filter((o) => o.source === "system") },
    ];
    const result: JSX.Element[] = [];
    if (!currentFamilyInOptions) {
      result.push(
        <optgroup label="Current" key="current">
          <option value={config.fontFamily}>{config.fontFamily} (not loaded)</option>
        </optgroup>,
      );
    }
    for (const group of groups) {
      if (group.options.length === 0) continue;
      result.push(
        <optgroup label={group.label} key={group.label}>
          {group.options.map((option) => (
            <option key={`${option.source}:${option.family}`} value={option.family}>
              {option.label}
              {option.source === "system" ? "" : ` · ${fontSourceLabel(option.source)}`}
            </option>
          ))}
        </optgroup>,
      );
    }
    return result;
  }

  const previewPreset = presets.find((preset) => preset.id === presetPreviewId) ?? null;

  return (
    <div className="fs-wizard">
      <div className="fs-wizard-tabs" role="tablist" aria-label="Typography editing wizard">
        {WIZARD_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`fs-tab-${tab.id}`}
            aria-selected={activeTab === tab.id}
            aria-controls={`fs-tabpanel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            className={`fs-wizard-tab${activeTab === tab.id ? " is-active" : ""}`}
            onClick={() => onActiveTabChange(tab.id)}
            onKeyDown={(event) => {
              if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
              event.preventDefault();
              const index = WIZARD_TABS.findIndex((item) => item.id === activeTab);
              const delta = event.key === "ArrowRight" ? 1 : -1;
              const next = WIZARD_TABS[(index + delta + WIZARD_TABS.length) % WIZARD_TABS.length]!;
              onActiveTabChange(next.id);
              document.getElementById(`fs-tab-${next.id}`)?.focus();
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {locked ? (
        <div className="fs-lock-notice" role="status">
          <span>
            <strong>{layer.label}</strong> is locked. Unlock it to edit typography.
          </span>
          <button type="button" className="fs-link-btn" onClick={onUnlockLayer}>
            Unlock layer
          </button>
        </div>
      ) : null}

      <div
        className="fs-wizard-panel"
        role="tabpanel"
        id={`fs-tabpanel-${activeTab}`}
        aria-labelledby={`fs-tab-${activeTab}`}
        tabIndex={0}
      >
        <fieldset className="fs-wizard-fieldset" disabled={locked}>
          {activeTab === "typography" ? (
            <TabSection
              title="Typography"
              description={`Live controls for ${layer.label.toLowerCase()}${activeRole ? ` · ${activeRole.description}` : ""}`}
            >
              <div className="fs-field">
                <label className="fs-field-label" htmlFor="fs-font-family">
                  Font family
                </label>
                <select
                  id="fs-font-family"
                  className="fs-select"
                  value={config.fontFamily}
                  onChange={(event) => {
                    const family = event.target.value;
                    const option = fontOptions.find((item) => item.family === family);
                    onPatch({
                      fontFamily: family,
                      fontSource: option?.source ?? config.fontSource,
                    });
                  }}
                >
                  {renderFontOptions()}
                </select>
                <span className="fs-field-hint">
                  {fonts.length} available · {customFonts.length} imported
                </span>
              </div>

              <div className="fs-field">
                <label className="fs-field-label" htmlFor="fs-import-font">
                  Import custom font
                </label>
                <input
                  id="fs-import-font"
                  ref={fileInputRef}
                  type="file"
                  className="fs-file-input"
                  accept={[...ACCEPTED_FONT_EXTENSIONS, "font/ttf", "font/otf", "font/woff", "font/woff2"].join(",")}
                  disabled={fontImportBusy}
                  onChange={handleFileChange}
                />
                <span className="fs-field-hint">
                  {fontImportBusy
                    ? "Saving font file…"
                    : "TTF, OTF, WOFF or WOFF2. Stored in this browser and reused across projects."}
                </span>
                {fontNotice ? (
                  <p className="fs-font-notice" role="status">
                    {fontNotice}
                  </p>
                ) : null}
              </div>

              {customFonts.length > 0 ? (
                <ul className="fs-imported-fonts" aria-label="Imported fonts">
                  {customFonts.map((font) => (
                    <li key={font.id}>
                      <span className="fs-imported-font-name">{font.family}</span>
                      <span className="fs-imported-font-file">{font.fileName}</span>
                      <button
                        type="button"
                        className="fs-link-btn"
                        onClick={() => onRemoveCustomFont(font.id)}
                        aria-label={`Remove imported font ${font.family}`}
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}

              <div className="fs-field">
                <label className="fs-field-label" htmlFor="fs-sample-text">
                  Preview text
                </label>
                <input
                  id="fs-sample-text"
                  className="fs-text-input"
                  type="text"
                  value={layer.sampleText}
                  maxLength={120}
                  onChange={(event) => onSampleTextChange(event.target.value)}
                />
              </div>

              <div className="fs-field-row">
                <SelectField
                  label="Font weight"
                  value={config.fontWeight}
                  options={FONT_WEIGHT_OPTIONS}
                  onChange={(fontWeight) => onPatch({ fontWeight })}
                />
                <SelectField
                  label="Font style"
                  value={config.fontStyle}
                  options={FONT_STYLE_OPTIONS}
                  onChange={(fontStyle) => onPatch({ fontStyle })}
                />
              </div>

              <RangeField
                label="Font size"
                value={config.fontSize}
                min={6}
                max={160}
                step={1}
                onChange={(fontSize) => onPatch({ fontSize })}
              />
              <RangeField
                label="Line height"
                value={config.lineHeight}
                min={0.6}
                max={3.5}
                step={0.05}
                unit="×"
                onChange={(lineHeight) => onPatch({ lineHeight })}
              />
              <RangeField
                label="Letter spacing"
                value={config.letterSpacing}
                min={-6}
                max={24}
                step={0.1}
                onChange={(letterSpacing) => onPatch({ letterSpacing })}
              />

              <div className="fs-field-row">
                <SelectField
                  label="Text transform"
                  value={config.textTransform}
                  options={TEXT_TRANSFORM_OPTIONS}
                  onChange={(textTransform) => onPatch({ textTransform })}
                />
                <SelectField
                  label="Text align"
                  value={config.textAlign}
                  options={TEXT_ALIGN_OPTIONS}
                  onChange={(textAlign) => onPatch({ textAlign })}
                />
              </div>
            </TabSection>
          ) : null}

          {activeTab === "formatting" ? (
            <TabSection
              title="Formatting"
              description="Line clamping, overflow and word behaviour."
            >
              <RangeField
                label="Maximum lines"
                value={config.maxLines}
                min={0}
                max={10}
                step={1}
                unit="lines"
                onChange={(maxLines) => onPatch({ maxLines })}
                hint="0 removes the line limit."
              />
              <SelectField
                label="Text overflow"
                value={config.textOverflow}
                options={TEXT_OVERFLOW_OPTIONS}
                onChange={(textOverflow) => onPatch({ textOverflow })}
                hint={config.maxLines === 0 ? "Overflow only applies when a line limit is set." : undefined}
              />
              <SelectField
                label="White space"
                value={config.whiteSpace}
                options={WHITE_SPACE_OPTIONS}
                onChange={(whiteSpace) => onPatch({ whiteSpace })}
              />
              <SelectField
                label="Word break"
                value={config.wordBreak}
                options={WORD_BREAK_OPTIONS}
                onChange={(wordBreak) => onPatch({ wordBreak })}
              />
              <RangeField
                label="First line indent"
                value={config.textIndent}
                min={0}
                max={160}
                step={1}
                onChange={(textIndent) => onPatch({ textIndent })}
              />
            </TabSection>
          ) : null}

          {activeTab === "colour" ? (
            <TabSection title="Colour" description="Solid fills, opacity and gradient text.">
              <ColorField
                label="Text colour"
                value={config.color}
                onChange={(color) => onPatch({ color })}
              />
              <RangeField
                label="Text opacity"
                value={config.textOpacity}
                min={0}
                max={1}
                step={0.01}
                unit="α"
                onChange={(textOpacity) => onPatch({ textOpacity })}
              />
              <ToggleField
                label="Gradient text fill"
                checked={config.gradientEnabled}
                onChange={(gradientEnabled) => onPatch({ gradientEnabled })}
                hint="Clips a linear gradient to the glyphs."
              />
              {config.gradientEnabled ? (
                <>
                  <ColorField
                    label="Gradient from"
                    value={config.gradientFrom}
                    onChange={(gradientFrom) => onPatch({ gradientFrom })}
                  />
                  <ColorField
                    label="Gradient to"
                    value={config.gradientTo}
                    onChange={(gradientTo) => onPatch({ gradientTo })}
                  />
                  <RangeField
                    label="Gradient angle"
                    value={config.gradientAngle}
                    min={0}
                    max={360}
                    step={1}
                    unit="°"
                    onChange={(gradientAngle) => onPatch({ gradientAngle })}
                  />
                </>
              ) : null}
            </TabSection>
          ) : null}

          {activeTab === "effects" ? (
            <TabSection title="Effects" description="Drop shadows and coloured neon glow.">
              <ToggleField
                label="Drop shadow"
                checked={config.shadowEnabled}
                onChange={(shadowEnabled) => onPatch({ shadowEnabled })}
              />
              {config.shadowEnabled ? (
                <>
                  <ColorField
                    label="Shadow colour"
                    value={config.shadowColor}
                    onChange={(shadowColor) => onPatch({ shadowColor })}
                  />
                  <RangeField
                    label="Shadow blur"
                    value={config.shadowBlur}
                    min={0}
                    max={80}
                    onChange={(shadowBlur) => onPatch({ shadowBlur })}
                  />
                  <RangeField
                    label="Shadow offset X"
                    value={config.shadowOffsetX}
                    min={-40}
                    max={40}
                    onChange={(shadowOffsetX) => onPatch({ shadowOffsetX })}
                  />
                  <RangeField
                    label="Shadow offset Y"
                    value={config.shadowOffsetY}
                    min={-40}
                    max={40}
                    onChange={(shadowOffsetY) => onPatch({ shadowOffsetY })}
                  />
                </>
              ) : null}

              <ToggleField
                label="Outer glow"
                checked={config.glowEnabled}
                onChange={(glowEnabled) => onPatch({ glowEnabled })}
              />
              {config.glowEnabled ? (
                <>
                  <ColorField
                    label="Glow colour"
                    value={config.glowColor}
                    onChange={(glowColor) => onPatch({ glowColor })}
                  />
                  <RangeField
                    label="Glow radius"
                    value={config.glowRadius}
                    min={0}
                    max={60}
                    onChange={(glowRadius) => onPatch({ glowRadius })}
                  />
                </>
              ) : null}
            </TabSection>
          ) : null}

          {activeTab === "stroke" ? (
            <TabSection title="Stroke" description="Outline the glyphs for busy artwork.">
              <ToggleField
                label="Enable text stroke"
                checked={config.strokeEnabled}
                onChange={(strokeEnabled) => onPatch({ strokeEnabled })}
              />
              {config.strokeEnabled ? (
                <>
                  <RangeField
                    label="Stroke width"
                    value={config.strokeWidth}
                    min={0}
                    max={12}
                    step={0.5}
                    onChange={(strokeWidth) => onPatch({ strokeWidth })}
                  />
                  <ColorField
                    label="Stroke colour"
                    value={config.strokeColor}
                    onChange={(strokeColor) => onPatch({ strokeColor })}
                  />
                  <RangeField
                    label="Stroke opacity"
                    value={config.strokeOpacity}
                    min={0}
                    max={1}
                    step={0.01}
                    unit="α"
                    onChange={(strokeOpacity) => onPatch({ strokeOpacity })}
                  />
                </>
              ) : (
                <p className="fs-field-hint">Enable the stroke to set width, colour and opacity.</p>
              )}
            </TabSection>
          ) : null}

          {activeTab === "background" ? (
            <TabSection title="Background" description="Pill, chip and card fills behind the text.">
              <ToggleField
                label="Enable background"
                checked={config.backgroundEnabled}
                onChange={(backgroundEnabled) => onPatch({ backgroundEnabled })}
              />
              {config.backgroundEnabled ? (
                <>
                  <ColorField
                    label="Background colour"
                    value={config.backgroundColor}
                    onChange={(backgroundColor) => onPatch({ backgroundColor })}
                  />
                  <RangeField
                    label="Background opacity"
                    value={config.backgroundOpacity}
                    min={0}
                    max={1}
                    step={0.01}
                    unit="α"
                    onChange={(backgroundOpacity) => onPatch({ backgroundOpacity })}
                  />
                  <RangeField
                    label="Corner radius"
                    value={config.backgroundRadius}
                    min={0}
                    max={999}
                    onChange={(backgroundRadius) => onPatch({ backgroundRadius })}
                    hint="Use 999 for a full pill."
                  />
                </>
              ) : null}
              <ToggleField
                label="Background border"
                checked={config.backgroundBorderEnabled}
                onChange={(backgroundBorderEnabled) => onPatch({ backgroundBorderEnabled })}
              />
              {config.backgroundBorderEnabled ? (
                <>
                  <ColorField
                    label="Border colour"
                    value={config.backgroundBorderColor}
                    onChange={(backgroundBorderColor) => onPatch({ backgroundBorderColor })}
                  />
                  <RangeField
                    label="Border width"
                    value={config.backgroundBorderWidth}
                    min={0}
                    max={12}
                    onChange={(backgroundBorderWidth) => onPatch({ backgroundBorderWidth })}
                  />
                </>
              ) : null}
            </TabSection>
          ) : null}

          {activeTab === "layout" ? (
            <TabSection title="Layout" description="Box sizing, spacing and alignment in its container.">
              <SelectField
                label="Width mode"
                value={config.widthMode}
                options={WIDTH_MODE_OPTIONS}
                onChange={(widthMode) => onPatch({ widthMode })}
              />
              {config.widthMode === "fixed" ? (
                <RangeField
                  label="Fixed width"
                  value={config.fixedWidth}
                  min={40}
                  max={1200}
                  step={2}
                  onChange={(fixedWidth) => onPatch({ fixedWidth })}
                />
              ) : null}
              <RangeField
                label="Horizontal padding"
                value={config.paddingX}
                min={0}
                max={120}
                onChange={(paddingX) => onPatch({ paddingX })}
              />
              <RangeField
                label="Vertical padding"
                value={config.paddingY}
                min={0}
                max={120}
                onChange={(paddingY) => onPatch({ paddingY })}
              />
              <RangeField
                label="Top margin"
                value={config.marginTop}
                min={-80}
                max={160}
                onChange={(marginTop) => onPatch({ marginTop })}
              />
              <RangeField
                label="Bottom margin"
                value={config.marginBottom}
                min={-80}
                max={160}
                onChange={(marginBottom) => onPatch({ marginBottom })}
              />
              <SelectField
                label="Align in container"
                value={config.alignSelf}
                options={ALIGN_SELF_OPTIONS}
                onChange={(alignSelf) => onPatch({ alignSelf })}
                hint="Applies when the text sits in a flex column (hero content, blocks)."
              />
            </TabSection>
          ) : null}

          {activeTab === "transform" ? (
            <TabSection title="Transform" description="Move, scale, rotate and skew the text block.">
              <RangeField
                label="Translate X"
                value={config.translateX}
                min={-300}
                max={300}
                onChange={(translateX) => onPatch({ translateX })}
              />
              <RangeField
                label="Translate Y"
                value={config.translateY}
                min={-200}
                max={200}
                onChange={(translateY) => onPatch({ translateY })}
              />
              <RangeField
                label="Scale"
                value={config.scale}
                min={0.25}
                max={2.5}
                step={0.01}
                unit="×"
                onChange={(scale) => onPatch({ scale })}
              />
              <RangeField
                label="Rotate"
                value={config.rotate}
                min={-45}
                max={45}
                step={0.5}
                unit="°"
                onChange={(rotate) => onPatch({ rotate })}
              />
              <RangeField
                label="Skew X"
                value={config.skewX}
                min={-30}
                max={30}
                step={0.5}
                unit="°"
                onChange={(skewX) => onPatch({ skewX })}
              />
              <SelectField
                label="Transform origin"
                value={config.transformOrigin}
                options={TRANSFORM_ORIGIN_OPTIONS}
                onChange={(transformOrigin) => onPatch({ transformOrigin })}
              />
            </TabSection>
          ) : null}

          {activeTab === "decorations" ? (
            <TabSection title="Decorations" description="Underlines, overlines, strike-through and accent bars.">
              <SelectField
                label="Decoration line"
                value={config.decorationLine}
                options={DECORATION_LINE_OPTIONS}
                onChange={(decorationLine) => onPatch({ decorationLine })}
              />
              {config.decorationLine !== "none" ? (
                <>
                  <ColorField
                    label="Decoration colour"
                    value={config.decorationColor}
                    onChange={(decorationColor) => onPatch({ decorationColor })}
                  />
                  <SelectField
                    label="Decoration style"
                    value={config.decorationStyle}
                    options={DECORATION_STYLE_OPTIONS}
                    onChange={(decorationStyle) => onPatch({ decorationStyle })}
                  />
                  <RangeField
                    label="Decoration thickness"
                    value={config.decorationThickness}
                    min={0.5}
                    max={10}
                    step={0.5}
                    onChange={(decorationThickness) => onPatch({ decorationThickness })}
                  />
                  <RangeField
                    label="Underline offset"
                    value={config.decorationOffset}
                    min={-10}
                    max={24}
                    onChange={(decorationOffset) => onPatch({ decorationOffset })}
                  />
                </>
              ) : null}
              <ToggleField
                label="Accent bar"
                checked={config.accentBarEnabled}
                onChange={(accentBarEnabled) => onPatch({ accentBarEnabled })}
                hint="Adds a vertical rule on the leading edge of the text block."
              />
              {config.accentBarEnabled ? (
                <>
                  <ColorField
                    label="Accent bar colour"
                    value={config.accentBarColor}
                    onChange={(accentBarColor) => onPatch({ accentBarColor })}
                  />
                  <RangeField
                    label="Accent bar width"
                    value={config.accentBarWidth}
                    min={1}
                    max={16}
                    onChange={(accentBarWidth) => onPatch({ accentBarWidth })}
                  />
                </>
              ) : null}
            </TabSection>
          ) : null}

          {activeTab === "animation" ? (
            <TabSection title="Animation" description="Entrance motion, ambient loops and hover feedback.">
              <SelectField
                label="Entrance animation"
                value={config.entrance}
                options={ENTRANCE_OPTIONS}
                onChange={(entrance) => onPatch({ entrance })}
                hint="Replays in the preview when you change it."
              />
              <SelectField
                label="Loop animation"
                value={config.loop}
                options={LOOP_OPTIONS}
                onChange={(loop) => onPatch({ loop })}
              />
              <RangeField
                label="Entrance duration"
                value={config.entranceDurationMs}
                min={100}
                max={3000}
                step={50}
                unit="ms"
                onChange={(entranceDurationMs) => onPatch({ entranceDurationMs })}
              />
              <RangeField
                label="Delay"
                value={config.entranceDelayMs}
                min={0}
                max={2000}
                step={50}
                unit="ms"
                onChange={(entranceDelayMs) => onPatch({ entranceDelayMs })}
              />
              <RangeField
                label="Loop duration"
                value={config.loopDurationMs}
                min={300}
                max={8000}
                step={100}
                unit="ms"
                onChange={(loopDurationMs) => onPatch({ loopDurationMs })}
              />
              <SelectField
                label="Easing"
                value={config.easing}
                options={EASING_OPTIONS}
                onChange={(easing) => onPatch({ easing })}
              />
              <SelectField
                label="Hover effect"
                value={config.hoverEffect}
                options={HOVER_EFFECT_OPTIONS}
                onChange={(hoverEffect) => onPatch({ hoverEffect })}
                hint="Hover the preview text to see lift, scale or glow."
              />
            </TabSection>
          ) : null}

          {activeTab === "presets" ? (
            <TabSection
              title="Presets"
              description={`Apply a preset to ${layer.label}. Use Save Preset in the footer to store the current style.`}
            >
              <div className="fs-preset-list">
                {sortedPresets.map((preset) => {
                  const previewConfig = applyPresetConfig(config, preset);
                  const isPreviewing = presetPreviewId === preset.id;
                  return (
                    <article
                      key={preset.id}
                      className={`fs-preset-card${isPreviewing ? " is-open" : ""}`}
                    >
                      <div className="fs-preset-head">
                        <div>
                          <h4>{preset.name}</h4>
                          <p>{preset.description}</p>
                        </div>
                        <span className="fs-badge fs-badge--muted">{preset.category}</span>
                      </div>
                      <div
                        className={`fs-preset-sample ${hoverEffectClass(previewConfig.hoverEffect)}`}
                        style={typographyConfigToStyle(previewConfig)}
                      >
                        {layer.sampleText || "TongdonTV Sample"}
                      </div>
                      <div className="fs-preset-actions">
                        <button
                          type="button"
                          className="fs-btn fs-btn--primary fs-btn--sm"
                          onClick={() => onApplyPreset(preset)}
                        >
                          Apply
                        </button>
                        <button
                          type="button"
                          className="fs-btn fs-btn--ghost fs-btn--sm"
                          aria-expanded={isPreviewing}
                          onClick={() =>
                            setPresetPreviewId(isPreviewing ? null : preset.id)
                          }
                        >
                          {isPreviewing ? "Hide details" : "Details"}
                        </button>
                        {!preset.builtIn ? (
                          <button
                            type="button"
                            className="fs-btn fs-btn--danger fs-btn--sm"
                            aria-label={`Delete preset ${preset.name}`}
                            onClick={() => onDeletePreset(preset.id)}
                          >
                            Delete
                          </button>
                        ) : null}
                      </div>
                      {isPreviewing && previewPreset ? (
                        <dl className="fs-preset-details">
                          <div>
                            <dt>Font</dt>
                            <dd>
                              {previewConfig.fontFamily} · {previewConfig.fontWeight}
                            </dd>
                          </div>
                          <div>
                            <dt>Size</dt>
                            <dd>{previewConfig.fontSize}px / {previewConfig.lineHeight}×</dd>
                          </div>
                          <div>
                            <dt>Fill</dt>
                            <dd>
                              {previewConfig.gradientEnabled
                                ? "Gradient"
                                : previewConfig.color}
                            </dd>
                          </div>
                          <div>
                            <dt>Motion</dt>
                            <dd>
                              {previewConfig.entrance} · {previewConfig.loop}
                            </dd>
                          </div>
                        </dl>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            </TabSection>
          ) : null}
        </fieldset>
      </div>
      <style>{FONT_STUDIO_KEYFRAMES_CSS}</style>
    </div>
  );
}
