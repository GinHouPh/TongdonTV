import {
  COVER_PALETTES,
  JEWEL_BADGES,
  THEME_SWATCHES,
  type ThemeSwatch,
} from "@tongdontv/design-tokens";

export { COVER_PALETTES, JEWEL_BADGES, THEME_SWATCHES, type ThemeSwatch };

const memoryThemeStore = new Map<string, string>();

function readThemeStorage(key: string): string | null {
  try {
    if (typeof window !== "undefined" && typeof window.localStorage?.getItem === "function") {
      return window.localStorage.getItem(key);
    }
  } catch {
    // Fallback to in-memory store when storage access is unavailable.
  }
  return memoryThemeStore.get(key) ?? null;
}

function writeThemeStorage(key: string, value: string): void {
  memoryThemeStore.set(key, value);
  try {
    if (typeof window !== "undefined" && typeof window.localStorage?.setItem === "function") {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Fallback already persisted in memoryThemeStore.
  }
}

export function hashPaletteForId(seed: string): string {
  let h = 0;
  const s = seed || "studio";
  for (let i = 0; i < s.length; i += 1) {
    h = (h * 31 + s.charCodeAt(i)) >>> 0;
  }
  return COVER_PALETTES[h % COVER_PALETTES.length]!;
}

export function applyStudioSwatch(
  swatchOrId: string | ThemeSwatch,
  storageKey = "tongdon_studio_theme_swatch",
): ThemeSwatch {
  const swatch =
    typeof swatchOrId === "string"
      ? THEME_SWATCHES.find((s) => s.id === swatchOrId) ?? THEME_SWATCHES[0]!
      : swatchOrId;

  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.style.setProperty("--theme-accent", swatch.accent);
    root.style.setProperty("--theme-accent-soft", swatch.accentSoft);
    root.style.setProperty("--theme-glow", swatch.glow);
    root.style.setProperty("--theme-ambient", swatch.ambient);
    root.style.setProperty("--theme-ambient-mid", swatch.ambientMid);
  }

  if (storageKey) {
    writeThemeStorage(storageKey, swatch.id);
  }

  return swatch;
}

export function initStudioTheme(storageKey = "tongdon_studio_theme_swatch"): ThemeSwatch {
  const saved = storageKey ? readThemeStorage(storageKey) : null;
  return applyStudioSwatch(saved ?? THEME_SWATCHES[0]!.id, storageKey);
}
