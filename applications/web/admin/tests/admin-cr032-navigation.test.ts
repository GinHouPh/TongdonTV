import { describe, expect, it } from "vitest";
import {
  ADMIN_NAVIGATION_TREE,
  parseNavQuery,
  resolveActiveLevel2,
  resolveActiveLevel3,
  resolveDockModuleByRoute,
} from "@/lib/admin-navigation";

describe("CR-032 / CR-066 Content Studio navigation", () => {
  const content = ADMIN_NAVIGATION_TREE.find((m) => m.id === "content")!;

  it("exposes Media Manager and Import as the consolidated level-2 entries", () => {
    const level2 = content.level2.map((item) => ({ label: item.label, href: item.href }));
    expect(level2).toEqual([
      { label: "Media Manager", href: "/content/media-manager" },
      { label: "Import", href: "/content/import-wizard" },
    ]);
  });

  it("exposes all 7 Media Manager tabs as level-3 entries", () => {
    const mm = content.level2.find((i) => i.id === "cnt-media-manager")!;
    expect(mm.level3.map((i) => i.href)).toEqual([
      "/content/media-manager?tab=movies",
      "/content/media-manager?tab=tv",
      "/content/media-manager?tab=sets",
      "/content/media-manager?tab=live",
      "/content/media-manager?tab=videos",
      "/content/media-manager?tab=persons",
      "/content/media-manager?tab=publishing",
    ]);
  });

  it("exposes Data Preparation and per-library wizards under Import", () => {
    const imp = content.level2.find((i) => i.id === "cnt-import")!;
    expect(imp.level3[0]).toEqual({
      id: "cnt-imp-prep",
      label: "Data Preparation",
      href: "/content/import-prep",
    });
    for (const lib of ["movies", "tv", "live", "videos", "shorts"]) {
      expect(
        imp.level3.some((i) => i.href === `/content/import-wizard?library=${lib}`),
      ).toBe(true);
    }
  });

  it("resolves dock module, level-2, and level-3 for Media Manager and Import routes", () => {
    expect(resolveDockModuleByRoute("/content/media-manager").id).toBe("content");
    expect(resolveDockModuleByRoute("/content/import-prep").id).toBe("content");
    expect(resolveDockModuleByRoute("/content/import-wizard").id).toBe("content");

    const mm = resolveActiveLevel2(content, "/content/media-manager");
    expect(mm.id).toBe("cnt-media-manager");
    expect(
      resolveActiveLevel3(mm.level3, "/content/media-manager", "?tab=live")?.id,
    ).toBe("cnt-mm-live");
    expect(
      resolveActiveLevel3(mm.level3, "/content/media-manager", "?tab=persons")?.id,
    ).toBe("cnt-mm-persons");

    const imp = resolveActiveLevel2(content, "/content/import-prep");
    expect(imp.id).toBe("cnt-import");
    expect(resolveActiveLevel3(imp.level3, "/content/import-prep", "")?.id).toBe(
      "cnt-imp-prep",
    );
    expect(
      resolveActiveLevel3(imp.level3, "/content/import-wizard", "?library=tv")?.id,
    ).toBe("cnt-imp-tv");
  });

  it("parses query strings cleanly", () => {
    expect(parseNavQuery("?library=tv&from=movies")).toEqual({
      from: "movies",
      library: "tv",
      module: null,
      section: null,
    });
  });
});
