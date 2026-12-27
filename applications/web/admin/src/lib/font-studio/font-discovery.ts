import fs from "node:fs";
import path from "node:path";
import {
  familyFromFontFileName,
  fontFormatForFileName,
  isAcceptedFontFileName,
  type FontFileFormat,
} from "./file-utils";

/**
 * Server-side font discovery. Scans the repository font folders once per
 * request: root `Assets/fonts` (and lowercase `assets/fonts`), the Flutter
 * desktop `assets/fonts`, and an optional Admin `public/fonts`. Duplicate
 * files (the same real file reachable through two case variants or the same
 * source + file name) are reported once.
 */

export type DiscoveredFontSource = "repo-assets" | "desktop-assets" | "public";

export interface DiscoveredFontFile {
  fileName: string;
  family: string;
  source: DiscoveredFontSource;
  format: FontFileFormat;
  sizeBytes: number;
}

export interface FontRoot {
  source: DiscoveredFontSource;
  dir: string;
}

const FONT_CONTENT_TYPES: Record<string, string> = {
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

/** Walks up from the current working directory to the pnpm workspace root. */
export function resolveRepoRoot(startDir: string = process.cwd()): string {
  let current = path.resolve(startDir);
  for (let depth = 0; depth < 8; depth += 1) {
    if (fs.existsSync(path.join(current, "pnpm-workspace.yaml"))) {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  // Fallback: the Admin app lives at applications/web/admin.
  return path.resolve(startDir, "..", "..", "..");
}

export function fontSourceRoots(repoRoot: string = resolveRepoRoot()): FontRoot[] {
  return [
    { source: "repo-assets", dir: path.join(repoRoot, "Assets", "fonts") },
    { source: "repo-assets", dir: path.join(repoRoot, "assets", "fonts") },
    {
      source: "desktop-assets",
      dir: path.join(repoRoot, "applications", "flutter", "desktop", "assets", "fonts"),
    },
    {
      source: "public",
      dir: path.join(repoRoot, "applications", "web", "admin", "public", "fonts"),
    },
  ];
}

function safeRealPath(filePath: string): string {
  try {
    return fs.realpathSync.native(filePath);
  } catch {
    return path.resolve(filePath);
  }
}

export function discoverFontFiles(repoRoot: string = resolveRepoRoot()): DiscoveredFontFile[] {
  const discovered: DiscoveredFontFile[] = [];
  const seenRealPaths = new Set<string>();
  const seenKeys = new Set<string>();

  for (const root of fontSourceRoots(repoRoot)) {
    let entries: fs.Dirent[];
    try {
      if (!fs.existsSync(root.dir) || !fs.statSync(root.dir).isDirectory()) continue;
      entries = fs.readdirSync(root.dir, { withFileTypes: true });
    } catch {
      continue;
    }
    const fileNames = entries
      .filter((entry) => entry.isFile() && isAcceptedFontFileName(entry.name))
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b));

    for (const fileName of fileNames) {
      const fullPath = path.join(root.dir, fileName);
      const realPath = safeRealPath(fullPath);
      if (seenRealPaths.has(realPath)) continue;
      const key = `${root.source}:${fileName.toLowerCase()}`;
      if (seenKeys.has(key)) continue;
      let sizeBytes = 0;
      try {
        sizeBytes = fs.statSync(fullPath).size;
      } catch {
        continue;
      }
      seenRealPaths.add(realPath);
      seenKeys.add(key);
      discovered.push({
        fileName,
        family: familyFromFontFileName(fileName),
        source: root.source,
        format: fontFormatForFileName(fileName),
        sizeBytes,
      });
    }
  }

  return discovered.sort(
    (a, b) => a.family.localeCompare(b.family) || a.fileName.localeCompare(b.fileName),
  );
}

export interface ResolvedFontFile {
  filePath: string;
  fileName: string;
  contentType: string;
}

/** Resolves an allowlisted source + file name, blocking path traversal. */
export function resolveFontFile(
  source: string,
  fileName: string,
  repoRoot: string = resolveRepoRoot(),
): ResolvedFontFile | null {
  if (!source || !fileName) return null;
  // Reject any path separator, traversal segment, or hidden file.
  if (
    fileName !== path.basename(fileName) ||
    fileName.includes("/") ||
    fileName.includes("\\") ||
    fileName.includes("..") ||
    fileName.startsWith(".") ||
    !isAcceptedFontFileName(fileName)
  ) {
    return null;
  }
  const matchingRoots = fontSourceRoots(repoRoot).filter((root) => root.source === source);
  for (const root of matchingRoots) {
    const rootResolved = path.resolve(root.dir);
    const candidate = path.resolve(rootResolved, fileName);
    if (!candidate.startsWith(`${rootResolved}${path.sep}`)) continue;
    try {
      if (!fs.existsSync(candidate) || !fs.statSync(candidate).isFile()) continue;
      const extension = path.extname(fileName).toLowerCase();
      return {
        filePath: candidate,
        fileName,
        contentType: FONT_CONTENT_TYPES[extension] ?? "application/octet-stream",
      };
    } catch {
      continue;
    }
  }
  return null;
}
