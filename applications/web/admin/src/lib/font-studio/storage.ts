import { createDefaultProject, makeFontStudioId } from "./defaults";
import { cloneLayers, normalizeTypographyConfig, snapshotLayers } from "./engine";
import { familyFromFontFileName, fontFormatForFileName } from "./file-utils";
import type {
  AppliedTypographySnapshot,
  CustomFontRecord,
  FontStudioProject,
  ProjectSaveState,
  TypographyLayer,
  TypographyPreset,
} from "./types";

/**
 * Browser persistence for Font Studio. Projects, custom presets and the
 * applied-typography registry live in localStorage; imported font binaries live
 * in IndexedDB so they survive reloads without inflating localStorage.
 */

export const PROJECTS_STORAGE_KEY = "td.font-studio.projects.v1";
export const PRESETS_STORAGE_KEY = "td.font-studio.presets.v1";
export const APPLIED_STORAGE_KEY = "td.font-studio.applied.v1";

function hasStorage(): boolean {
  try {
    return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
  } catch {
    return false;
  }
}

function readJson<T>(key: string, fallback: T): T {
  if (!hasStorage()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as unknown;
    return parsed === null ? fallback : (parsed as T);
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  if (!hasStorage()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota or privacy-mode failures should not break the editor.
  }
}

function isLayerLike(value: unknown): value is TypographyLayer {
  if (!value || typeof value !== "object") return false;
  const layer = value as Partial<TypographyLayer>;
  return typeof layer.id === "string" && !!layer.config && typeof layer.config === "object";
}

/** Defensive normalisation of records loaded from localStorage. */
export function normalizeProject(raw: unknown): FontStudioProject | null {
  if (!raw || typeof raw !== "object") return null;
  const project = raw as Partial<FontStudioProject>;
  if (typeof project.id !== "string" || typeof project.name !== "string") return null;
  if (!Array.isArray(project.layers) || project.layers.length === 0) return null;
  const layers: TypographyLayer[] = project.layers.filter(isLayerLike).map((layer) => ({
    id: layer.id,
    label: typeof layer.label === "string" ? layer.label : String(layer.id),
    sampleText: typeof layer.sampleText === "string" ? layer.sampleText : "",
    visible: layer.visible !== false,
    locked: layer.locked === true,
    config: normalizeTypographyConfig(layer.config),
  }));
  if (layers.length === 0) return null;
  const now = new Date().toISOString();
  return {
    id: project.id,
    name: project.name,
    description: typeof project.description === "string" ? project.description : "",
    sectionType: project.sectionType ?? "main_banner",
    targetPageSlug: project.targetPageSlug ?? "home",
    targetSectionId: project.targetSectionId ?? null,
    layers,
    activeLayerId:
      layers.find((layer) => layer.id === project.activeLayerId)?.id ?? layers[0]!.id,
    createdAt: typeof project.createdAt === "string" ? project.createdAt : now,
    updatedAt: typeof project.updatedAt === "string" ? project.updatedAt : now,
    savedAt: typeof project.savedAt === "string" ? project.savedAt : null,
    savedSnapshot: typeof project.savedSnapshot === "string" ? project.savedSnapshot : null,
    appliedAt: typeof project.appliedAt === "string" ? project.appliedAt : null,
    appliedSnapshot: typeof project.appliedSnapshot === "string" ? project.appliedSnapshot : null,
    archived: project.archived === true,
  };
}

export function loadProjects(): FontStudioProject[] {
  const raw = readJson<unknown>(PROJECTS_STORAGE_KEY, []);
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => normalizeProject(item))
    .filter((item): item is FontStudioProject => item !== null);
}

export function writeProjects(projects: readonly FontStudioProject[]): void {
  writeJson(PROJECTS_STORAGE_KEY, projects);
}

export function loadProject(projectId: string): FontStudioProject | null {
  return loadProjects().find((project) => project.id === projectId) ?? null;
}

/** Creates a project shell and persists it immediately (draft state). */
export function createProjectRecord(input: Parameters<typeof createDefaultProject>[0]): FontStudioProject {
  const project = createDefaultProject(input);
  const projects = loadProjects();
  writeProjects([project, ...projects]);
  return project;
}

export function upsertProject(project: FontStudioProject): FontStudioProject[] {
  const projects = loadProjects();
  const next = projects.some((item) => item.id === project.id)
    ? projects.map((item) => (item.id === project.id ? project : item))
    : [project, ...projects];
  writeProjects(next);
  return next;
}

/** Persists the current draft as the saved version of the project. */
export function saveProjectDraft(project: FontStudioProject): FontStudioProject {
  const now = new Date().toISOString();
  const saved: FontStudioProject = {
    ...project,
    name: project.name.trim() || "Untitled Font Project",
    layers: cloneLayers(project.layers),
    updatedAt: now,
    savedAt: now,
    savedSnapshot: snapshotLayers(project.layers),
  };
  upsertProject(saved);
  return saved;
}

/** Pushes the current typography into the applied registry (after saving). */
export function applyProjectTypography(project: FontStudioProject): FontStudioProject {
  const saved = saveProjectDraft(project);
  const now = saved.savedAt ?? new Date().toISOString();
  const applied: FontStudioProject = {
    ...saved,
    appliedAt: now,
    appliedSnapshot: snapshotLayers(saved.layers),
  };
  upsertProject(applied);
  const registry = loadAppliedRegistry();
  registry[applied.id] = buildAppliedSnapshot(applied, now);
  writeJson(APPLIED_STORAGE_KEY, registry);
  return applied;
}

function buildAppliedSnapshot(project: FontStudioProject, appliedAt: string): AppliedTypographySnapshot {
  return {
    projectId: project.id,
    projectName: project.name,
    sectionType: project.sectionType,
    appliedAt,
    layers: project.layers
      .filter((layer) => layer.visible)
      .map((layer) => ({
        id: layer.id,
        label: layer.label,
        visible: layer.visible,
        config: { ...layer.config },
      })),
  };
}

export function duplicateProjectRecord(projectId: string): FontStudioProject | null {
  const source = loadProject(projectId);
  if (!source) return null;
  const now = new Date().toISOString();
  const copy: FontStudioProject = {
    ...source,
    id: makeFontStudioId("fsp"),
    name: `${source.name} (Copy)`,
    layers: cloneLayers(source.layers),
    activeLayerId: source.activeLayerId,
    createdAt: now,
    updatedAt: now,
    savedAt: null,
    savedSnapshot: null,
    appliedAt: null,
    appliedSnapshot: null,
    archived: false,
  };
  upsertProject(copy);
  return copy;
}

export function setProjectArchived(projectId: string, archived: boolean): void {
  const projects = loadProjects();
  const next = projects.map((project) =>
    project.id === projectId
      ? { ...project, archived, updatedAt: new Date().toISOString() }
      : project,
  );
  writeProjects(next);
}

export function deleteProjectRecord(projectId: string): void {
  writeProjects(loadProjects().filter((project) => project.id !== projectId));
  const registry = loadAppliedRegistry();
  if (registry[projectId]) {
    delete registry[projectId];
    writeJson(APPLIED_STORAGE_KEY, registry);
  }
}

export function loadAppliedRegistry(): Record<string, AppliedTypographySnapshot> {
  const raw = readJson<Record<string, AppliedTypographySnapshot>>(APPLIED_STORAGE_KEY, {});
  return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
}

export function getAppliedSnapshot(projectId: string): AppliedTypographySnapshot | null {
  return loadAppliedRegistry()[projectId] ?? null;
}

export type ProjectAppliedState = "never" | "applied" | "outdated";

export function projectSaveState(project: FontStudioProject): ProjectSaveState {
  if (!project.savedAt || project.savedSnapshot === null) return "draft";
  return snapshotLayers(project.layers) === project.savedSnapshot ? "saved" : "modified";
}

export function projectAppliedState(project: FontStudioProject): ProjectAppliedState {
  if (!project.appliedAt || project.appliedSnapshot === null) return "never";
  return snapshotLayers(project.layers) === project.appliedSnapshot ? "applied" : "outdated";
}

// ---------------------------------------------------------------------------
// Custom presets
// ---------------------------------------------------------------------------

export function loadCustomPresets(): TypographyPreset[] {
  const raw = readJson<unknown>(PRESETS_STORAGE_KEY, []);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is TypographyPreset => {
      if (!item || typeof item !== "object") return false;
      const preset = item as Partial<TypographyPreset>;
      return typeof preset.id === "string" && typeof preset.name === "string" && !!preset.config;
    })
    .map((preset) => ({ ...preset, builtIn: false }));
}

export function saveCustomPresetRecord(preset: TypographyPreset): TypographyPreset[] {
  const existing = loadCustomPresets().filter((item) => item.id !== preset.id);
  const next = [{ ...preset, builtIn: false }, ...existing];
  writeJson(PRESETS_STORAGE_KEY, next);
  return next;
}

export function deleteCustomPresetRecord(presetId: string): TypographyPreset[] {
  const next = loadCustomPresets().filter((item) => item.id !== presetId);
  writeJson(PRESETS_STORAGE_KEY, next);
  return next;
}

// ---------------------------------------------------------------------------
// Custom fonts (IndexedDB)
// ---------------------------------------------------------------------------

const FONT_DB_NAME = "td-font-studio";
const FONT_STORE = "custom-fonts";
const FONT_DB_VERSION = 1;

interface StoredCustomFontRecord extends CustomFontRecord {
  data: ArrayBuffer;
}

function openFontDatabase(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === "undefined") {
      resolve(null);
      return;
    }
    try {
      const request = indexedDB.open(FONT_DB_NAME, FONT_DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(FONT_STORE)) {
          db.createObjectStore(FONT_STORE, { keyPath: "id" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export const fontFormatFromFileName = fontFormatForFileName;
export const familyFromFileName = familyFromFontFileName;

function stripFontData(record: StoredCustomFontRecord): CustomFontRecord {
  const meta: Partial<StoredCustomFontRecord> = { ...record };
  delete meta.data;
  return meta as CustomFontRecord;
}

export async function listCustomFontRecords(): Promise<CustomFontRecord[]> {
  const db = await openFontDatabase();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(FONT_STORE, "readonly");
      const request = tx.objectStore(FONT_STORE).getAll();
      request.onsuccess = () => {
        const rows = (request.result as StoredCustomFontRecord[]) ?? [];
        resolve(rows.map(stripFontData));
      };
      request.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function saveCustomFontFile(file: File): Promise<CustomFontRecord | null> {
  const db = await openFontDatabase();
  if (!db) return null;
  const buffer = await file.arrayBuffer();
  const family = familyFromFileName(file.name);
  const record: StoredCustomFontRecord = {
    id: makeFontStudioId("customfont"),
    family,
    displayName: family,
    fileName: file.name,
    source: "custom",
    format: fontFormatFromFileName(file.name),
    url: null,
    sizeBytes: buffer.byteLength,
    storedAt: new Date().toISOString(),
    data: buffer,
  };
  const saved = await new Promise<boolean>((resolve) => {
    try {
      const tx = db.transaction(FONT_STORE, "readwrite");
      tx.objectStore(FONT_STORE).put(record);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
  return saved ? stripFontData(record) : null;
}

export async function deleteCustomFontRecord(fontId: string): Promise<void> {
  const db = await openFontDatabase();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(FONT_STORE, "readwrite");
      tx.objectStore(FONT_STORE).delete(fontId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadCustomFontBuffer(fontId: string): Promise<ArrayBuffer | null> {
  const db = await openFontDatabase();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(FONT_STORE, "readonly");
      const request = tx.objectStore(FONT_STORE).get(fontId);
      request.onsuccess = () => {
        const record = request.result as StoredCustomFontRecord | undefined;
        resolve(record?.data ?? null);
      };
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}
