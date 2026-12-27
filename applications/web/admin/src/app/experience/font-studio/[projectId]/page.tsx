"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type JSX,
} from "react";
import type {
  ExperienceSectionDto,
  ExperienceSectionType,
} from "@tongdontv/react-shared-models";
import { Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { FontStudioPreview, previewKindForSection } from "@/components/font-studio/font-preview";
import { FontEditingWizard, WIZARD_TABS, type WizardTabId } from "@/components/font-studio/font-wizard";
import { createAdminApiClient } from "@/lib/api";
import { availableSectionTypesForPage, starterWidgetForPage } from "@/lib/experience-helpers";
import {
  DEFAULT_PREVIEW_PAGES,
  PREVIEW_DEVICE_OPTIONS,
  SECTION_TYPE_OPTIONS,
  createDefaultTypographyConfig,
  createSampleSection,
  sectionTypeOptionsForPage,
  type PreviewDevice,
} from "@/lib/font-studio/defaults";
import {
  cloneLayers,
  hoverEffectClass,
  mergeTypographyConfig,
  typographyConfigToStyle,
} from "@/lib/font-studio/engine";
import { familyFromFontFileName, isAcceptedFontFileName } from "@/lib/font-studio/file-utils";
import {
  SYSTEM_FONTS,
  ensureFontLoaded,
  ensureFontsLoaded,
  fetchDiscoveredFonts,
  fontFamilyOptions,
  fontSourceLabel,
} from "@/lib/font-studio/fonts";
import { BUILT_IN_PRESETS, applyPresetConfig, createCustomPreset } from "@/lib/font-studio/presets";
import {
  applyProjectTypography,
  deleteCustomFontRecord,
  deleteCustomPresetRecord,
  listCustomFontRecords,
  loadCustomPresets,
  loadProject,
  projectAppliedState,
  projectSaveState,
  saveCustomFontFile,
  saveCustomPresetRecord,
  saveProjectDraft,
  upsertProject,
} from "@/lib/font-studio/storage";
import type {
  CustomFontRecord,
  FontDescriptor,
  FontStudioProject,
  FontStudioRoleId,
  TypographyConfig,
  TypographyLayer,
  TypographyPreset,
} from "@/lib/font-studio/types";
import { useAdminSessionStore } from "@/stores/admin-session-store";

const SAMPLE_SECTION_ID = "__sample__";
const MAX_HISTORY = 60;
const PRESET_CATEGORIES = ["Display", "Editorial", "Modern", "Retro", "Premium", "Utility", "Custom"] as const;

interface EditorSnapshot {
  name: string;
  description: string;
  sectionType: ExperienceSectionType;
  targetPageSlug: string | null;
  targetSectionId: string | null;
  layers: TypographyLayer[];
  activeLayerId: FontStudioRoleId;
}

interface EditorState {
  project: FontStudioProject;
  past: EditorSnapshot[];
  future: EditorSnapshot[];
}

interface Notice {
  tone: "info" | "success" | "warning" | "danger";
  message: string;
}

function snapshotOf(project: FontStudioProject): EditorSnapshot {
  return {
    name: project.name,
    description: project.description,
    sectionType: project.sectionType,
    targetPageSlug: project.targetPageSlug,
    targetSectionId: project.targetSectionId,
    layers: cloneLayers(project.layers),
    activeLayerId: project.activeLayerId,
  };
}

function applySnapshot(project: FontStudioProject, snapshot: EditorSnapshot): FontStudioProject {
  return {
    ...project,
    name: snapshot.name,
    description: snapshot.description,
    sectionType: snapshot.sectionType,
    targetPageSlug: snapshot.targetPageSlug,
    targetSectionId: snapshot.targetSectionId,
    layers: cloneLayers(snapshot.layers),
    activeLayerId: snapshot.activeLayerId,
    updatedAt: new Date().toISOString(),
  };
}

function mergeFonts(...lists: ReadonlyArray<readonly FontDescriptor[]>): FontDescriptor[] {
  const seen = new Set<string>();
  const merged: FontDescriptor[] = [];
  for (const list of lists) {
    for (const font of list) {
      if (seen.has(font.id)) continue;
      seen.add(font.id);
      merged.push(font);
    }
  }
  return merged;
}

function sectionTypeLabel(type: ExperienceSectionType): string {
  return SECTION_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? type;
}

function pageLabel(slug: string | null): string {
  if (!slug) return "No page target";
  return DEFAULT_PREVIEW_PAGES.find((page) => page.slug === slug)?.label ?? slug;
}

function formatWhen(iso: string | null): string {
  if (!iso) return "Never";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Unknown";
  return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function saveStateText(project: FontStudioProject): string {
  const state = projectSaveState(project);
  if (state === "draft") return "Draft — not saved yet";
  if (state === "modified") return `Unsaved changes since ${formatWhen(project.savedAt)}`;
  return `Saved ${formatWhen(project.savedAt)}`;
}

function appliedStateLabel(project: FontStudioProject): string {
  const state = projectAppliedState(project);
  if (state === "applied") return "Applied";
  if (state === "outdated") return "Changes since apply";
  return "Not applied";
}

export default function FontStudioEditorPage(): JSX.Element {
  const params = useParams<{ projectId: string }>();
  const projectId = typeof params?.projectId === "string" ? params.projectId : "";
  const accessToken = useAdminSessionStore((s) => s.accessToken);

  const [state, setState] = useState<EditorState | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [discoveredFonts, setDiscoveredFonts] = useState<FontDescriptor[]>([]);
  const [customFonts, setCustomFonts] = useState<CustomFontRecord[]>([]);
  const [customPresets, setCustomPresets] = useState<TypographyPreset[]>([]);
  const [activeTab, setActiveTab] = useState<WizardTabId>("typography");
  const [device, setDevice] = useState<PreviewDevice>("desktop");
  const [fontImportBusy, setFontImportBusy] = useState(false);
  const [fontNotice, setFontNotice] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [presetModalOpen, setPresetModalOpen] = useState(false);
  const [presetName, setPresetName] = useState("");
  const [presetDescription, setPresetDescription] = useState("");
  const [presetCategory, setPresetCategory] = useState<string>("Custom");
  const [presetError, setPresetError] = useState<string | null>(null);
  const [fetchedSections, setFetchedSections] = useState<ExperienceSectionDto[]>([]);
  const [sectionSelection, setSectionSelection] = useState<string | null>(null);

  const notify = useCallback((tone: Notice["tone"], message: string): void => {
    setNotice({ tone, message });
  }, []);

  // Load the project + custom presets whenever the route id changes.
  useEffect(() => {
    const found = projectId ? loadProject(projectId) : null;
    setState(found ? { project: found, past: [], future: [] } : null);
    setCustomPresets(loadCustomPresets());
    setActiveTab("typography");
    setDevice("desktop");
    setSectionSelection(null);
    setNotice(null);
    setFontNotice(null);
    setLoaded(true);
  }, [projectId]);

  // Discover fonts in repo/desktop/admin folders and rehydrate imported fonts.
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    void (async () => {
      const [discovered, custom] = await Promise.all([
        fetchDiscoveredFonts(controller.signal),
        listCustomFontRecords(),
      ]);
      if (cancelled) return;
      setDiscoveredFonts(discovered);
      setCustomFonts(custom);
      void ensureFontsLoaded([...discovered, ...custom]);
    })();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  const project = state?.project ?? null;
  const sectionType: ExperienceSectionType = project?.sectionType ?? "main_banner";
  const pageSlug = project?.targetPageSlug ?? "home";

  // Optionally pull the real Admin-authored sections for the selected page.
  useEffect(() => {
    if (!accessToken || !projectId) {
      setFetchedSections([]);
      return;
    }
    let cancelled = false;
    void createAdminApiClient()
      .adminGetExperience({ platform: "web", pageSlug })
      .then((experience) => {
        if (cancelled) return;
        setFetchedSections(Array.isArray(experience?.sections) ? experience.sections : []);
      })
      .catch(() => {
        if (!cancelled) setFetchedSections([]);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, pageSlug, projectId]);

  // A different section type gets a fresh preview selection.
  useEffect(() => {
    setSectionSelection(null);
  }, [sectionType]);

  const fonts = useMemo(
    () => mergeFonts(discoveredFonts, customFonts, SYSTEM_FONTS),
    [discoveredFonts, customFonts],
  );
  const fontOptions = useMemo(() => fontFamilyOptions(fonts), [fonts]);
  const presets = useMemo(() => [...BUILT_IN_PRESETS, ...customPresets], [customPresets]);

  const sampleSection = useMemo(() => createSampleSection(sectionType), [sectionType]);
  const previewSection = useMemo<ExperienceSectionDto>(() => {
    if (sectionSelection === SAMPLE_SECTION_ID) return sampleSection;
    if (sectionSelection) {
      const chosen = fetchedSections.find((section) => section.id === sectionSelection);
      if (chosen) return chosen;
    }
    const matching = fetchedSections.find((section) => section.type === sectionType);
    return matching ?? sampleSection;
  }, [fetchedSections, sampleSection, sectionSelection, sectionType]);

  const effectiveSectionId =
    previewSection.id === sampleSection.id ? SAMPLE_SECTION_ID : previewSection.id;

  const pageOptions = useMemo(() => {
    const options = [...DEFAULT_PREVIEW_PAGES];
    if (project?.targetPageSlug && !options.some((page) => page.slug === project.targetPageSlug)) {
      options.push({ slug: project.targetPageSlug, label: project.targetPageSlug });
    }
    return options;
  }, [project?.targetPageSlug]);

  // Only widgets the selected page can host are offered in the Section type
  // dropdown. A legacy project whose current type is not on the page keeps its
  // value selectable so opening it never silently changes its configuration.
  const sectionTypeOptions = useMemo(() => {
    const options = sectionTypeOptionsForPage(project?.targetPageSlug);
    const currentType = project?.sectionType;
    if (currentType && !options.some((option) => option.value === currentType)) {
      options.push({
        value: currentType,
        label: `${sectionTypeLabel(currentType)} (not available on this page)`,
      });
    }
    return options;
  }, [project?.targetPageSlug, project?.sectionType]);

  const activeLayer = useMemo<TypographyLayer | null>(() => {
    if (!project) return null;
    return project.layers.find((layer) => layer.id === project.activeLayerId) ?? project.layers[0] ?? null;
  }, [project]);

  const canUndo = (state?.past.length ?? 0) > 0;
  const canRedo = (state?.future.length ?? 0) > 0;
  const saveState = project ? projectSaveState(project) : "draft";
  const appliedState = project ? projectAppliedState(project) : "never";

  // -------------------------------------------------------------------------
  // History + persistence
  // -------------------------------------------------------------------------

  const commit = useCallback(
    (updater: (current: FontStudioProject) => FontStudioProject, history = true): void => {
      setState((current) => {
        if (!current) return current;
        const next = updater(current.project);
        if (next === current.project) return current;
        upsertProject(next);
        return {
          project: next,
          past: history
            ? [...current.past.slice(-(MAX_HISTORY - 1)), snapshotOf(current.project)]
            : current.past,
          future: history ? [] : current.future,
        };
      });
    },
    [],
  );

  const undo = useCallback((): void => {
    setState((current) => {
      if (!current || current.past.length === 0) return current;
      const previous = current.past[current.past.length - 1]!;
      const restored = applySnapshot(current.project, previous);
      upsertProject(restored);
      return {
        project: restored,
        past: current.past.slice(0, -1),
        future: [...current.future, snapshotOf(current.project)].slice(-MAX_HISTORY),
      };
    });
  }, []);

  const redo = useCallback((): void => {
    setState((current) => {
      if (!current || current.future.length === 0) return current;
      const next = current.future[current.future.length - 1]!;
      const restored = applySnapshot(current.project, next);
      upsertProject(restored);
      return {
        project: restored,
        past: [...current.past, snapshotOf(current.project)].slice(-MAX_HISTORY),
        future: current.future.slice(0, -1),
      };
    });
  }, []);

  const handleSave = useCallback((): void => {
    setState((current) => {
      if (!current) return current;
      const saved = saveProjectDraft(current.project);
      return { ...current, project: saved };
    });
    notify("success", "Project saved. Applied typography is unchanged until you choose Apply Changes.");
  }, [notify]);

  const handleApply = useCallback((): void => {
    setState((current) => {
      if (!current) return current;
      const applied = applyProjectTypography(current.project);
      return { ...current, project: applied };
    });
    notify(
      "success",
      "Applied. Typography saved to this browser's applied registry — it is not synced to OTT clients yet.",
    );
  }, [notify]);

  // Keyboard shortcuts: Ctrl/Cmd+S saves, Ctrl/Cmd+Z undoes, Shift+Z / Y redoes.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      const mod = event.ctrlKey || event.metaKey;
      if (!mod) return;
      const key = event.key.toLowerCase();
      if (key === "s") {
        event.preventDefault();
        if (state) handleSave();
        return;
      }
      const target = event.target as HTMLElement | null;
      const typing =
        !!target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (typing) return;
      if (key === "z" && !event.shiftKey) {
        event.preventDefault();
        undo();
      } else if ((key === "z" && event.shiftKey) || key === "y") {
        event.preventDefault();
        redo();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleSave, redo, state, undo]);

  // -------------------------------------------------------------------------
  // Editing handlers
  // -------------------------------------------------------------------------

  const handleSelectLayer = useCallback(
    (layerId: FontStudioRoleId): void => {
      commit((current) => ({ ...current, activeLayerId: layerId }), false);
    },
    [commit],
  );

  const handlePatch = useCallback(
    (patch: Partial<TypographyConfig>): void => {
      commit((current) => {
        const layer = current.layers.find((item) => item.id === current.activeLayerId);
        if (!layer || layer.locked) return current;
        return {
          ...current,
          updatedAt: new Date().toISOString(),
          layers: current.layers.map((item) =>
            item.id === layer.id
              ? { ...item, config: mergeTypographyConfig(item.config, patch) }
              : item,
          ),
        };
      }, true);
    },
    [commit],
  );

  const handleSampleTextChange = useCallback(
    (text: string): void => {
      commit((current) => ({
        ...current,
        updatedAt: new Date().toISOString(),
        layers: current.layers.map((item) =>
          item.id === current.activeLayerId ? { ...item, sampleText: text } : item,
        ),
      }), false);
    },
    [commit],
  );

  const handleToggleVisible = useCallback(
    (layerId: FontStudioRoleId): void => {
      commit((current) => ({
        ...current,
        updatedAt: new Date().toISOString(),
        layers: current.layers.map((item) =>
          item.id === layerId ? { ...item, visible: !item.visible } : item,
        ),
      }), true);
    },
    [commit],
  );

  const handleToggleLocked = useCallback(
    (layerId: FontStudioRoleId): void => {
      commit((current) => ({
        ...current,
        updatedAt: new Date().toISOString(),
        layers: current.layers.map((item) =>
          item.id === layerId ? { ...item, locked: !item.locked } : item,
        ),
      }), true);
    },
    [commit],
  );

  const handleUnlockLayer = useCallback((): void => {
    commit((current) => ({
      ...current,
      layers: current.layers.map((item) =>
        item.id === current.activeLayerId ? { ...item, locked: false } : item,
      ),
    }), false);
  }, [commit]);

  const handleMoveLayer = useCallback(
    (layerId: FontStudioRoleId, direction: -1 | 1): void => {
      commit((current) => {
        const index = current.layers.findIndex((item) => item.id === layerId);
        const targetIndex = index + direction;
        if (index < 0 || targetIndex < 0 || targetIndex >= current.layers.length) return current;
        const layers = [...current.layers];
        const [moved] = layers.splice(index, 1);
        if (!moved) return current;
        layers.splice(targetIndex, 0, moved);
        return { ...current, layers, updatedAt: new Date().toISOString() };
      }, true);
    },
    [commit],
  );

  const handleResetLayer = useCallback((): void => {
    if (!activeLayer) return;
    const label = activeLayer.label;
    const layerId = activeLayer.id;
    commit((current) => ({
      ...current,
      updatedAt: new Date().toISOString(),
      layers: current.layers.map((item) =>
        item.id === layerId ? { ...item, config: createDefaultTypographyConfig(layerId) } : item,
      ),
    }), true);
    notify("info", `Reset ${label} to the default typography for its role.`);
  }, [activeLayer, commit, notify]);

  const handleSectionTypeChange = useCallback(
    (nextType: ExperienceSectionType): void => {
      commit((current) => ({
        ...current,
        sectionType: nextType,
        targetSectionId: null,
        updatedAt: new Date().toISOString(),
      }), true);
    },
    [commit],
  );

  const handlePageChange = useCallback(
    (slug: string): void => {
      setSectionSelection(null);
      const allowedOnPage = availableSectionTypesForPage(slug);
      const currentType = project?.sectionType;
      const replacementType = starterWidgetForPage(slug);
      commit((current) => {
        const nextType = allowedOnPage.includes(current.sectionType)
          ? current.sectionType
          : replacementType;
        return {
          ...current,
          targetPageSlug: slug,
          sectionType: nextType,
          targetSectionId: null,
          updatedAt: new Date().toISOString(),
        };
      }, false);
      if (currentType && !allowedOnPage.includes(currentType)) {
        notify(
          "info",
          `${sectionTypeLabel(currentType)} is not available on ${pageLabel(slug)}. Switched to ${sectionTypeLabel(replacementType)}.`,
        );
      }
    },
    [commit, notify, project?.sectionType],
  );

  const handleSectionChange = useCallback(
    (value: string): void => {
      setSectionSelection(value);
      commit((current) => ({
        ...current,
        targetSectionId: value === SAMPLE_SECTION_ID ? null : value,
        updatedAt: new Date().toISOString(),
      }), false);
    },
    [commit],
  );

  // -------------------------------------------------------------------------
  // Fonts + presets
  // -------------------------------------------------------------------------

  const handleImportFont = useCallback(
    async (file: File): Promise<void> => {
      setFontNotice(null);
      if (!isAcceptedFontFileName(file.name)) {
        setFontNotice("Unsupported file type. Import a TTF, OTF, WOFF or WOFF2 font.");
        return;
      }
      setFontImportBusy(true);
      try {
        const family = familyFromFontFileName(file.name);
        const duplicates = customFonts.filter(
          (font) =>
            font.fileName.toLowerCase() === file.name.toLowerCase() ||
            font.family.toLowerCase() === family.toLowerCase(),
        );
        for (const duplicate of duplicates) {
          await deleteCustomFontRecord(duplicate.id);
        }
        const record = await saveCustomFontFile(file);
        if (!record) {
          setFontNotice("This browser could not store the font file (IndexedDB is unavailable).");
          return;
        }
        const removedIds = new Set(duplicates.map((font) => font.id));
        const removedFamilies = new Set(duplicates.map((font) => font.family.toLowerCase()));
        setCustomFonts((current) => [
          ...current.filter((font) => !removedIds.has(font.id)),
          record,
        ]);
        await ensureFontLoaded(record);
        commit((current) => {
          const active = current.layers.find((item) => item.id === current.activeLayerId);
          const canEditActive = !!active && !active.locked;
          return {
            ...current,
            updatedAt: new Date().toISOString(),
            layers: current.layers.map((item) => {
              if (canEditActive && item.id === active.id) {
                return {
                  ...item,
                  config: { ...item.config, fontFamily: record.family, fontSource: "custom" },
                };
              }
              if (
                item.config.fontSource === "custom" &&
                removedFamilies.has(item.config.fontFamily.toLowerCase())
              ) {
                return { ...item, config: { ...item.config, fontFamily: record.family } };
              }
              return item;
            }),
          };
        }, true);
        const replaced = duplicates.length > 0 ? " Replaced the earlier import with the same name." : "";
        setFontNotice(`Imported "${record.family}" from ${record.fileName}.${replaced}`);
        notify("success", `Imported font "${record.family}" and assigned it to the selected layer.`);
      } catch {
        setFontNotice("The font file could not be imported. Try another file.");
      } finally {
        setFontImportBusy(false);
      }
    },
    [commit, customFonts, notify],
  );

  const handleRemoveCustomFont = useCallback(
    async (fontId: string): Promise<void> => {
      await deleteCustomFontRecord(fontId);
      setCustomFonts((current) => current.filter((font) => font.id !== fontId));
      setFontNotice("Removed the imported font from this browser.");
    },
    [],
  );

  const handleApplyPreset = useCallback(
    (preset: TypographyPreset): void => {
      if (!activeLayer) return;
      if (activeLayer.locked) {
        notify("warning", `Unlock ${activeLayer.label} before applying a preset.`);
        return;
      }
      commit((current) => {
        const layer = current.layers.find((item) => item.id === current.activeLayerId);
        if (!layer || layer.locked) return current;
        return {
          ...current,
          updatedAt: new Date().toISOString(),
          layers: current.layers.map((item) =>
            item.id === layer.id
              ? { ...item, config: applyPresetConfig(item.config, preset) }
              : item,
          ),
        };
      }, true);
      notify("success", `Applied "${preset.name}" to ${activeLayer.label}.`);
    },
    [activeLayer, commit, notify],
  );

  const handleDeletePreset = useCallback(
    (presetId: string): void => {
      setCustomPresets(deleteCustomPresetRecord(presetId));
      notify("success", "Deleted the custom preset.");
    },
    [notify],
  );

  function openPresetModal(): void {
    if (!activeLayer) return;
    setPresetName(`${activeLayer.label} Preset`);
    setPresetDescription("");
    setPresetCategory("Custom");
    setPresetError(null);
    setPresetModalOpen(true);
  }

  function handleSavePreset(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!activeLayer) return;
    const name = presetName.trim();
    if (!name) {
      setPresetError("Give the preset a name so you can find it in the Presets tab.");
      return;
    }
    const preset = createCustomPreset(name, activeLayer.config, {
      description: presetDescription,
      category: presetCategory,
    });
    setCustomPresets(saveCustomPresetRecord(preset));
    setPresetModalOpen(false);
    notify("success", `Saved preset "${preset.name}" from ${activeLayer.label}.`);
  }

  // Close the preset modal with Escape.
  useEffect(() => {
    if (!presetModalOpen) return;
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") setPresetModalOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [presetModalOpen]);

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  if (!loaded) {
    return (
      <AdminShell title="Font Studio" requiredRoles={["content_editor", "super_admin"]}>
        <div className="fs-page fs-editor-page">
          <p className="fs-empty">Loading project…</p>
        </div>
      </AdminShell>
    );
  }

  if (!project || !activeLayer) {
    return (
      <AdminShell title="Font Studio" requiredRoles={["content_editor", "super_admin"]}>
        <div className="fs-page fs-editor-page">
          <section className="fs-empty-card">
            <h1>Project not found</h1>
            <p>
              This Font Studio project does not exist in this browser, or it was deleted. Projects
              are stored per browser, so a project created elsewhere will not appear here.
            </p>
            <Link href="/experience/font-studio" className="fs-btn fs-btn--primary">
              Back to Font Studio
            </Link>
          </section>
        </div>
      </AdminShell>
    );
  }

  const saveTone =
    saveState === "saved" ? "success" : saveState === "modified" ? "warning" : "muted";
  const appliedTone =
    appliedState === "applied" ? "success" : appliedState === "outdated" ? "warning" : "muted";
  const previewKind = previewKindForSection(previewSection);
  const activeIndex = project.layers.findIndex((layer) => layer.id === activeLayer.id);

  return (
    <AdminShell title="Font Studio" requiredRoles={["content_editor", "super_admin"]}>
      <div className="fs-page fs-editor-page">
        <header className="fs-editor-toolbar" aria-label="Project toolbar">
          <div className="fs-editor-toolbar-main">
            <Link href="/experience/font-studio" className="fs-btn fs-btn--ghost fs-btn--sm fs-back-link">
              ← All projects
            </Link>
            <div className="fs-name-field">
              <label className="fs-sr-only" htmlFor="fs-project-name">
                Project name
              </label>
              <input
                id="fs-project-name"
                className="fs-name-input"
                type="text"
                value={project.name}
                maxLength={80}
                aria-label="Project name"
                onChange={(event) =>
                  commit((current) => ({
                    ...current,
                    name: event.target.value,
                    updatedAt: new Date().toISOString(),
                  }), false)
                }
              />
              <span className="fs-save-state" data-state={saveState} role="status">
                {saveStateText(project)}
              </span>
            </div>
          </div>
          <div className="fs-editor-toolbar-controls">
            <div className="fs-field fs-field--inline">
              <label className="fs-field-label" htmlFor="fs-section-type">
                Section type
              </label>
              <select
                id="fs-section-type"
                className="fs-select"
                value={project.sectionType}
                onChange={(event) =>
                  handleSectionTypeChange(event.target.value as ExperienceSectionType)
                }
              >
                {sectionTypeOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="fs-segmented" role="group" aria-label="Preview device">
              {PREVIEW_DEVICE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className="fs-btn fs-btn--ghost fs-btn--sm"
                  aria-pressed={device === option.value}
                  onClick={() => setDevice(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <div className="fs-status-row">
            <span className="fs-badge fs-badge--info" title="The preview always shows the live working draft.">
              Preview · Live draft
            </span>
            <span className={`fs-badge fs-badge--${saveTone}`}>{`Saved · ${
              saveState === "draft" ? "Draft" : saveState === "modified" ? "Modified" : "Saved"
            }`}</span>
            <span className={`fs-badge fs-badge--${appliedTone}`}>{`Applied · ${appliedStateLabel(project)}`}</span>
            <span className="fs-status-note">
              Preview is live · Saved is your draft checkpoint · Applied is the browser registry
              snapshot (not synced to OTT clients).
            </span>
          </div>
        </header>

        {notice ? <Toast tone={notice.tone} message={notice.message} /> : null}

        <div className="fs-editor-workspace fs-editor-grid">
          <section className="fs-editor-center" aria-label="Preview workspace">
        <section className="fs-preview-card" aria-label="Live section preview">
          <div className="fs-preview-card-head">
            <div className="fs-preview-card-title">
              <p className="fs-eyebrow">Live section preview</p>
              <h2>{previewSection.title || "Untitled section"}</h2>
              <p className="fs-preview-card-sub">
                {sectionTypeLabel(previewSection.type)} ·{" "}
                {previewKind === "blocks"
                  ? "OTT-style blocks"
                  : previewKind === "slider"
                    ? "Client card-rail slider"
                    : "Shared OTT component"}{" "}
                · {pageLabel(project.targetPageSlug)}
              </p>
            </div>
            <div className="fs-preview-selectors">
              <div className="fs-field fs-field--inline">
                <label className="fs-field-label" htmlFor="fs-preview-page">
                  Page
                </label>
                <select
                  id="fs-preview-page"
                  className="fs-select"
                  value={project.targetPageSlug ?? "home"}
                  onChange={(event) => handlePageChange(event.target.value)}
                >
                  {pageOptions.map((page) => (
                    <option key={page.slug} value={page.slug}>
                      {page.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="fs-field fs-field--inline">
                <label className="fs-field-label" htmlFor="fs-preview-section">
                  Section
                </label>
                <select
                  id="fs-preview-section"
                  className="fs-select"
                  value={effectiveSectionId}
                  onChange={(event) => handleSectionChange(event.target.value)}
                >
                  {fetchedSections.map((section) => (
                    <option key={section.id} value={section.id}>
                      {section.title || "Untitled section"} · {sectionTypeLabel(section.type)}
                    </option>
                  ))}
                  <option value={SAMPLE_SECTION_ID}>
                    Sample section · {sectionTypeLabel(sectionType)}
                  </option>
                </select>
              </div>
            </div>
          </div>
          <div className="fs-preview-stage">
            <FontStudioPreview section={previewSection} layers={project.layers} device={device} />
          </div>
        </section>
          </section>

          <section className="fs-editor-left" aria-label="Typography layers">
            <div className="fs-panel fs-panel--cards">
              <div className="fs-panel-head">
                <div>
                  <h2>Font preview cards</h2>
                  <p>Select a layer to edit it. Each card shows its live typography.</p>
                </div>
                <span className="fs-badge fs-badge--muted">
                  {project.layers.filter((layer) => layer.visible).length} visible ·{" "}
                  {project.layers.length} layers
                </span>
              </div>
              <div className="fs-font-cards" role="list" aria-label="Font preview cards">
                {project.layers.map((layer) => {
                  const isActive = layer.id === activeLayer.id;
                  const meta = fontOptions.find(
                    (option) => option.family.toLowerCase() === layer.config.fontFamily.toLowerCase(),
                  );
                  return (
                    <div
                      key={layer.id}
                      role="listitem"
                      className={`fs-font-card${isActive ? " is-active" : ""}${
                        layer.visible ? "" : " is-hidden"
                      }`}
                    >
                      <button
                        type="button"
                        className="fs-font-card-select"
                        aria-pressed={isActive}
                        aria-label={`Edit ${layer.label} layer`}
                        onClick={() => handleSelectLayer(layer.id)}
                      >
                        <span className="fs-font-card-meta">
                          <span className="fs-font-card-role">{layer.label}</span>
                          <span className="fs-font-card-tags">
                            {layer.config.fontFamily} · {layer.config.fontWeight} ·{" "}
                            {layer.config.fontSize}px ·{" "}
                            {fontSourceLabel(meta?.source ?? layer.config.fontSource)}
                          </span>
                        </span>
                        <span
                          className={`fs-font-card-sample ${hoverEffectClass(layer.config.hoverEffect)}`}
                          style={typographyConfigToStyle(layer.config)}
                        >
                          {layer.sampleText || layer.label}
                        </span>
                      </button>
                      <div className="fs-font-card-controls">
                        <button
                          type="button"
                          className="fs-icon-btn"
                          aria-label={`${layer.visible ? "Hide" : "Show"} ${layer.label} layer`}
                          aria-pressed={layer.visible}
                          onClick={() => handleToggleVisible(layer.id)}
                        >
                          {layer.visible ? "Visible" : "Hidden"}
                        </button>
                        <button
                          type="button"
                          className="fs-icon-btn"
                          aria-label={`${layer.locked ? "Unlock" : "Lock"} ${layer.label} layer`}
                          aria-pressed={layer.locked}
                          onClick={() => handleToggleLocked(layer.id)}
                        >
                          {layer.locked ? "Locked" : "Lock"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="fs-panel fs-panel--layers">
              <div className="fs-panel-head">
                <div>
                  <h2>Layers</h2>
                  <p>Stacking order, visibility and lock state for every text layer.</p>
                </div>
              </div>
              <ol className="fs-layer-list" aria-label="Layer order">
                {project.layers.map((layer, index) => (
                  <li
                    key={layer.id}
                    className={`fs-layer-row${layer.id === activeLayer.id ? " is-active" : ""}${
                      layer.visible ? "" : " is-hidden"
                    }`}
                  >
                    <button
                      type="button"
                      className="fs-layer-name"
                      aria-current={layer.id === activeLayer.id ? "true" : undefined}
                      onClick={() => handleSelectLayer(layer.id)}
                    >
                      <span className="fs-layer-index">{index + 1}</span>
                      <span>{layer.label}</span>
                    </button>
                    <div className="fs-layer-actions">
                      <button
                        type="button"
                        className="fs-icon-btn"
                        aria-label={`Move ${layer.label} up`}
                        disabled={index === 0}
                        onClick={() => handleMoveLayer(layer.id, -1)}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className="fs-icon-btn"
                        aria-label={`Move ${layer.label} down`}
                        disabled={index === project.layers.length - 1}
                        onClick={() => handleMoveLayer(layer.id, 1)}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        className="fs-icon-btn"
                        aria-label={`${layer.visible ? "Hide" : "Show"} ${layer.label} layer`}
                        aria-pressed={layer.visible}
                        onClick={() => handleToggleVisible(layer.id)}
                      >
                        {layer.visible ? "Visible" : "Hidden"}
                      </button>
                      <button
                        type="button"
                        className="fs-icon-btn"
                        aria-label={`${layer.locked ? "Unlock" : "Lock"} ${layer.label} layer`}
                        aria-pressed={layer.locked}
                        onClick={() => handleToggleLocked(layer.id)}
                      >
                        {layer.locked ? "Locked" : "Lock"}
                      </button>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          <aside className="fs-editor-right" aria-label="Editing wizard">
            <FontEditingWizard
              layer={activeLayer}
              fonts={fonts}
              fontOptions={fontOptions}
              customFonts={customFonts}
              presets={presets}
              fontImportBusy={fontImportBusy}
              fontNotice={fontNotice}
              onPatch={handlePatch}
              onSampleTextChange={handleSampleTextChange}
              onImportFont={(file) => void handleImportFont(file)}
              onRemoveCustomFont={(fontId) => void handleRemoveCustomFont(fontId)}
              onApplyPreset={handleApplyPreset}
              onDeletePreset={handleDeletePreset}
              onUnlockLayer={handleUnlockLayer}
              activeTab={activeTab}
              onActiveTabChange={setActiveTab}
            />
          </aside>
        </div>

        <footer className="fs-editor-footer" aria-label="Editor actions">
          <div className="fs-footer-group">
            <button
              type="button"
              className="fs-btn fs-btn--ghost"
              disabled={!canUndo}
              onClick={undo}
            >
              Undo
            </button>
            <button
              type="button"
              className="fs-btn fs-btn--ghost"
              disabled={!canRedo}
              onClick={redo}
            >
              Redo
            </button>
            <button
              type="button"
              className="fs-btn fs-btn--ghost"
              disabled={activeLayer.locked}
              onClick={handleResetLayer}
            >
              Reset layer
            </button>
            <button
              type="button"
              className="fs-btn fs-btn--ghost"
              onClick={openPresetModal}
            >
              Save Preset
            </button>
          </div>
          <div className="fs-footer-group fs-footer-group--end">
            <span className="fs-footer-hint">
              {activeLayer.label} · tab {WIZARD_TABS.findIndex((tab) => tab.id === activeTab) + 1} of{" "}
              {WIZARD_TABS.length}
              {activeIndex >= 0 ? ` · layer ${activeIndex + 1} of ${project.layers.length}` : ""}
            </span>
            <button
              type="button"
              className="fs-btn fs-btn--secondary"
              onClick={handleApply}
            >
              Apply Changes
            </button>
            <button
              type="button"
              className="fs-btn fs-btn--primary"
              onClick={handleSave}
            >
              Save Project
            </button>
          </div>
        </footer>

        {presetModalOpen ? (
          <div className="fs-modal-backdrop">
            <div
              className="fs-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="fs-save-preset-title"
            >
              <div className="fs-modal-head">
                <h2 id="fs-save-preset-title">Save Preset</h2>
                <button
                  type="button"
                  className="fs-btn fs-btn--ghost fs-btn--sm"
                  aria-label="Close save preset dialog"
                  onClick={() => setPresetModalOpen(false)}
                >
                  Close
                </button>
              </div>
              <form className="fs-modal-body" onSubmit={handleSavePreset}>
                <p className="fs-modal-text">
                  Stores the current typography of <strong>{activeLayer.label}</strong> as a reusable
                  preset in the Presets tab of this browser.
                </p>
                <div className="fs-field">
                  <label className="fs-field-label" htmlFor="fs-preset-name">
                    Preset name
                  </label>
                  <input
                    id="fs-preset-name"
                    className="fs-text-input"
                    type="text"
                    value={presetName}
                    maxLength={80}
                    autoFocus
                    onChange={(event) => setPresetName(event.target.value)}
                  />
                </div>
                <div className="fs-field">
                  <label className="fs-field-label" htmlFor="fs-preset-description">
                    Description
                  </label>
                  <textarea
                    id="fs-preset-description"
                    className="fs-text-input fs-textarea"
                    rows={2}
                    value={presetDescription}
                    maxLength={200}
                    placeholder="Optional — defaults to font, weight and size."
                    onChange={(event) => setPresetDescription(event.target.value)}
                  />
                </div>
                <div className="fs-field">
                  <label className="fs-field-label" htmlFor="fs-preset-category">
                    Category
                  </label>
                  <select
                    id="fs-preset-category"
                    className="fs-select"
                    value={presetCategory}
                    onChange={(event) => setPresetCategory(event.target.value)}
                  >
                    {PRESET_CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>
                {presetError ? (
                  <p className="fs-form-error" role="alert">
                    {presetError}
                  </p>
                ) : null}
                <div className="fs-modal-foot">
                  <button
                    type="button"
                    className="fs-btn fs-btn--ghost"
                    onClick={() => setPresetModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="fs-btn fs-btn--primary">
                    Save Preset
                  </button>
                </div>
              </form>
            </div>
          </div>
        ) : null}
      </div>
    </AdminShell>
  );
}
