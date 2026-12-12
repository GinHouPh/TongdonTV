"use client";

import type { JSX, ReactNode } from "react";
import type { TitleSummaryDto } from "@tongdontv/react-shared-models";
import { Button, Skeleton } from "./primitives.js";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  render?: (row: T) => ReactNode;
}

export interface DataTableProps<T> {
  caption: string;
  columns: Array<DataTableColumn<T>>;
  rows: T[];
  getRowKey: (row: T) => string;
  loading?: boolean;
  emptyMessage?: string;
}

export function DataTable<T>({
  caption,
  columns,
  rows,
  getRowKey,
  loading = false,
  emptyMessage = "No records found.",
}: DataTableProps<T>): JSX.Element {
  if (loading) {
    return <Skeleton height={96} label={`Loading ${caption}`} />;
  }

  if (rows.length === 0) {
    return <p role="status">{emptyMessage}</p>;
  }

  return (
    <div style={{ overflowX: "auto" }}>
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.key} scope="col">
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={getRowKey(row)}>
              {columns.map((col) => {
                const record = row as Record<string, unknown>;
                return (
                  <td key={col.key}>
                    {col.render ? col.render(row) : String(record[col.key] ?? "")}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export interface TitleCardProps {
  title: TitleSummaryDto;
  variant?: "poster" | "landscape" | "ranked";
  availability?: "available" | "restricted" | "unavailable";
  onSelect?: (title: TitleSummaryDto) => void;
}

export function TitleCard({
  title,
  variant = "poster",
  availability = "available",
  onSelect,
}: TitleCardProps): JSX.Element {
  return (
    <article
      className={`td-title-card td-title-card--${variant}`}
      data-availability={availability}
    >
      <h3>{title.title}</h3>
      <p>
        {title.type} · {title.maturityRating}
      </p>
      {title.synopsis ? <p>{title.synopsis}</p> : null}
      {availability !== "available" ? (
        <p data-testid="availability-badge">{availability}</p>
      ) : null}
      {onSelect ? (
        <Button variant="secondary" onClick={() => onSelect(title)}>
          View {title.title}
        </Button>
      ) : null}
    </article>
  );
}

export interface MediaRailProps<T> {
  title: string;
  state: "loading" | "empty" | "error" | "populated";
  items: T[];
  renderItem: (item: T) => ReactNode;
  errorMessage?: string;
  emptyMessage?: string;
  onRetry?: () => void;
}

export function MediaRail<T>({
  title,
  state,
  items,
  renderItem,
  errorMessage = "Unable to load titles.",
  emptyMessage = "No titles available.",
  onRetry,
}: MediaRailProps<T>): JSX.Element {
  return (
    <section aria-label={title}>
      <h2>{title}</h2>
      {state === "loading" ? <Skeleton height={120} label={`Loading ${title}`} /> : null}
      {state === "empty" ? <p role="status">{emptyMessage}</p> : null}
      {state === "error" ? (
        <div role="alert">
          <p>{errorMessage}</p>
          {onRetry ? (
            <Button variant="secondary" onClick={onRetry}>
              Retry
            </Button>
          ) : null}
        </div>
      ) : null}
      {state === "populated" ? (
        <div style={{ display: "grid", gap: "16px", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}>
          {items.map((item) => renderItem(item))}
        </div>
      ) : null}
    </section>
  );
}
