import { describe, expect, it } from "vitest";
import {
  ADMIN_NAVIGATION_TREE,
  resolveActiveLevel2,
  resolveDockModuleByRoute,
} from "@/lib/admin-navigation";

describe("CR-032 Content Studio navigation (TASK-095)", () => {
  const content = ADMIN_NAVIGATION_TREE.find((m) => m.id === "content")!;

  it("exposes the five per-media libraries as level-2 entries (no top-level Import)", () => {
    const level2 = content.level2.map((item) => ({ label: item.label, href: item.href }));
    expect(level2).toContainEqual({ label: "Movies", href: "/content" });
    expect(level2).toContainEqual({ label: "TV Shows", href: "/content/tv" });
    expect(level2).toContainEqual({ label: "Live TV", href: "/content/live" });
    expect(level2).toContainEqual({ label: "Videos", href: "/content/videos" });
    expect(level2).toContainEqual({ label: "Shorts", href: "/content/shorts" });
    // Import is its own page (/content/import-wizard) — not a level-2 entry
    // and not linked from any level-2 href.
    expect(level2.map((i) => i.label)).not.toContain("Import");
    expect(level2.some((i) => i.href.startsWith("/content/import"))).toBe(false);
    // Collections + Assets groups remain.
    expect(level2.map((i) => i.label)).toContain("Categories & Collections");
    expect(level2.map((i) => i.label)).toContain("Media Assets Manager");
  });

  it("puts Import + Create under every library", () => {
    const level3Of = (label: string) =>
      content.level2.find((i) => i.label === label)?.level3 ?? [];
    // Create-by-hand lives on /content/new?library=…; Import lives on the
    // clean /content/import-wizard page scoped by ?library=.
    const cases: Array<[string, string]> = [
      ["Movies", "movies"],
      ["TV Shows", "tv"],
      ["Live TV", "live"],
      ["Videos", "videos"],
      ["Shorts", "shorts"],
    ];
    for (const [label, libraryId] of cases) {
      const items = level3Of(label);
      expect(
        items.some(
          (i) => /Import/i.test(i.label) && i.href === `/content/import-wizard?library=${libraryId}`,
        ),
        `${label} Import entry`,
      ).toBe(true);
      expect(
        items.some(
          (i) => /Create/i.test(i.label) && i.href === `/content/new?library=${libraryId}`,
        ),
        `${label} Create entry`,
      ).toBe(true);
    }
  });

  it("adds a Movies list entry (Movies > Movies) pointing at the list page", () => {
    const movies = content.level2.find((i) => i.label === "Movies")!;
    expect(movies.level3.some((i) => i.label === "Movies" && i.href === "/content")).toBe(true);
  });

  it("has no dead Publishing Workflow (WF-001) menu entries", () => {
    // WF-001's real surface is the title editor's "Publishing & WF-001" tab
    // (/content/[id]?section=publishing). The old sidebar entries pointed at
    // ?section=workflow, which never existed on the library page — removed.
    const allHrefs: string[] = [];
    for (const dockModule of ADMIN_NAVIGATION_TREE) {
      for (const level2 of dockModule.level2) {
        allHrefs.push(level2.href);
        for (const level3 of level2.level3 ?? []) allHrefs.push(level3.href);
      }
    }
    expect(allHrefs.some((h) => h.includes("section=workflow"))).toBe(false);
    expect(allHrefs.some((h) => /Publishing Workflow/i.test(h))).toBe(false);
  });

  it("removes the Content Library & Filters entry everywhere", () => {
    const allLabels: string[] = [];
    for (const dockModule of ADMIN_NAVIGATION_TREE) {
      for (const level2 of dockModule.level2) {
        allLabels.push(level2.label);
        for (const level3 of level2.level3 ?? []) allLabels.push(level3.label);
      }
    }
    expect(allLabels.some((label) => /Content Library & Filters/i.test(label))).toBe(false);
    expect(allLabels.some((label) => label === "Content Studio" && content.level2.some((l) => l.label === label && l.href === "/content?section=library"))).toBe(false);
  });

  it("resolves dock module and active level-2 for the new library routes", () => {
    expect(resolveDockModuleByRoute("/content/tv").id).toBe("content");
    expect(resolveActiveLevel2(content, "/content/tv").label).toBe("TV Shows");
    expect(resolveActiveLevel2(content, "/content/live").label).toBe("Live TV");
    expect(resolveActiveLevel2(content, "/content/videos").label).toBe("Videos");
    expect(resolveActiveLevel2(content, "/content/shorts").label).toBe("Shorts");
    // Legacy import route resolves to the Movies library (longest prefix).
    expect(resolveActiveLevel2(content, "/content/import").label).toBe("Movies");
    expect(resolveActiveLevel2(content, "/content").label).toBe("Movies");
  });
});
