import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { COVER_PALETTES, JEWEL_BADGES, THEME_MODES, THEME_SWATCHES, tokens } from "../src/tokens.mjs";

const PKG_DIR = path.resolve(import.meta.dirname, "..");
const DIST_DIR = path.join(PKG_DIR, "dist");
const checkOnly = process.argv.includes("--check");

function toKebab(str) {
  return str
    .replace(/_/g, "-")
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/([a-z])([0-9])/g, "$1-$2")
    .toLowerCase();
}

function toCamel(parts) {
  return parts
    .map((p, idx) => {
      const clean = String(p).replace(/[^a-zA-Z0-9]/g, "");
      if (idx === 0) return clean.charAt(0).toLowerCase() + clean.slice(1);
      return clean.charAt(0).toUpperCase() + clean.slice(1);
    })
    .join("");
}

function flatten(obj, prefix = []) {
  const entries = [];
  for (const [k, v] of Object.entries(obj)) {
    const next = [...prefix, k];
    if (v !== null && typeof v === "object") {
      entries.push(...flatten(v, next));
    } else {
      entries.push([next, v]);
    }
  }
  return entries;
}

function formatCssValue(parts, val) {
  if (typeof val !== "number") return String(val);
  const last = parts[parts.length - 1];
  if (
    parts[0] === "space" ||
    parts[0] === "radius" ||
    parts[0] === "breakpoint" ||
    parts[0] === "layout" ||
    (parts[0] === "font" && (parts[1] === "size" || last === "sizePx"))
  ) {
    return `${val}px`;
  }
  if (parts[0] === "motion") {
    return `${val}ms`;
  }
  return String(val);
}

function buildSchemaAliases() {
  const { palette, surface, accent, text } = tokens.color;
  const { family, scale } = tokens.font;
  const { space, radius, shadow, layout } = tokens;

  return [
    `  /* Clean-room CR-023 Crimson-Obsidian Studio Schema Variables */`,
    `  --theme-accent: ${palette.accent};`,
    `  --theme-accent-soft: ${palette.accentSoftToken};`,
    `  --on-theme-accent: ${palette.onAccent};`,
    `  --theme-glow: ${palette.themeGlow};`,
    `  --theme-ambient: ${palette.themeAmbient};`,
    `  --theme-ambient-mid: ${palette.themeAmbientMid};`,
    `  --studio-canvas: ${palette.canvasBase};`,
    `  --studio-canvas-deep: ${palette.canvasDeep};`,
    `  --studio-surface: ${palette.card};`,
    `  --studio-surface-elevated: ${palette.cardElevated};`,
    `  --studio-glass-bg: ${surface.dark.glassBg};`,
    `  --studio-border: ${palette.line};`,
    `  --studio-input-bg: ${palette.inputBg};`,
    `  --studio-input-border: ${palette.lineStrong};`,
    `  --studio-cover-bottom-rim: ${palette.coverBottomRim};`,
    `  --studio-font-sans: ${family.sans};`,
    `  --studio-font-mono: ${family.mono};`,
    `  --studio-sidebar-expanded: ${layout.sidebarExpandedPx}px;`,
    `  --studio-sidebar-collapsed: ${layout.sidebarCollapsedPx}px;`,
    `  --studio-header-height: ${layout.headerHeightPx}px;`,
    `  --studio-radius-card: ${radius.studioCard}px;`,
    `  --studio-radius-cover: ${radius.coverCard}px;`,
    `  --studio-radius-control: ${radius.control}px;`,
    `  --studio-radius-pill: ${radius.pills}px;`,
    `  --jewel-ruby: ${JEWEL_BADGES.ruby};`,
    `  --jewel-emerald: ${JEWEL_BADGES.emerald};`,
    `  --jewel-amethyst: ${JEWEL_BADGES.amethyst};`,
    `  --jewel-amber: ${JEWEL_BADGES.amber};`,
    `  --jewel-cobalt: ${JEWEL_BADGES.cobalt};`,
    `  /* Backward-compatible semantic aliases */`,
    `  --color-ink: ${palette.canvasBase};`,
    `  --color-surface: ${palette.card};`,
    `  --color-box: ${palette.cardElevated};`,
    `  --color-line: ${palette.line};`,
    `  --color-muted: ${palette.muted};`,
    `  --color-muted-aa: ${palette.mutedAa};`,
    `  --color-body: ${palette.body};`,
    `  --color-headline: ${palette.headline};`,
    `  --color-white: ${palette.headline};`,
    `  --color-accent: var(--theme-accent);`,
    `  --color-accent-soft: ${palette.accentSoft};`,
    `  --color-accent-text: ${palette.accentText};`,
    `  --color-on-accent: ${palette.onAccent};`,
    `  --color-info-blue: ${palette.infoBlue};`,
    `  --color-success-green: ${palette.successGreen};`,
    `  --surface-canvas: ${surface.dark.canvas};`,
    `  --surface-card: ${surface.dark.elevated};`,
    `  --surface-recessed: ${surface.dark.recessed};`,
    `  --surface-badge: ${surface.dark.badge};`,
    `  --surface-accent-soft: ${accent.soft};`,
    `  --font-display: ${family.display};`,
    `  --font-body: ${family.body};`,
    `  --font-sans: ${family.sans};`,
    `  --font-mono: ${family.mono};`,
    `  --text-eyebrow: ${scale.eyebrow.sizePx}px;`,
    `  --leading-eyebrow: ${scale.eyebrow.lineHeight};`,
    `  --tracking-eyebrow: ${scale.eyebrow.letterSpacing};`,
    `  --text-body: ${scale.body.sizePx}px;`,
    `  --leading-body: ${scale.body.lineHeight};`,
    `  --tracking-body: ${scale.body.letterSpacing};`,
    `  --text-heading-sm: ${scale.headingSm.sizePx}px;`,
    `  --text-heading: ${scale.heading.sizePx}px;`,
    `  --text-display: ${scale.display.sizePx}px;`,
    `  --spacing-unit: ${space.unit}px;`,
    `  --spacing-section: ${space[144]}px;`,
    `  --spacing-section-tablet: ${space[72]}px;`,
    `  --spacing-section-mobile: ${space[56]}px;`,
    `  --container-content: ${layout.pageMaxWidthPx}px;`,
    `  --card-padding: ${layout.cardPaddingPx}px;`,
    `  --radius-sharp: ${radius.sharp}px;`,
    `  --radius-badges: ${radius.badges}px;`,
    `  --radius-inputs: ${radius.inputs}px;`,
    `  --radius-buttons: ${radius.buttons}px;`,
    `  --radius-cards: ${radius.cards}px;`,
    `  --radius-largecards: ${radius.largeCards}px;`,
    `  --radius-pills: ${radius.pills}px;`,
    `  --radius-iconcontainers: ${radius.iconContainers}px;`,
    `  --shadow-hairline: ${shadow.hairline};`,
    `  --shadow-dock: ${shadow.dock};`,
    `  --shadow-modal: ${shadow.modal};`,
    `  color-scheme: dark;`,
    `}`,
    ``,
    `html[data-studio-mode="light"], html.light {`,
    `  --studio-canvas: ${surface.light.canvas};`,
    `  --studio-canvas-deep: #eef0f6;`,
    `  --studio-surface: ${surface.light.elevated};`,
    `  --studio-surface-elevated: ${surface.light.subtle};`,
    `  --studio-glass-bg: ${surface.light.glassBg};`,
    `  --studio-border: ${surface.light.border};`,
    `  --studio-input-bg: rgba(15, 23, 42, 0.045);`,
    `  --studio-input-border: rgba(15, 23, 42, 0.14);`,
    `  --studio-cover-bottom-rim: rgba(15, 23, 42, 0.12);`,
    `  --td-color-text-dark-primary: ${text.light.primary};`,
    `  --td-color-text-dark-secondary: ${text.light.secondary};`,
    `  --td-color-text-dark-muted: ${text.light.muted};`,
    `  --color-ink: ${surface.light.canvas};`,
    `  --color-surface: ${surface.light.elevated};`,
    `  --color-box: ${surface.light.subtle};`,
    `  --color-line: ${surface.light.border};`,
    `  --color-muted: ${text.light.muted};`,
    `  --color-muted-aa: ${text.light.muted};`,
    `  --color-body: ${text.light.secondary};`,
    `  --color-headline: ${text.light.primary};`,
    `  --color-white: ${text.light.primary};`,
    `  --color-accent-soft: rgba(225, 29, 72, 0.1);`,
    `  --shadow-modal: 0 20px 50px -15px rgba(15, 23, 42, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.7);`,
    `  --shadow-dock: 0 16px 40px -10px rgba(15, 23, 42, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.8);`,
    `  color-scheme: light;`,
  ];
}

function buildCss() {
  const lines = [
    "/* Generated clean-room CSS custom properties for TongdonTV (CR-023, DR-006). */",
    ":root {",
  ];
  for (const [parts, val] of flatten(tokens)) {
    const varName = `--td-${parts.map(toKebab).join("-")}`;
    lines.push(`  ${varName}: ${formatCssValue(parts, val)};`);
  }
  lines.push(...buildSchemaAliases(), "}", "");
  return lines.join("\n");
}

function hexToDartColor(hex) {
  const clean = hex.replace(/^#/, "").toUpperCase();
  assert.match(clean, /^[0-9A-F]{6}$/, `Invalid hex color: ${hex}`);
  return `Color(0xFF${clean})`;
}

function buildDart() {
  const lines = [
    "// Generated clean-room Flutter design tokens for TongdonTV (CR-023, DR-006).",
    "import 'dart:ui' show Color;",
    "",
    "class TongdonDesignTokens {",
    "  const TongdonDesignTokens._();",
    "",
  ];
  for (const [parts, val] of flatten(tokens)) {
    const dartParts =
      parts[0] === "color" && parts[1] === "palette"
        ? parts.slice(2)
        : parts[0] === "color"
          ? parts.slice(1)
          : parts;
    const name = toCamel(dartParts);
    if (typeof val === "string" && val.startsWith("#")) {
      lines.push(`  static const Color ${name} = ${hexToDartColor(val)};`);
    } else if (typeof val === "number") {
      const last = parts[parts.length - 1];
      if ((parts[0] === "font" && (parts[1] === "weight" || last === "weight")) || parts[0] === "motion") {
        lines.push(`  static const int ${name} = ${val};`);
      } else {
        const dbl = Number.isInteger(val) ? `${val}.0` : String(val);
        lines.push(`  static const double ${name} = ${dbl};`);
      }
    } else {
      lines.push(`  static const String ${name} = ${JSON.stringify(String(val))};`);
    }
  }
  lines.push("}", "");
  return lines.join("\n");
}

function renderDtsType(val, indent = "  ") {
  if (val !== null && typeof val === "object") {
    if (Array.isArray(val)) {
      if (val.length === 0) return "readonly unknown[]";
      return `readonly (${renderDtsType(val[0], indent)})[]`;
    }
    const entries = Object.entries(val).map(([k, v]) => {
      const key = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(k) ? k : JSON.stringify(k);
      return `${indent}  readonly ${key}: ${renderDtsType(v, `${indent}  `)};`;
    });
    return `{\n${entries.join("\n")}\n${indent}}`;
  }
  return typeof val === "number" ? "number" : typeof val === "boolean" ? "boolean" : "string";
}

function buildDts() {
  return [
    `export type StudioThemeMode = "dark" | "light";`,
    "export interface ThemeSwatch {",
    "  readonly id: string;",
    "  readonly name: string;",
    "  readonly accent: string;",
    "  readonly accentSoft: string;",
    "  readonly onAccent: string;",
    "  readonly glow: string;",
    "  readonly ambient: string;",
    "  readonly ambientMid: string;",
    "  readonly lightAccent: string;",
    "  readonly lightAccentSoft: string;",
    "  readonly lightOnAccent: string;",
    "  readonly lightGlow: string;",
    "  readonly lightAmbient: string;",
    "  readonly lightAmbientMid: string;",
    "  readonly swatchBg: string;",
    "  readonly defaultMode?: StudioThemeMode;",
    "  readonly isLightSwatch?: boolean;",
    "  readonly premium?: boolean;",
    "}",
    `export declare const THEME_MODES: readonly StudioThemeMode[];`,
    `export declare const THEME_SWATCHES: readonly ThemeSwatch[];`,
    `export declare const COVER_PALETTES: readonly string[];`,
    `export declare const JEWEL_BADGES: ${renderDtsType(JEWEL_BADGES, "")};`,
    `export declare const tokens: ${renderDtsType(tokens, "")};`,
    "",
  ].join("\n");
}

function buildEsm() {
  return [
    "// Generated clean-room ESM token bundle for TongdonTV (CR-023).",
    `export const THEME_MODES = ${JSON.stringify(THEME_MODES)};`,
    `export const THEME_SWATCHES = ${JSON.stringify(THEME_SWATCHES, null, 2)};`,
    `export const COVER_PALETTES = ${JSON.stringify(COVER_PALETTES, null, 2)};`,
    `export const JEWEL_BADGES = ${JSON.stringify(JEWEL_BADGES, null, 2)};`,
    `export const tokens = ${JSON.stringify(tokens, null, 2)};`,
    "",
  ].join("\n");
}

const outputs = {
  "index.mjs": buildEsm(),
  "index.d.ts": buildDts(),
  "tokens.css": buildCss(),
  "design_tokens.dart": buildDart(),
  "tokens.json": `${JSON.stringify({ tokens, THEME_MODES, THEME_SWATCHES, COVER_PALETTES, JEWEL_BADGES }, null, 2)}\n`,
};

if (checkOnly) {
  assert.ok(outputs["index.mjs"].includes("export const tokens"), "Invalid ESM output");
  assert.ok(outputs["index.d.ts"].includes("export declare const tokens"), "Invalid .d.ts output");
  assert.ok(outputs["tokens.css"].includes(":root {"), "Invalid CSS output");
  assert.ok(outputs["design_tokens.dart"].includes("class TongdonDesignTokens"), "Invalid Dart output");
  JSON.parse(outputs["tokens.json"]);

  if (fs.existsSync(DIST_DIR)) {
    for (const [name, expected] of Object.entries(outputs)) {
      const file = path.join(DIST_DIR, name);
      assert.equal(fs.existsSync(file), true, `Missing dist/${name}; run build first`);
      const actual = fs.readFileSync(file, "utf8");
      assert.equal(actual, expected, `dist/${name} is out of date; re-run build`);
    }
  }
  console.log("typecheck/snapshot check OK");
} else {
  fs.mkdirSync(DIST_DIR, { recursive: true });
  for (const [name, content] of Object.entries(outputs)) {
    fs.writeFileSync(path.join(DIST_DIR, name), content, "utf8");
  }
  console.log("Built @tongdontv/design-tokens artifacts:", Object.keys(outputs).join(", "));
}
