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

  for (const rel of [
    "dist/index.mjs",
    "dist/index.d.ts",
    "dist/tokens.css",
    "dist/design_tokens.dart",
    "dist/tokens.json",
  ]) {
    assert.equal(fs.existsSync(path.join(PKG_DIR, rel)), true, `Missing build artifact: ${rel}`);
  }
});

test("canonical CR-023 Crimson-Obsidian Studio design tokens match design_system.md contract", async () => {
  const mod = await import(pathToFileURL(path.join(PKG_DIR, "dist/index.mjs")).href);
  const { tokens, THEME_SWATCHES, COVER_PALETTES, JEWEL_BADGES } = mod;

  // Obsidian dark-glass palette
  assert.equal(tokens.color.palette.canvasBase, "#060608");
  assert.equal(tokens.color.palette.canvasDeep, "#050507");
  assert.equal(tokens.color.palette.card, "#121216");
  assert.equal(tokens.color.palette.cardElevated, "#17171d");
  assert.equal(tokens.color.palette.accent, "#e11d48");
  assert.equal(tokens.color.palette.accentSoftToken, "#ff2d55");
  assert.equal(tokens.color.palette.headline, "#ffffff");
  assert.equal(tokens.color.palette.body, "#f4f4f6");

  // Backward-safe surface aliases mapped to Crimson-Obsidian surfaces
  assert.equal(tokens.color.surface.dark.canvas, "#060608");
  assert.equal(tokens.color.surface.dark.elevated, "#121216");
  assert.equal(tokens.color.surface.dark.recessed, "#050507");
  assert.equal(tokens.color.surface.dark.glassBg, "rgba(13, 13, 17, 0.82)");
  assert.equal(tokens.color.action.primary.bg, "#e11d48");
  assert.equal(tokens.color.action.primary.fg, "#ffffff");

  // Typography (Plus Jakarta Sans + JetBrains Mono)
  assert.match(tokens.font.family.sans, /^'Plus Jakarta Sans'/);
  assert.match(tokens.font.family.mono, /^'JetBrains Mono'/);
  assert.equal(tokens.font.scale.body.sizePx, 14);
  assert.equal(tokens.font.scale.pageTitle.sizePx, 24);
  assert.equal(tokens.font.scale.heroTitle.sizePx, 30);

  // Rounded studio radii + pill
  assert.equal(tokens.radius.control, 12);
  assert.equal(tokens.radius.coverCard, 20);
  assert.equal(tokens.radius.studioCard, 28);
  assert.equal(tokens.radius.pills, 9999);
  assert.equal(tokens.layout.glassBlurPx, 24);
  assert.equal(tokens.layout.sidebarExpandedPx, 256);
  assert.equal(tokens.layout.sidebarCollapsedPx, 80);

  // 15 dynamic swatches, 8 cover palettes, 5 jewel badges
  assert.equal(Array.isArray(THEME_SWATCHES), true);
  assert.equal(THEME_SWATCHES.length, 15);
  assert.equal(THEME_SWATCHES[0].id, "crimson-velvet");
  assert.equal(Array.isArray(COVER_PALETTES), true);
  assert.equal(COVER_PALETTES.length, 8);
  assert.equal(Object.keys(JEWEL_BADGES).length, 5);
});

test("all Crimson-Obsidian foreground/surface pairs meet WCAG 2.2 AA (>= 4.5:1)", async () => {
  const { tokens } = await import(pathToFileURL(path.join(PKG_DIR, "dist/index.mjs")).href);
  const darkSurfaces = [
    ["canvas.base (#060608)", tokens.color.surface.dark.canvas],
    ["surface.card (#121216)", tokens.color.surface.dark.elevated],
    ["surface.cardElevated (#17171d)", tokens.color.palette.cardElevated],
  ];
  const darkForegrounds = [
    ["headline (#ffffff)", tokens.color.palette.headline],
    ["body (#f4f4f6)", tokens.color.palette.body],
    ["mutedAa (#94949e)", tokens.color.palette.mutedAa],
    ["semantic.success (#10b981)", tokens.color.semantic.dark.success],
    ["semantic.warning (#f59e0b)", tokens.color.semantic.dark.warning],
    ["semantic.danger (#f43f5e)", tokens.color.semantic.dark.danger],
    ["semantic.info (#38bdf8)", tokens.color.semantic.dark.info],
  ];

  const pairs = [];
  for (const [sName, bg] of darkSurfaces) {
    for (const [fName, fg] of darkForegrounds) {
      pairs.push([`${fName} on ${sName}`, fg, bg]);
    }
  }
  pairs.push([
    "action.primary.fg on action.primary.bg (#ffffff on #e11d48)",
    tokens.color.action.primary.fg,
    tokens.color.action.primary.bg,
  ]);

  for (const [label, fg, bg] of pairs) {
    const ratio = contrastRatio(fg, bg);
    assert.ok(ratio >= 4.5, `${label} (${fg} on ${bg}) contrast ${ratio.toFixed(2)} < 4.5`);
  }
});

test("CR-025 Light mode tokens, ivory-contrast light activation, and WCAG contrast >= 4.5:1", async () => {
  const mod = await import(pathToFileURL(path.join(PKG_DIR, "dist/index.mjs")).href);
  const { tokens, THEME_SWATCHES, THEME_MODES } = mod;

  assert.deepEqual(THEME_MODES, ["dark", "light"]);
  assert.equal(tokens.color.surface.light.canvas, "#f6f7fb");
  assert.equal(tokens.color.surface.light.elevated, "#ffffff");
  assert.equal(tokens.color.surface.light.subtle, "#f1f5f9");
  assert.equal(tokens.color.text.light.primary, "#0f172a");
  assert.equal(tokens.color.text.light.muted, "#475569");

  const pureContrast = THEME_SWATCHES.find((s) => s.id === "ivory-contrast");
  assert.ok(pureContrast, "ivory-contrast swatch must exist");
  assert.equal(pureContrast.defaultMode, "light");
  assert.equal(pureContrast.isLightSwatch, true);

  for (const s of THEME_SWATCHES) {
    assert.ok(s.onAccent && s.lightAccent && s.lightAmbient, `${s.id} must define Light mode & onAccent metadata`);
  }

  for (const bg of [tokens.color.surface.light.canvas, tokens.color.surface.light.elevated, tokens.color.surface.light.subtle]) {
    for (const fg of [
      tokens.color.text.light.primary,
      tokens.color.text.light.secondary,
      tokens.color.text.light.muted,
      tokens.color.semantic.light.danger,
      tokens.color.semantic.light.success,
      tokens.color.semantic.light.info,
    ]) {
      assert.ok(contrastRatio(fg, bg) >= 4.5, `${fg} on ${bg} light contrast < 4.5`);
    }
  }

  const css = fs.readFileSync(path.join(PKG_DIR, "dist/tokens.css"), "utf8");
  assert.match(css, /html\[data-studio-mode="light"\]/);
  assert.match(css, /--studio-canvas:\s*#f6f7fb;/);
  assert.match(css, /--on-theme-accent:/);
});

test("generated CSS and Dart snapshots match CR-023 Crimson-Obsidian tokens and pass DR-006 clean-room check", () => {
  const css = fs.readFileSync(path.join(PKG_DIR, "dist/tokens.css"), "utf8");
  const dart = fs.readFileSync(path.join(PKG_DIR, "dist/design_tokens.dart"), "utf8");
  const json = fs.readFileSync(path.join(PKG_DIR, "dist/tokens.json"), "utf8");

  assert.match(css, /--studio-canvas:\s*#060608;/);
  assert.match(css, /--studio-canvas-deep:\s*#050507;/);
  assert.match(css, /--studio-surface:\s*#121216;/);
  assert.match(css, /--studio-surface-elevated:\s*#17171d;/);
  assert.match(css, /--theme-accent:\s*#e11d48;/);
  assert.match(css, /--theme-accent-soft:\s*#ff2d55;/);
  assert.match(css, /--studio-radius-card:\s*28px;/);
  assert.match(css, /--studio-radius-cover:\s*20px;/);
  assert.match(css, /--studio-radius-control:\s*12px;/);
  assert.match(css, /--studio-font-sans:\s*'Plus Jakarta Sans'/);
  assert.match(css, /--studio-font-mono:\s*'JetBrains Mono'/);
  assert.match(dart, /class TongdonDesignTokens/);

  for (const content of [css, dart, json]) {
    assert.doesNotMatch(
      content,
      /design-evidence|agapeinfosys|qreate|hymnz|streamit|acscdn|googletagmanager/i,
    );
  }
});
