import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  decryptSecret,
  encryptSecret,
  generateTotpCode,
  hashPassword,
  hashToken,
  redactAuditMetadata,
  signAccessToken,
  verifyAccessToken,
  verifyPassword,
  verifyTotpCode,
} from "./index.js";

describe("identity crypto, TOTP, JWT, and DR-005 redaction", () => {
  it("hashes and verifies passwords with Argon2id without storing plaintext", async () => {
    const hash = await hashPassword("correct-horse-battery-staple");
    expect(hash).toMatch(/^\$argon2id\$/);
    expect(hash).not.toContain("correct-horse-battery-staple");
    await expect(verifyPassword("correct-horse-battery-staple", hash)).resolves.toBe(true);
    await expect(verifyPassword("wrong-password-attempt", hash)).resolves.toBe(false);
  });

  it("encrypts and decrypts MFA/provider secrets with AES-256-GCM", () => {
    const key = crypto.randomBytes(32).toString("base64");
    const sealed = encryptSecret("JBSWY3DPEHPK3PXP", key);
    expect(sealed).not.toContain("JBSWY3DPEHPK3PXP");
    expect(decryptSecret(sealed, key)).toBe("JBSWY3DPEHPK3PXP");
    expect(() => decryptSecret(sealed, crypto.randomBytes(32).toString("base64"))).toThrow();
  });

  it("generates and verifies RFC 6238 TOTP codes across +/-1 step skew", () => {
    const base32Secret = "JBSWY3DPEHPK3PXP";
    const nowMs = 1_700_000_000_000;
    const code = generateTotpCode(base32Secret, nowMs);
    expect(code).toMatch(/^\d{6}$/);
    expect(verifyTotpCode(base32Secret, code, nowMs)).toBe(true);
    expect(verifyTotpCode(base32Secret, code, nowMs + 30_000)).toBe(true);
    expect(verifyTotpCode(base32Secret, "000000", nowMs)).toBe(false);
  });

  it("signs and verifies EdDSA JWT access tokens with kid and MFA claims", () => {
    const { privateKey, publicKey } = crypto.generateKeyPairSync("ed25519", {
      privateKeyEncoding: { type: "pkcs8", format: "pem" },
      publicKeyEncoding: { type: "spki", format: "pem" },
    });
    const token = signAccessToken(
      {
        sub: "00000000-0000-4000-8000-000000000010",
        tenantId: "00000000-0000-0000-0000-000000000001",
        roles: ["super_admin"],
        mfaVerified: true,
      },
      { privateKeyPem: privateKey, keyId: "kid-test-1", ttlSeconds: 900 },
    );

    const claims = verifyAccessToken(token, { publicKeyPem: publicKey });
    expect(claims.sub).toBe("00000000-0000-4000-8000-000000000010");
    expect(claims.roles).toEqual(["super_admin"]);
    expect(claims.mfaVerified).toBe(true);
    expect(hashToken("refresh-secret")).toHaveLength(64);
  });

  it("redacts sensitive fields from audit metadata (DR-005)", () => {
    const redacted = redactAuditMetadata({
      email: "admin@tongdontv.local",
      password: "secret-password",
      refreshToken: "rt-123",
      nested: { apiKey: "sk_live_123", streamUrl: "https://cdn.local/play?token=abc" },
    });
    expect(redacted.password).toBe("[REDACTED]");
    expect(redacted.refreshToken).toBe("[REDACTED]");
    expect((redacted.nested as Record<string, unknown>).apiKey).toBe("[REDACTED]");
    expect((redacted.nested as Record<string, unknown>).streamUrl).toBe("[REDACTED]");
  });
});
