import crypto from "node:crypto";

export interface PlaybackGrantRequest {
  assetKey: string;
  sessionId: string;
  protocol: "hls" | "dash";
  ttlSeconds: number;
  now?: Date | undefined;
}

export interface PlaybackGrant {
  streamUrl: string;
  expiresAt: Date;
  protocol: "hls" | "dash";
}

export interface StreamingProviderAdapter {
  readonly adapterKey: string;
  issuePlaybackGrant(input: PlaybackGrantRequest): Promise<PlaybackGrant>;
}

/**
 * Generates an HMAC-SHA256 streaming token bound to manifest path and expiration timestamp.
 */
export function computeStreamingTokenSignature(input: {
  assetPath: string;
  expiresUnix: number;
  secret: string;
}): string {
  return crypto
    .createHmac("sha256", input.secret)
    .update(`${input.assetPath}:${input.expiresUnix}`, "utf8")
    .digest("hex");
}

/**
 * Verifies a streaming URL token and enforces expiry + constant-time signature validation.
 */
export function verifyStreamingTokenSignature(input: {
  assetPath: string;
  expiresUnix: number;
  token: string;
  secret: string;
  nowSec?: number | undefined;
}): boolean {
  if (!Number.isFinite(input.expiresUnix) || !/^[a-fA-F0-9]+$/.test(input.token)) {
    return false;
  }
  const nowSec = input.nowSec ?? Math.floor(Date.now() / 1000);
  if (input.expiresUnix < nowSec) {
    return false;
  }
  const expected = computeStreamingTokenSignature({
    assetPath: input.assetPath,
    expiresUnix: input.expiresUnix,
    secret: input.secret,
  });
  const a = Buffer.from(input.token, "hex");
  const b = Buffer.from(expected, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function normalizeAssetPath(assetKey: string, protocol: "hls" | "dash"): string {
  const clean = assetKey.replace(/^\/+/, "");
  if (protocol === "dash") {
    return `/${clean.replace(/master\.m3u8$/i, "manifest.mpd")}`;
  }
  return `/${clean.replace(/manifest\.mpd$/i, "master.m3u8")}`;
}

export interface StreamingAdapterConfig {
  baseUrl: string;
  signingSecret: string;
}

/**
 * MediaMTX / Nginx VOD packager adapter emitting short-lived HMAC signed HLS/DASH URLs.
 */
export class MediaMtxStreamingAdapter implements StreamingProviderAdapter {
  readonly adapterKey = "mediamtx";
  private readonly baseUrl: string;
  private readonly signingSecret: string;

  constructor(config: StreamingAdapterConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, "");
    this.signingSecret = config.signingSecret;
  }

  async issuePlaybackGrant(input: PlaybackGrantRequest): Promise<PlaybackGrant> {
    const now = input.now ?? new Date();
    const ttlSeconds = Math.min(Math.max(Math.trunc(input.ttlSeconds), 30), 300);
    const expiresAt = new Date(now.getTime() + ttlSeconds * 1000);
    const exp = Math.floor(expiresAt.getTime() / 1000);
    const assetPath = normalizeAssetPath(input.assetKey, input.protocol);
    const token = computeStreamingTokenSignature({
      assetPath,
      expiresUnix: exp,
      secret: this.signingSecret,
    });

    const params = new URLSearchParams({
      session: input.sessionId,
      exp: String(exp),
      token,
    });
    return {
      streamUrl: `${this.baseUrl}${assetPath}?${params.toString()}`,
      expiresAt,
      protocol: input.protocol,
    };
  }
}

/**
 * Sandbox cloud CDN streaming adapter implementing the exact same domain contract (SPK-003 / ADR-007).
 */
export class CloudStubStreamingAdapter implements StreamingProviderAdapter {
  readonly adapterKey = "cloud_stub";
  private readonly baseUrl: string;
  private readonly signingSecret: string;

  constructor(config: StreamingAdapterConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, "");
    this.signingSecret = config.signingSecret;
  }

  async issuePlaybackGrant(input: PlaybackGrantRequest): Promise<PlaybackGrant> {
    const now = input.now ?? new Date();
    const ttlSeconds = Math.min(Math.max(Math.trunc(input.ttlSeconds), 30), 300);
    const expiresAt = new Date(now.getTime() + ttlSeconds * 1000);
    const exp = Math.floor(expiresAt.getTime() / 1000);
    const assetPath = normalizeAssetPath(input.assetKey, input.protocol);
    const token = computeStreamingTokenSignature({
      assetPath,
      expiresUnix: exp,
      secret: this.signingSecret,
    });

    const params = new URLSearchParams({
      cdn: "sandbox",
      exp: String(exp),
      token,
    });
    return {
      streamUrl: `${this.baseUrl}${assetPath}?${params.toString()}`,
      expiresAt,
      protocol: input.protocol,
    };
  }
}
