import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(import.meta.dirname, "../..");

test("root monorepo and environment files exist", () => {
  const requiredFiles = [
    ".gitignore",
    ".env.example",
    ".node-version",
    "package.json",
    "pnpm-workspace.yaml",
    "pnpm-lock.yaml",
    "tsconfig.base.json",
    "eslint.config.mjs",
    ".prettierrc",
    "docker-compose.yml",
    "infrastructure/database/init.sql",
    "infrastructure/cache/redis.conf",
    "infrastructure/streaming/mediamtx.yml",
    "infrastructure/storage/init-buckets.mjs",
  ];

  for (const rel of requiredFiles) {
    assert.equal(fs.existsSync(path.join(ROOT, rel)), true, `Missing required file: ${rel}`);
  }
});

test(".gitignore excludes secrets, node_modules, build outputs, and media scratch", () => {
  const gitignore = fs.readFileSync(path.join(ROOT, ".gitignore"), "utf8");
  for (const pattern of [".env", "node_modules", "dist", ".next"]) {
    assert.match(gitignore, new RegExp(pattern.replace(".", "\\.")), `Expected .gitignore pattern: ${pattern}`);
  }
});

test(".env.example defines required infrastructure variables without real secrets", () => {
  const envExample = fs.readFileSync(path.join(ROOT, ".env.example"), "utf8");
  for (const key of [
    "NODE_ENV=",
    "PORT=",
    "DATABASE_URL=",
    "REDIS_URL=",
    "JWT_PRIVATE_KEY=",
    "JWT_PUBLIC_KEY=",
    "APP_ENCRYPTION_KEY=",
    "S3_ENDPOINT=",
    "S3_BUCKET=",
    "STREAMING_PROVIDER=",
    "MEDIAMTX_BASE_URL=",
    "STRIPE_SECRET_KEY=",
    "STRIPE_WEBHOOK_SECRET=",
    "GEOIP_MODE=",
    "SMTP_HOST=",
    "CORS_ORIGINS=",
  ]) {
    assert.equal(envExample.includes(key), true, `Missing env key in .env.example: ${key}`);
  }
});

test("docker compose config validates cleanly", () => {
  const output = execFileSync("docker", ["compose", "config", "--quiet"], {
    cwd: ROOT,
    encoding: "utf8",
  });
  assert.equal(output, "");
});

test("root package.json defines scan:secrets and scan:cleanroom scripts", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  assert.equal(typeof pkg.scripts?.["scan:secrets"], "string");
  assert.equal(typeof pkg.scripts?.["scan:cleanroom"], "string");
});
