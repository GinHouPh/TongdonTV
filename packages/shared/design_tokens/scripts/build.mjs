import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { tokens } from "../src/tokens.mjs";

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
  const { palette, surface } = tokens.color;
  const { family, scale } = tokens.font;
  const { space, radius, shadow, layout } = tokens;

  return [
    `  /* Clean-room CR-010 Design Schema Aliases */`,
    `  --color-void-black: ${palette.voidBlack};`,
    `  --color-ink: ${palette.ink};`,
    `  --color-obsidian: ${palette.obsidian};`,
    `  --color-graphite: ${palette.graphite};`,
    `  --color-edge-border: ${palette.edgeBorder};`,
    `  --color-smoke: ${palette.smoke};`,
    `  --color-ash: ${palette.ash};`,
    `  --color-muted-aa: ${palette.mutedAa};`,
    `  --color-mist: ${palette.mist};`,
    `  --color-iron: ${palette.iron};`,
    `  --color-slate: ${palette.slate};`,
    `  --color-pure-white: ${palette.pureWhite};`,
    `  --color-coral-pulse: ${palette.coralPulse};`,
    `  --color-ember-hush: ${palette.emberHush};`,
    `  --color-electric-sky: ${palette.electricSky};`,
    `  --color-cobalt-edge: ${palette.cobaltEdge};`,
    `  --color-deep-space: ${palette.deepSpace};`,
    `  --color-info-blue: ${palette.infoBlue};`,
    `  --color-success-green: ${palette.successGreen};`,
    `  --surface-canvas: ${surface.dark.canvas};`,
    `  --surface-card: ${surface.dark.elevated};`,
    `  --surface-recessed: ${surface.dark.recessed};`,
    `  --surface-badge: ${surface.dark.badge};`,
    `  --surface-accent-tint: ${surface.dark.accentTint};`,
    `  --font-inter: ${family.inter};`,
    `  --font-geistmono: ${family.geistmono};`,
    `  --text-eyebrow: ${scale.eyebrow.sizePx}px;`,
    `  --leading-eyebrow: ${scale.eyebrow.lineHeight};`,
    `  --tracking-eyebrow: ${scale.eyebrow.letterSpacing};`,
    `  --text-body: ${scale.body.sizePx}px;`,
    `  --leading-body: ${scale.body.lineHeight};`,
    `  --tracking-body: ${scale.body.letterSpacing};`,
    `  --text-body-lg: ${scale.bodyLg.sizePx}px;`,
    `  --leading-body-lg: ${scale.bodyLg.lineHeight};`,
    `  --tracking-body-lg: ${scale.bodyLg.letterSpacing};`,
    `  --text-subheading: ${scale.subheading.sizePx}px;`,
    `  --leading-subheading: ${scale.subheading.lineHeight};`,
    `  --tracking-subheading: ${scale.subheading.letterSpacing};`,
    `  --text-heading-sm: ${scale.headingSm.sizePx}px;`,
    `  --leading-heading-sm: ${scale.headingSm.lineHeight};`,
    `  --tracking-heading-sm: ${scale.headingSm.letterSpacing};`,
    `  --text-heading: ${scale.heading.sizePx}px;`,
    `  --leading-heading: ${scale.heading.lineHeight};`,
    `  --tracking-heading: ${scale.heading.letterSpacing};`,
    `  --text-heading-lg: ${scale.headingLg.sizePx}px;`,
    `  --leading-heading-lg: ${scale.headingLg.lineHeight};`,
    `  --tracking-heading-lg: ${scale.headingLg.letterSpacing};`,
    `  --text-display: ${scale.display.sizePx}px;`,
    `  --leading-display: ${scale.display.lineHeight};`,
    `  --tracking-display: ${scale.display.letterSpacing};`,
    `  --spacing-unit: ${space.unit}px;`,
    `  --spacing-8: ${space[8]}px;`,
    `  --spacing-16: ${space[16]}px;`,
    `  --spacing-24: ${space[24]}px;`,
    `  --spacing-32: ${space[32]}px;`,
    `  --spacing-40: ${space[40]}px;`,
    `  --spacing-48: ${space[48]}px;`,
    `  --spacing-56: ${space[56]}px;`,
    `  --spacing-64: ${space[64]}px;`,
    `  --spacing-80: ${space[80]}px;`,
    `  --spacing-96: ${space[96]}px;`,
    `  --spacing-120: ${space[120]}px;`,
    `  --spacing-224: ${space[224]}px;`,
    `  --page-max-width: ${layout.pageMaxWidthPx}px;`,
    `  --card-padding: ${layout.cardPaddingPx}px;`,
    `  --radius-badges: ${radius.badges}px;`,
    `  --radius-inputs: ${radius.inputs}px;`,
    `  --radius-buttons: ${radius.buttons}px;`,
    `  --radius-cards: ${radius.cards}px;`,
    `  --radius-largecards: ${radius.largeCards}px;`,
    `  --radius-pills: ${radius.pills}px;`,
    `  --radius-iconcontainers: ${radius.iconContainers}px;`,
    `  --shadow-sm: ${shadow.sm};`,
    `  --shadow-lg: ${shadow.lg};`,
    `  --shadow-xl: ${shadow.xl};`,
    `  --shadow-xl-2: ${shadow.xl2};`,
    `  --shadow-subtle: ${shadow.subtle};`,
    `  --shadow-subtle-2: ${shadow.subtle2};`,
    `  --shadow-subtle-3: ${shadow.subtle3};`,
    `  --shadow-subtle-4: ${shadow.subtle4};`,
    `  --shadow-subtle-5: ${shadow.subtle5};`,
    `  --shadow-subtle-6: ${shadow.subtle6};`,
    `  --shadow-subtle-7: ${shadow.subtle7};`,
    `  --shadow-subtle-8: ${shadow.subtle8};`,
    `  --shadow-subtle-9: ${shadow.subtle9};`,
    `  --shadow-subtle-10: ${shadow.subtle10};`,
    `  --shadow-subtle-11: ${shadow.subtle11};`,
  ];
}

function buildCss() {
  const lines = [
    "/* Generated clean-room CSS custom properties for TongdonTV (CR-010, DR-006). */",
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
    "// Generated clean-room Flutter design tokens for TongdonTV (CR-010, DR-006).",
    "import 'dart:ui' show Color;",
    "",
    "class TongdonDesignTokens {",
    "  const TongdonDesignTokens._();",
    "",
  ];
  for (const [parts, val] of flatten(tokens)) {
    // Strip leading "color" / "color.palette" for concise Dart identifiers: voidBlack, surfaceDarkCanvas, etc.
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
    const entries = Object.entries(val).map(([k, v]) => {
      const key = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(k) ? k : JSON.stringify(k);
      return `${indent}  readonly ${key}: ${renderDtsType(v, `${indent}  `)};`;
    });
    return `{\n${entries.join("\n")}\n${indent}}`;
  }
  return typeof val === "number" ? "number" : "string";
}

function buildDts() {
  return `export declare const tokens: ${renderDtsType(tokens, "")};\n`;
}

function buildEsm() {
  return [
    "// Generated clean-room ESM token bundle for TongdonTV.",
    `export const tokens = ${JSON.stringify(tokens, null, 2)};`,
    "",
  ].join("\n");
}

const outputs = {
  "index.mjs": buildEsm(),
  "index.d.ts": buildDts(),
  "tokens.css": buildCss(),
  "design_tokens.dart": buildDart(),
  "tokens.json": `${JSON.stringify(tokens, null, 2)}\n`,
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
