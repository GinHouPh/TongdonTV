import { describe, expect, it } from "vitest";
import {
  ADMIN_NAVIGATION_TREE,
  resolveActiveLevel2,
  resolveDockModuleByRoute,
} from "@/lib/admin-navigation";

describe("CR-032 Content Studio navigation (TASK-095)", () => {
  const content = ADMIN_NAVIGATION_TREE.find((m) => m.id === "content")!;

  it("exposes the five per-media libraries + Import as level-2 entries", () => {
    const level2 = content.level2.map((item) => ({ label: item.label, href: item.href }));
    expect(level2).toContainEqual({ label: "Movies", href: "/content" });
    expect(level2).toContainEqual({ label: "TV Shows", href: "/content/tv" });
    expect(level2).toContainEqual({ label: "Live TV", href: "/content/live" });
    expect(level2).toContainEqual({ label: "Videos", href: "/content/videos" });
    expect(level2).toContainEqual({ label: "Shorts", href: "/content/shorts" });
    expect(level2).toContainEqual({ label: "Import", href: "/content/import" });
    // Collections + Assets groups remain.
    expect(level2.map((i) => i.label)).toContain("Categories & Collections");
    expect(level2.map((i) => i.label)).toContain("Media Assets Manager");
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
    expect(resolveActiveLevel2(content, "/content/import").label).toBe("Import");
    expect(resolveActiveLevel2(content, "/content").label).toBe("Movies");
  });
});
