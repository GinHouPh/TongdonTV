import crypto from "node:crypto";

export interface PresignPutOptions {
  endpoint: string;
  bucket: string;
  key: string;
  accessKeyId: string;
  secretAccessKey: string;
  region?: string | undefined;
  expiresSeconds?: number | undefined;
  now?: Date | undefined;
}

function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}

function hmacSha256(key: crypto.BinaryLike, value: string): Buffer {
  return crypto.createHmac("sha256", key).update(value, "utf8").digest();
}

function formatAmzDate(now: Date): { amzDate: string; dateStamp: string } {
  const iso = now.toISOString().replace(/[-:]/g, "");
  const amzDate = `${iso.slice(0, 15)}Z`;
  const dateStamp = iso.slice(0, 8);
  return { amzDate, dateStamp };
}

function encodeS3PathSegment(segment: string): string {
  return encodeURIComponent(segment).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

export interface PresignS3Options extends PresignPutOptions {
  method?: "GET" | "PUT" | "DELETE" | undefined;
  extraQuery?: Record<string, string> | undefined;
}

/**
 * Generates an AWS Signature Version 4 presigned URL compatible with S3, MinIO, and RustFS.
 */
export function generatePresignedS3Url(options: PresignS3Options): string {
  const endpointUrl = new URL(options.endpoint);
  const region = options.region ?? "us-east-1";
  const expires = Math.min(Math.max(Math.trunc(options.expiresSeconds ?? 900), 60), 604800);
  const { amzDate, dateStamp } = formatAmzDate(options.now ?? new Date());
  const method = options.method ?? "GET";

  const cleanKey = options.key.replace(/^\/+/, "");
  const basePath = endpointUrl.pathname.replace(/\/+$/, "");
  const encodedBucket = encodeS3PathSegment(options.bucket);
  const encodedKey = cleanKey.split("/").map(encodeS3PathSegment).join("/");
  const canonicalUri = `${basePath}/${encodedBucket}/${encodedKey}`;

  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
  const queryEntries: Array<[string, string]> = [
    ...Object.entries(options.extraQuery ?? {}),
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", `${options.accessKeyId}/${credentialScope}`],
    ["X-Amz-Date", amzDate],
    ["X-Amz-Expires", String(expires)],
    ["X-Amz-SignedHeaders", "host"],
  ];
  const sortedEntries = queryEntries.sort((a, b) => {
    const byKey = a[0].localeCompare(b[0]);
    return byKey !== 0 ? byKey : a[1].localeCompare(b[1]);
  });
  const canonicalQuery = sortedEntries
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");

  const canonicalHeaders = `host:${endpointUrl.host}\n`;
  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    "host",
    "UNSIGNED-PAYLOAD",
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmacSha256(`AWS4${options.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, "s3");
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = crypto
    .createHmac("sha256", kSigning)
    .update(stringToSign, "utf8")
    .digest("hex");

  return `${endpointUrl.origin}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

/**
 * Generates an AWS Signature Version 4 presigned HTTP PUT URL compatible with S3, MinIO, and RustFS.
 */
export function generatePresignedPutUrl(options: PresignPutOptions): string {
  return generatePresignedS3Url({ ...options, method: "PUT" });
}
