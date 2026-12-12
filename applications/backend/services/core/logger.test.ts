import { Writable } from "node:stream";
import { describe, expect, it } from "vitest";
import { createRedactedLogger, redactSensitiveString } from "./logger.js";

describe("DR-005 Pino logger redaction", () => {
  it("strips authorization, cookie, password, token, secret, and signed streamUrl fields", () => {
    const lines: string[] = [];
    const destination = new Writable({
      write(chunk, _encoding, callback) {
        lines.push(chunk.toString("utf8"));
        callback();
      },
    });

    const logger = createRedactedLogger({ level: "info", destination });

    logger.info(
      {
        correlationId: "req-123",
        req: {
          headers: {
            authorization: "Bearer super-secret-jwt",
            cookie: "session=secret-cookie",
            "x-api-key": "top-secret-api-key",
          },
        },
        password: "plain-password-123",
        token: "refresh-token-xyz",
        accessToken: "access-token-abc",
        refreshToken: "refresh-token-def",
        secret: "webhook-secret-999",
        streamUrl: "https://cdn.example.com/hls/master.m3u8?token=signed-playback-secret",
        nested: {
          signedUrl: "https://origin.example.com/dash/init.mpd?sig=abc123",
          databaseUrl: "postgresql://tongdontv:tongdontv_dev@localhost:5432/tongdontv",
        },
      },
      "Incoming playback request",
    );

    expect(lines).toHaveLength(1);
    const output = lines[0] ?? "";

    expect(output).toContain("req-123");
    expect(output).not.toContain("super-secret-jwt");
    expect(output).not.toContain("secret-cookie");
    expect(output).not.toContain("top-secret-api-key");
    expect(output).not.toContain("plain-password-123");
    expect(output).not.toContain("refresh-token-xyz");
    expect(output).not.toContain("access-token-abc");
    expect(output).not.toContain("refresh-token-def");
    expect(output).not.toContain("webhook-secret-999");
    expect(output).not.toContain("signed-playback-secret");
    expect(output).not.toContain("sig=abc123");
    expect(output).not.toContain("tongdontv_dev");
  });

  it("scrubs database and redis credentials from arbitrary messages and Error instances", () => {
    const lines: string[] = [];
    const destination = new Writable({
      write(chunk, _encoding, callback) {
        lines.push(chunk.toString("utf8"));
        callback();
      },
    });

    const logger = createRedactedLogger({ level: "error", destination });
    const cause = new Error("Upstream failed for redis://:cause_secret@cache:6379");
    const err = Object.assign(
      new Error(
        "Connection failed for postgresql://tongdontv:tongdontv_dev@db.internal:5432/tongdontv and redis://:redis_secret@cache:6379",
        { cause },
      ),
      { detail: "Bearer detail_bearer_secret" },
    );

    logger.error(
      { err },
      "Failed connecting to https://cdn.example.com/live.m3u8?token=secret_token&signature=sig_123",
    );

    const output = lines.join("\n");
    expect(output).not.toContain("tongdontv_dev");
    expect(output).not.toContain("redis_secret");
    expect(output).not.toContain("cause_secret");
    expect(output).not.toContain("detail_bearer_secret");
    expect(output).not.toContain("secret_token");
    expect(output).not.toContain("sig_123");
    expect(redactSensitiveString("Bearer abc.def.ghi")).not.toContain("abc.def.ghi");
  });
});
