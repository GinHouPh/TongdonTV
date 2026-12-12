import { describe, expect, it } from "vitest";
import {
  canTransitionEditorialStatus,
  evaluatePublishBlockers,
  filterHomeExperienceForConsumer,
  generatePresignedPutUrl,
} from "./index.js";

describe("content editorial state machine and publish blockers (WF-001, DR-002)", () => {
  it("denies skipping from draft directly to published", () => {
    expect(canTransitionEditorialStatus("draft", "published")).toBe(false);
    expect(canTransitionEditorialStatus("draft", "review")).toBe(true);
    expect(canTransitionEditorialStatus("review", "approved")).toBe(true);
    expect(canTransitionEditorialStatus("review", "published")).toBe(true);
    expect(canTransitionEditorialStatus("published", "archived")).toBe(true);
  });

  it("blocks publication when ready video source, primary artwork, or territory right is missing", () => {
    const blockers = evaluatePublishBlockers({
      assets: [{ id: "a1", kind: "video_source", processingStatus: "uploaded" }],
      territoryRights: [],
      now: new Date("2026-12-12T18:00:00Z"),
    });

    expect(blockers).toContain("MISSING_READY_VIDEO_SOURCE");
    expect(blockers).toContain("MISSING_PRIMARY_ARTWORK");
    expect(blockers).toContain("MISSING_TERRITORY_RIGHT");
  });

  it("passes publish blocker evaluation when video_source is ready, artwork exists, and an active territory right is present", () => {
    const blockers = evaluatePublishBlockers({
      assets: [
        { id: "a1", kind: "video_source", processingStatus: "ready" },
        { id: "a2", kind: "poster", processingStatus: "uploaded" },
      ],
      territoryRights: [
        {
          countryCode: "US",
          accessType: "svod",
          validFrom: new Date("2026-12-01T00:00:00Z"),
          validUntil: null,
          isAllowed: true,
        },
      ],
      now: new Date("2026-12-12T18:00:00Z"),
    });

    expect(blockers).toEqual([]);
  });

  it("enforces DR-002: hides unpublished and geo-blocked titles even when placed in homepage rails", () => {
    const home = filterHomeExperienceForConsumer({
      hero: { titleId: "t-draft", title: "Hidden Hero" },
      rails: [
        {
          id: "11111111-1111-4111-8111-111111111111",
          title: "Featured",
          titleIds: ["t-draft", "t-geo-blocked", "t-live"],
        },
      ],
      titlesById: new Map([
        [
          "t-draft",
          {
            id: "t-draft",
            slug: "hidden-hero",
            type: "movie",
            title: "Hidden Hero",
            synopsis: null,
            maturityRating: "pg13",
            editorialStatus: "draft",
            publishAt: null,
            allowedCountries: new Set(["US"]),
          },
        ],
        [
          "t-geo-blocked",
          {
            id: "t-geo-blocked",
            slug: "jp-only",
            type: "movie",
            title: "JP Only",
            synopsis: null,
            maturityRating: "pg13",
            editorialStatus: "published",
            publishAt: null,
            allowedCountries: new Set(["JP"]),
          },
        ],
        [
          "t-live",
          {
            id: "t-live",
            slug: "live-film",
            type: "movie",
            title: "Live Film",
            synopsis: "Ready to stream",
            maturityRating: "pg13",
            editorialStatus: "published",
            publishAt: new Date("2026-12-01T00:00:00Z"),
            allowedCountries: new Set(["US"]),
          },
        ],
      ]),
      countryCode: "US",
      maxMaturityRating: "adult",
      now: new Date("2026-12-12T18:00:00Z"),
    });

    expect(home.hero).toBeNull();
    expect(home.rails[0]?.items.map((item) => item.id)).toEqual(["t-live"]);
  });

  it("generates AWS SigV4 presigned PUT URLs without exposing secret keys", () => {
    const url = generatePresignedPutUrl({
      endpoint: "http://localhost:9000",
      bucket: "tongdontv-raw",
      key: "titles/t1/source.mp4",
      accessKeyId: "minioadmin",
      secretAccessKey: "super-secret-minio-key",
      region: "us-east-1",
      expiresSeconds: 900,
    });

    expect(url).toContain("X-Amz-Signature=");
    expect(url).toContain("/tongdontv-raw/titles/t1/source.mp4");
    expect(url).not.toContain("super-secret-minio-key");
  });
});
