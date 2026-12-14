import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/browse", "/search", "/plans", "/title/"],
        disallow: ["/account", "/profiles", "/watch/", "/auth/", "/api/"],
      },
    ],
  };
}
