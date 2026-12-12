import { describe, expect, it } from "vitest";
import {
  CloudStubStreamingAdapter,
  MediaMtxStreamingAdapter,
  verifyStreamingTokenSignature,
} from "./index.js";

describe("StreamingProviderAdapter implementations (SPK-003, DR-005)", () => {
  it("mints identical short-lived grant contracts for MediaMTX and CloudStub and rejects expired or tampered grants", async () => {
    const signingSecret = "streaming_signing_secret_xyz";
    const adapters = [
      new MediaMtxStreamingAdapter({
        baseUrl: "http://localhost:8888",
        signingSecret,
      }),
      new CloudStubStreamingAdapter({
        baseUrl: "https://cdn.sandbox.tongdontv.local",
        signingSecret,
      }),
    ];

    const now = new Date("2026-12-12T18:00:00Z");

    for (const adapter of adapters) {
      const grant = await adapter.issuePlaybackGrant({
        assetKey: "packaged/title-1/asset-1/master.m3u8",
        sessionId: "11111111-1111-4111-8111-111111111111",
        protocol: "hls",
        ttlSeconds: 300,
        now,
      });

      expect(grant.protocol).toBe("hls");
      expect(grant.expiresAt.getTime()).toBe(now.getTime() + 300_000);
      expect(grant.streamUrl).not.toContain(signingSecret);

      const urlObj = new URL(grant.streamUrl);
      const token = urlObj.searchParams.get("token");
      const exp = urlObj.searchParams.get("exp");
      expect(token).toBeTruthy();

      expect(
        verifyStreamingTokenSignature({
          assetPath: urlObj.pathname,
          expiresUnix: Number(exp),
          token: token!,
          secret: signingSecret,
          nowSec: Math.floor(now.getTime() / 1000) + 60,
        }),
      ).toBe(true);

      // Expired after 301s
      expect(
        verifyStreamingTokenSignature({
          assetPath: urlObj.pathname,
          expiresUnix: Number(exp),
          token: token!,
          secret: signingSecret,
          nowSec: Math.floor(now.getTime() / 1000) + 301,
        }),
      ).toBe(false);

      // Tampered path
      expect(
        verifyStreamingTokenSignature({
          assetPath: "/tampered/master.m3u8",
          expiresUnix: Number(exp),
          token: token!,
          secret: signingSecret,
          nowSec: Math.floor(now.getTime() / 1000) + 60,
        }),
      ).toBe(false);
    }
  });
});
