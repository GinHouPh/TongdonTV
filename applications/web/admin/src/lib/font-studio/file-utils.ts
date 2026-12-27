/** Pure file-name helpers shared by the font discovery route and the browser. */

export const ACCEPTED_FONT_EXTENSIONS = [".ttf", ".otf", ".woff", ".woff2"] as const;

export type FontFileFormat = "truetype" | "opentype" | "woff" | "woff2";

export function isAcceptedFontFileName(fileName: string): boolean {
  const lower = fileName.trim().toLowerCase();
  return ACCEPTED_FONT_EXTENSIONS.some((extension) => lower.endsWith(extension));
}

export function fontFormatForFileName(fileName: string): FontFileFormat {
  const lower = fileName.trim().toLowerCase();
  if (lower.endsWith(".otf")) return "opentype";
  if (lower.endsWith(".woff2")) return "woff2";
  if (lower.endsWith(".woff")) return "woff";
  return "truetype";
}

/** "Victory Striker Sans Demo.otf" → "Victory Striker Sans Demo" */
export function familyFromFontFileName(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, "");
  const cleaned = base.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  return cleaned || "Custom Font";
}
