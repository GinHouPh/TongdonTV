import { ACCEPTED_FONT_EXTENSIONS, isAcceptedFontFileName } from "./file-utils";
import { loadCustomFontBuffer } from "./storage";
import type { FontDescriptor, FontSourceKind } from "./types";

/** Real, always-available system font stacks offered alongside discovered fonts. */
export const SYSTEM_FONTS: readonly FontDescriptor[] = [
  {
    id: "system:system-ui",
    family: "system-ui",
    displayName: "System UI",
    fileName: "",
    source: "system",
    format: "system",
    url: null,
  },
  {
    id: "system:Arial",
    family: "Arial",
    displayName: "Arial",
    fileName: "",
    source: "system",
    format: "system",
    url: null,
  },
  {
    id: "system:Georgia",
    family: "Georgia",
    displayName: "Georgia",
    fileName: "",
    source: "system",
    format: "system",
    url: null,
  },
  {
    id: "system:Verdana",
    family: "Verdana",
    displayName: "Verdana",
    fileName: "",
    source: "system",
    format: "system",
    url: null,
  },
  {
    id: "system:Tahoma",
    family: "Tahoma",
    displayName: "Tahoma",
    fileName: "",
    source: "system",
    format: "system",
    url: null,
  },
  {
    id: "system:Trebuchet MS",
    family: "Trebuchet MS",
    displayName: "Trebuchet MS",
    fileName: "",
    source: "system",
    format: "system",
    url: null,
  },
  {
    id: "system:Times New Roman",
    family: "Times New Roman",
    displayName: "Times New Roman",
    fileName: "",
    source: "system",
    format: "system",
    url: null,
  },
  {
    id: "system:Courier New",
    family: "Courier New",
    displayName: "Courier New",
    fileName: "",
    source: "system",
    format: "system",
    url: null,
  },
  {
    id: "system:Impact",
    family: "Impact",
    displayName: "Impact",
    fileName: "",
    source: "system",
    format: "system",
    url: null,
  },
  {
    id: "system:Brush Script MT",
    family: "Brush Script MT",
    displayName: "Brush Script MT",
    fileName: "",
    source: "system",
    format: "system",
    url: null,
  },
];

export const FONT_SOURCE_LABELS: Record<FontSourceKind, string> = {
  "repo-assets": "Assets/fonts",
  "desktop-assets": "Desktop assets",
  public: "Admin public",
  custom: "Imported",
  system: "System",
};

export { ACCEPTED_FONT_EXTENSIONS, isAcceptedFontFileName };

export function fontSourceLabel(source: FontSourceKind): string {
  return FONT_SOURCE_LABELS[source] ?? source;
}

/** Fetches fonts discovered by the Admin API route. Failure returns an empty list. */
export async function fetchDiscoveredFonts(signal?: AbortSignal): Promise<FontDescriptor[]> {
  try {
    const response = await fetch("/api/fonts", {
      cache: "no-store",
      ...(signal ? { signal } : {}),
    });
    if (!response.ok) return [];
    const payload = (await response.json()) as { fonts?: unknown };
    if (!Array.isArray(payload.fonts)) return [];
    return payload.fonts
      .filter((item): item is FontDescriptor => {
        if (!item || typeof item !== "object") return false;
        const font = item as Partial<FontDescriptor>;
        return (
          typeof font.id === "string" &&
          typeof font.family === "string" &&
          typeof font.source === "string"
        );
      })
      .map((font) => ({ ...font, displayName: font.displayName || font.family, url: font.url ?? null }));
  } catch {
    return [];
  }
}

function canRegisterFaces(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof document !== "undefined" &&
    typeof FontFace !== "undefined" &&
    typeof document.fonts !== "undefined" &&
    typeof document.fonts.add === "function"
  );
}

const loadingFonts = new Map<string, Promise<boolean>>();

async function registerFace(family: string, source: string | BufferSource): Promise<boolean> {
  if (!canRegisterFaces()) return false;
  try {
    const face = new FontFace(family, source);
    await face.load();
    document.fonts.add(face);
    return true;
  } catch {
    return false;
  }
}

/**
 * Registers a descriptor with the browser's FontFace set. Resolves `true`
 * once the face is available; system fonts resolve immediately.
 */
export async function ensureFontLoaded(font: FontDescriptor): Promise<boolean> {
  if (font.source === "system") return Promise.resolve(true);
  if (!canRegisterFaces()) return Promise.resolve(false);
  const cached = loadingFonts.get(font.id);
  if (cached) return cached;
  const pending = (async (): Promise<boolean> => {
    if (!font.family.trim()) return false;
    if (font.source === "custom") {
      const buffer = await loadCustomFontBuffer(font.id);
      if (!buffer) return false;
      return registerFace(font.family, buffer);
    }
    if (!font.url) return false;
    return registerFace(font.family, `url("${font.url}")`);
  })();
  loadingFonts.set(font.id, pending);
  const ok = await pending;
  if (!ok) loadingFonts.delete(font.id);
  return ok;
}

export async function ensureFontsLoaded(fonts: readonly FontDescriptor[]): Promise<void> {
  await Promise.all(fonts.map((font) => ensureFontLoaded(font)));
}

/** Resets cached face-loading promises (used by tests). */
export function resetLoadedFontCache(): void {
  loadingFonts.clear();
}

export function formatFontSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export interface FontFamilyOption {
  family: string;
  label: string;
  source: FontSourceKind;
  font?: FontDescriptor;
}

/** Collapses fonts into unique family entries for the font family picker. */
export function fontFamilyOptions(fonts: readonly FontDescriptor[]): FontFamilyOption[] {
  const seen = new Set<string>();
  const options: FontFamilyOption[] = [];
  for (const font of fonts) {
    const family = font.family.trim();
    if (!family) continue;
    const key = family.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    options.push({
      family,
      label: font.source === "system" ? font.displayName : `${family}`,
      source: font.source,
      font,
    });
  }
  return options;
}
