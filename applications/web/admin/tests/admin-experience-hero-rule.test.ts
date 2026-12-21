import { describe, expect, it } from "vitest";
import { pageRequiresLeadingHero } from "@/lib/experience-helpers";

describe("CR-038 follow-up: leading hero rule exemptions", () => {
  it.each(["home", "movies", "tv-shows", "videos", "featured", "custom-landing"])(
    "catalog page %s requires a leading hero",
    (slug) => {
      expect(pageRequiresLeadingHero(slug)).toBe(true);
    },
  );

  it.each([
    "live-tv",
    "live",
    "live-sports",
    "genres",
    "genre",
    "playlist",
    "my-list",
    "playlists",
    "library",
    "libraries",
    "library-movies",
  ])("Live TV / non-library page %s does not require a leading hero", (slug) => {
    expect(pageRequiresLeadingHero(slug)).toBe(false);
  });
});
