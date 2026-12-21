import { describe, expect, it } from "vitest";
import {
  ADMIN_NAVIGATION_TREE,
  resolveActiveLevel2,
  resolveDockModuleByRoute,
} from "@/lib/admin-navigation";

describe("CR-032 Content Studio navigation (TASK-095)", () => {
  const content = ADMIN_NAVIGATION_TREE.find((m) => m.id === "content")!;

  it("exposes the five per-media libraries as level-2 entries plus a root Import", () => {
    const level2 = content.level2.map((item) => ({ label: item.label, href: item.href }));
    expect(level2).toContainEqual({ label: "Movies", href: "/content" });
    expect(level2).toContainEqual({ label: "TV Shows", href: "/content/tv" });
    expect(level2).toContainEqual({ label: "Live TV", href: "/content/live" });
    expect(level2).toContainEqual({ label: "Videos", href: "/content/videos" });
    expect(level2).toContainEqual({ label: "Shorts", href: "/content/shorts" });
    // Import is a root level-2 entry (Content Studio > Import) whose level-3s
    // scope it per library — it is not nested under any single library.
    expect(level2).toContainEqual({ label: "Import", href: "/content/import-wizard" });
    // CR-037: Collections management lives on its own page reached per
    // library (level-3 ?from= entries) — not a standalone level-2 entry.
    expect(level2.some((i) => i.href === "/content/collections")).toBe(false);
    expect(level2.map((i) => i.label)).toContain("Media Assets Manager");
  });

  it("puts Create under every library and Import under the root Import group", () => {
    const level3Of = (label: string) =>
      content.level2.find((i) => i.label === label)?.level3 ?? [];
    // Create-by-hand lives on /content/new?library=…; Import lives on the
    // clean /content/import-wizard page scoped by ?library=.
    const cases: Array<[string, string, string]> = [
      ["Movies", "movies", "/content"],
      ["TV Shows", "tv", "/content/tv"],
      ["Live TV", "live", "/content/live"],
      ["Videos", "videos", "/content/videos"],
      ["Shorts", "shorts", "/content/shorts"],
    ];
    const importItems = level3Of("Import");
    for (const [label, libraryId, route] of cases) {
      const items = level3Of(label);
      expect(
        items.some(
          (i) => /Create/i.test(i.label) && i.href === `/content/new?library=${libraryId}`,
        ),
        `${label} Create entry`,
      ).toBe(true);
      // Every library has a list entry pointing at its own route.
      expect(
        items.some((i) => i.label === label && i.href === route),
        `${label} list entry`,
      ).toBe(true);
      // Import is no longer nested under the library itself…
      expect(
        items.some((i) => i.href.startsWith("/content/import-wizard")),
        `${label} has no nested Import entry`,
      ).toBe(false);
      // …it sits under the root Import group, scoped per library.
      expect(
        importItems.some(
          (i) => /Import/i.test(i.label) && i.href === `/content/import-wizard?library=${libraryId}`,
        ),
        `${label} Import entry under root Import`,
      ).toBe(true);
    }
  });

  it("CR-037: puts Collections, Genres & Tags level-3 entries under every library", () => {
    const level3Of = (label: string) =>
      content.level2.find((i) => i.label === label)?.level3 ?? [];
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
        items.some((i) => i.label === "Collections" && i.href === `/content/collections?from=${libraryId}`),
        `${label} Collections entry`,
      ).toBe(true);
      expect(
        items.some((i) => i.label === "Genres" && i.href === `/content/genres?from=${libraryId}`),
        `${label} Genres entry`,
      ).toBe(true);
      expect(
        items.some((i) => i.label === "Tags" && i.href === `/content/tags?from=${libraryId}`),
        `${label} Tags entry`,
      ).toBe(true);
    }
  });

  it("has no dead Publishing Workflow (WF-001) menu entries", () => {
    // WF-001's real surface is the dedicated Publishing Workflow page
    // (/content/publishing) plus the title editor's "Publishing & WF-001" tab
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
    // The one live Publishing Workflow entry must resolve to the real page.
    expect(content.level2.map((i) => i.href)).toContain("/content/publishing");
    expect(allHrefs.filter((h) => h === "/content/publishing").length).toBeGreaterThan(0);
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
    // The import page resolves to the root Import level-2 (longest prefix).
    expect(resolveActiveLevel2(content, "/content/import-wizard").label).toBe("Import");
    // CR-038: Person is independent of the Movies library — Person routes and
    // the shared Categories/Genres/Tags/Collections managers resolve to Person.
    expect(resolveActiveLevel2(content, "/content/collections").label).toBe("Person");
    expect(resolveActiveLevel2(content, "/content/genres").label).toBe("Person");
    expect(resolveActiveLevel2(content, "/content/tags").label).toBe("Person");
    expect(resolveActiveLevel2(content, "/content/persons").label).toBe("Person");
    expect(resolveActiveLevel2(content, "/content/publishing").label).toBe(
      "Publishing Workflow",
    );
    expect(resolveActiveLevel2(content, "/content/publishing").label).toBe(
      "Publishing Workflow",
    );
    expect(resolveActiveLevel2(content, "/content").label).toBe("Movies");
  });
});
