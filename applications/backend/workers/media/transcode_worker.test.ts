import { mkdtempSync, rmSync, existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  DeterministicTestPackagerAdapter,
  InMemoryTranscodeRepository,
  processTranscodeJob,
} from "./transcode_worker.js";

describe("FFmpeg media transcode worker", () => {
  it("processes a video_source job once, emits HLS and DASH manifests, and deduplicates retries", async () => {
    const outDir = mkdtempSync(path.join(os.tmpdir(), "tongdon-hls-"));
    try {
      const repo = new InMemoryTranscodeRepository([
        {
          id: "asset-1",
          titleId: "title-1",
          kind: "video_source",
          storageKey: "uploads/title-1/source.mp4",
          processingStatus: "uploaded",
          durationSeconds: null,
        },
      ]);
      const packager = new DeterministicTestPackagerAdapter(outDir);

      const first = await processTranscodeJob(
        {
          assetId: "asset-1",
          titleId: "title-1",
          sourceKey: "uploads/title-1/source.mp4",
          idempotencyKey: "job-asset-1-v1",
        },
        { repository: repo, packager },
      );

      expect(first.status).toBe("completed");
      expect(first.deduplicated).toBe(false);
      expect(existsSync(path.join(outDir, "asset-1", "master.m3u8"))).toBe(true);
      expect(existsSync(path.join(outDir, "asset-1", "manifest.mpd"))).toBe(true);
      expect(repo.getAsset("asset-1")?.processingStatus).toBe("ready");

      const retry = await processTranscodeJob(
        {
          assetId: "asset-1",
          titleId: "title-1",
          sourceKey: "uploads/title-1/source.mp4",
          idempotencyKey: "job-asset-1-v1",
        },
        { repository: repo, packager },
      );

      expect(retry.status).toBe("completed");
      expect(retry.deduplicated).toBe(true);
      expect(packager.invocations).toBe(1);
    } finally {
      rmSync(outDir, { recursive: true, force: true });
    }
  });
});
