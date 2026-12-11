import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../..");
const SCAN_DIRS = ["applications", "packages", "native", "e2e", "infrastructure"];
const ROOT_FILES = [
  "package.json",
  "pnpm-workspace.yaml",
  "docker-compose.yml",
  "tsconfig.base.json",
  ".prettierrc",
];
const IGNORE_FILES = new Set([path.normalize("infrastructure/storage/scan-cleanroom.mjs")]);

// DR-006 / A-007 forbidden references from design-evidence/
const FORBIDDEN_PATTERNS = [
  { name: "design-evidence import/reference", regex: /design-evidence[\\/]/i },
  { name: "third-party ad script (acscdn.com)", regex: /acscdn\.com/i },
  { name: "third-party domain (bancadeltempoidea.org)", regex: /bancadeltempoidea\.org/i },
  { name: "third-party analytics (googletagmanager)", regex: /googletagmanager\.com/i },
  { name: "reference brand asset (logo512/MetaImage)", regex: /(?:logo512\.(?:png|svg)|MetaImage\.jpg)/ },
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
  for (const { name, regex } of FORBIDDEN_PATTERNS) {
    if (regex.test(content)) {
      findings.push(`${rel}: matched ${name}`);
    }
  }
}

if (findings.length > 0) {
  console.error("CLEAN-ROOM SCAN FAILED (DR-006):\n" + findings.join("\n"));
  process.exit(1);
}
console.log("scan:cleanroom OK (0 DR-006 violations)");
