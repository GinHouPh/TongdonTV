import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const PKG_DIR = path.resolve(import.meta.dirname, "..");

function hexToRgb(hex) {
  const clean = hex.replace(/^#/, "");
  assert.match(clean, /^[0-9a-fA-F]{6}$/, `Invalid 6-digit hex color: ${hex}`);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fgHex, bgHex) {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

test("package.json and build artifacts exist", () => {
  const pkgPath = path.join(PKG_DIR, "package.json");
  assert.equal(fs.existsSync(pkgPath), true, "Missing package.json");
  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
  assert.equal(pkg.name, "@tongdontv/design-tokens");
  assert.equal(pkg.license, "MIT");

  for (const rel of ["dist/index.mjs", "dist/index.d.ts", "dist/tokens.css", "dist/design_tokens.dart", "dist/tokens.json"]) {
    assert.equal(fs.existsSync(path.join(PKG_DIR, rel)), true, `Missing build artifact: ${rel}`);
  }
});

test("canonical design tokens match design_system.md contract", async () => {
  const mod = await import(pathToFileURL(path.join(PKG_DIR, "dist/index.mjs")).href);
  const { tokens } = mod;

  assert.equal(tokens.color.accent.primary, "#f5c518");
  assert.equal(tokens.color.surface.dark.canvas, "#1b1919");
  assert.equal(tokens.color.surface.light.canvas, "#f4f7fe");
  assert.equal(tokens.color.text.dark.primary, "#ffffff");
  assert.equal(tokens.color.text.light.primary, "#0b0f19");

  assert.equal(tokens.space[1], 4);
  assert.equal(tokens.space[8], 64);
  assert.equal(tokens.radius.sm, 4);
  assert.equal(tokens.radius.md, 8);
  assert.equal(tokens.radius.lg, 16);
  assert.equal(tokens.breakpoint.mobile, 0);
  assert.equal(tokens.breakpoint.tablet, 768);
  assert.equal(tokens.breakpoint.desktop, 1024);
  assert.equal(tokens.breakpoint.tvHd, 1280);
  assert.equal(tokens.breakpoint.tvFhd, 1920);
});

test("all text/background token pairs meet WCAG 2.2 AA (>= 4.5:1) contrast ratio across canvas, elevated, and subtle surfaces", async () => {
  const { tokens } = await import(pathToFileURL(path.join(PKG_DIR, "dist/index.mjs")).href);
  const darkSurfaces = [
    ["dark.canvas", tokens.color.surface.dark.canvas],
    ["dark.elevated", tokens.color.surface.dark.elevated],
    ["dark.subtle", tokens.color.surface.dark.subtle],
  ];
  const darkForegrounds = [
    ["text.dark.primary", tokens.color.text.dark.primary],
    ["text.dark.secondary", tokens.color.text.dark.secondary],
    ["text.dark.muted", tokens.color.text.dark.muted],
    ["accent.primary", tokens.color.accent.primary],
    ["semantic.dark.danger", tokens.color.semantic.dark.danger],
    ["semantic.dark.success", tokens.color.semantic.dark.success],
    ["semantic.dark.warning", tokens.color.semantic.dark.warning],
    ["semantic.dark.info", tokens.color.semantic.dark.info],
  ];

  const lightSurfaces = [
    ["light.canvas", tokens.color.surface.light.canvas],
    ["light.elevated", tokens.color.surface.light.elevated],
    ["light.subtle", tokens.color.surface.light.subtle],
  ];
  const lightForegrounds = [
    ["text.light.primary", tokens.color.text.light.primary],
    ["text.light.secondary", tokens.color.text.light.secondary],
    ["text.light.muted", tokens.color.text.light.muted],
    ["accent.textOnLight", tokens.color.accent.textOnLight],
    ["semantic.light.danger", tokens.color.semantic.light.danger],
    ["semantic.light.success", tokens.color.semantic.light.success],
    ["semantic.light.warning", tokens.color.semantic.light.warning],
    ["semantic.light.info", tokens.color.semantic.light.info],
  ];

  const pairs = [];
  for (const [sName, bg] of darkSurfaces) {
    for (const [fName, fg] of darkForegrounds) {
      pairs.push([`${fName} on ${sName}`, fg, bg]);
    }
  }
  for (const [sName, bg] of lightSurfaces) {
    for (const [fName, fg] of lightForegrounds) {
      pairs.push([`${fName} on ${sName}`, fg, bg]);
    }
  }
  pairs.push(["text.light.primary on accent.primary CTA", tokens.color.text.light.primary, tokens.color.accent.primary]);

  for (const [label, fg, bg] of pairs) {
    const ratio = contrastRatio(fg, bg);
    assert.ok(ratio >= 4.5, `${label} (${fg} on ${bg}) contrast ${ratio.toFixed(2)} < 4.5`);
  }
});

test("generated CSS and Dart snapshots match canonical tokens and contain no design-evidence references", () => {
  const css = fs.readFileSync(path.join(PKG_DIR, "dist/tokens.css"), "utf8");
  const dart = fs.readFileSync(path.join(PKG_DIR, "dist/design_tokens.dart"), "utf8");

  assert.match(css, /--td-color-accent-primary:\s*#f5c518;/);
  assert.match(css, /--td-color-surface-dark-canvas:\s*#1b1919;/);
  assert.match(css, /--td-space-1:\s*4px;/);
  assert.match(css, /--td-radius-lg:\s*16px;/);

  assert.match(dart, /class TongdonDesignTokens/);
  assert.match(dart, /static const Color accentPrimary = Color\(0xFFF5C518\);/);
  assert.match(dart, /static const Color surfaceDarkCanvas = Color\(0xFF1B1919\);/);
  assert.match(dart, /static const double space1 = 4\.0;/);
  assert.match(dart, /static const double radiusLg = 16\.0;/);

  for (const content of [css, dart]) {
    assert.doesNotMatch(content, /design-evidence|acscdn|bancadeltempoidea|googletagmanager/i);
  }
});
