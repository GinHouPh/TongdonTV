"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent, type JSX } from "react";
import type { ExperienceSectionType } from "@tongdontv/react-shared-models";
import { Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { FontStudioPreview } from "@/components/font-studio/font-preview";
import { availableSectionTypesForPage, starterWidgetForPage } from "@/lib/experience-helpers";
import {
  DEFAULT_PREVIEW_PAGES,
  PREVIEW_DEVICE_OPTIONS,
  SECTION_TYPE_OPTIONS,
  createSampleSection,
  sectionTypeOptionsForPage,
  type PreviewDevice,
} from "@/lib/font-studio/defaults";
import { typographyConfigToStyle } from "@/lib/font-studio/engine";
import { ensureFontsLoaded, fetchDiscoveredFonts } from "@/lib/font-studio/fonts";
import {
  createProjectRecord,
  deleteProjectRecord,
  duplicateProjectRecord,
  listCustomFontRecords,
  loadProjects,
  projectAppliedState,
  projectSaveState,
  setProjectArchived,
} from "@/lib/font-studio/storage";
import type { FontStudioProject } from "@/lib/font-studio/types";

const STATUS_FILTERS = [
  { value: "all", label: "All projects" },
  { value: "draft", label: "Draft" },
  { value: "saved", label: "Saved" },
  { value: "modified", label: "Modified" },
  { value: "applied", label: "Applied" },
  { value: "archived", label: "Archived" },
] as const;

type StatusFilter = (typeof STATUS_FILTERS)[number]["value"];

const SORT_OPTIONS = [
  { value: "updated_desc", label: "Recently updated" },
  { value: "created_desc", label: "Newest first" },
  { value: "name_asc", label: "Name A–Z" },
  { value: "name_desc", label: "Name Z–A" },
] as const;

type SortKey = (typeof SORT_OPTIONS)[number]["value"];

function sectionLabel(type: ExperienceSectionType): string {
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

function matchesStatus(project: FontStudioProject, filter: StatusFilter): boolean {
  if (filter === "all") return true;
  if (filter === "archived") return project.archived;
  if (project.archived) return false;
  if (filter === "applied") return projectAppliedState(project) !== "never";
  return projectSaveState(project) === filter;
}

interface SaveBadge {
  label: string;
  tone: "muted" | "success" | "warning";
}

function saveBadge(project: FontStudioProject): SaveBadge {
  const state = projectSaveState(project);
  if (state === "draft") return { label: "Draft", tone: "muted" };
  if (state === "saved") return { label: "Saved", tone: "success" };
  return { label: "Modified", tone: "warning" };
}

interface NewProjectDraft {
  name: string;
  description: string;
  sectionType: ExperienceSectionType;
  targetPageSlug: string;
}

const EMPTY_NEW_PROJECT: NewProjectDraft = {
  name: "",
  description: "",
  sectionType: "main_banner",
  targetPageSlug: "home",
};

export default function FontStudioProjectsPage(): JSX.Element {
  const router = useRouter();
  const [projects, setProjects] = useState<FontStudioProject[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sortKey, setSortKey] = useState<SortKey>("updated_desc");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [notice, setNotice] = useState<{ tone: "success" | "info" | "danger"; message: string } | null>(null);
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newDraft, setNewDraft] = useState<NewProjectDraft>(EMPTY_NEW_PROJECT);
  const [newError, setNewError] = useState<string | null>(null);
  const [deleteIds, setDeleteIds] = useState<string[] | null>(null);
  const [previewProject, setPreviewProject] = useState<FontStudioProject | null>(null);
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>("desktop");

  // Section type choices follow the selected target page, like the editor.
  const newSectionTypeOptions = useMemo(
    () => sectionTypeOptionsForPage(newDraft.targetPageSlug),
    [newDraft.targetPageSlug],
  );

  function refresh(): void {
    setProjects(loadProjects());
  }

  useEffect(() => {
    refresh();
    setLoaded(true);
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key !== "Escape") return;
      setNewModalOpen(false);
      setDeleteIds(null);
      setPreviewProject(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const visibleProjects = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = projects.filter((project) => {
      if (!matchesStatus(project, statusFilter)) return false;
      if (!query) return true;
      return (
        project.name.toLowerCase().includes(query) ||
        project.description.toLowerCase().includes(query) ||
        sectionLabel(project.sectionType).toLowerCase().includes(query) ||
        pageLabel(project.targetPageSlug).toLowerCase().includes(query)
      );
    });
    const sorted = [...filtered];
    sorted.sort((a, b) => {
      switch (sortKey) {
        case "name_asc":
          return a.name.localeCompare(b.name);
        case "name_desc":
          return b.name.localeCompare(a.name);
        case "created_desc":
          return b.createdAt.localeCompare(a.createdAt);
        default:
          return b.updatedAt.localeCompare(a.updatedAt);
      }
    });
    return sorted;
  }, [projects, search, statusFilter, sortKey]);

  const visibleIds = useMemo(() => visibleProjects.map((project) => project.id), [visibleProjects]);
  const selectedVisibleCount = visibleIds.filter((id) => selectedIds.includes(id)).length;
  const allVisibleSelected = visibleIds.length > 0 && selectedVisibleCount === visibleIds.length;
  const selectedProjects = projects.filter((project) => selectedIds.includes(project.id));

  function toggleSelected(id: string): void {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  function toggleSelectAll(): void {
    setSelectedIds((current) => {
      if (allVisibleSelected) return current.filter((id) => !visibleIds.includes(id));
      return Array.from(new Set([...current, ...visibleIds]));
    });
  }

  function handleBulkArchive(archived: boolean): void {
    for (const project of selectedProjects) setProjectArchived(project.id, archived);
    refresh();
    setSelectedIds([]);
    setNotice({
      tone: "success",
      message: archived
        ? `Archived ${selectedProjects.length} project${selectedProjects.length === 1 ? "" : "s"}.`
        : `Restored ${selectedProjects.length} project${selectedProjects.length === 1 ? "" : "s"}.`,
    });
  }

  function handleDuplicate(project: FontStudioProject): void {
    const copy = duplicateProjectRecord(project.id);
    if (!copy) {
      setNotice({ tone: "danger", message: "Project could not be duplicated." });
      return;
    }
    refresh();
    setNotice({ tone: "success", message: `Created "${copy.name}" as a new draft.` });
  }

  function handleArchive(project: FontStudioProject, archived: boolean): void {
    setProjectArchived(project.id, archived);
    refresh();
    setNotice({
      tone: "success",
      message: archived ? `Archived "${project.name}".` : `Restored "${project.name}".`,
    });
  }

  function handleConfirmDelete(): void {
    if (!deleteIds) return;
    const count = deleteIds.length;
    for (const id of deleteIds) deleteProjectRecord(id);
    setSelectedIds((current) => current.filter((id) => !deleteIds.includes(id)));
    if (previewProject && deleteIds.includes(previewProject.id)) setPreviewProject(null);
    setDeleteIds(null);
    refresh();
    setNotice({ tone: "success", message: `Deleted ${count} project${count === 1 ? "" : "s"}.` });
  }

  function handleCreateProject(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const name = newDraft.name.trim();
    if (!name) {
      setNewError("Give the project a name so it is easy to find later.");
      return;
    }
    const project = createProjectRecord({
      name,
      description: newDraft.description,
      sectionType: newDraft.sectionType,
      targetPageSlug: newDraft.targetPageSlug,
    });
    setNewDraft(EMPTY_NEW_PROJECT);
    setNewError(null);
    setNewModalOpen(false);
    router.push(`/experience/font-studio/${project.id}`);
  }

  async function handleOpenPreview(project: FontStudioProject): Promise<void> {
    setPreviewProject(project);
    setPreviewDevice("desktop");
    try {
      const [discovered, custom] = await Promise.all([fetchDiscoveredFonts(), listCustomFontRecords()]);
      const used = new Set(project.layers.map((layer) => layer.config.fontFamily.toLowerCase()));
      const matching = [...discovered, ...custom].filter((font) =>
        used.has(font.family.toLowerCase()),
      );
      await ensureFontsLoaded(matching);
    } catch {
      // Font loading is best-effort; fallback stacks still render the preview.
    }
  }

  function togglePreviewDevice(device: PreviewDevice): void {
    setPreviewDevice(device);
  }

  const deleteNames = deleteIds
    ? projects
        .filter((project) => deleteIds.includes(project.id))
        .map((project) => project.name)
    : [];

  return (
    <AdminShell title="Font Studio" requiredRoles={["content_editor", "super_admin"]}>
      <div className="fs-page fs-projects-page">
        <header className="fs-page-head">
          <div className="fs-page-head-text">
            <p className="fs-eyebrow">App Experience</p>
            <h1>Font Studio</h1>
            <p className="fs-page-sub">
              Build reusable typography projects for OTT sections, preview every layer live, and
              save presets for the whole team. Projects, presets and the applied registry are stored
              in this browser.
            </p>
          </div>
          <div className="fs-page-head-actions">
            <button
              type="button"
              className="fs-btn fs-btn--primary"
              onClick={() => {
                setNewDraft(EMPTY_NEW_PROJECT);
                setNewError(null);
                setNewModalOpen(true);
              }}
            >
              New Project
            </button>
          </div>
        </header>

        {notice ? <Toast tone={notice.tone} message={notice.message} /> : null}

        <section className="fs-toolbar-card" aria-label="Project filters">
          <div className="fs-toolbar-row">
            <div className="fs-search-wrap">
              <label className="fs-sr-only" htmlFor="fs-project-search">
                Search projects
              </label>
              <input
                id="fs-project-search"
                className="fs-text-input fs-search-input"
                type="search"
                placeholder="Search by name, description, section type or page"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <div className="fs-toolbar-controls">
              <div className="fs-field fs-field--inline">
                <label className="fs-field-label" htmlFor="fs-project-status">
                  Status
                </label>
                <select
                  id="fs-project-status"
                  className="fs-select"
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
                >
                  {STATUS_FILTERS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="fs-field fs-field--inline">
                <label className="fs-field-label" htmlFor="fs-project-sort">
                  Sort
                </label>
                <select
                  id="fs-project-sort"
                  className="fs-select"
                  value={sortKey}
                  onChange={(event) => setSortKey(event.target.value as SortKey)}
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="fs-view-toggle" role="group" aria-label="Project layout">
                <button
                  type="button"
                  className="fs-btn fs-btn--ghost fs-btn--sm"
                  aria-pressed={viewMode === "grid"}
                  onClick={() => setViewMode("grid")}
                >
                  Grid
                </button>
                <button
                  type="button"
                  className="fs-btn fs-btn--ghost fs-btn--sm"
                  aria-pressed={viewMode === "list"}
                  onClick={() => setViewMode("list")}
                >
                  List
                </button>
              </div>
            </div>
          </div>

          <div className="fs-bulk-bar">
            <label className="fs-toggle">
              <input
                type="checkbox"
                checked={allVisibleSelected}
                disabled={visibleIds.length === 0}
                onChange={toggleSelectAll}
              />
              <span>
                Select all{visibleIds.length > 0 ? ` (${visibleIds.length})` : ""}
              </span>
            </label>
            <span className="fs-bulk-count" role="status">
              {selectedIds.length} selected
            </span>
            <div className="fs-bulk-actions">
              <button
                type="button"
                className="fs-btn fs-btn--ghost fs-btn--sm"
                disabled={selectedIds.length === 0}
                onClick={() => handleBulkArchive(true)}
              >
                Archive selected
              </button>
              <button
                type="button"
                className="fs-btn fs-btn--ghost fs-btn--sm"
                disabled={selectedIds.length === 0}
                onClick={() => handleBulkArchive(false)}
              >
                Restore selected
              </button>
              <button
                type="button"
                className="fs-btn fs-btn--danger fs-btn--sm"
                disabled={selectedIds.length === 0}
                onClick={() => setDeleteIds([...selectedIds])}
              >
                Delete selected
              </button>
            </div>
          </div>
        </section>

        {!loaded ? (
          <p className="fs-empty">Loading projects…</p>
        ) : projects.length === 0 ? (
          <section className="fs-empty-card">
            <h2>No font projects yet</h2>
            <p>
              Create your first project to tune section typography layer by layer, preview it on a
              real OTT section, and apply the result to your workspace registry.
            </p>
            <button
              type="button"
              className="fs-btn fs-btn--primary"
              onClick={() => {
                setNewDraft(EMPTY_NEW_PROJECT);
                setNewError(null);
                setNewModalOpen(true);
              }}
            >
              New Project
            </button>
          </section>
        ) : visibleProjects.length === 0 ? (
          <p className="fs-empty">No projects match the current search or status filter.</p>
        ) : (
          <ul
            className={viewMode === "grid" ? "fs-project-grid" : "fs-project-list"}
            aria-label="Font Studio projects"
          >
            {visibleProjects.map((project) => {
              const save = saveBadge(project);
              const applied = projectAppliedState(project);
              const selected = selectedIds.includes(project.id);
              const titleLayer =
                project.layers.find((layer) => layer.id === "sectionTitle") ?? project.layers[0];
              return (
                <li
                  key={project.id}
                  className={`fs-project-card${selected ? " is-selected" : ""}${
                    project.archived ? " is-archived" : ""
                  }`}
                >
                  <div className="fs-project-card-head">
                    <label className="fs-card-check">
                      <input
                        type="checkbox"
                        checked={selected}
                        aria-label={`Select ${project.name}`}
                        onChange={() => toggleSelected(project.id)}
                      />
                    </label>
                    <div
                      className="fs-project-thumb"
                      aria-hidden="true"
                      style={titleLayer ? typographyConfigToStyle(titleLayer.config) : undefined}
                    >
                      Aa
                    </div>
                    <div className="fs-project-card-title">
                      <h2>{project.name}</h2>
                      <p>{project.description || "No description yet."}</p>
                    </div>
                  </div>

                  <div className="fs-badge-row">
                    <span className={`fs-badge fs-badge--${save.tone}`}>{save.label}</span>
                    {applied === "applied" ? (
                      <span className="fs-badge fs-badge--success">Applied</span>
                    ) : null}
                    {applied === "outdated" ? (
                      <span className="fs-badge fs-badge--warning">Apply outdated</span>
                    ) : null}
                    {project.archived ? <span className="fs-badge fs-badge--muted">Archived</span> : null}
                    <span className="fs-badge fs-badge--muted">{sectionLabel(project.sectionType)}</span>
                  </div>

                  <dl className="fs-project-meta">
                    <div>
                      <dt>Target page</dt>
                      <dd>{pageLabel(project.targetPageSlug)}</dd>
                    </div>
                    <div>
                      <dt>Layers</dt>
                      <dd>{project.layers.length}</dd>
                    </div>
                    <div>
                      <dt>Updated</dt>
                      <dd>{formatWhen(project.updatedAt)}</dd>
                    </div>
                    <div>
                      <dt>Saved</dt>
                      <dd>{formatWhen(project.savedAt)}</dd>
                    </div>
                  </dl>

                  <div className="fs-project-actions">
                    <Link
                      href={`/experience/font-studio/${project.id}`}
                      className="fs-btn fs-btn--primary fs-btn--sm"
                    >
                      {project.archived ? "Open" : "Edit project"}
                    </Link>
                    <button
                      type="button"
                      className="fs-btn fs-btn--ghost fs-btn--sm"
                      onClick={() => void handleOpenPreview(project)}
                    >
                      Preview
                    </button>
                    <button
                      type="button"
                      className="fs-btn fs-btn--ghost fs-btn--sm"
                      onClick={() => handleDuplicate(project)}
                    >
                      Duplicate
                    </button>
                    <button
                      type="button"
                      className="fs-btn fs-btn--ghost fs-btn--sm"
                      onClick={() => handleArchive(project, !project.archived)}
                    >
                      {project.archived ? "Restore" : "Archive"}
                    </button>
                    <button
                      type="button"
                      className="fs-btn fs-btn--danger fs-btn--sm"
                      onClick={() => setDeleteIds([project.id])}
                    >
                      Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {newModalOpen ? (
          <div className="fs-modal-backdrop">
            <div
              className="fs-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="fs-new-project-title"
            >
              <div className="fs-modal-head">
                <h2 id="fs-new-project-title">New Font Project</h2>
                <button
                  type="button"
                  className="fs-btn fs-btn--ghost fs-btn--sm"
                  aria-label="Close new project dialog"
                  onClick={() => setNewModalOpen(false)}
                >
                  Close
                </button>
              </div>
              <form className="fs-modal-body" onSubmit={handleCreateProject}>
                <div className="fs-field">
                  <label className="fs-field-label" htmlFor="fs-new-name">
                    Project name
                  </label>
                  <input
                    id="fs-new-name"
                    className="fs-text-input"
                    type="text"
                    value={newDraft.name}
                    maxLength={80}
                    autoFocus
                    placeholder="e.g. Home Hero — Cinematic"
                    onChange={(event) =>
                      setNewDraft((current) => ({ ...current, name: event.target.value }))
                    }
                  />
                </div>
                <div className="fs-field">
                  <label className="fs-field-label" htmlFor="fs-new-description">
                    Description
                  </label>
                  <textarea
                    id="fs-new-description"
                    className="fs-text-input fs-textarea"
                    rows={3}
                    value={newDraft.description}
                    maxLength={240}
                    placeholder="What is this typography system for?"
                    onChange={(event) =>
                      setNewDraft((current) => ({ ...current, description: event.target.value }))
                    }
                  />
                </div>
                <div className="fs-field-row">
                  <div className="fs-field">
                    <label className="fs-field-label" htmlFor="fs-new-section-type">
                      Section type
                    </label>
                    <select
                      id="fs-new-section-type"
                      className="fs-select"
                      value={newDraft.sectionType}
                      onChange={(event) =>
                        setNewDraft((current) => ({
                          ...current,
                          sectionType: event.target.value as ExperienceSectionType,
                        }))
                      }
                    >
                      {newSectionTypeOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="fs-field">
                    <label className="fs-field-label" htmlFor="fs-new-page">
                      Target page
                    </label>
                    <select
                      id="fs-new-page"
                      className="fs-select"
                      value={newDraft.targetPageSlug}
                      onChange={(event) => {
                        const slug = event.target.value;
                        setNewDraft((current) => {
                          const allowed = availableSectionTypesForPage(slug);
                          return {
                            ...current,
                            targetPageSlug: slug,
                            sectionType: allowed.includes(current.sectionType)
                              ? current.sectionType
                              : starterWidgetForPage(slug),
                          };
                        });
                      }}
                    >
                      {DEFAULT_PREVIEW_PAGES.map((page) => (
                        <option key={page.slug} value={page.slug}>
                          {page.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                {newError ? (
                  <p className="fs-form-error" role="alert">
                    {newError}
                  </p>
                ) : null}
                <div className="fs-modal-foot">
                  <button
                    type="button"
                    className="fs-btn fs-btn--ghost"
                    onClick={() => setNewModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="fs-btn fs-btn--primary">
                    Create &amp; Open Editor
                  </button>
                </div>
              </form>
            </div>
          </div>
        ) : null}

        {deleteIds ? (
          <div className="fs-modal-backdrop">
            <div
              className="fs-modal fs-modal--sm"
              role="dialog"
              aria-modal="true"
              aria-labelledby="fs-delete-title"
            >
              <div className="fs-modal-head">
                <h2 id="fs-delete-title">
                  Delete {deleteIds.length === 1 ? "project" : `${deleteIds.length} projects`}?
                </h2>
              </div>
              <div className="fs-modal-body">
                <p className="fs-modal-text">
                  {deleteNames.length > 0
                    ? `${deleteNames.join(", ")} will be removed from this browser, along with any applied typography snapshot for ${
                        deleteIds.length === 1 ? "that project" : "those projects"
                      }.`
                    : "The selected projects will be removed from this browser."}
                </p>
                <div className="fs-modal-foot">
                  <button
                    type="button"
                    className="fs-btn fs-btn--ghost"
                    onClick={() => setDeleteIds(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="fs-btn fs-btn--danger"
                    onClick={handleConfirmDelete}
                  >
                    Delete permanently
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {previewProject ? (
          <div className="fs-modal-backdrop">
            <div
              className="fs-modal fs-modal--preview"
              role="dialog"
              aria-modal="true"
              aria-labelledby="fs-preview-title"
            >
              <div className="fs-modal-head">
                <div>
                  <h2 id="fs-preview-title">Preview · {previewProject.name}</h2>
                  <p className="fs-modal-sub">
                    {sectionLabel(previewProject.sectionType)} · {pageLabel(previewProject.targetPageSlug)}
                  </p>
                </div>
                <div className="fs-modal-head-actions">
                  <div className="fs-segmented" role="group" aria-label="Preview device">
                    {PREVIEW_DEVICE_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        className="fs-btn fs-btn--ghost fs-btn--sm"
                        aria-pressed={previewDevice === option.value}
                        onClick={() => togglePreviewDevice(option.value)}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="fs-btn fs-btn--ghost fs-btn--sm"
                    aria-label="Close preview"
                    onClick={() => setPreviewProject(null)}
                  >
                    Close
                  </button>
                </div>
              </div>
              <div className="fs-modal-body fs-modal-body--preview">
                <FontStudioPreview
                  section={createSampleSection(previewProject.sectionType, previewProject.name)}
                  layers={previewProject.layers}
                  device={previewDevice}
                />
              </div>
              <div className="fs-modal-foot">
                <Link
                  href={`/experience/font-studio/${previewProject.id}`}
                  className="fs-btn fs-btn--primary"
                >
                  Open in Editor
                </Link>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </AdminShell>
  );
}
