import {
  COVER_PALETTES,
  JEWEL_BADGES,
  THEME_MODES,
  THEME_SWATCHES,
  type StudioThemeMode,
  type ThemeSwatch,
} from "@tongdontv/design-tokens";

export { COVER_PALETTES, JEWEL_BADGES, THEME_MODES, THEME_SWATCHES, type StudioThemeMode, type ThemeSwatch };

export const DEFAULT_THEME_SWATCH_KEY = "tongdon_studio_theme_swatch";
export const DEFAULT_THEME_MODE_KEY = "tongdon_studio_theme_mode";
export const STUDIO_THEME_CHANGE_EVENT = "tongdon-studio-theme-change";

function emitThemeChange(swatch: ThemeSwatch, mode: StudioThemeMode): void {
  if (typeof window === "undefined" || typeof window.dispatchEvent !== "function") return;
  try {
    window.dispatchEvent(
      new CustomEvent(STUDIO_THEME_CHANGE_EVENT, { detail: { swatch, mode } }),
    );
  } catch {
    // Ignore environments without CustomEvent support.
  }
}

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

export function getStudioMode(modeStorageKey = DEFAULT_THEME_MODE_KEY): StudioThemeMode {
  const saved = modeStorageKey ? readThemeStorage(modeStorageKey) : null;
  return saved === "light" ? "light" : "dark";
}

function applyCssThemeVariables(swatch: ThemeSwatch, mode: StudioThemeMode): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const isLight = mode === "light";

  root.setAttribute("data-studio-mode", mode);
  root.classList.toggle("light", isLight);
  root.style.colorScheme = mode;
  root.style.setProperty("--theme-accent", isLight ? swatch.lightAccent : swatch.accent);
  root.style.setProperty("--theme-accent-soft", isLight ? swatch.lightAccentSoft : swatch.accentSoft);
  root.style.setProperty("--on-theme-accent", isLight ? swatch.lightOnAccent : swatch.onAccent);
  root.style.setProperty("--theme-glow", isLight ? swatch.lightGlow : swatch.glow);
  root.style.setProperty("--theme-ambient", isLight ? swatch.lightAmbient : swatch.ambient);
  root.style.setProperty("--theme-ambient-mid", isLight ? swatch.lightAmbientMid : swatch.ambientMid);
}

export function applyStudioMode(
  mode: StudioThemeMode,
  storageKey = DEFAULT_THEME_SWATCH_KEY,
  modeStorageKey = DEFAULT_THEME_MODE_KEY,
): { mode: StudioThemeMode; swatch: ThemeSwatch } {
  const savedSwatchId = storageKey ? readThemeStorage(storageKey) : null;
  const swatch = THEME_SWATCHES.find((s) => s.id === savedSwatchId) ?? THEME_SWATCHES[0]!;

  if (modeStorageKey) {
    writeThemeStorage(modeStorageKey, mode);
  }
  applyCssThemeVariables(swatch, mode);
  emitThemeChange(swatch, mode);

  return { mode, swatch };
}

export function applyStudioSwatch(
  swatchOrId: string | ThemeSwatch,
  storageKey = DEFAULT_THEME_SWATCH_KEY,
  modeStorageKey = DEFAULT_THEME_MODE_KEY,
): ThemeSwatch {
  const swatch =
    typeof swatchOrId === "string"
      ? THEME_SWATCHES.find((s) => s.id === swatchOrId) ?? THEME_SWATCHES[0]!
      : swatchOrId;

  const currentMode = getStudioMode(modeStorageKey);
  if (storageKey) {
    writeThemeStorage(storageKey, swatch.id);
  }

  applyCssThemeVariables(swatch, currentMode);
  emitThemeChange(swatch, currentMode);
  return swatch;
}

export function initStudioTheme(
  storageKey = DEFAULT_THEME_SWATCH_KEY,
  modeStorageKey = DEFAULT_THEME_MODE_KEY,
): ThemeSwatch {
  const savedSwatchId = storageKey ? readThemeStorage(storageKey) : null;
  const swatch = THEME_SWATCHES.find((s) => s.id === savedSwatchId) ?? THEME_SWATCHES[0]!;
  const mode = getStudioMode(modeStorageKey);
  applyCssThemeVariables(swatch, mode);
  return swatch;
}
