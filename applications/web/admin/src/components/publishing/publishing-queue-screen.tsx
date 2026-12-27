"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type { TitleDetailDto } from "@tongdontv/react-shared-models";
import { BadgeTag, Button, Card, FooterMetaStrip, Skeleton, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import {
  ApproveCheckIcon,
  FilterSlidersIcon,
  PublishRocketIcon,
  SelectAllIcon,
  SendDraftIcon,
  SendReviewIcon,
} from "@/components/admin-icons";
import { createAdminApiClient } from "@/lib/api";
import { MATURITY_RATINGS, mediaLibraryForType, statusBadgeTone } from "@/lib/content-helpers";

export type PublishingStageKey = "review" | "approve" | "published";
export type QueueStatus = "draft" | "review" | "approved" | "scheduled" | "published";

interface TransitionAction {
  target: QueueStatus;
  label: string;
  bulkLabel: string;
}

interface StageConfig {
  key: PublishingStageKey;
  title: string;
  description: string;
  statuses: readonly QueueStatus[];
  stageLabels: Partial<Record<QueueStatus, string>>;
  rowActions: Partial<Record<QueueStatus, readonly TransitionAction[]>>;
  bulkActions: readonly TransitionAction[];
  supportsScheduleInput?: boolean;
}

const STAGE_CONFIGS: Record<PublishingStageKey, StageConfig> = {
  review: {
    key: "review",
    title: "Review Queue",
    description:
      "Review drafts and submitted titles, approve them for scheduling, or return them to draft.",
    statuses: ["draft", "review"],
    stageLabels: {
      draft: "Draft",
      review: "In Review",
    },
    rowActions: {
      draft: [{ target: "review", label: "Submit Review", bulkLabel: "Submit Review" }],
      review: [
        { target: "approved", label: "Approve", bulkLabel: "Approve" },
        { target: "published", label: "Publish", bulkLabel: "Publish" },
        { target: "draft", label: "Send to Draft", bulkLabel: "Send to Draft" },
      ],
    },
    bulkActions: [
      { target: "review", label: "Submit Review", bulkLabel: "Submit Review" },
      { target: "approved", label: "Approve", bulkLabel: "Approve" },
      { target: "published", label: "Publish", bulkLabel: "Publish" },
      { target: "draft", label: "Send to Draft", bulkLabel: "Send to Draft" },
    ],
  },
  approve: {
    key: "approve",
    title: "Approve & Schedule",
    description:
      "Schedule approved titles with a target publish date/time or publish immediately to the live catalog.",
    statuses: ["approved", "scheduled"],
    stageLabels: {
      approved: "Approved",
      scheduled: "Scheduled",
    },
    rowActions: {
      approved: [
        { target: "published", label: "Publish", bulkLabel: "Publish Now" },
        { target: "scheduled", label: "Schedule", bulkLabel: "Schedule" },
        { target: "draft", label: "Send to Draft", bulkLabel: "Send to Draft" },
      ],
      scheduled: [
        { target: "published", label: "Publish Now", bulkLabel: "Publish Now" },
        { target: "draft", label: "Unschedule", bulkLabel: "Send to Draft" },
      ],
    },
    bulkActions: [
      { target: "scheduled", label: "Schedule", bulkLabel: "Schedule" },
      { target: "published", label: "Publish Now", bulkLabel: "Publish Now" },
      { target: "draft", label: "Send to Draft", bulkLabel: "Send to Draft" },
    ],
    supportsScheduleInput: true,
  },
  published: {
    key: "published",
    title: "Published Catalog",
    description:
      "Live titles currently published to consumer catalogs. Unpublish titles to return them to draft.",
    statuses: ["published"],
    stageLabels: {
      published: "Published",
    },
    rowActions: {
      published: [{ target: "draft", label: "Unpublish", bulkLabel: "Unpublish" }],
    },
    bulkActions: [{ target: "draft", label: "Unpublish", bulkLabel: "Unpublish" }],
  },
};

const MEDIA_TYPE_OPTIONS = [
  { value: "all", label: "All media types" },
  { value: "movie", label: "Movies" },
  { value: "series", label: "TV Shows" },
  { value: "season", label: "Seasons" },
  { value: "episode", label: "Episodes" },
  { value: "live_tv", label: "Live TV" },
  { value: "trailer", label: "Trailers" },
  { value: "audio", label: "Audio" },
  { value: "short", label: "Shorts" },
] as const;

function actionIcon(target: QueueStatus): JSX.Element {
  switch (target) {
    case "review":
      return <SendReviewIcon />;
    case "approved":
      return <ApproveCheckIcon />;
    case "published":
      return <PublishRocketIcon />;
    default:
      return <SendDraftIcon />;
  }
}

function toIsoFromLocal(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed.toISOString();
}

export interface PublishingQueueScreenProps {
  stage: PublishingStageKey;
}

export function PublishingQueueScreen({ stage }: PublishingQueueScreenProps): JSX.Element {
  const config = STAGE_CONFIGS[stage];

  const [titles, setTitles] = useState<TitleDetailDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [transitioningId, setTransitioningId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Search & Filter Mode state
  const [searchQuery, setSearchQuery] = useState("");
  const [filterModeOpen, setFilterModeOpen] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [maturityFilter, setMaturityFilter] = useState<string>("all");
  const [scheduleFilter, setScheduleFilter] = useState<"all" | "scheduled_date" | "unscheduled_date">("all");

  // Selection & schedule state
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [scheduleAtInput, setScheduleAtInput] = useState("");

  const loadTitles = useCallback(async () => {
    setErrorMessage(null);
    setLoading(true);
    try {
      const client = createAdminApiClient();
      const all: TitleDetailDto[] = [];
      let page = 1;
      for (;;) {
        const res = await client.adminListTitles({ page, limit: 100 });
        all.push(...res.data);
        const { total, pages } = res.pagination;
        if (page >= pages || all.length >= total) break;
        page += 1;
      }
      setTitles(all);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to load titles for the publishing queue.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTitles();
  }, [loadTitles]);

  // Titles belonging to this page's editorial stages
  const stageTitles = useMemo(() => {
    const allowed = new Set<string>(config.statuses);
    return titles.filter((t) => allowed.has(t.editorialStatus ?? "draft"));
  }, [titles, config.statuses]);

  const countsByStatus = useMemo(() => {
    const counts = new Map<QueueStatus, number>();
    for (const s of config.statuses) counts.set(s, 0);
    for (const t of stageTitles) {
      const st = (t.editorialStatus ?? "draft") as QueueStatus;
      counts.set(st, (counts.get(st) ?? 0) + 1);
    }
    return counts;
  }, [stageTitles, config.statuses]);

  const filteredTitles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return stageTitles.filter((t) => {
      const st = (t.editorialStatus ?? "draft") as QueueStatus;
      if (statusFilter !== "all" && st !== statusFilter) return false;
      if (typeFilter !== "all" && t.type !== typeFilter) return false;
      if (maturityFilter !== "all" && t.maturityRating !== maturityFilter) return false;
      if (config.supportsScheduleInput) {
        if (scheduleFilter === "scheduled_date" && !t.publishAt) return false;
        if (scheduleFilter === "unscheduled_date" && Boolean(t.publishAt)) return false;
      }
      if (q) {
        const hay = `${t.title} ${t.slug ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    stageTitles,
    searchQuery,
    statusFilter,
    typeFilter,
    maturityFilter,
    scheduleFilter,
    config.supportsScheduleInput,
  ]);

  // Keep selection synced with visible filtered items
  useEffect(() => {
    const visible = new Set(filteredTitles.map((t) => t.id));
    setSelectedIds((prev) => prev.filter((id) => visible.has(id)));
  }, [filteredTitles]);

  const activeFilterCount =
    (statusFilter !== "all" ? 1 : 0) +
    (typeFilter !== "all" ? 1 : 0) +
    (maturityFilter !== "all" ? 1 : 0) +
    (config.supportsScheduleInput && scheduleFilter !== "all" ? 1 : 0);

  function resetFilters() {
    setSearchQuery("");
    setStatusFilter("all");
    setTypeFilter("all");
    setMaturityFilter("all");
    setScheduleFilter("all");
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function handleSelectAllFiltered() {
    if (filteredTitles.length === 0) return;
    if (selectedIds.length === filteredTitles.length) {
      setSelectedIds([]);
      return;
    }
    setSelectedIds(filteredTitles.map((t) => t.id));
  }

  async function handleSingleTransition(title: TitleDetailDto, action: TransitionAction) {
    setErrorMessage(null);
    setStatusMessage(null);
    setTransitioningId(title.id);
    try {
      const publishAt =
        action.target === "scheduled" ? toIsoFromLocal(scheduleAtInput) : undefined;
      const res = await createAdminApiClient().adminTransitionTitle(title.id, {
        targetStatus: action.target,
        ...(publishAt ? { publishAt } : {}),
      });
      setTitles((prev) => prev.map((t) => (t.id === title.id ? res.data : t)));
      setStatusMessage(`${title.title} moved to ${action.target}.`);
    } catch (err) {
      if (err instanceof ApiClientError) {
        const blockers = (err.details?.blockers as string[] | undefined) ?? [];
        setErrorMessage(
          blockers.length > 0 ? `${err.message} (${blockers.join(", ")})` : err.message,
        );
      } else {
        setErrorMessage("Transition failed.");
      }
    } finally {
      setTransitioningId(null);
    }
  }

  async function handleBulkTransition(action: TransitionAction) {
    if (selectedIds.length === 0) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setBusy(true);
    try {
      const publishAt =
        action.target === "scheduled" ? toIsoFromLocal(scheduleAtInput) : undefined;
      const res = await createAdminApiClient().adminBulkTransitionTitles({
        ids: selectedIds,
        targetStatus: action.target,
        ...(publishAt ? { publishAt } : {}),
      });
      const updated = res.data.filter((r) => r.status === "updated");
      const failed = res.data.filter((r) => r.status === "error");
      setSelectedIds([]);
      await loadTitles();
      setStatusMessage(
        `${action.bulkLabel}: ${updated.length} updated, ${failed.length} blocked.`,
      );
      if (failed.length > 0) {
        const labelById = new Map(titles.map((t) => [t.id, t.title]));
        const notes = failed.slice(0, 8).map((f) => {
          const blockers =
            f.blockers && f.blockers.length > 0 ? ` (${f.blockers.join(", ")})` : "";
          return `${labelById.get(f.id) ?? f.id}: ${f.error ?? "Blocked"}${blockers}`;
        });
        if (failed.length > 8) notes.push(`+${failed.length - 8} more`);
        setErrorMessage(notes.join(" · "));
      }
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Bulk transition failed.");
    } finally {
      setBusy(false);
    }
  }

  const allFilteredSelected =
    filteredTitles.length > 0 && selectedIds.length === filteredTitles.length;

  return (
    <AdminShell
      title={config.title}
      requiredRoles={["content_editor", "reviewer_publisher", "super_admin"]}
    >
      <div className="admin-stack-lg" data-testid={`publishing-stage-${config.key}`}>
        {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
        {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}

        <Card title={config.title}>
          <div className="admin-stack-md">
            <FooterMetaStrip
              items={[
                ...config.statuses.map(
                  (s) => `${config.stageLabels[s] ?? s}: ${countsByStatus.get(s) ?? 0}`,
                ),
                `Showing: ${filteredTitles.length} of ${stageTitles.length}`,
              ]}
            />
            <p style={{ margin: 0 }}>{config.description}</p>
            <div className="admin-toolbar-group">
              <Link
                href="/content/publishing/review"
                className={
                  config.key === "review"
                    ? "td-btn td-btn--primary"
                    : "td-btn td-btn--secondary"
                }
              >
                Review Queue
              </Link>
              <Link
                href="/content/publishing/approve"
                className={
                  config.key === "approve"
                    ? "td-btn td-btn--primary"
                    : "td-btn td-btn--secondary"
                }
              >
                Approve &amp; Schedule
              </Link>
              <Link
                href="/content/publishing/published"
                className={
                  config.key === "published"
                    ? "td-btn td-btn--primary"
                    : "td-btn td-btn--secondary"
                }
              >
                Published Catalog
              </Link>
              <Button
                variant="secondary"
                loading={loading}
                hint="Reload titles"
                onClick={() => void loadTitles()}
              >
                Refresh
              </Button>
            </div>
          </div>
        </Card>

        {/* Search, Filter Mode & Bulk Action Toolbar */}
        <section className="td-card admin-studio-toolbar" data-testid="publishing-toolbar">
          <div className="admin-toolbar-cluster admin-toolbar-cluster--left">
            <BadgeTag tone={selectedIds.length > 0 ? "coral" : "neutral"}>
              {selectedIds.length} selected
            </BadgeTag>
            <button
              type="button"
              className="admin-icon-action"
              disabled={busy || loading || filteredTitles.length === 0}
              aria-label={allFilteredSelected ? "Clear selection" : "Select all filtered"}
              title={
                allFilteredSelected
                  ? "Clear current selection"
                  : "Select all filtered titles"
              }
              data-hint={allFilteredSelected ? "Clear selection" : "Select all"}
              data-hint-pos="bottom"
              onClick={handleSelectAllFiltered}
            >
              <SelectAllIcon />
            </button>

            {config.bulkActions.map((action) => (
              <Button
                key={`bulk-${action.target}`}
                variant={action.target === "published" ? "primary" : "secondary"}
                disabled={selectedIds.length === 0 || busy || transitioningId !== null}
                loading={busy}
                hint={`${action.bulkLabel} selected titles`}
                onClick={() => void handleBulkTransition(action)}
              >
                <span className="admin-toolbar-group" style={{ gap: "6px" }}>
                  {actionIcon(action.target)}
                  <span>{action.bulkLabel}</span>
                </span>
              </Button>
            ))}

            {config.supportsScheduleInput ? (
              <label className="admin-toolbar-group" style={{ gap: "6px" }}>
                <span className="admin-muted-small">Schedule at</span>
                <input
                  type="datetime-local"
                  aria-label="Schedule publish date and time"
                  className="td-input"
                  style={{ width: "auto" }}
                  value={scheduleAtInput}
                  onChange={(e) => setScheduleAtInput(e.target.value)}
                />
              </label>
            ) : null}
          </div>

          <div className="admin-toolbar-cluster admin-toolbar-cluster--right">
            <input
              type="search"
              aria-label="Search publishing titles"
              className="td-input"
              style={{ width: "auto", minWidth: 210 }}
              placeholder="Search title or slug…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button
              type="button"
              className="admin-icon-action admin-icon-action-count"
              aria-pressed={filterModeOpen}
              aria-label="Toggle filter mode"
              title="Toggle Filter Mode"
              data-hint="Filter Mode"
              data-hint-pos="bottom"
              onClick={() => setFilterModeOpen((prev) => !prev)}
            >
              <FilterSlidersIcon />
              {activeFilterCount > 0 ? (
                <span className="admin-filter-count">{activeFilterCount}</span>
              ) : null}
            </button>
          </div>
        </section>

        {filterModeOpen ? (
          <section
            className="td-card"
            aria-label="Filter mode controls"
            data-testid="publishing-filter-mode"
            style={{ padding: "12px 16px" }}
          >
            <div className="admin-toolbar-group" style={{ flexWrap: "wrap", gap: "10px" }}>
              {config.statuses.length > 1 ? (
                <select
                  aria-label="Filter by stage"
                  className="td-input"
                  style={{ width: "auto", minWidth: 150 }}
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="all">All stages</option>
                  {config.statuses.map((st) => (
                    <option key={st} value={st}>
                      {config.stageLabels[st] ?? st}
                    </option>
                  ))}
                </select>
              ) : null}

              <select
                aria-label="Filter by media type"
                className="td-input"
                style={{ width: "auto", minWidth: 150 }}
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                {MEDIA_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by maturity rating"
                className="td-input"
                style={{ width: "auto", minWidth: 150 }}
                value={maturityFilter}
                onChange={(e) => setMaturityFilter(e.target.value)}
              >
                <option value="all">All ratings</option>
                {MATURITY_RATINGS.map((rating) => (
                  <option key={rating} value={rating}>
                    {rating.toUpperCase()}
                  </option>
                ))}
              </select>

              {config.supportsScheduleInput ? (
                <select
                  aria-label="Filter by schedule date"
                  className="td-input"
                  style={{ width: "auto", minWidth: 165 }}
                  value={scheduleFilter}
                  onChange={(e) =>
                    setScheduleFilter(
                      e.target.value as "all" | "scheduled_date" | "unscheduled_date",
                    )
                  }
                >
                  <option value="all">All schedule states</option>
                  <option value="scheduled_date">Has publishAt</option>
                  <option value="unscheduled_date">No publishAt</option>
                </select>
              ) : null}

              {activeFilterCount > 0 || searchQuery.trim().length > 0 ? (
                <Button variant="secondary" onClick={resetFilters}>
                  Reset Filters
                </Button>
              ) : null}
            </div>
          </section>
        ) : null}

        {loading ? (
          <div className="admin-stack-md" aria-busy="true">
            <Skeleton height={120} label={`Loading ${config.title}`} />
            <Skeleton height={120} label={`Loading ${config.title}`} />
          </div>
        ) : (
          <Card title={`${config.title} (${filteredTitles.length})`}>
            {filteredTitles.length === 0 ? (
              <p style={{ margin: 0 }}>No titles match the current stage and filter criteria.</p>
            ) : (
              <ul className="admin-clean-list" data-testid="publishing-title-list">
                {filteredTitles.map((title) => {
                  const status = (title.editorialStatus ?? "draft") as QueueStatus;
                  const actions = config.rowActions[status] ?? [];
                  const checked = selectedIds.includes(title.id);
                  return (
                    <li
                      key={title.id}
                      className="admin-clean-list-row"
                      data-testid={`publishing-row-${title.id}`}
                    >
                      <span className="admin-toolbar-group" style={{ gap: "10px" }}>
                        <input
                          type="checkbox"
                          aria-label={`Select ${title.title}`}
                          checked={checked}
                          onChange={() => toggleSelect(title.id)}
                        />
                        <span>
                          <Link href={`/content/${title.id}?section=publishing`}>
                            <strong>{title.title}</strong>
                          </Link>{" "}
                          <BadgeTag tone={statusBadgeTone(title.editorialStatus)}>
                            {title.editorialStatus ?? "draft"}
                          </BadgeTag>{" "}
                          <span className="admin-muted-small">
                            {title.type} · {mediaLibraryForType(title.type).label} ·{" "}
                            {title.maturityRating.toUpperCase()}
                            {title.publishAt ? ` · publishAt ${title.publishAt}` : ""}
                          </span>
                        </span>
                      </span>
                      <span className="admin-toolbar-group">
                        {actions.map((action) => (
                          <Button
                            key={action.target}
                            variant={action.target === "published" ? "primary" : "secondary"}
                            loading={transitioningId === title.id}
                            disabled={transitioningId !== null || busy}
                            hint={`${action.label} ${title.title}`}
                            onClick={() => void handleSingleTransition(title, action)}
                          >
                            {action.label}
                          </Button>
                        ))}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        )}
      </div>
    </AdminShell>
  );
}
