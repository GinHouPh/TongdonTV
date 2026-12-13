import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const PKG_DIR = path.resolve(import.meta.dirname, "..");

function walk(dir, results = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, results);
    else results.push(full);
  }
  return results;
}

for (const file of walk(PKG_DIR)) {
  if (file.endsWith(".mjs")) {
    execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
  }
  const content = fs.readFileSync(file, "utf8");
  if (
    !file.endsWith("design-tokens.test.mjs") &&
    !file.endsWith("lint.mjs") &&
    /design-evidence|raycast|refero|acscdn|bancadeltempoidea|googletagmanager|#1b1c1(?![0-9a-f])/i.test(content)
  ) {
    console.error(`DR-006 clean-room violation in ${file}`);
    process.exit(1);
  }
}
console.log("design-tokens lint OK");
