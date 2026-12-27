"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type { TitleHierarchyDto } from "@tongdontv/react-shared-models";
import { BadgeTag, Button, Card, Input, Toast } from "@tongdontv/react-design-system";
import { createAdminApiClient } from "@/lib/api";
import { statusBadgeTone } from "@/lib/content-helpers";

interface TvHierarchyPanelProps {
  seriesId: string;
  seriesSlug: string;
  seriesTitle: string;
  maturityRating: string;
  onChanged?: () => void | Promise<void>;
}

function slugify(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 150) || "item";
}

export function TvHierarchyPanel({
  seriesId,
  seriesSlug,
  seriesTitle,
  maturityRating,
  onChanged,
}: TvHierarchyPanelProps): JSX.Element {
  const [hierarchy, setHierarchy] = useState<TitleHierarchyDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Add Season state
  const [showAddSeason, setShowAddSeason] = useState(false);
  const [newSeasonNumber, setNewSeasonNumber] = useState("1");
  const [newSeasonTitle, setNewSeasonTitle] = useState("");
  const [newSeasonSynopsis, setNewSeasonSynopsis] = useState("");

  // Add Episode state (scoped to one season ID)
  const [addingEpisodeForSeasonId, setAddingEpisodeForSeasonId] = useState<string | null>(null);
  const [newEpNumber, setNewEpNumber] = useState("1");
  const [newEpTitle, setNewEpTitle] = useState("");
  const [newEpRuntime, setNewEpRuntime] = useState("");
  const [newEpSynopsis, setNewEpSynopsis] = useState("");

  const loadHierarchy = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await createAdminApiClient().adminGetTitleHierarchy(seriesId);
      setHierarchy(res.data);
      const nextSeason =
        res.data.seasons.reduce(
          (max, s) => Math.max(max, s.seasonNumber ?? s.metadata?.seasonNumber ?? 0),
          0,
        ) + 1;
      setNewSeasonNumber(String(nextSeason));
      setNewSeasonTitle(`${seriesTitle} — Season ${nextSeason}`);
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Failed to load seasons & episodes.");
    } finally {
      setLoading(false);
    }
  }, [seriesId, seriesTitle]);

  useEffect(() => {
    void loadHierarchy();
  }, [loadHierarchy]);

  async function handleCreateSeason(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const num = Number.parseInt(newSeasonNumber, 10);
    if (!Number.isFinite(num) || num < 0) {
      setErrorMessage("Season number must be a non-negative integer.");
      return;
    }
    const title = newSeasonTitle.trim() || `${seriesTitle} — Season ${num}`;
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await createAdminApiClient().adminCreateTitle({
        slug: slugify(`${seriesSlug}-season-${num}-${Date.now().toString(36).slice(-4)}`),
        type: "season",
        parentTitleId: seriesId,
        title,
        ...(newSeasonSynopsis.trim() ? { synopsis: newSeasonSynopsis.trim() } : {}),
        maturityRating: maturityRating || "pg13",
        metadata: { seasonNumber: num },
      });
      setStatusMessage(`Added ${title}.`);
      setShowAddSeason(false);
      setNewSeasonSynopsis("");
      await loadHierarchy();
      await onChanged?.();
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Unable to create season.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateEpisode(e: FormEvent<HTMLFormElement>, seasonId: string, seasonNumber: number) {
    e.preventDefault();
    const epNum = Number.parseInt(newEpNumber, 10);
    if (!Number.isFinite(epNum) || epNum < 0) {
      setErrorMessage("Episode number must be a non-negative integer.");
      return;
    }
    const title = newEpTitle.trim() || `Episode ${epNum}`;
    const runtime = newEpRuntime.trim() ? Number.parseInt(newEpRuntime, 10) : undefined;
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await createAdminApiClient().adminCreateTitle({
        slug: slugify(`${seriesSlug}-s${seasonNumber}-e${epNum}-${title}-${Date.now().toString(36).slice(-4)}`),
        type: "episode",
        parentTitleId: seasonId,
        title,
        ...(newEpSynopsis.trim() ? { synopsis: newEpSynopsis.trim() } : {}),
        maturityRating: maturityRating || "pg13",
        metadata: {
          seasonNumber,
          episodeNumber: epNum,
          ...(runtime !== undefined && Number.isFinite(runtime) ? { runtimeMinutes: runtime } : {}),
        },
      });
      setStatusMessage(`Added S${seasonNumber} E${epNum}: ${title}.`);
      setAddingEpisodeForSeasonId(null);
      setNewEpTitle("");
      setNewEpRuntime("");
      setNewEpSynopsis("");
      await loadHierarchy();
      await onChanged?.();
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Unable to create episode.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteChild(id: string, label: string) {
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await createAdminApiClient().adminDeleteTitle(id);
      setStatusMessage(`Deleted ${label}.`);
      await loadHierarchy();
      await onChanged?.();
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : `Unable to delete ${label}.`);
    } finally {
      setBusy(false);
    }
  }

  const seasons = hierarchy?.seasons ?? [];
  const totalEpisodes = seasons.reduce((sum, s) => sum + (s.episodes?.length ?? 0), 0);

  return (
    <Card
      title={`Seasons & Episodes (${seasons.length} seasons · ${totalEpisodes} episodes)`}
      data-testid="tv-hierarchy-panel"
    >
      <div className="admin-stack-md">
        {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
        {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}

        <div className="admin-row-actions">
          <Button
            type="button"
            variant="primary"
            disabled={busy}
            onClick={() => setShowAddSeason((v) => !v)}
          >
            {showAddSeason ? "Cancel Add Season" : "+ Add Season"}
          </Button>
        </div>

        {showAddSeason ? (
          <form onSubmit={(e) => void handleCreateSeason(e)} className="admin-form-grid-2" data-testid="add-season-form">
            <Input
              label="Season number"
              name="seasonNumber"
              type="number"
              value={newSeasonNumber}
              onChange={(e) => setNewSeasonNumber(e.target.value)}
            />
            <Input
              label="Season title"
              name="seasonTitle"
              value={newSeasonTitle}
              onChange={(e) => setNewSeasonTitle(e.target.value)}
            />
            <Input
              label="Synopsis (optional)"
              name="seasonSynopsis"
              value={newSeasonSynopsis}
              onChange={(e) => setNewSeasonSynopsis(e.target.value)}
            />
            <div className="admin-col-span-2">
              <Button type="submit" loading={busy}>
                Save Season
              </Button>
            </div>
          </form>
        ) : null}

        {loading ? (
          <p className="admin-muted-small">Loading seasons and episodes…</p>
        ) : seasons.length === 0 ? (
          <p className="admin-muted-small">
            No seasons yet. Click <strong>+ Add Season</strong> or import from TMDb/OMDb with seasons enabled.
          </p>
        ) : (
          <div className="admin-stack-md">
            {seasons.map((season) => {
              const sNum = season.seasonNumber ?? season.metadata?.seasonNumber ?? 0;
              const episodes = season.episodes ?? [];
              const nextEp =
                episodes.reduce(
                  (max, ep) => Math.max(max, ep.episodeNumber ?? ep.metadata?.episodeNumber ?? 0),
                  0,
                ) + 1;
              return (
                <div
                  key={season.id}
                  className="admin-card"
                  style={{ padding: "12px 16px" }}
                  data-testid={`season-card-${sNum}`}
                >
                  <div className="admin-row-actions" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
                    <div>
                      <strong>
                        Season {sNum}: {season.title}
                      </strong>{" "}
                      <BadgeTag tone={statusBadgeTone(season.editorialStatus)}>
                        {season.editorialStatus ?? "draft"}
                      </BadgeTag>{" "}
                      <span className="admin-muted-small">({episodes.length} episodes)</span>
                    </div>
                    <div className="admin-row-actions">
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={busy}
                        onClick={() => {
                          if (addingEpisodeForSeasonId === season.id) {
                            setAddingEpisodeForSeasonId(null);
                          } else {
                            setAddingEpisodeForSeasonId(season.id);
                            setNewEpNumber(String(nextEp));
                            setNewEpTitle("");
                            setNewEpRuntime("");
                            setNewEpSynopsis("");
                          }
                        }}
                      >
                        {addingEpisodeForSeasonId === season.id ? "Cancel" : "+ Add Episode"}
                      </Button>
                      <Link href={`/content/${season.id}`}>Edit Season</Link>
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={busy}
                        onClick={() => void handleDeleteChild(season.id, season.title)}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>

                  {addingEpisodeForSeasonId === season.id ? (
                    <form
                      onSubmit={(e) => void handleCreateEpisode(e, season.id, sNum)}
                      className="admin-form-grid-2"
                      style={{ marginTop: "12px" }}
                      data-testid={`add-episode-form-${sNum}`}
                    >
                      <Input
                        label="Episode number"
                        name="episodeNumber"
                        type="number"
                        value={newEpNumber}
                        onChange={(e) => setNewEpNumber(e.target.value)}
                      />
                      <Input
                        label="Episode title"
                        name="episodeTitle"
                        value={newEpTitle}
                        onChange={(e) => setNewEpTitle(e.target.value)}
                        placeholder={`Episode ${nextEp}`}
                      />
                      <Input
                        label="Runtime (minutes)"
                        name="episodeRuntime"
                        type="number"
                        value={newEpRuntime}
                        onChange={(e) => setNewEpRuntime(e.target.value)}
                      />
                      <Input
                        label="Synopsis (optional)"
                        name="episodeSynopsis"
                        value={newEpSynopsis}
                        onChange={(e) => setNewEpSynopsis(e.target.value)}
                      />
                      <div className="admin-col-span-2">
                        <Button type="submit" loading={busy}>
                          Save Episode
                        </Button>
                      </div>
                    </form>
                  ) : null}

                  {episodes.length > 0 ? (
                    <ul className="admin-stack-sm" style={{ marginTop: "10px", paddingLeft: "18px" }}>
                      {episodes.map((ep) => {
                        const eNum = ep.episodeNumber ?? ep.metadata?.episodeNumber ?? 0;
                        return (
                          <li
                            key={ep.id}
                            className="admin-row-actions"
                            style={{ justifyContent: "space-between", flexWrap: "wrap" }}
                          >
                            <span>
                              <strong>E{eNum}</strong> · {ep.title}{" "}
                              <BadgeTag
                                tone={statusBadgeTone(ep.editorialStatus)}
                              >
                                {ep.editorialStatus ?? "draft"}
                              </BadgeTag>
                              {ep.metadata?.runtimeMinutes ? (
                                <span className="admin-muted-small"> · {ep.metadata.runtimeMinutes}m</span>
                              ) : null}
                            </span>
                            <span className="admin-row-actions">
                              <Link href={`/content/${ep.id}`}>Edit</Link>
                              <Button
                                type="button"
                                variant="secondary"
                                disabled={busy}
                                onClick={() => void handleDeleteChild(ep.id, ep.title)}
                              >
                                Delete
                              </Button>
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="admin-muted-small" style={{ marginTop: "8px" }}>
                      No episodes in this season yet.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Card>
  );
}

interface SeasonEpisodesPanelProps {
  seasonId: string;
  seasonSlug: string;
  seasonTitle: string;
  seasonNumber: number;
  maturityRating: string;
  onChanged?: () => void | Promise<void>;
}

/** Focused Episodes manager for a single Season's edit page (/content/[seasonId]). */
export function SeasonEpisodesPanel({
  seasonId,
  seasonSlug,
  seasonTitle,
  seasonNumber,
  maturityRating,
  onChanged,
}: SeasonEpisodesPanelProps): JSX.Element {
  const [hierarchy, setHierarchy] = useState<TitleHierarchyDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [showAdd, setShowAdd] = useState(false);
  const [newEpNumber, setNewEpNumber] = useState("1");
  const [newEpTitle, setNewEpTitle] = useState("");
  const [newEpRuntime, setNewEpRuntime] = useState("");
  const [newEpSynopsis, setNewEpSynopsis] = useState("");

  const loadSeason = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await createAdminApiClient().adminGetTitleHierarchy(seasonId);
      setHierarchy(res.data);
      const season = res.data.seasons.find((s) => s.id === seasonId);
      const nextEp =
        (season?.episodes ?? []).reduce(
          (max, ep) => Math.max(max, ep.episodeNumber ?? ep.metadata?.episodeNumber ?? 0),
          0,
        ) + 1;
      setNewEpNumber(String(nextEp));
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Failed to load episodes.");
    } finally {
      setLoading(false);
    }
  }, [seasonId]);

  useEffect(() => {
    void loadSeason();
  }, [loadSeason]);

  async function handleCreateEpisode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const epNum = Number.parseInt(newEpNumber, 10);
    if (!Number.isFinite(epNum) || epNum < 0) {
      setErrorMessage("Episode number must be a non-negative integer.");
      return;
    }
    const title = newEpTitle.trim() || `Episode ${epNum}`;
    const runtime = newEpRuntime.trim() ? Number.parseInt(newEpRuntime, 10) : undefined;
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await createAdminApiClient().adminCreateTitle({
        slug: slugify(`${seasonSlug}-e${epNum}-${title}-${Date.now().toString(36).slice(-4)}`),
        type: "episode",
        parentTitleId: seasonId,
        title,
        ...(newEpSynopsis.trim() ? { synopsis: newEpSynopsis.trim() } : {}),
        maturityRating: maturityRating || "pg13",
        metadata: {
          seasonNumber,
          episodeNumber: epNum,
          ...(runtime !== undefined && Number.isFinite(runtime) ? { runtimeMinutes: runtime } : {}),
        },
      });
      setStatusMessage(`Added E${epNum}: ${title}.`);
      setShowAdd(false);
      setNewEpTitle("");
      setNewEpRuntime("");
      setNewEpSynopsis("");
      await loadSeason();
      await onChanged?.();
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Unable to create episode.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteEpisode(id: string, label: string) {
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await createAdminApiClient().adminDeleteTitle(id);
      setStatusMessage(`Deleted ${label}.`);
      await loadSeason();
      await onChanged?.();
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : `Unable to delete ${label}.`);
    } finally {
      setBusy(false);
    }
  }

  const seasonNode = hierarchy?.seasons.find((s) => s.id === seasonId);
  const episodes = seasonNode?.episodes ?? [];

  return (
    <Card
      title={`Episodes in ${seasonTitle} (${episodes.length})`}
      data-testid="season-episodes-panel"
    >
      <div className="admin-stack-md">
        {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
        {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}

        <div className="admin-row-actions">
          <Button
            type="button"
            variant="primary"
            disabled={busy}
            onClick={() => setShowAdd((v) => !v)}
          >
            {showAdd ? "Cancel Add Episode" : "+ Add Episode"}
          </Button>
          {hierarchy?.series ? (
            <Link href={`/content/${hierarchy.series.id}`}>
              Parent TV Show: {hierarchy.series.title}
            </Link>
          ) : null}
        </div>

        {showAdd ? (
          <form onSubmit={(e) => void handleCreateEpisode(e)} className="admin-form-grid-2" data-testid="season-add-episode-form">
            <Input
              label="Episode number"
              name="seasonEpNumber"
              type="number"
              value={newEpNumber}
              onChange={(e) => setNewEpNumber(e.target.value)}
            />
            <Input
              label="Episode title"
              name="seasonEpTitle"
              value={newEpTitle}
              onChange={(e) => setNewEpTitle(e.target.value)}
              placeholder={`Episode ${newEpNumber}`}
            />
            <Input
              label="Runtime (minutes)"
              name="seasonEpRuntime"
              type="number"
              value={newEpRuntime}
              onChange={(e) => setNewEpRuntime(e.target.value)}
            />
            <Input
              label="Synopsis (optional)"
              name="seasonEpSynopsis"
              value={newEpSynopsis}
              onChange={(e) => setNewEpSynopsis(e.target.value)}
            />
            <div className="admin-col-span-2">
              <Button type="submit" loading={busy}>
                Save Episode
              </Button>
            </div>
          </form>
        ) : null}

        {loading ? (
          <p className="admin-muted-small">Loading episodes…</p>
        ) : episodes.length === 0 ? (
          <p className="admin-muted-small">No episodes in this season yet.</p>
        ) : (
          <ul className="admin-stack-sm" style={{ paddingLeft: "18px" }}>
            {episodes.map((ep) => {
              const eNum = ep.episodeNumber ?? ep.metadata?.episodeNumber ?? 0;
              return (
                <li
                  key={ep.id}
                  className="admin-row-actions"
                  style={{ justifyContent: "space-between", flexWrap: "wrap" }}
                >
                  <span>
                    <strong>E{eNum}</strong> · {ep.title}{" "}
                    <BadgeTag tone={statusBadgeTone(ep.editorialStatus)}>
                      {ep.editorialStatus ?? "draft"}
                    </BadgeTag>
                    {ep.metadata?.runtimeMinutes ? (
                      <span className="admin-muted-small"> · {ep.metadata.runtimeMinutes}m</span>
                    ) : null}
                  </span>
                  <span className="admin-row-actions">
                    <Link href={`/content/${ep.id}`}>Edit</Link>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={busy}
                      onClick={() => void handleDeleteEpisode(ep.id, ep.title)}
                    >
                      Delete
                    </Button>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Card>
  );
}
