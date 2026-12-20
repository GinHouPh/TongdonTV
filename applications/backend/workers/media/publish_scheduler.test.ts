import { describe, expect, it } from "vitest";
import {
  InMemoryPublishScheduleRepository,
  runPublishSweep,
  type PublishScheduleTitleRecord,
  type PublishSchedulerAssetRecord,
  type PublishSchedulerTerritoryRightRecord,
} from "./publish_scheduler.js";

const NOW = new Date("2026-12-20T12:00:00.000Z");
const PAST = new Date("2026-12-20T11:00:00.000Z");
const FUTURE = new Date("2026-12-21T12:00:00.000Z");

function readyAssets(titleId: string): PublishSchedulerAssetRecord[] {
  return [
    { id: `${titleId}-video`, titleId, kind: "video_source", processingStatus: "ready" },
    { id: `${titleId}-poster`, titleId, kind: "poster", processingStatus: "ready" },
  ];
}

function activeRight(titleId: string): PublishSchedulerTerritoryRightRecord {
  return {
    id: `${titleId}-right-us`,
    titleId,
    countryCode: "US",
    accessType: "subscription",
    validFrom: PAST,
    validUntil: FUTURE,
    isAllowed: true,
  };
}

function scheduledTitle(overrides: Partial<PublishScheduleTitleRecord> = {}): PublishScheduleTitleRecord {
  return {
    id: "title-scheduled",
    slug: "scheduled-title",
    editorialStatus: "scheduled",
    publishAt: PAST,
    version: 3,
    ...overrides,
  };
}

describe("WF-001 publish scheduler", () => {
  it("promotes a due scheduled title to published when blockers pass, with one system audit event", async () => {
    const repo = new InMemoryPublishScheduleRepository({
      titles: [scheduledTitle()],
      assets: readyAssets("title-scheduled"),
      territoryRights: [activeRight("title-scheduled")],
    });

    const result = await runPublishSweep({ repository: repo, now: NOW });

    expect(result).toMatchObject({ promoted: 1, unpublished: 0, blocked: 0, raced: 0 });
    expect(repo.getTitle("title-scheduled")).toMatchObject({
      editorialStatus: "published",
      version: 4,
    });
    expect(repo.auditEvents).toHaveLength(1);
    expect(repo.auditEvents[0]).toMatchObject({
      actorRole: "system",
      action: "cms.title.transition",
      targetType: "title",
      targetId: "title-scheduled",
      outcome: "success",
    });
    expect(repo.auditEvents[0]!.metadataRedacted).toMatchObject({
      fromStatus: "scheduled",
      toStatus: "published",
      reason: "scheduled_publish",
    });
  });

  it("leaves a not-yet-due scheduled title untouched", async () => {
    const repo = new InMemoryPublishScheduleRepository({
      titles: [scheduledTitle({ publishAt: FUTURE })],
      assets: readyAssets("title-scheduled"),
      territoryRights: [activeRight("title-scheduled")],
    });

    const result = await runPublishSweep({ repository: repo, now: NOW });

    expect(result).toMatchObject({ promoted: 0, unpublished: 0, blocked: 0 });
    expect(repo.getTitle("title-scheduled")?.editorialStatus).toBe("scheduled");
    expect(repo.auditEvents).toHaveLength(0);
  });

  it("keeps a due title scheduled and audit-logs publish_blocked when a blocker reappears", async () => {
    const repo = new InMemoryPublishScheduleRepository({
      titles: [scheduledTitle()],
      assets: [
        { id: "title-scheduled-video", titleId: "title-scheduled", kind: "video_source", processingStatus: "failed" },
        { id: "title-scheduled-poster", titleId: "title-scheduled", kind: "poster", processingStatus: "ready" },
      ],
      territoryRights: [activeRight("title-scheduled")],
    });

    const result = await runPublishSweep({ repository: repo, now: NOW });

    expect(result).toMatchObject({ promoted: 0, blocked: 1 });
    expect(repo.getTitle("title-scheduled")?.editorialStatus).toBe("scheduled");
    expect(repo.auditEvents).toHaveLength(1);
    expect(repo.auditEvents[0]).toMatchObject({ outcome: "denied", actorRole: "system" });
    expect(repo.auditEvents[0]!.metadataRedacted).toMatchObject({
      fromStatus: "scheduled",
      toStatus: "published",
      reason: "publish_blocked",
      blockers: ["MISSING_READY_VIDEO_SOURCE"],
    });
  });

  it("blocks promotion when no active territory right remains at fire time", async () => {
    const repo = new InMemoryPublishScheduleRepository({
      titles: [scheduledTitle()],
      assets: readyAssets("title-scheduled"),
      territoryRights: [
        { ...activeRight("title-scheduled"), validFrom: PAST, validUntil: PAST },
      ],
    });

    const result = await runPublishSweep({ repository: repo, now: NOW });

    expect(result).toMatchObject({ promoted: 0, blocked: 1 });
    expect(repo.auditEvents[0]!.metadataRedacted).toMatchObject({
      reason: "publish_blocked",
      blockers: ["MISSING_TERRITORY_RIGHT"],
    });
  });

  it("unpublishes a published title whose territory rights have all expired", async () => {
    const repo = new InMemoryPublishScheduleRepository({
      titles: [
        scheduledTitle({ id: "title-live", slug: "live-title", editorialStatus: "published", version: 5 }),
      ],
      assets: readyAssets("title-live"),
      territoryRights: [
        { ...activeRight("title-live"), validFrom: PAST, validUntil: PAST },
        { ...activeRight("title-live"), id: "title-live-right-gb", countryCode: "GB", validUntil: PAST },
      ],
    });

    const result = await runPublishSweep({ repository: repo, now: NOW });

    expect(result).toMatchObject({ promoted: 0, unpublished: 1 });
    expect(repo.getTitle("title-live")).toMatchObject({ editorialStatus: "draft", version: 6 });
    expect(repo.auditEvents).toHaveLength(1);
    expect(repo.auditEvents[0]!.metadataRedacted).toMatchObject({
      fromStatus: "published",
      toStatus: "draft",
      reason: "rights_expired",
    });
  });

  it("keeps a published title live while at least one territory right is active", async () => {
    const repo = new InMemoryPublishScheduleRepository({
      titles: [
        scheduledTitle({ id: "title-live", slug: "live-title", editorialStatus: "published" }),
      ],
      assets: readyAssets("title-live"),
      territoryRights: [
        { ...activeRight("title-live"), validUntil: PAST },
        { ...activeRight("title-live"), id: "title-live-right-gb", countryCode: "GB", validUntil: FUTURE },
      ],
    });

    const result = await runPublishSweep({ repository: repo, now: NOW });

    expect(result).toMatchObject({ unpublished: 0 });
    expect(repo.getTitle("title-live")?.editorialStatus).toBe("published");
    expect(repo.auditEvents).toHaveLength(0);
  });

  it("treats disallowed-only rights as expired for unpublish", async () => {
    const repo = new InMemoryPublishScheduleRepository({
      titles: [
        scheduledTitle({ id: "title-live", slug: "live-title", editorialStatus: "published" }),
      ],
      assets: readyAssets("title-live"),
      territoryRights: [{ ...activeRight("title-live"), isAllowed: false, validUntil: FUTURE }],
    });

    const result = await runPublishSweep({ repository: repo, now: NOW });

    expect(result).toMatchObject({ unpublished: 1 });
    expect(repo.getTitle("title-live")?.editorialStatus).toBe("draft");
  });

  it("is idempotent: a second sweep changes nothing and adds no duplicate transitions", async () => {
    const repo = new InMemoryPublishScheduleRepository({
      titles: [
        scheduledTitle(),
        scheduledTitle({ id: "title-live", slug: "live-title", editorialStatus: "published" }),
      ],
      assets: [...readyAssets("title-scheduled"), ...readyAssets("title-live")],
      territoryRights: [
        activeRight("title-scheduled"),
        { ...activeRight("title-live"), validUntil: PAST },
      ],
    });

    const first = await runPublishSweep({ repository: repo, now: NOW });
    const auditCountAfterFirst = repo.auditEvents.length;
    const second = await runPublishSweep({ repository: repo, now: NOW });

    expect(first).toMatchObject({ promoted: 1, unpublished: 1 });
    expect(second).toMatchObject({ promoted: 0, unpublished: 0, blocked: 0, raced: 0 });
    expect(repo.auditEvents).toHaveLength(auditCountAfterFirst);
  });

  it("treats a manual transition racing the sweep as a safe no-op", async () => {
    const repo = new InMemoryPublishScheduleRepository({
      titles: [scheduledTitle()],
      assets: readyAssets("title-scheduled"),
      territoryRights: [activeRight("title-scheduled")],
    });
    // Simulate an editor manually moving the title out of `scheduled`
    // after the sweep lists it but before its conditional update lands.
    const originalGetAssets = repo.getTitleAssets.bind(repo);
    repo.getTitleAssets = async (titleId: string) => {
      const assets = await originalGetAssets(titleId);
      repo.forceStatus(titleId, "draft");
      return assets;
    };

    const result = await runPublishSweep({ repository: repo, now: NOW });

    expect(result).toMatchObject({ promoted: 0, raced: 1 });
    const title = repo.getTitle("title-scheduled");
    expect(title?.editorialStatus).toBe("draft");
    expect(title?.version).toBe(3);
    expect(repo.auditEvents).toHaveLength(0);
  });

  it("never writes secrets or PII into audit metadata (DR-005)", async () => {
    const repo = new InMemoryPublishScheduleRepository({
      titles: [scheduledTitle()],
      assets: readyAssets("title-scheduled"),
      territoryRights: [activeRight("title-scheduled")],
    });

    await runPublishSweep({ repository: repo, now: NOW });

    const serialized = JSON.stringify(repo.auditEvents);
    expect(serialized).not.toMatch(/password|secret|token|streamUrl|authorization/i);
    for (const event of repo.auditEvents) {
      expect(event.correlationId).toMatch(/^[0-9a-f-]{36}$/i);
      expect(event.metadataRedacted).not.toHaveProperty("actorUserId");
    }
  });
});
