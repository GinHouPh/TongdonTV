import { createPrivateKey } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { resolveJwtKeyPair } from "./jwt_keys.js";

const ORIGINAL = {
  private: process.env.JWT_PRIVATE_KEY,
  public: process.env.JWT_PUBLIC_KEY,
  nodeEnv: process.env.NODE_ENV,
};

afterEach(() => {
  process.env.JWT_PRIVATE_KEY = ORIGINAL.private;
  process.env.JWT_PUBLIC_KEY = ORIGINAL.public;
  process.env.NODE_ENV = ORIGINAL.nodeEnv;
});

describe("resolveJwtKeyPair placeholder handling", () => {
  it("ignores .env.example placeholders and falls back to a usable dev keypair", () => {
    process.env.NODE_ENV = "development";
    process.env.JWT_PRIVATE_KEY = "REPLACE_WITH_LOCAL_DEV_ED25519_PRIVATE_KEY_PEM";
    process.env.JWT_PUBLIC_KEY = "REPLACE_WITH_LOCAL_DEV_ED25519_PUBLIC_KEY_PEM";

    const pair = resolveJwtKeyPair();

    expect(pair.privateKeyPem).not.toContain("REPLACE_WITH_");
    expect(pair.publicKeyPem).not.toContain("REPLACE_WITH_");
    // The returned private key must actually be loadable (login signing path).
    expect(() => createPrivateKey(pair.privateKeyPem)).not.toThrow();
  });

  it("still throws in production when only placeholders are configured", () => {
    process.env.NODE_ENV = "production";
    process.env.JWT_PRIVATE_KEY = "REPLACE_WITH_LOCAL_DEV_ED25519_PRIVATE_KEY_PEM";
    process.env.JWT_PUBLIC_KEY = "REPLACE_WITH_LOCAL_DEV_ED25519_PUBLIC_KEY_PEM";

    expect(() => resolveJwtKeyPair()).toThrow(/required in staging\/production/);
  });
});
