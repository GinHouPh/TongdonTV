"use client";

import Link from "next/link";
import { Fragment, useState, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  TitleDetailDto,
  TitleHierarchyDto,
} from "@tongdontv/react-shared-models";
import { BadgeTag, Button, Toast } from "@tongdontv/react-design-system";
import { createAdminApiClient } from "@/lib/api";
import { slugifyTitle } from "@/components/import/prep/prep-types";
import { MmDeleteIcon, MmEditIcon, MmPlusIcon } from "./media-manager-icons";
import { computeCompleteness } from "./media-manager-types";

interface TvHierarchyTreeProps {
  seriesList: readonly TitleDetailDto[];
  selectedTitleId: string | null;
  checkedIds: ReadonlySet<string>;
  onToggleCheck: (id: string, checked: boolean) => void;
  onSelectNode: (id: string) => void;
  onDeleteNode?: (item: TitleDetailDto) => void;
}

export function TvHierarchyTree({
  seriesList,
  selectedTitleId,
  checkedIds,
  onToggleCheck,
  onSelectNode,
  onDeleteNode,
}: TvHierarchyTreeProps): JSX.Element {
  const [expandedSeries, setExpandedSeries] = useState<Set<string>>(new Set());
  const [expandedSeasons, setExpandedSeasons] = useState<Set<string>>(new Set());
  const [hierarchies, setHierarchies] = useState<Record<string, TitleHierarchyDto>>({});
  const [loadingSeriesId, setLoadingSeriesId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  async function refreshHierarchy(seriesId: string) {
    setLoadingSeriesId(seriesId);
    setError(null);
    try {
      const res = await createAdminApiClient().adminGetTitleHierarchy(seriesId);
      setHierarchies((prev) => ({ ...prev, [seriesId]: res.data }));
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to load TV hierarchy.",
      );
    } finally {
      setLoadingSeriesId(null);
    }
  }

  async function toggleSeries(seriesId: string) {
    const next = new Set(expandedSeries);
    if (next.has(seriesId)) {
      next.delete(seriesId);
      setExpandedSeries(next);
      return;
    }
    next.add(seriesId);
    setExpandedSeries(next);
    if (!hierarchies[seriesId]) {
      await refreshHierarchy(seriesId);
    }
  }

  function toggleSeason(seasonId: string) {
    setExpandedSeasons((prev) => {
      const next = new Set(prev);
      if (next.has(seasonId)) next.delete(seasonId);
      else next.add(seasonId);
      return next;
    });
  }

  async function handleAddSeason(series: TitleDetailDto) {
    const current = hierarchies[series.id];
    const nextNum = (current?.seasons.length ?? 0) + 1;
    const title = `${series.title} Season ${nextNum}`;
    setError(null);
    try {
      const created = await createAdminApiClient().adminCreateTitle({
        slug: `${slugifyTitle(series.slug)}-s${nextNum}-${Date.now().toString(36)}`,
        type: "season",
        parentTitleId: series.id,
        title,
        maturityRating: series.maturityRating,
      });
      setStatusMessage(`Created ${title}.`);
      setExpandedSeries((prev) => new Set(prev).add(series.id));
      await refreshHierarchy(series.id);
      onSelectNode(created.data.id);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to create season.",
      );
    }
  }

  async function handleAddEpisode(
    seriesId: string,
    season: TitleDetailDto & { episodes?: TitleDetailDto[] },
  ) {
    const nextEp = (season.episodes?.length ?? 0) + 1;
    const seasonNum = season.seasonNumber ?? 1;
    const title = `Episode ${nextEp}`;
    setError(null);
    try {
      const created = await createAdminApiClient().adminCreateTitle({
        slug: `${slugifyTitle(season.slug)}-e${nextEp}-${Date.now().toString(36)}`,
        type: "episode",
        parentTitleId: season.id,
        title,
        maturityRating: season.maturityRating,
      });
      setStatusMessage(`Created S${seasonNum}E${nextEp}.`);
      setExpandedSeasons((prev) => new Set(prev).add(season.id));
      await refreshHierarchy(seriesId);
      onSelectNode(created.data.id);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to create episode.",
      );
    }
  }

  function renderBadges(item: TitleDetailDto) {
    const c = computeCompleteness(item);
    return (
      <div className="mm-status-strip">
        <span className="mm-status-pill" data-ok={c.metadata ? "true" : "false"} title="Metadata">M</span>
        <span className="mm-status-pill" data-ok={c.artwork ? "true" : "false"} title="Artwork">A</span>
        <span className="mm-status-pill" data-ok={c.trailer ? "true" : "false"} title="Trailer">T</span>
        <span className="mm-status-pill" data-ok={c.subtitles ? "true" : "false"} title="Subtitles">S</span>
        <span className="mm-status-pill" data-ok={c.video ? "true" : "false"} title="Video">V</span>
      </div>
    );
  }

  return (
    <div className="admin-stack-sm" data-testid="mm-tv-tree">
      {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
      {error ? <Toast tone="danger" message={error} /> : null}
      <table className="mm-table">
        <thead>
          <tr>
            <th style={{ width: 32 }} />
            <th>Series / Season / Episode</th>
            <th>Type</th>
            <th>Maturity</th>
            <th>Version</th>
            <th>Status</th>
            <th>Year</th>
            <th>M · A · T · S · V</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {seriesList.map((series) => {
            const isExpanded = expandedSeries.has(series.id);
            const hierarchy = hierarchies[series.id];
            const isSelected = series.id === selectedTitleId;

            return (
              <Fragment key={series.id}>
                <tr
                  data-selected={isSelected ? "true" : "false"}
                  onClick={() => onSelectNode(series.id)}
                >
                  <td onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      aria-label={`Select ${series.title}`}
                      checked={checkedIds.has(series.id)}
                      onChange={(e) => onToggleCheck(series.id, e.target.checked)}
                    />
                  </td>
                  <td>
                    <div className="admin-row-actions">
                      <button
                        type="button"
                        aria-label={isExpanded ? `Collapse ${series.title}` : `Expand ${series.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          void toggleSeries(series.id);
                        }}
                        style={{
                          background: "transparent",
                          border: "none",
                          color: "inherit",
                          cursor: "pointer",
                          padding: "2px 6px",
                        }}
                      >
                        {isExpanded ? "▾" : "▸"}
                      </button>
                      <strong>{series.title}</strong>
                    </div>
                  </td>
                  <td>{series.type}</td>
                  <td>
                    <BadgeTag tone="neutral">
                      {(series.maturityRating ?? "nr").toUpperCase()}
                    </BadgeTag>
                  </td>
                  <td>v{series.version ?? 1}</td>
                  <td>
                    <BadgeTag
                      tone={series.editorialStatus === "published" ? "success" : "info"}
                    >
                      {series.editorialStatus ?? "draft"}
                    </BadgeTag>
                  </td>
                  <td>{series.metadata?.year ?? "—"}</td>
                  <td>{renderBadges(series)}</td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <div className="mm-command-actions">
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => void handleAddSeason(series)}
                      >
                        + Season
                      </Button>
                      <Link
                        href={`/content/${series.id}`}
                        className="admin-icon-action"
                        aria-label={`Edit ${series.title}`}
                        title="Edit Media"
                        data-hint="Edit"
                        data-hint-pos="bottom"
                      >
                        <MmEditIcon />
                      </Link>
                      {onDeleteNode ? (
                        <button
                          type="button"
                          className="admin-icon-action"
                          aria-label={`Delete ${series.title}`}
                          title="Delete"
                          data-hint="Delete"
                          data-hint-pos="bottom"
                          onClick={() => onDeleteNode(series)}
                        >
                          <MmDeleteIcon />
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>

                {isExpanded && loadingSeriesId === series.id ? (
                  <tr>
                    <td colSpan={9} className="admin-muted-small">
                      Loading seasons &amp; episodes…
                    </td>
                  </tr>
                ) : null}

                {isExpanded &&
                  hierarchy?.seasons.map((season) => {
                    const seasonExpanded = expandedSeasons.has(season.id);
                    const seasonSelected = season.id === selectedTitleId;
                    return (
                      <Fragment key={season.id}>
                        <tr
                          data-selected={seasonSelected ? "true" : "false"}
                          onClick={() => onSelectNode(season.id)}
                        >
                          <td />
                          <td style={{ paddingLeft: "1.75rem" }}>
                            <div className="admin-row-actions">
                              <button
                                type="button"
                                aria-label={
                                  seasonExpanded
                                    ? `Collapse ${season.title}`
                                    : `Expand ${season.title}`
                                }
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleSeason(season.id);
                                }}
                                style={{
                                  background: "transparent",
                                  border: "none",
                                  color: "inherit",
                                  cursor: "pointer",
                                  padding: "2px 6px",
                                }}
                              >
                                {seasonExpanded ? "▾" : "▸"}
                              </button>
                              <span>
                                {season.title} ({season.episodes?.length ?? 0} ep)
                              </span>
                            </div>
                          </td>
                          <td>{season.type}</td>
                          <td>
                            <BadgeTag tone="neutral">
                              {(season.maturityRating ?? "nr").toUpperCase()}
                            </BadgeTag>
                          </td>
                          <td>v{season.version ?? 1}</td>
                          <td>
                            <BadgeTag
                              tone={season.editorialStatus === "published" ? "success" : "info"}
                            >
                              {season.editorialStatus ?? "draft"}
                            </BadgeTag>
                          </td>
                          <td>{season.metadata?.year ?? "—"}</td>
                          <td>{renderBadges(season)}</td>
                          <td onClick={(e) => e.stopPropagation()}>
                            <div className="mm-command-actions">
                              <Button
                                type="button"
                                variant="secondary"
                                onClick={() => void handleAddEpisode(series.id, season)}
                              >
                                + Episode
                              </Button>
                              <Link
                                href={`/content/${season.id}`}
                                className="admin-icon-action"
                                aria-label={`Edit ${season.title}`}
                                title="Edit Media"
                                data-hint="Edit"
                                data-hint-pos="bottom"
                              >
                                <MmEditIcon />
                              </Link>
                            </div>
                          </td>
                        </tr>

                        {seasonExpanded &&
                          (season.episodes ?? []).map((ep) => {
                            const epSelected = ep.id === selectedTitleId;
                            return (
                              <tr
                                key={ep.id}
                                data-selected={epSelected ? "true" : "false"}
                                onClick={() => onSelectNode(ep.id)}
                              >
                                <td />
                                <td style={{ paddingLeft: "3.25rem" }}>
                                  <span>
                                    E{String(ep.episodeNumber ?? 0).padStart(2, "0")} ·{" "}
                                    {ep.title}
                                  </span>
                                </td>
                                <td>{ep.type}</td>
                                <td>
                                  <BadgeTag tone="neutral">
                                    {(ep.maturityRating ?? "nr").toUpperCase()}
                                  </BadgeTag>
                                </td>
                                <td>v{ep.version ?? 1}</td>
                                <td>
                                  <BadgeTag
                                    tone={ep.editorialStatus === "published" ? "success" : "info"}
                                  >
                                    {ep.editorialStatus ?? "draft"}
                                  </BadgeTag>
                                </td>
                                <td>{ep.metadata?.year ?? "—"}</td>
                                <td>{renderBadges(ep)}</td>
                                <td onClick={(e) => e.stopPropagation()}>
                                  <Link
                                    href={`/content/${ep.id}`}
                                    className="admin-icon-action"
                                    aria-label={`Edit ${ep.title}`}
                                    title="Edit Media"
                                    data-hint="Edit"
                                    data-hint-pos="bottom"
                                  >
                                    <MmEditIcon />
                                  </Link>
                                </td>
                              </tr>
                            );
                          })}
                      </Fragment>
                    );
                  })}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
