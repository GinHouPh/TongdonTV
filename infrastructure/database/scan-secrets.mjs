import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../..");
const SCAN_DIRS = ["applications", "packages", "native", "e2e", "infrastructure", ".github"];
const ROOT_FILES = [
  "package.json",
  "pnpm-workspace.yaml",
  "docker-compose.yml",
  "tsconfig.base.json",
  "eslint.config.mjs",
  ".prettierrc",
];
const IGNORE_FILES = new Set([
  path.normalize("infrastructure/database/scan-secrets.mjs"),
  path.normalize("infrastructure/storage/scan-cleanroom.mjs"),
]);

const SECRET_PATTERNS = [
  { name: "PEM Private Key", regex: /-----BEGIN (?:RSA |EC |OPENSSH |)PRIVATE KEY-----/ },
  { name: "Live Stripe Key", regex: /\b(?:sk|rk)_live_[0-9a-zA-Z]{16,}\b/ },
  { name: "Live AWS Access Key", regex: /\bAKIA[0-9A-Z]{16}\b/ },
];

function walk(dir, results = []) {
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git" || entry.name === "dist") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, results);
    else results.push(full);
  }
  return results;
}

const filesToScan = [];
for (const f of ROOT_FILES) {
  const full = path.join(ROOT, f);
  if (fs.existsSync(full)) filesToScan.push(full);
}
for (const sub of SCAN_DIRS) {
  walk(path.join(ROOT, sub), filesToScan);
}

const findings = [];
for (const file of filesToScan) {
  const rel = path.relative(ROOT, file);
  if (IGNORE_FILES.has(path.normalize(rel))) continue;
  const content = fs.readFileSync(file, "utf8");
  for (const { name, regex } of SECRET_PATTERNS) {
    if (regex.test(content)) {
      findings.push(`${rel}: matched ${name}`);
    }
  }
}

if (findings.length > 0) {
  console.error("SECRET SCAN FAILED:\n" + findings.join("\n"));
  process.exit(1);
}
console.log("scan:secrets OK (0 findings)");
