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

test("canonical CR-010 Midnight Cockpit design tokens match design_system.md contract", async () => {
  const mod = await import(pathToFileURL(path.join(PKG_DIR, "dist/index.mjs")).href);
  const { tokens } = mod;

  // Core palette from design-schema (clean-room, with #1b1c1 -> #1b1c1e typo fixed)
  assert.equal(tokens.color.palette.voidBlack, "#040506");
  assert.equal(tokens.color.palette.ink, "#07080a");
  assert.equal(tokens.color.palette.obsidian, "#111214");
  assert.equal(tokens.color.palette.graphite, "#1b1c1e");
  assert.equal(tokens.color.palette.edgeBorder, "#363739");
  assert.equal(tokens.color.palette.slate, "#2f3031");
  assert.equal(tokens.color.palette.iron, "#454647");
  assert.equal(tokens.color.palette.smoke, "#6a6b6c");
  assert.equal(tokens.color.palette.ash, "#9c9c9d");
  assert.equal(tokens.color.palette.mutedAa, "#8c8d8e");
  assert.equal(tokens.color.palette.mist, "#e6e6e6");
  assert.equal(tokens.color.palette.pureWhite, "#ffffff");
  assert.equal(tokens.color.palette.coralPulse, "#ff6363");
  assert.equal(tokens.color.palette.emberHush, "#452324");
  assert.equal(tokens.color.palette.electricSky, "#63a1ff");
  assert.equal(tokens.color.palette.cobaltEdge, "#143ca3");
  assert.equal(tokens.color.palette.deepSpace, "#02193b");
  assert.equal(tokens.color.palette.infoBlue, "#56c2ff");
  assert.equal(tokens.color.palette.successGreen, "#59d499");

  // Dark-first surfaces & semantic action tokens
  assert.equal(tokens.color.surface.dark.canvas, "#040506");
  assert.equal(tokens.color.surface.dark.elevated, "#07080a");
  assert.equal(tokens.color.surface.dark.recessed, "#111214");
  assert.equal(tokens.color.surface.dark.badge, "#1b1c1e");
  assert.equal(tokens.color.surface.dark.accentTint, "#452324");
  assert.equal(tokens.color.surface.dark.border, "#363739");
  assert.equal(tokens.color.action.primary.bg, "#e6e6e6");
  assert.equal(tokens.color.action.primary.fg, "#454647");
  assert.equal(tokens.color.accent.primary, "#ff6363");
  assert.equal(tokens.color.text.dark.primary, "#ffffff");
  assert.equal(tokens.color.text.dark.secondary, "#9c9c9d");
  assert.equal(tokens.color.text.dark.muted, "#8c8d8e");

  // Legacy light-mode aliases preserved for M1 package compatibility
  assert.equal(tokens.color.surface.light.canvas, "#f4f7fe");
  assert.equal(tokens.color.text.light.primary, "#0b0f19");

  // Typography
  assert.match(tokens.font.family.inter, /^'Inter'/);
  assert.match(tokens.font.family.geistmono, /^'GeistMono'/);
  assert.equal(tokens.font.scale.eyebrow.sizePx, 11);
  assert.equal(tokens.font.scale.body.sizePx, 16);
  assert.equal(tokens.font.scale.headingLg.sizePx, 56);
  assert.equal(tokens.font.scale.headingLg.weight, 400);
  assert.equal(tokens.font.scale.headingLg.letterSpacing, "0.22px");
  assert.equal(tokens.font.scale.display.sizePx, 64);

  // 8px base spacing + legacy 4-pt aliases
  assert.equal(tokens.space.unit, 8);
  assert.equal(tokens.space[1], 4);
  assert.equal(tokens.space[8], 8);
  assert.equal(tokens.space[16], 16);
  assert.equal(tokens.space[24], 24);
  assert.equal(tokens.space[120], 120);
  assert.equal(tokens.space[224], 224);

  // Radii & Shadows & Glass
  assert.equal(tokens.radius.sm, 4);
  assert.equal(tokens.radius.md, 8);
  assert.equal(tokens.radius.lg, 16);
  assert.equal(tokens.radius.badges, 6);
  assert.equal(tokens.radius.inputs, 8);
  assert.equal(tokens.radius.buttons, 8);
  assert.equal(tokens.radius.cards, 16);
  assert.equal(tokens.radius.largeCards, 20);
  assert.equal(tokens.radius.pills, 9999);
  assert.equal(tokens.radius.iconContainers, 99999);

  assert.match(tokens.shadow.subtle3, /rgba\(255,\s*255,\s*255,\s*0\.05\).*inset/);
  assert.match(tokens.shadow.subtle2, /rgb\(27,\s*28,\s*30\)/);
  assert.equal(tokens.layout.pageMaxWidthPx, 1200);
  assert.equal(tokens.layout.cardPaddingPx, 24);
  assert.equal(tokens.layout.glassBlurPx, 48);
  assert.equal(tokens.breakpoint.mobile, 0);
  assert.equal(tokens.breakpoint.tablet, 768);
  assert.equal(tokens.breakpoint.desktop, 1024);
  assert.equal(tokens.breakpoint.tvHd, 1280);
  assert.equal(tokens.breakpoint.tvFhd, 1920);
});

test("all text/background token pairs meet WCAG 2.2 AA (>= 4.5:1) contrast ratio across dark Levels 0-4 and legacy light surfaces", async () => {
  const { tokens } = await import(pathToFileURL(path.join(PKG_DIR, "dist/index.mjs")).href);
  const darkSurfaces = [
    ["dark.canvas", tokens.color.surface.dark.canvas],
    ["dark.elevated", tokens.color.surface.dark.elevated],
    ["dark.recessed", tokens.color.surface.dark.recessed],
    ["dark.badge", tokens.color.surface.dark.badge],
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
  // Level 4 accentTint (#452324) uses primary, secondary, coral, info, success, warning
  for (const [fName, fg] of [
    ["text.dark.primary", tokens.color.text.dark.primary],
    ["text.dark.secondary", tokens.color.text.dark.secondary],
    ["accent.primary", tokens.color.accent.primary],
    ["semantic.dark.info", tokens.color.semantic.dark.info],
    ["semantic.dark.success", tokens.color.semantic.dark.success],
  ]) {
    pairs.push([`${fName} on dark.accentTint`, fg, tokens.color.surface.dark.accentTint]);
  }
  for (const [sName, bg] of lightSurfaces) {
    for (const [fName, fg] of lightForegrounds) {
      pairs.push([`${fName} on ${sName}`, fg, bg]);
    }
  }
  pairs.push(["action.primary.fg on action.primary.bg", tokens.color.action.primary.fg, tokens.color.action.primary.bg]);
  pairs.push(["text.dark.primary on semantic.dark.dangerSolid", tokens.color.text.dark.primary, tokens.color.semantic.dark.dangerSolid]);

  for (const [label, fg, bg] of pairs) {
    const ratio = contrastRatio(fg, bg);
    assert.ok(ratio >= 4.5, `${label} (${fg} on ${bg}) contrast ${ratio.toFixed(2)} < 4.5`);
  }
});

test("generated CSS and Dart snapshots match canonical CR-010 tokens and contain no DR-006 violations or hex typos", () => {
  const css = fs.readFileSync(path.join(PKG_DIR, "dist/tokens.css"), "utf8");
  const dart = fs.readFileSync(path.join(PKG_DIR, "dist/design_tokens.dart"), "utf8");
  const json = fs.readFileSync(path.join(PKG_DIR, "dist/tokens.json"), "utf8");

  assert.match(css, /--td-color-surface-dark-canvas:\s*#040506;/);
  assert.match(css, /--td-color-action-primary-bg:\s*#e6e6e6;/);
  assert.match(css, /--td-color-accent-primary:\s*#ff6363;/);
  assert.match(css, /--color-void-black:\s*#040506;/);
  assert.match(css, /--surface-badge:\s*#1b1c1e;/);
  assert.match(css, /--shadow-subtle-3:/);

  assert.match(dart, /class TongdonDesignTokens/);
  assert.match(dart, /static const Color voidBlack = Color\(0xFF040506\);/);
  assert.match(dart, /static const Color surfaceDarkCanvas = Color\(0xFF040506\);/);
  assert.match(dart, /static const Color actionPrimaryBg = Color\(0xFFE6E6E6\);/);
  assert.match(dart, /static const Color accentPrimary = Color\(0xFFFF6363\);/);
  assert.match(dart, /static const double space1 = 4\.0;/);
  assert.match(dart, /static const double space8 = 8\.0;/);
  assert.match(dart, /static const double radiusLg = 16\.0;/);

  for (const content of [css, dart, json]) {
    assert.doesNotMatch(content, /design-evidence|raycast|refero|acscdn|bancadeltempoidea|googletagmanager|#1b1c1(?![0-9a-f])/i);
  }
});
