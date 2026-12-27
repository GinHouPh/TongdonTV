"use client";

import Link from "next/link";
import type { JSX } from "react";
import { BadgeTag, Button } from "@tongdontv/react-design-system";
import type { MediaLibraryConfig } from "@/lib/content-helpers";

export interface ImportedDraftRecord {
  id: string;
  title: string;
  slug: string;
  source: "tmdb" | "omdb" | "csv";
  externalId?: string | undefined;
  extra?: string | undefined;
}

export interface ImportProgressState {
  active: boolean;
  label: string;
  detail?: string | undefined;
  total?: number | undefined;
  completed?: number | undefined;
  failed?: number | undefined;
}

const SOURCE_LABEL: Record<ImportedDraftRecord["source"], string> = {
  tmdb: "TMDb",
  omdb: "OMDb",
  csv: "CSV",
};

export function ImportProgressBanner({
  progress,
}: {
  progress: ImportProgressState | null;
}): JSX.Element | null {
  if (!progress) return null;

  if (progress.active) {
    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="import-progress-banner"
        className="admin-import-progress admin-import-progress--active"
      >
        <div className="admin-import-progress__header">
          <div className="admin-import-progress__title-row">
            <span className="admin-import-progress__pulse" aria-hidden="true" />
            <strong>{progress.label}</strong>
          </div>
          <span className="admin-muted-small">
            {progress.total && progress.total > 0
              ? `${progress.total} item${progress.total === 1 ? "" : "s"}`
              : "In progress"}
          </span>
        </div>
        {progress.detail ? (
          <p className="admin-import-progress__detail">{progress.detail}</p>
        ) : null}
        <div
          role="progressbar"
          aria-label={progress.label}
          aria-valuemin={0}
          aria-valuemax={100}
          className="admin-import-progress__track"
        >
          <div className="admin-import-progress__bar admin-import-progress__bar--indeterminate" />
        </div>
      </div>
    );
  }

  const total = progress.total ?? 0;
  const completed = progress.completed ?? 0;
  const failed = progress.failed ?? 0;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 100;
  const hasFailures = failed > 0;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="import-progress-summary"
      className={`admin-import-progress ${
        hasFailures ? "admin-import-progress--warn" : "admin-import-progress--done"
      }`}
    >
      <div className="admin-import-progress__header">
        <div className="admin-import-progress__title-row">
          <BadgeTag tone={hasFailures ? "coral" : "success"}>
            {hasFailures ? "Completed with errors" : "Import complete"}
          </BadgeTag>
          <strong>{progress.label}</strong>
        </div>
        <span className="admin-muted-small">
          {completed}/{total || 1} ({percent}%)
          {failed > 0 ? ` · ${failed} failed` : ""}
        </span>
      </div>
      {progress.detail ? (
        <p className="admin-import-progress__detail">{progress.detail}</p>
      ) : null}
      <div
        role="progressbar"
        aria-label={progress.label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="admin-import-progress__track"
      >
        <div
          className={`admin-import-progress__bar ${
            hasFailures ? "admin-import-progress__bar--warn" : "admin-import-progress__bar--done"
          }`}
          style={{ width: `${Math.max(percent, completed > 0 ? 4 : 0)}%` }}
        />
      </div>
    </div>
  );
}

interface ImportedItemsPanelProps {
  items: ImportedDraftRecord[];
  library?: MediaLibraryConfig | undefined;
  onViewDrafts?: (() => void | Promise<void>) | undefined;
  onClear?: (() => void) | undefined;
}

export function ImportedItemsPanel({
  items,
  library,
  onViewDrafts,
  onClear,
}: ImportedItemsPanelProps): JSX.Element | null {
  const validItems = items.filter((item) => item.id);
  if (validItems.length === 0) return null;

  return (
    <section
      data-testid="created-draft-links"
      aria-label="Imported titles"
      className="admin-imported-panel"
    >
      <div className="admin-imported-panel__header">
        <div className="admin-row-actions">
          <BadgeTag tone="success">{validItems.length} Imported</BadgeTag>
          <strong>Drafts created in this session</strong>
        </div>
        <div className="admin-row-actions">
          {onViewDrafts || library ? (
            <Button
              variant="primary"
              onClick={async () => {
                await onViewDrafts?.();
                if (library) {
                  window.location.href = library.route;
                }
              }}
            >
              View drafts
            </Button>
          ) : null}
          {onClear ? (
            <Button variant="ghost" onClick={onClear}>
              Clear list
            </Button>
          ) : null}
        </div>
      </div>
      <ul className="admin-imported-panel__list">
        {validItems.map((draft) => (
          <li key={`${draft.source}:${draft.id}`} className="admin-imported-panel__item">
            <div className="admin-row-actions">
              <BadgeTag tone="neutral">{SOURCE_LABEL[draft.source]}</BadgeTag>
              <strong>{draft.title}</strong>
              {draft.slug ? <code className="admin-muted-small">{draft.slug}</code> : null}
              {draft.externalId ? (
                <span className="admin-muted-small">#{draft.externalId}</span>
              ) : null}
              {draft.extra ? <span className="admin-muted-small">{draft.extra}</span> : null}
            </div>
            <Link href={`/content/${draft.id}`}>Open {draft.title}</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
