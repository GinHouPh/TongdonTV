"use client";

import type { JSX } from "react";
import { MEDIA_LIBRARIES, type MediaLibraryConfig } from "@/lib/content-helpers";

/**
 * CR-037: shared taxonomy (Collections / Genres / Tags) is reachable from
 * every library menu, but the items themselves are created once. These chips
 * show, per library, how many of the managed items are actually used there
 * and let the operator scope the management list to one library.
 */
export interface TaxonomyLibraryChipsProps {
  /** Per-library usage counts keyed by library id; null while loading. */
  counts: Partial<Record<MediaLibraryConfig["id"], number>> | null;
  activeFrom: string | null;
  onSelect: (libraryId: MediaLibraryConfig["id"] | null) => void;
  /** Entity noun for accessible labels, e.g. "genres". */
  noun: string;
}

export function TaxonomyLibraryChips({
  counts,
  activeFrom,
  onSelect,
  noun,
}: TaxonomyLibraryChipsProps): JSX.Element {
  return (
    <div
      className="admin-toolbar-group"
      style={{ flexWrap: "wrap", gap: 8 }}
      data-testid="taxonomy-library-chips"
      aria-label={`Filter ${noun} by library`}
    >
      <button
        type="button"
        className="admin-header-chip-btn"
        data-active={activeFrom === null ? "true" : "false"}
        aria-pressed={activeFrom === null}
        onClick={() => onSelect(null)}
      >
        All libraries
      </button>
      {MEDIA_LIBRARIES.map((lib) => {
        const count = counts ? (counts[lib.id] ?? 0) : null;
        return (
          <button
            key={lib.id}
            type="button"
            className="admin-header-chip-btn"
            data-active={activeFrom === lib.id ? "true" : "false"}
            aria-pressed={activeFrom === lib.id}
            aria-label={`${noun} used in ${lib.label}`}
            onClick={() => onSelect(lib.id)}
          >
            {lib.label}
            {count !== null ? ` (${count})` : ""}
          </button>
        );
      })}
    </div>
  );
}

/** Reads ?from=<libraryId> from the URL (client-side; avoids Suspense needs). */
export function readFromParam(): string | null {
  if (typeof window === "undefined") return null;
  const from = new URLSearchParams(window.location.search).get("from");
  if (!from) return null;
  // CR-038: Person is independent of the five media libraries.
  if (from === "persons") return from;
  return MEDIA_LIBRARIES.some((lib) => lib.id === from) ? from : null;
}

export function libraryLabel(id: string | null): string {
  if (!id) return "All libraries";
  if (id === "persons") return "Person";
  return MEDIA_LIBRARIES.find((lib) => lib.id === id)?.label ?? id;
}
