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

test("canonical CR-014 Editorial Crimson Dark design tokens match design_system.md contract", async () => {
  const mod = await import(pathToFileURL(path.join(PKG_DIR, "dist/index.mjs")).href);
  const { tokens } = mod;

  // Core palette from agapeinfosys Editorial Crimson Dark schema
  assert.equal(tokens.color.palette.ink, "#0c0c0c");
  assert.equal(tokens.color.palette.surface, "#141414");
  assert.equal(tokens.color.palette.box, "#2c2c2c");
  assert.equal(tokens.color.palette.line, "#383838");
  assert.equal(tokens.color.palette.muted, "#828282");
  assert.equal(tokens.color.palette.mutedAa, "#949494");
  assert.equal(tokens.color.palette.body, "#d8d8d8");
  assert.equal(tokens.color.palette.headline, "#ffffff");
  assert.equal(tokens.color.palette.pureWhite, "#ffffff");
  assert.equal(tokens.color.palette.accent, "#d90429");
  assert.equal(tokens.color.palette.accentText, "#ff4d63");
  assert.equal(tokens.color.palette.infoBlue, "#56c2ff");
  assert.equal(tokens.color.palette.successGreen, "#59d499");

  // Dark-first architectural surfaces & semantic action tokens
  assert.equal(tokens.color.surface.dark.canvas, "#141414");
  assert.equal(tokens.color.surface.dark.elevated, "#0c0c0c");
  assert.equal(tokens.color.surface.dark.recessed, "#0c0c0c");
  assert.equal(tokens.color.surface.dark.badge, "#2c2c2c");
  assert.equal(tokens.color.surface.dark.border, "#383838");
  assert.equal(tokens.color.surface.dark.accentSoft, "rgba(217, 4, 41, 0.14)");
  assert.equal(tokens.color.action.primary.bg, "#d90429");
  assert.equal(tokens.color.action.primary.fg, "#ffffff");
  assert.equal(tokens.color.action.solid.bg, "#2c2c2c");
  assert.equal(tokens.color.action.solid.fg, "#ffffff");
  assert.equal(tokens.color.accent.primary, "#d90429");
  assert.equal(tokens.color.accent.onAccent, "#ffffff");
  assert.equal(tokens.color.text.dark.primary, "#ffffff");
  assert.equal(tokens.color.text.dark.secondary, "#d8d8d8");
  assert.equal(tokens.color.text.dark.muted, "#828282");

  // Optional warm-bone Light theme palette preserved
  assert.equal(tokens.color.surface.light.canvas, "#f6f6f3");
  assert.equal(tokens.color.surface.light.elevated, "#ecebe7");
  assert.equal(tokens.color.surface.light.subtle, "#e1e0db");
  assert.equal(tokens.color.surface.light.border, "#cdccc6");
  assert.equal(tokens.color.text.light.primary, "#0c0c0c");

  // Typography (Akshar Display + Roboto Body)
  assert.match(tokens.font.family.display, /^'Akshar'/);
  assert.match(tokens.font.family.body, /^'Roboto'/);
  assert.match(tokens.font.family.sans, /^'Roboto'/);
  assert.equal(tokens.font.scale.eyebrow.sizePx, 12);
  assert.equal(tokens.font.scale.body.sizePx, 16);
  assert.equal(tokens.font.scale.display.sizePx, 64);

  // Spacing & sharp 0px architectural radii (+ 9999px pill Dock/circles)
  assert.equal(tokens.space.unit, 8);
  assert.equal(tokens.space[1], 4);
  assert.equal(tokens.space[8], 8);
  assert.equal(tokens.space[16], 16);
  assert.equal(tokens.space[24], 24);
  assert.equal(tokens.radius.sharp, 0);
  assert.equal(tokens.radius.badges, 0);
  assert.equal(tokens.radius.inputs, 0);
  assert.equal(tokens.radius.buttons, 0);
  assert.equal(tokens.radius.cards, 0);
  assert.equal(tokens.radius.largeCards, 0);
  assert.equal(tokens.radius.pills, 9999);
  assert.equal(tokens.radius.iconContainers, 99999);

  assert.equal(tokens.layout.pageMaxWidthPx, 1300);
  assert.equal(tokens.layout.cardPaddingPx, 24);
  assert.equal(tokens.breakpoint.mobile, 0);
  assert.equal(tokens.breakpoint.tablet, 768);
  assert.equal(tokens.breakpoint.desktop, 1024);
  assert.equal(tokens.breakpoint.tvHd, 1280);
  assert.equal(tokens.breakpoint.tvFhd, 1920);
});

test("all text/background token pairs meet WCAG 2.2 AA (>= 4.5:1) contrast ratio across dark and light surfaces", async () => {
  const { tokens } = await import(pathToFileURL(path.join(PKG_DIR, "dist/index.mjs")).href);
  const darkSurfaces = [
    ["dark.canvas (#141414)", tokens.color.surface.dark.canvas],
    ["dark.elevated (#0c0c0c)", tokens.color.surface.dark.elevated],
  ];
  const darkForegrounds = [
    ["text.dark.primary (#ffffff)", tokens.color.text.dark.primary],
    ["text.dark.secondary (#d8d8d8)", tokens.color.text.dark.secondary],
    ["text.dark.muted (#828282)", tokens.color.text.dark.muted],
    ["palette.accentText (#ff4d63)", tokens.color.palette.accentText],
    ["semantic.dark.success", tokens.color.semantic.dark.success],
    ["semantic.dark.warning", tokens.color.semantic.dark.warning],
    ["semantic.dark.info", tokens.color.semantic.dark.info],
  ];

  const lightSurfaces = [
    ["light.canvas (#f6f6f3)", tokens.color.surface.light.canvas],
    ["light.elevated (#ecebe7)", tokens.color.surface.light.elevated],
    ["light.subtle (#e1e0db)", tokens.color.surface.light.subtle],
  ];
  const lightForegrounds = [
    ["text.light.primary (#0c0c0c)", tokens.color.text.light.primary],
    ["text.light.secondary (#2b2a28)", tokens.color.text.light.secondary],
    ["text.light.muted (#64635e)", tokens.color.text.light.muted],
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
  pairs.push(["palette.mutedAa on dark.badge (#2c2c2c)", tokens.color.palette.mutedAa, tokens.color.surface.dark.badge]);
  pairs.push(["text.dark.primary on dark.badge (#2c2c2c)", tokens.color.text.dark.primary, tokens.color.surface.dark.badge]);
  for (const [sName, bg] of lightSurfaces) {
    for (const [fName, fg] of lightForegrounds) {
      pairs.push([`${fName} on ${sName}`, fg, bg]);
    }
  }
  pairs.push(["action.primary.fg on action.primary.bg (#ffffff on #d90429)", tokens.color.action.primary.fg, tokens.color.action.primary.bg]);
  pairs.push(["action.solid.fg on action.solid.bg (#ffffff on #2c2c2c)", tokens.color.action.solid.fg, tokens.color.action.solid.bg]);

  for (const [label, fg, bg] of pairs) {
    const ratio = contrastRatio(fg, bg);
    assert.ok(ratio >= 4.5, `${label} (${fg} on ${bg}) contrast ${ratio.toFixed(2)} < 4.5`);
  }
});

test("generated CSS and Dart snapshots match canonical CR-014 Editorial Crimson tokens and contain no DR-006 violations", () => {
  const css = fs.readFileSync(path.join(PKG_DIR, "dist/tokens.css"), "utf8");
  const dart = fs.readFileSync(path.join(PKG_DIR, "dist/design_tokens.dart"), "utf8");
  const json = fs.readFileSync(path.join(PKG_DIR, "dist/tokens.json"), "utf8");

  assert.match(css, /--td-color-surface-dark-canvas:\s*#141414;/);
  assert.match(css, /--td-color-action-primary-bg:\s*#d90429;/);
  assert.match(css, /--td-color-accent-primary:\s*#d90429;/);
  assert.match(css, /--color-ink:\s*#0c0c0c;/);
  assert.match(css, /--color-surface:\s*#141414;/);
  assert.match(css, /--color-box:\s*#2c2c2c;/);
  assert.match(css, /--color-line:\s*#383838;/);
  assert.match(css, /--color-accent:\s*#d90429;/);
  assert.match(css, /--font-display:\s*'Akshar'/);
  assert.match(css, /--font-body:\s*'Roboto'/);

  assert.match(dart, /class TongdonDesignTokens/);
  assert.match(dart, /static const Color ink = Color\(0xFF0C0C0C\);/);
  assert.match(dart, /static const Color surface = Color\(0xFF141414\);/);
  assert.match(dart, /static const Color line = Color\(0xFF383838\);/);
  assert.match(dart, /static const Color accent = Color\(0xFFD90429\);/);
  assert.match(dart, /static const double space1 = 4\.0;/);
  assert.match(dart, /static const double radiusCards = 0\.0;/);

  for (const content of [css, dart, json]) {
    assert.doesNotMatch(content, /design-evidence|agapeinfosys|qreate|acscdn|bancadeltempoidea|googletagmanager/i);
  }
});
