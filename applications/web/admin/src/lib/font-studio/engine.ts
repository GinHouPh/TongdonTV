import type { CSSProperties } from "react";
import type {
  EasingMode,
  EntranceAnimation,
  FontStudioProject,
  HoverEffect,
  LoopAnimation,
  TypographyConfig,
  TypographyLayer,
} from "./types";

/**
 * Reusable typography engine: converts a serialisable {@link TypographyConfig}
 * into React inline styles and portable CSS text. Shared by the Font Studio
 * preview, font cards, preset thumbnails and CSS export.
 */

const GENERIC_FAMILIES = new Set([
  "system-ui",
  "sans-serif",
  "serif",
  "monospace",
  "cursive",
  "fantasy",
]);

/** Quotes a font family and appends a safe fallback stack. */
export function fontCssStack(family: string): string {
  const trimmed = family.trim();
  if (!trimmed) return "sans-serif";
  if (GENERIC_FAMILIES.has(trimmed.toLowerCase())) return trimmed;
  const primary = trimmed.includes(",")
    ? trimmed
    : `"${trimmed.replace(/"/g, '\\"')}"`;
  return `${primary}, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/** Converts `#rgb` / `#rrggbb` to rgba; other colour syntaxes pass through. */
export function colorWithOpacity(color: string, opacity: number): string {
  const alpha = clamp(opacity, 0, 1);
  const value = color.trim();
  const hex = value.startsWith("#") ? value.slice(1) : "";
  if (hex.length === 3 || hex.length === 6) {
    const full =
      hex.length === 3
        ? hex
            .split("")
            .map((ch) => `${ch}${ch}`)
            .join("")
        : hex;
    if (/^[0-9a-fA-F]{6}$/.test(full)) {
      const r = parseInt(full.slice(0, 2), 16);
      const g = parseInt(full.slice(2, 4), 16);
      const b = parseInt(full.slice(4, 6), 16);
      if (alpha >= 1) return `rgb(${r}, ${g}, ${b})`;
      return `rgba(${r}, ${g}, ${b}, ${Number(alpha.toFixed(3))})`;
    }
  }
  return value;
}

export const EASING_CSS: Record<EasingMode, string> = {
  "ease-out": "cubic-bezier(0.22, 1, 0.36, 1)",
  "ease-in-out": "ease-in-out",
  linear: "linear",
  spring: "cubic-bezier(0.34, 1.56, 0.64, 1)",
};

export const ENTRANCE_KEYFRAMES: Record<Exclude<EntranceAnimation, "none">, string> = {
  fade: "td-fs-fade",
  "slide-up": "td-fs-slide-up",
  "slide-left": "td-fs-slide-left",
  scale: "td-fs-scale",
  blur: "td-fs-blur",
};

export const LOOP_KEYFRAMES: Record<Exclude<LoopAnimation, "none">, string> = {
  pulse: "td-fs-pulse",
  float: "td-fs-float",
  glow: "td-fs-glow",
  shine: "td-fs-shine",
};

export const HOVER_EFFECT_CLASS: Record<HoverEffect, string> = {
  none: "",
  lift: "fs-hover-lift",
  scale: "fs-hover-scale",
  glow: "fs-hover-glow",
};

/** Keyframes referenced by generated styles; also embedded in exported CSS. */
export const FONT_STUDIO_KEYFRAMES_CSS = `@keyframes td-fs-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes td-fs-slide-up {
  from { opacity: 0; translate: 0 26px; }
  to { opacity: 1; translate: 0 0; }
}
@keyframes td-fs-slide-left {
  from { opacity: 0; translate: 36px 0; }
  to { opacity: 1; translate: 0 0; }
}
@keyframes td-fs-scale {
  from { opacity: 0; scale: 0.86; }
  to { opacity: 1; scale: 1; }
}
@keyframes td-fs-blur {
  from { opacity: 0; filter: blur(12px); }
  to { opacity: 1; filter: blur(0); }
}
@keyframes td-fs-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.62; }
}
@keyframes td-fs-float {
  0%, 100% { translate: 0 0; }
  50% { translate: 0 -6px; }
}
@keyframes td-fs-glow {
  0%, 100% { filter: drop-shadow(0 0 2px currentColor); }
  50% { filter: drop-shadow(0 0 14px currentColor); }
}
@keyframes td-fs-shine {
  0%, 100% { filter: brightness(1); }
  50% { filter: brightness(1.45) drop-shadow(0 0 10px rgba(255, 255, 255, 0.35)); }
}`;

export function hoverEffectClass(effect: HoverEffect): string {
  return HOVER_EFFECT_CLASS[effect] ?? "";
}

/** Returns the animation shorthand for the configured entrance + loop. */
export function animationShorthand(config: TypographyConfig): string | undefined {
  const parts: string[] = [];
  if (config.entrance !== "none") {
    const name = ENTRANCE_KEYFRAMES[config.entrance];
    if (name) {
      const duration = clamp(config.entranceDurationMs, 0, 30000);
      const delay = clamp(config.entranceDelayMs, 0, 30000);
      const easing = EASING_CSS[config.easing] ?? "ease-out";
      parts.push(`${name} ${duration}ms ${easing} ${delay}ms both`);
    }
  }
  if (config.loop !== "none") {
    const name = LOOP_KEYFRAMES[config.loop];
    if (name) {
      const duration = clamp(config.loopDurationMs, 200, 60000);
      const delay = clamp(config.entranceDelayMs, 0, 30000);
      parts.push(`${name} ${duration}ms ease-in-out ${delay}ms infinite`);
    }
  }
  return parts.length > 0 ? parts.join(", ") : undefined;
}

/**
 * Converts a typography config into a React style object. Every Font Studio
 * surface (preview, font cards, preset thumbnails) renders through this.
 */
export function typographyConfigToStyle(config: TypographyConfig): CSSProperties {
  const style: CSSProperties = {
    fontFamily: fontCssStack(config.fontFamily),
    fontWeight: clamp(config.fontWeight, 100, 900),
    fontStyle: config.fontStyle,
    fontSize: `${clamp(config.fontSize, 6, 240)}px`,
    lineHeight: clamp(config.lineHeight, 0.6, 3.5),
    letterSpacing: `${clamp(config.letterSpacing, -8, 40)}px`,
    textTransform: config.textTransform,
    textAlign: config.textAlign,
    color: config.color,
    opacity: clamp(config.textOpacity, 0, 1),
    whiteSpace: config.whiteSpace,
    wordBreak: config.wordBreak,
    textIndent: `${clamp(config.textIndent, 0, 400)}px`,
    marginTop: `${clamp(config.marginTop, -400, 400)}px`,
    marginBottom: `${clamp(config.marginBottom, -400, 400)}px`,
    alignSelf: config.alignSelf,
    width:
      config.widthMode === "full"
        ? "100%"
        : config.widthMode === "fixed"
          ? `${clamp(config.fixedWidth, 24, 2000)}px`
          : "fit-content",
    maxWidth: "100%",
    boxSizing: "border-box",
    transformOrigin: config.transformOrigin,
  };

  if (config.maxLines > 0) {
    style.display = "-webkit-box";
    style.WebkitLineClamp = Math.round(clamp(config.maxLines, 1, 20));
    style.WebkitBoxOrient = "vertical";
    style.overflow = "hidden";
  } else {
    style.display = "block";
  }
  if (config.textOverflow === "ellipsis") style.textOverflow = "ellipsis";
  else if (config.textOverflow === "clip") style.textOverflow = "clip";

  // Background
  if (config.backgroundEnabled) {
    style.backgroundColor = colorWithOpacity(config.backgroundColor, config.backgroundOpacity);
    style.borderRadius = `${clamp(config.backgroundRadius, 0, 999)}px`;
  }
  if (config.backgroundBorderEnabled) {
    style.border = `${clamp(config.backgroundBorderWidth, 0, 24)}px solid ${config.backgroundBorderColor}`;
  }

  // Gradient text fill
  if (config.gradientEnabled) {
    style.backgroundImage = `linear-gradient(${clamp(config.gradientAngle, 0, 360)}deg, ${config.gradientFrom}, ${config.gradientTo})`;
    style.WebkitBackgroundClip = "text";
    style.backgroundClip = "text";
    style.color = "transparent";
    style.WebkitTextFillColor = "transparent";
  } else {
    style.color = config.color;
  }

  // Padding + accent bar
  let paddingLeft = clamp(config.paddingX, 0, 200);
  if (config.accentBarEnabled) {
    style.borderLeft = `${clamp(config.accentBarWidth, 1, 24)}px solid ${config.accentBarColor}`;
    paddingLeft += clamp(config.accentBarWidth, 1, 24) + 8;
  }
  style.padding = `${clamp(config.paddingY, 0, 200)}px ${clamp(config.paddingX, 0, 200)}px ${clamp(
    config.paddingY,
    0,
    200,
  )}px ${paddingLeft}px`;

  // Stroke
  if (config.strokeEnabled && config.strokeWidth > 0) {
    style.WebkitTextStroke = `${clamp(config.strokeWidth, 0, 20)}px ${colorWithOpacity(
      config.strokeColor,
      config.strokeOpacity,
    )}`;
  }

  // Text shadow + glow
  const shadows: string[] = [];
  if (config.shadowEnabled) {
    shadows.push(
      `${clamp(config.shadowOffsetX, -80, 80)}px ${clamp(config.shadowOffsetY, -80, 80)}px ${clamp(
        config.shadowBlur,
        0,
        120,
      )}px ${config.shadowColor}`,
    );
  }
  if (config.glowEnabled) {
    const radius = clamp(config.glowRadius, 0, 80);
    shadows.push(`0 0 ${radius}px ${config.glowColor}`);
    shadows.push(`0 0 ${radius * 2}px ${config.glowColor}`);
  }
  if (shadows.length > 0) style.textShadow = shadows.join(", ");

  // Decorations
  if (config.decorationLine !== "none") {
    style.textDecorationLine = config.decorationLine;
    style.textDecorationColor = config.decorationColor;
    style.textDecorationStyle = config.decorationStyle;
    style.textDecorationThickness = `${clamp(config.decorationThickness, 0.5, 20)}px`;
    style.textUnderlineOffset = `${clamp(config.decorationOffset, -20, 40)}px`;
  }

  // Transform
  const parts: string[] = [];
  if (config.translateX !== 0 || config.translateY !== 0) {
    parts.push(`translate(${clamp(config.translateX, -800, 800)}px, ${clamp(config.translateY, -800, 800)}px)`);
  }
  if (config.scale !== 1) parts.push(`scale(${clamp(config.scale, 0.1, 6)})`);
  if (config.rotate !== 0) parts.push(`rotate(${clamp(config.rotate, -360, 360)}deg)`);
  if (config.skewX !== 0) parts.push(`skewX(${clamp(config.skewX, -80, 80)}deg)`);
  if (parts.length > 0) style.transform = parts.join(" ");

  // Animations
  const animation = animationShorthand(config);
  if (animation) style.animation = animation;

  return style;
}

function camelToKebab(prop: string): string {
  if (prop.startsWith("Webkit")) {
    const rest = prop
      .slice(6)
      .replace(/([A-Z])/g, "-$1")
      .toLowerCase()
      .replace(/^-/, "");
    return `-webkit-${rest}`;
  }
  return prop.replace(/([A-Z])/g, "-$1").toLowerCase();
}

/** Serialises a React style object (or config style) to CSS declarations. */
export function styleToCssDeclarations(style: CSSProperties, indent = "  "): string {
  return Object.entries(style)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    // Length values are already stored as CSS strings; bare numbers
    // (font-weight, line-height, opacity, line-clamp) must stay unitless.
    .map(([key, value]) => `${indent}${camelToKebab(key)}: ${String(value)};`)
    .join("\n");
}

/** Returns the hover rules for a config as CSS text (empty when none). */
export function hoverCssText(config: TypographyConfig, selector: string): string {
  switch (config.hoverEffect) {
    case "lift":
      return `${selector}:hover {\n  translate: 0 -3px;\n}`;
    case "scale":
      return `${selector}:hover {\n  scale: 1.04;\n}`;
    case "glow":
      return `${selector}:hover {\n  filter: drop-shadow(0 0 12px currentColor);\n}`;
    default:
      return "";
  }
}

/** Generates portable CSS for one typography config under the given selector. */
export function typographyConfigToCssText(config: TypographyConfig, selector: string): string {
  const style = typographyConfigToStyle(config);
  const blocks = [`${selector} {\n${styleToCssDeclarations(style)}\n}`];
  const hover = hoverCssText(config, selector);
  if (hover) blocks.push(hover);
  return blocks.join("\n\n");
}

/** Generates scoped CSS for all visible layers in a project preview. */
export function layersToScopedCssText(layers: readonly TypographyLayer[], scopeSelector: string): string {
  return layers
    .filter((layer) => layer.visible)
    .map((layer) =>
      typographyConfigToCssText(layer.config, `${scopeSelector} [data-fs-layer="${layer.id}"]`),
    )
    .join("\n\n");
}

/** Generates reusable, exportable CSS for a whole project. */
export function buildProjectCss(project: FontStudioProject): string {
  const blocks = project.layers
    .filter((layer) => layer.visible)
    .map((layer) =>
      typographyConfigToCssText(layer.config, `.td-fs-${layer.id}`),
    );
  return `/* TongdonTV Font Studio · ${project.name} */\n${FONT_STUDIO_KEYFRAMES_CSS}\n\n${blocks.join("\n\n")}\n`;
}

/** Serialises the reusable config portion of a project to pretty JSON. */
export function serializeProjectConfig(project: FontStudioProject): string {
  return JSON.stringify(
    {
      $schema: "tongdontv.font-studio/v1",
      name: project.name,
      description: project.description,
      sectionType: project.sectionType,
      targetPageSlug: project.targetPageSlug,
      targetSectionId: project.targetSectionId,
      layers: project.layers.map((layer) => ({
        id: layer.id,
        label: layer.label,
        sampleText: layer.sampleText,
        visible: layer.visible,
        config: layer.config,
      })),
    },
    null,
    2,
  );
}

/** Stable snapshot of layers used to detect unsaved / unapplied changes. */
export function snapshotLayers(layers: readonly TypographyLayer[]): string {
  return JSON.stringify(
    layers.map((layer) => ({
      id: layer.id,
      label: layer.label,
      sampleText: layer.sampleText,
      visible: layer.visible,
      locked: layer.locked,
      config: layer.config,
    })),
  );
}

export function cloneLayer(layer: TypographyLayer): TypographyLayer {
  return { ...layer, config: { ...layer.config } };
}

export function cloneLayers(layers: readonly TypographyLayer[]): TypographyLayer[] {
  return layers.map(cloneLayer);
}

/** Merges a config patch and clamps numeric ranges to sane bounds. */
export function mergeTypographyConfig(
  base: TypographyConfig,
  patch: Partial<TypographyConfig>,
): TypographyConfig {
  return normalizeTypographyConfig({ ...base, ...patch });
}

export function normalizeTypographyConfig(config: TypographyConfig): TypographyConfig {
  return {
    ...config,
    fontWeight: Math.round(clamp(config.fontWeight, 100, 900) / 100) * 100,
    fontSize: Math.round(clamp(config.fontSize, 6, 240) * 10) / 10,
    lineHeight: Math.round(clamp(config.lineHeight, 0.6, 3.5) * 100) / 100,
    letterSpacing: Math.round(clamp(config.letterSpacing, -8, 40) * 10) / 10,
    maxLines: Math.round(clamp(config.maxLines, 0, 20)),
    textOpacity: Math.round(clamp(config.textOpacity, 0, 1) * 100) / 100,
    gradientAngle: Math.round(clamp(config.gradientAngle, 0, 360)),
    shadowBlur: Math.round(clamp(config.shadowBlur, 0, 120)),
    glowRadius: Math.round(clamp(config.glowRadius, 0, 80)),
    strokeWidth: Math.round(clamp(config.strokeWidth, 0, 20) * 10) / 10,
    strokeOpacity: Math.round(clamp(config.strokeOpacity, 0, 1) * 100) / 100,
    backgroundOpacity: Math.round(clamp(config.backgroundOpacity, 0, 1) * 100) / 100,
    backgroundRadius: Math.round(clamp(config.backgroundRadius, 0, 999)),
    backgroundBorderWidth: Math.round(clamp(config.backgroundBorderWidth, 0, 24)),
    fixedWidth: Math.round(clamp(config.fixedWidth, 24, 2000)),
    paddingX: Math.round(clamp(config.paddingX, 0, 200)),
    paddingY: Math.round(clamp(config.paddingY, 0, 200)),
    marginTop: Math.round(clamp(config.marginTop, -400, 400)),
    marginBottom: Math.round(clamp(config.marginBottom, -400, 400)),
    translateX: Math.round(clamp(config.translateX, -800, 800)),
    translateY: Math.round(clamp(config.translateY, -800, 800)),
    scale: Math.round(clamp(config.scale, 0.1, 6) * 100) / 100,
    rotate: Math.round(clamp(config.rotate, -360, 360)),
    skewX: Math.round(clamp(config.skewX, -80, 80)),
    decorationThickness: Math.round(clamp(config.decorationThickness, 0.5, 20) * 10) / 10,
    decorationOffset: Math.round(clamp(config.decorationOffset, -20, 40)),
    accentBarWidth: Math.round(clamp(config.accentBarWidth, 1, 24)),
    entranceDurationMs: Math.round(clamp(config.entranceDurationMs, 0, 30000)),
    entranceDelayMs: Math.round(clamp(config.entranceDelayMs, 0, 30000)),
    loopDurationMs: Math.round(clamp(config.loopDurationMs, 200, 60000)),
    textIndent: Math.round(clamp(config.textIndent, 0, 400)),
  };
}

export function layersEqual(a: readonly TypographyLayer[], b: readonly TypographyLayer[]): boolean {
  return snapshotLayers(a) === snapshotLayers(b);
}
