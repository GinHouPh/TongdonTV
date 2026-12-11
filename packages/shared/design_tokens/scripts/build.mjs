import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { tokens } from "../src/tokens.mjs";

const PKG_DIR = path.resolve(import.meta.dirname, "..");
const DIST_DIR = path.join(PKG_DIR, "dist");
const checkOnly = process.argv.includes("--check");

function toKebab(str) {
  return str.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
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

function buildCss() {
  const lines = [
    "/* Generated clean-room CSS custom properties for TongdonTV (DR-006). */",
    ":root {",
  ];
  for (const [parts, val] of flatten(tokens)) {
    const varName = `--td-${parts.map(toKebab).join("-")}`;
    let cssVal = String(val);
    if (typeof val === "number") {
      if (parts[0] === "space" || parts[0] === "radius" || parts[0] === "breakpoint" || parts[0] === "layout") {
        cssVal = parts[0] === "layout" ? `${val}px` : `${val}px`;
      } else if (parts[0] === "font" && parts[1] === "size") {
        cssVal = `${val}px`;
      } else if (parts[0] === "motion") {
        cssVal = `${val}ms`;
      }
    }
    lines.push(`  ${varName}: ${cssVal};`);
  }
  lines.push("}", "");
  return lines.join("\n");
}

function hexToDartColor(hex) {
  const clean = hex.replace(/^#/, "").toUpperCase();
  assert.match(clean, /^[0-9A-F]{6}$/, `Invalid hex color: ${hex}`);
  return `Color(0xFF${clean})`;
}

function buildDart() {
  const lines = [
    "// Generated clean-room Flutter design tokens for TongdonTV (DR-006).",
    "import 'dart:ui' show Color;",
    "",
    "class TongdonDesignTokens {",
    "  const TongdonDesignTokens._();",
    "",
  ];
  for (const [parts, val] of flatten(tokens)) {
    // Strip leading "color" group for concise Dart identifiers: accentPrimary, surfaceDarkCanvas, etc.
    const dartParts = parts[0] === "color" ? parts.slice(1) : parts;
    const name = toCamel(dartParts);
    if (typeof val === "string" && val.startsWith("#")) {
      lines.push(`  static const Color ${name} = ${hexToDartColor(val)};`);
    } else if (typeof val === "number") {
      if (parts[0] === "font" && parts[1] === "weight") {
        lines.push(`  static const int ${name} = ${val};`);
      } else if (parts[0] === "motion") {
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

function buildDts() {
  return [
    "export declare const tokens: {",
    "  readonly color: {",
    "    readonly accent: { readonly primary: string; readonly hover: string; readonly textOnLight: string };",
    "    readonly surface: {",
    "      readonly dark: { readonly canvas: string; readonly elevated: string; readonly subtle: string; readonly border: string };",
    "      readonly light: { readonly canvas: string; readonly elevated: string; readonly subtle: string; readonly border: string };",
    "    };",
    "    readonly text: {",
    "      readonly dark: { readonly primary: string; readonly secondary: string; readonly muted: string };",
    "      readonly light: { readonly primary: string; readonly secondary: string; readonly muted: string };",
    "    };",
    "    readonly semantic: {",
    "      readonly dark: { readonly danger: string; readonly warning: string; readonly success: string; readonly info: string };",
    "      readonly light: { readonly danger: string; readonly warning: string; readonly success: string; readonly info: string };",
    "    };",
    "    readonly focus: { readonly ring: string; readonly ringLight: string };",
    "  };",
    "  readonly font: {",
    "    readonly family: { readonly sans: string; readonly mono: string };",
    "    readonly size: { readonly xs: number; readonly sm: number; readonly base: number; readonly lg: number; readonly xl: number; readonly \"2xl\": number; readonly \"3xl\": number; readonly tvDisplay: number };",
    "    readonly weight: { readonly regular: number; readonly medium: number; readonly semibold: number; readonly bold: number };",
    "    readonly lineHeight: { readonly tight: number; readonly normal: number; readonly relaxed: number };",
    "  };",
    "  readonly space: { readonly 1: number; readonly 2: number; readonly 3: number; readonly 4: number; readonly 5: number; readonly 6: number; readonly 7: number; readonly 8: number };",
    "  readonly radius: { readonly sm: number; readonly md: number; readonly lg: number; readonly full: number };",
    "  readonly breakpoint: { readonly mobile: number; readonly tablet: number; readonly desktop: number; readonly tvHd: number; readonly tvFhd: number };",
    "  readonly motion: { readonly fastMs: number; readonly normalMs: number; readonly slowMs: number; readonly reducedMotionMs: number };",
    "  readonly layout: { readonly tvOverscanPx: number; readonly focusRingWidthPx: number; readonly minTapTargetPx: number };",
    "};",
    "",
  ].join("\n");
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
