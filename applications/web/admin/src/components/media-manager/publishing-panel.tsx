"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type { TitleDetailDto } from "@tongdontv/react-shared-models";
import { BadgeTag, Button, Input, Toast } from "@tongdontv/react-design-system";
import { createAdminApiClient } from "@/lib/api";
import { TITLE_TYPES } from "@/lib/content-helpers";
import { computeCompleteness } from "./media-manager-types";
import {
  MmBulkEditIcon,
  MmEditIcon,
  MmPublishIcon,
  MmScheduleIcon,
} from "./media-manager-icons";

type PublishingStage = "draft" | "review" | "approved" | "scheduled" | "published";

const STAGES: readonly { id: PublishingStage; label: string }[] = [
  { id: "draft", label: "Draft" },
  { id: "review", label: "In Review" },
  { id: "approved", label: "Approved" },
  { id: "scheduled", label: "Scheduled" },
  { id: "published", label: "Published" },
];

export function PublishingPanel(): JSX.Element {
  const [stage, setStage] = useState<PublishingStage>("draft");
  const [titles, setTitles] = useState<TitleDetailDto[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [publishAt, setPublishAt] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadStage = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await createAdminApiClient().adminListTitles({
        status: stage,
        ...(typeFilter ? { type: typeFilter } : {}),
        limit: 100,
      });
      setTitles(res.data);
      setSelectedIds(new Set());
      if (res.data.length > 0) {
        setSelectedId((prev) =>
          prev && res.data.some((t) => t.id === prev) ? prev : res.data[0]!.id,
        );
      } else {
        setSelectedId(null);
      }
    } catch {
      setError("Failed to load publishing queue.");
    } finally {
      setLoading(false);
    }
  }, [stage, typeFilter]);

  useEffect(() => {
    void loadStage();
  }, [loadStage]);

  const filteredTitles = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return titles;
    return titles.filter(
      (t) =>
        t.title.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q),
    );
  }, [titles, query]);

  const selectedItem =
    filteredTitles.find((t) => t.id === selectedId) ?? null;
  const selectedCompleteness = selectedItem
    ? computeCompleteness(selectedItem)
    : null;

  async function runBulkTransition(targetStatus: PublishingStage) {
    if (selectedIds.size === 0) return;
    setSubmitting(true);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await createAdminApiClient().adminBulkTransitionTitles({
        ids: Array.from(selectedIds),
        targetStatus,
        ...(targetStatus === "scheduled" && publishAt.trim()
          ? { publishAt: publishAt.trim() }
          : {}),
      });
      const ok = res.data.filter((r) => r.status === "updated").length;
      const failed = res.data.length - ok;
      setStatusMessage(
        `Transitioned ${ok} item(s) to ${targetStatus}${
          failed > 0 ? ` (${failed} blocked)` : ""
        }.`,
      );
      await loadStage();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Bulk transition failed.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mm-shell" data-testid="mm-publishing-panel">
      {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
      {error ? <Toast tone="danger" message={error} /> : null}

      <div className="mm-command-bar">
        <nav aria-label="Publishing stages" className="admin-tabs" role="tablist">
          {STAGES.map((s) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={stage === s.id}
              className="admin-tab"
              data-active={stage === s.id ? "true" : "false"}
              onClick={() => setStage(s.id)}
            >
              {s.label}
            </button>
          ))}
        </nav>

        <div className="mm-command-actions" data-testid="mm-publishing-actions">
          <span className="admin-muted-small">{selectedIds.size} selected</span>
          <button
            type="button"
            className="admin-icon-action"
            disabled={submitting || selectedIds.size === 0}
            aria-label="Submit for Review"
            title="Submit for Review"
            data-hint="Submit for Review"
            data-hint-pos="bottom"
            onClick={() => void runBulkTransition("review")}
          >
            <MmEditIcon />
          </button>
          <button
            type="button"
            className="admin-icon-action"
            disabled={submitting || selectedIds.size === 0}
            aria-label="Approve"
            title="Approve"
            data-hint="Approve"
            data-hint-pos="bottom"
            onClick={() => void runBulkTransition("approved")}
          >
            <MmBulkEditIcon />
          </button>
          <button
            type="button"
            className="admin-icon-action"
            disabled={submitting || selectedIds.size === 0}
            aria-label="Schedule"
            title="Schedule"
            data-hint="Schedule"
            data-hint-pos="bottom"
            onClick={() => void runBulkTransition("scheduled")}
          >
            <MmScheduleIcon />
          </button>
          <button
            type="button"
            className="admin-icon-action"
            disabled={submitting || selectedIds.size === 0}
            aria-label="Publish Now"
            title="Publish Now"
            data-hint="Publish Now"
            data-hint-pos="bottom"
            onClick={() => void runBulkTransition("published")}
          >
            <MmPublishIcon />
          </button>
          <button
            type="button"
            className="admin-icon-action"
            data-active={inspectorOpen ? "true" : "false"}
            aria-label={inspectorOpen ? "Collapse Preview" : "Open Preview"}
            title={inspectorOpen ? "Collapse Preview" : "Open Preview"}
            data-hint={inspectorOpen ? "Collapse Preview" : "Open Preview"}
            data-hint-pos="bottom"
            onClick={() => setInspectorOpen((o) => !o)}
          >
            <MmEditIcon />
          </button>
        </div>
      </div>

      <div className="mm-filter-bar">
        <Input
          label="Search queue"
          placeholder="Filter by title or slug…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <label className="td-field">
          <span className="td-label">Media Type</span>
          <select
            aria-label="Filter publishing media type"
            className="admin-select"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="">All types</option>
            {TITLE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <Input
          label="Schedule ISO"
          placeholder="2027-01-15T12:00:00Z"
          value={publishAt}
          onChange={(e) => setPublishAt(e.target.value)}
        />
      </div>

      <div
        className={`mm-split-pane${inspectorOpen ? "" : " mm-split-pane--full"}`}
      >
        <div className="mm-list-pane">
          {loading ? (
            <p className="admin-muted-small" style={{ padding: "16px" }}>
              Loading {stage} items…
            </p>
          ) : filteredTitles.length === 0 ? (
            <p className="admin-muted-small" style={{ padding: "16px" }}>
              No items in {stage} stage.
            </p>
          ) : (
            <div className="mm-table-scroll">
              <table className="mm-table" data-testid="mm-publishing-table">
                <thead>
                  <tr>
                    <th style={{ width: 32 }}>
                      <input
                        type="checkbox"
                        aria-label="Select all stage items"
                        checked={
                          filteredTitles.length > 0 &&
                          filteredTitles.every((t) => selectedIds.has(t.id))
                        }
                        onChange={(e) =>
                          setSelectedIds(
                            e.target.checked
                              ? new Set(filteredTitles.map((t) => t.id))
                              : new Set(),
                          )
                        }
                      />
                    </th>
                    <th>Title</th>
                    <th>Type</th>
                    <th>Maturity</th>
                    <th>Version</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTitles.map((t) => (
                    <tr
                      key={t.id}
                      data-selected={t.id === selectedId ? "true" : "false"}
                      onClick={() => {
                        setSelectedId(t.id);
                        setInspectorOpen(true);
                      }}
                    >
                      <td onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          aria-label={`Select ${t.title}`}
                          checked={selectedIds.has(t.id)}
                          onChange={(e) =>
                            setSelectedIds((prev) => {
                              const next = new Set(prev);
                              if (e.target.checked) next.add(t.id);
                              else next.delete(t.id);
                              return next;
                            })
                          }
                        />
                      </td>
                      <td>
                        <div className="mm-title-cell">
                          <strong>{t.title}</strong>
                          <span className="mm-title-sub">{t.slug}</span>
                        </div>
                      </td>
                      <td>{t.type}</td>
                      <td>
                        <BadgeTag tone="neutral">
                          {(t.maturityRating ?? "nr").toUpperCase()}
                        </BadgeTag>
                      </td>
                      <td>v{t.version ?? 1}</td>
                      <td>
                        <BadgeTag tone="info">{stage}</BadgeTag>
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <Link
                          href={`/content/${t.id}?section=publishing`}
                          className="admin-icon-action"
                          aria-label={`Edit ${t.title}`}
                          title="Publishing Checklist"
                          data-hint="Checklist"
                          data-hint-pos="bottom"
                        >
                          <MmEditIcon />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="mm-footer-bar">
            <span>{filteredTitles.length} item(s)</span>
            <span>{selectedIds.size} selected</span>
          </div>
        </div>

        {inspectorOpen ? (
          <aside className="mm-inspector-pane">
            {!selectedItem || !selectedCompleteness ? (
              <p className="admin-muted-small">
                Select a title to inspect its readiness checklist before publishing.
              </p>
            ) : (
              <div className="admin-stack-md">
                <div className="mm-inspector-header">
                  <h2 className="mm-inspector-title">{selectedItem.title}</h2>
                  <div className="mm-command-actions">
                    <Link href={`/content/${selectedItem.id}?section=publishing`}>
                      Full Checklist →
                    </Link>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setInspectorOpen(false)}
                    >
                      Collapse
                    </Button>
                  </div>
                </div>
              <div className="admin-stack-xs">
                <strong className="admin-muted-small">
                  Readiness Checklist ({selectedCompleteness.score}/5)
                </strong>
                <div className="mm-status-strip">
                  <span className="mm-status-pill" data-ok={selectedCompleteness.metadata ? "true" : "false"}>M</span>
                  <span className="mm-status-pill" data-ok={selectedCompleteness.artwork ? "true" : "false"}>A</span>
                  <span className="mm-status-pill" data-ok={selectedCompleteness.trailer ? "true" : "false"}>T</span>
                  <span className="mm-status-pill" data-ok={selectedCompleteness.subtitles ? "true" : "false"}>S</span>
                  <span className="mm-status-pill" data-ok={selectedCompleteness.video ? "true" : "false"}>V</span>
                </div>
                <ul className="admin-muted-small" style={{ margin: 0, paddingLeft: "1.1rem" }}>
                  <li>Synopsis &amp; genres: {selectedCompleteness.metadata ? "Ready" : "Missing"}</li>
                  <li>Poster &amp; backdrop: {selectedCompleteness.artwork ? "Ready" : "Missing"}</li>
                  <li>Video / stream source: {selectedCompleteness.video ? "Ready" : "Missing"}</li>
                </ul>
              </div>
            </div>
            )}
          </aside>
        ) : null}
      </div>
    </div>
  );
}
