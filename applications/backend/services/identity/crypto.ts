import crypto from "node:crypto";

type Argon2SyncFn = (
  algorithm: "argon2id",
  parameters: {
    message: string;
    nonce: Buffer;
    parallelism: number;
    memory: number;
    passes: number;
    tagLength: number;
  },
) => Buffer;

const ARGON2_PARAMS = {
  memory: 19456,
  passes: 2,
  parallelism: 1,
  tagLength: 32,
} as const;

function getArgon2Sync(): Argon2SyncFn {
  const fn = (crypto as unknown as { argon2Sync?: Argon2SyncFn }).argon2Sync;
  if (typeof fn !== "function") {
    throw new Error("Node.js runtime does not support native crypto.argon2Sync");
  }
  return fn;
}

/** Hashes a password with Argon2id into a PHC-encoded string. */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  const derived = getArgon2Sync()("argon2id", {
    message: password,
    nonce: salt,
    parallelism: ARGON2_PARAMS.parallelism,
    memory: ARGON2_PARAMS.memory,
    passes: ARGON2_PARAMS.passes,
    tagLength: ARGON2_PARAMS.tagLength,
  });
  return `$argon2id$v=19$m=${ARGON2_PARAMS.memory},t=${ARGON2_PARAMS.passes},p=${ARGON2_PARAMS.parallelism}$${salt.toString("base64")}$${derived.toString("base64")}`;
}

/** Verifies a plaintext password against a PHC Argon2id hash in constant time. */
export async function verifyPassword(password: string, encodedHash: string): Promise<boolean> {
  const parts = encodedHash.split("$");
  if (parts.length !== 6 || parts[1] !== "argon2id" || parts[2] !== "v=19") {
    return false;
  }
  const paramTokens = (parts[3] ?? "").split(",");
  const paramMap = new Map<string, number>();
  for (const tok of paramTokens) {
    const [k, v] = tok.split("=");
    if (k && v) {
      const n = Number(v);
      if (!Number.isInteger(n) || n <= 0) return false;
      paramMap.set(k, n);
    }
  }
  const memory = paramMap.get("m");
  const passes = paramMap.get("t");
  const parallelism = paramMap.get("p");
  const saltB64 = parts[4];
  const expectedB64 = parts[5];
  if (!memory || !passes || !parallelism || !saltB64 || !expectedB64) {
    return false;
  }

  const salt = Buffer.from(saltB64, "base64");
  const expected = Buffer.from(expectedB64, "base64");
  if (salt.length === 0 || expected.length === 0) {
    return false;
  }

  const candidate = getArgon2Sync()("argon2id", {
    message: password,
    nonce: salt,
    parallelism,
    memory,
    passes,
    tagLength: expected.length,
  });

  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}

function deriveAesKey(base64Key: string): Buffer {
  const raw = Buffer.from(base64Key, "base64");
  if (raw.length === 32) {
    return raw;
  }
  if (base64Key.length >= 16) {
    return crypto.createHash("sha256").update(base64Key, "utf8").digest();
  }
  throw new Error("APP_ENCRYPTION_KEY must decode to 32 bytes (base64)");
}

/** Encrypts sensitive strings (MFA seeds, provider configs) using AES-256-GCM. */
export function encryptSecret(plaintext: string, base64Key: string): string {
  const key = deriveAesKey(base64Key);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `v1:${iv.toString("base64")}:${authTag.toString("base64")}:${encrypted.toString("base64")}`;
}

/** Decrypts an AES-256-GCM payload produced by encryptSecret. */
export function decryptSecret(payload: string, base64Key: string): string {
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") {
    throw new Error("Unsupported encrypted secret format");
  }
  const [, ivB64, tagB64, dataB64] = parts;
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error("Malformed encrypted secret payload");
  }
  const key = deriveAesKey(base64Key);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

/** Computes a SHA-256 hex digest for opaque refresh/reset tokens. */
export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token, "utf8").digest("hex");
}

/** Generates a cryptographically random URL-safe opaque token. */
export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}
