import { generatePresignedS3Url } from "./s3_presigner.js";

export interface StorageConfig {
  endpoint: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
  fetchImpl?: StorageFetch | undefined;
}

export type StorageFetch = (
  input: string,
  init?: { method?: string; signal?: AbortSignal } | undefined,
) => Promise<{
  ok: boolean;
  status: number;
  text(): Promise<string>;
}>;

export interface StorageConfigOverrides {
  endpoint?: string | undefined;
  bucket?: string | undefined;
  accessKeyId?: string | undefined;
  secretAccessKey?: string | undefined;
  region?: string | undefined;
  fetchImpl?: StorageFetch | undefined;
}

/**
 * Resolves object-storage settings from explicit options, then S3_* (the
 * canonical env schema), then legacy MINIO_* names, then local defaults.
 */
export function resolveStorageConfig(overrides: StorageConfigOverrides = {}): StorageConfig {
  return {
    endpoint:
      overrides.endpoint ?? process.env.S3_ENDPOINT ?? process.env.MINIO_ENDPOINT ?? "http://localhost:9000",
    bucket:
      overrides.bucket ??
      process.env.S3_BUCKET ??
      process.env.MINIO_BUCKET_MEDIA ??
      "tongdontv-media",
    accessKeyId:
      overrides.accessKeyId ?? process.env.S3_ACCESS_KEY ?? process.env.MINIO_ACCESS_KEY ?? "minioadmin",
    secretAccessKey:
      overrides.secretAccessKey ??
      process.env.S3_SECRET_KEY ??
      process.env.MINIO_SECRET_KEY ??
      "minioadmin_dev_only",
    region: overrides.region ?? process.env.S3_REGION ?? "us-east-1",
    fetchImpl: overrides.fetchImpl,
  };
}

export interface MediaStorageDeleteRequest {
  keys: readonly string[];
  prefixes?: readonly string[] | undefined;
}

export interface MediaStorageDeleteResult {
  deletedKeys: string[];
  failed: Array<{ key: string; error: string }>;
}

export interface MediaStorageClient {
  deleteObjects(request: MediaStorageDeleteRequest): Promise<MediaStorageDeleteResult>;
}

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function extractXmlTagValues(xml: string, tag: string): string[] {
  const values: string[] = [];
  const re = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "g");
  let match: RegExpExecArray | null;
  while ((match = re.exec(xml)) !== null) {
    const raw = match[1];
    if (raw !== undefined) values.push(decodeXmlEntities(raw));
  }
  return values;
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Unknown storage error";
}

/**
 * Deletes objects from an S3-compatible bucket (S3 / MinIO / RustFS) using
 * SigV4 presigned URLs. Prefixes are listed first so stale uploads and
 * packaged outputs that are no longer referenced by media_assets rows are
 * cleaned up as well.
 */
export class S3MediaStorageClient implements MediaStorageClient {
  private readonly endpoint: string;
  private readonly bucket: string;
  private readonly accessKeyId: string;
  private readonly secretAccessKey: string;
  private readonly region: string;
  private readonly fetchImpl: StorageFetch;

  constructor(config: StorageConfig) {
    this.endpoint = config.endpoint;
    this.bucket = config.bucket;
    this.accessKeyId = config.accessKeyId;
    this.secretAccessKey = config.secretAccessKey;
    this.region = config.region;
    this.fetchImpl =
      config.fetchImpl ??
      ((input, init) => globalThis.fetch(input, init as RequestInit));
  }

  private presign(method: "GET" | "DELETE", key: string, extraQuery?: Record<string, string>): string {
    return generatePresignedS3Url({
      endpoint: this.endpoint,
      bucket: this.bucket,
      key,
      accessKeyId: this.accessKeyId,
      secretAccessKey: this.secretAccessKey,
      region: this.region,
      method,
      ...(extraQuery ? { extraQuery } : {}),
    });
  }

  private async listPrefix(prefix: string): Promise<string[]> {
    const keys: string[] = [];
    let continuationToken: string | undefined;
    for (let page = 0; page < 1000; page += 1) {
      const query: Record<string, string> = { "list-type": "2", prefix };
      if (continuationToken) query["continuation-token"] = continuationToken;
      const res = await this.fetchImpl(this.presign("GET", "", query), {
        method: "GET",
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) {
        throw new Error(`ListObjectsV2 failed with HTTP ${res.status}`);
      }
      const xml = await res.text();
      for (const key of extractXmlTagValues(xml, "Key")) {
        if (key.length > 0) keys.push(key);
      }
      const next = extractXmlTagValues(xml, "NextContinuationToken")[0];
      if (!next) break;
      continuationToken = next;
    }
    return keys;
  }

  async deleteObjects(request: MediaStorageDeleteRequest): Promise<MediaStorageDeleteResult> {
    const targetKeys = new Set<string>();
    const failed: Array<{ key: string; error: string }> = [];

    for (const key of request.keys) {
      const clean = key.replace(/^\/+/, "").trim();
      if (clean.length > 0) targetKeys.add(clean);
    }
    for (const prefix of request.prefixes ?? []) {
      if (!prefix) continue;
      try {
        for (const key of await this.listPrefix(prefix)) targetKeys.add(key);
      } catch (err) {
        failed.push({ key: prefix, error: errorMessage(err) });
      }
    }

    const deletedKeys: string[] = [];
    await Promise.all(
      [...targetKeys].map(async (key) => {
        try {
          const res = await this.fetchImpl(this.presign("DELETE", key), {
            method: "DELETE",
            signal: AbortSignal.timeout(15_000),
          });
          // 404 means the object is already gone, which satisfies deletion.
          if (res.ok || res.status === 404) {
            deletedKeys.push(key);
          } else {
            failed.push({ key, error: `HTTP ${res.status}` });
          }
        } catch (err) {
          failed.push({ key, error: errorMessage(err) });
        }
      }),
    );

    return { deletedKeys, failed };
  }
}
