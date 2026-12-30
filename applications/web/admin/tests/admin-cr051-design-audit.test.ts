import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(path.resolve(process.cwd(), "src/app/globals.css"), "utf8").replace(/\r\n/g, "\n");

function firstBlock(selector: string, source = css): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = source.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`, "s"));
  return match?.[1] ?? "";
}

function lastBlock(selector: string, source = css): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const matches = [...source.matchAll(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`, "gs"))];
  return matches.at(-1)?.[1] ?? "";
}

describe("CR-051 Admin Design Schema alignment, unified sizing & overflow fixes", () => {
  it("aligns studio card radius (28px) and defines elevated/shadow tokens in :root", () => {
    const root = lastBlock(":root");
    expect(root).toContain("--studio-radius-card: var(--td-radius-studio-shell, 28px)");
    expect(root).toContain("--studio-radius-cover: var(--td-radius-studio-card, 20px)");
    expect(root).toContain("--bg-elevated:");
    expect(root).toContain("--shadow-modal:");
    expect(root).toContain("--shadow-dock:");
  });

  it("unifies Admin buttons, inputs, icon buttons, header CTAs, and tabs to a 32px control baseline", () => {
    expect(lastBlock(".admin-workspace .td-btn")).toContain("min-height: 32px");
    expect(lastBlock(".admin-workspace .td-input,\n.admin-workspace input:not([type=\"checkbox\"]):not([type=\"radio\"]):not(.admin-otp-digit),\n.admin-workspace select,\n.admin-workspace textarea")).toContain("min-height: 32px");
    expect(lastBlock(".admin-icon-btn")).toContain("width: 32px");
    expect(lastBlock(".admin-icon-btn")).toContain("height: 32px");
    expect(lastBlock(".admin-icon-action")).toContain("width: 32px");
    expect(lastBlock(".admin-icon-action")).toContain("height: 32px");
    expect(lastBlock(".admin-header-cta")).toContain("min-height: 32px");
    expect(lastBlock(".admin-header-chip-btn")).toContain("min-height: 32px");
    expect(lastBlock(".admin-tab")).toContain("min-height: 32px");
    expect(lastBlock(".exp-studio-page .exp-page-chip")).toContain("width: 32px");
    expect(lastBlock(".exp-studio-page .exp-page-chip")).toContain("height: 32px");
  });

  it("allows studio toolbar clusters and header actions to wrap without clipping", () => {
    const clusterBlock = lastBlock(".admin-studio-toolbar .admin-toolbar-cluster");
    expect(clusterBlock).toContain("flex-wrap: wrap");
    expect(clusterBlock).not.toContain("flex-wrap: nowrap");
    expect(lastBlock(".admin-breadcrumbs")).not.toContain("overflow: hidden");
    expect(css).toContain("@media (max-width: 1360px)");
    const medium = css.slice(css.indexOf("@media (max-width: 1360px)"));
    expect(medium).toContain(".admin-header-actions");
    expect(medium).toContain("flex-wrap: wrap");
  });

  it("prevents viewport-locked Studio pages from colliding with the bottom dock", () => {
    expect(css).not.toContain("height: calc(100dvh - 58px)");
    expect(lastBlock(".admin-main > .exp-studio-page")).toContain("calc(100dvh - 148px)");
    expect(lastBlock(".admin-main > .fs-editor-page")).toContain("calc(100dvh - 148px)");
  });

  it("anchors right-side header hint tooltips so they do not clip off the viewport edge", () => {
    const rightHint = lastBlock(".admin-header-actions [data-hint]::after");
    expect(rightHint).toContain("right: 0");
    expect(rightHint).toContain("left: auto");
  });

  it("minimizes card and header border-radius in Admin pages while keeping sidebar rounded", () => {
    const root = lastBlock(":root");
    expect(root).toContain("--radius-cards: 10px");
    expect(firstBlock(".admin-header")).toContain("border-radius: var(--radius-cards, 10px)");
    expect(firstBlock(".admin-header")).toContain("margin-inline: var(--space-5)");
    expect(lastBlock(".admin-sidebar")).toContain("border-radius: 0 26px 26px 0");
  });

  it("keeps theme accent tint, on-accent foreground, and wide popover responsive", () => {
    const root = lastBlock(":root");
    expect(root).toContain("--action-fg: var(--on-theme-accent, #ffffff)");
    expect(root).toContain("--accent-tint: color-mix(in srgb, var(--theme-accent, #e11d48) 14%, transparent)");
    expect(lastBlock(".admin-popover--wide")).toContain("min(320px, calc(100vw - 24px))");
  });

  it("uses enlarged bottom navigation dock height, icons, and labels", () => {
    expect(firstBlock(".admin-dock")).toContain("min-height: 56px");
    expect(lastBlock(".admin-dock-item")).toContain("height: 42px");
    expect(lastBlock(".admin-dock-icon svg")).toContain("width: 22px");
    expect(lastBlock(".admin-dock-label")).toContain("font-size: 0.92rem");
  });

  it("keeps Widget Properties scrollbar inside its card like Toolbox and Stack panes", () => {
    expect(firstBlock(".exp-studio-page .exp-props-pane")).toContain("overflow: hidden");
    expect(lastBlock('.exp-studio-page .exp-props-pane [data-testid="exp-properties-inspector"]')).toContain("overflow-y: auto");
  });
});
