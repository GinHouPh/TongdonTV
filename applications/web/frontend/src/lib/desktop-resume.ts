const RESUME_STORAGE_KEY = "tongdon_web_resume_v1";

export function loadDesktopResume(slug: string): number {
  if (typeof window === "undefined") return 0;
  try {
    const storage = window.localStorage;
    if (!storage || typeof storage.getItem !== "function") return 0;
    const raw = storage.getItem(RESUME_STORAGE_KEY);
    if (!raw) return 0;
    const map = JSON.parse(raw) as Record<string, { positionSeconds?: number }>;
    const entry = map[slug.trim().toLowerCase()];
    return entry?.positionSeconds && entry.positionSeconds > 0 ? entry.positionSeconds : 0;
  } catch {
    return 0;
  }
}

export function saveDesktopResume(slug: string, positionSeconds: number): void {
  if (typeof window === "undefined") return;
  try {
    const storage = window.localStorage;
    if (!storage || typeof storage.getItem !== "function" || typeof storage.setItem !== "function") {
      return;
    }
    const raw = storage.getItem(RESUME_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, { positionSeconds: number; updatedAt: string }>) : {};
    map[slug.trim().toLowerCase()] = {
      positionSeconds: Math.max(0, Math.floor(positionSeconds)),
      updatedAt: new Date().toISOString(),
    };
    storage.setItem(RESUME_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}
