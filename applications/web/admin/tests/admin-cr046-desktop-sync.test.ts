import { describe, expect, it } from "vitest";
import { DEFAULT_STARTER_PAGES } from "@/lib/experience-helpers";

describe("CR-046: starter pages sync to Desktop", () => {
  it("targets every starter page at a platform Desktop bootstrap accepts (all/desktop)", () => {
    expect(DEFAULT_STARTER_PAGES.length).toBeGreaterThan(0);
    for (const page of DEFAULT_STARTER_PAGES) {
      expect(
        ["all", "desktop"].includes(page.platform),
        `${page.pageSlug} starter must target all/desktop so platform=desktop bootstrap returns it`,
      ).toBe(true);
    }
  });

  it("publishes the core desktop destinations from App Experience", () => {
    const slugs = DEFAULT_STARTER_PAGES.map((page) => page.pageSlug);
    expect(slugs).toEqual(
      expect.arrayContaining(["home", "movies", "tv-shows", "videos", "live-tv"]),
    );
    for (const page of DEFAULT_STARTER_PAGES) {
      expect(page.publish).toBe(true);
    }
  });
});
