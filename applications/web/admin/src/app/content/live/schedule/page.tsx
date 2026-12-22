"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type JSX,
} from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  LiveTvChannelScheduleDto,
  LiveTvProgrammeInputDto,
  TitleDetailDto,
} from "@tongdontv/react-shared-models";
import {
  BadgeTag,
  Button,
  Card,
  FooterMetaStrip,
  Skeleton,
  Toast,
} from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import { useAdminSessionStore } from "@/stores/admin-session-store";

const MAX_PROGRAMMES = 500;
const MAX_TITLE_LENGTH = 255;
const MAX_EPISODE_LENGTH = 80;
const MAX_DESCRIPTION_LENGTH = 4000;
const SLOT_MS = 60 * 60 * 1000;

interface ProgrammeRow {
  key: string;
  title: string;
  description: string;
  episode: string;
  /** Local `datetime-local` value (`YYYY-MM-DDTHH:mm`). */
  start: string;
  /** Local `datetime-local` value (`YYYY-MM-DDTHH:mm`). */
  end: string;
  isMovie: boolean;
}

function padTwo(value: number): string {
  return String(value).padStart(2, "0");
}

function isoToLocalInput(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${padTwo(date.getMonth() + 1)}-${padTwo(date.getDate())}T${padTwo(date.getHours())}:${padTwo(date.getMinutes())}`;
}

function localInputToIso(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function nextDefaultSlot(rows: ProgrammeRow[]): { start: string; end: string } {
  let startMs = Date.now();
  const lastEnd = rows.length > 0 ? new Date(rows[rows.length - 1]!.end).getTime() : Number.NaN;
  if (!Number.isNaN(lastEnd)) {
    startMs = lastEnd;
  } else {
    // No previous row: start at the next whole hour.
    startMs = Math.ceil(startMs / SLOT_MS) * SLOT_MS;
  }
  const endMs = startMs + SLOT_MS;
  return {
    start: isoToLocalInput(new Date(startMs).toISOString()),
    end: isoToLocalInput(new Date(endMs).toISOString()),
  };
}

function describeApiError(err: unknown, fallback: string): string {
  if (!(err instanceof ApiClientError)) return fallback;
  const details = err.details as
    | { issues?: Array<{ path?: string; message?: string }> }
    | undefined;
  if (details?.issues && details.issues.length > 0) {
    return `${err.message}: ${details.issues
      .map((i) => `${i.path ? `${i.path} ` : ""}${i.message ?? ""}`.trim())
      .join("; ")}`;
  }
  return err.message;
}

function validateRows(rows: ProgrammeRow[]): string | null {
  if (rows.length > MAX_PROGRAMMES) {
    return `A channel can have at most ${MAX_PROGRAMMES} programmes.`;
  }
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i]!;
    const n = i + 1;
    const title = row.title.trim();
    if (!title) return `Programme ${n}: title is required.`;
    if (title.length > MAX_TITLE_LENGTH) {
      return `Programme ${n}: title must be ${MAX_TITLE_LENGTH} characters or fewer.`;
    }
    if (row.episode.trim().length > MAX_EPISODE_LENGTH) {
      return `Programme ${n}: episode must be ${MAX_EPISODE_LENGTH} characters or fewer.`;
    }
    if (row.description.length > MAX_DESCRIPTION_LENGTH) {
      return `Programme ${n}: description must be ${MAX_DESCRIPTION_LENGTH} characters or fewer.`;
    }
    const start = localInputToIso(row.start);
    const end = localInputToIso(row.end);
    if (!start || !end) {
      return `Programme ${n}: enter a valid start and end time.`;
    }
    if (new Date(end).getTime() <= new Date(start).getTime()) {
      return `Programme ${n}: end time must be after start time.`;
    }
  }
  return null;
}

function LiveTvSchedulePageInner(): JSX.Element {
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const searchParams = useSearchParams();
  const requestedChannelId = searchParams?.get("channel") ?? null;

  const [channels, setChannels] = useState<TitleDetailDto[]>([]);
  const [loadingChannels, setLoadingChannels] = useState(false);
  const [channelsError, setChannelsError] = useState<string | null>(null);

  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null);
  const [schedule, setSchedule] = useState<LiveTvChannelScheduleDto | null>(null);
  const [rows, setRows] = useState<ProgrammeRow[]>([]);
  const [loadingSchedule, setLoadingSchedule] = useState(false);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const channelsRequestRef = useRef(0);
  const scheduleRequestRef = useRef(0);
  const rowKeyRef = useRef(0);
  const newRowKey = useCallback(() => {
    rowKeyRef.current += 1;
    return `new-${rowKeyRef.current}`;
  }, []);

  const applySchedule = useCallback((data: LiveTvChannelScheduleDto) => {
    setSchedule(data);
    setRows(
      data.programmes.map((programme, index) => ({
        key: programme.id || `saved-${index}-${programme.start}`,
        title: programme.title,
        description: programme.description ?? "",
        episode: programme.episode ?? "",
        start: isoToLocalInput(programme.start),
        end: isoToLocalInput(programme.end),
        isMovie: programme.isMovie,
      })),
    );
  }, []);

  const loadChannels = useCallback(async () => {
    const requestId = ++channelsRequestRef.current;
    setLoadingChannels(true);
    setChannelsError(null);
    try {
      const client = createAdminApiClient();
      const first = await client.adminListTitles({ type: "live_tv", page: 1, limit: 100 });
      let list = first.data;
      const totalPages = first.pagination?.pages ?? 1;
      for (let page = 2; page <= totalPages; page += 1) {
        const next = await client.adminListTitles({ type: "live_tv", page, limit: 100 });
        list = list.concat(next.data);
      }
      if (requestId !== channelsRequestRef.current) return;
      setChannels(list);
      setSelectedChannelId((current) => {
        if (current && list.some((channel) => channel.id === current)) return current;
        if (requestedChannelId && list.some((channel) => channel.id === requestedChannelId)) {
          return requestedChannelId;
        }
        return list[0]?.id ?? null;
      });
    } catch (err) {
      if (requestId !== channelsRequestRef.current) return;
      setChannelsError(describeApiError(err, "Unable to load Live TV channels."));
    } finally {
      if (requestId === channelsRequestRef.current) setLoadingChannels(false);
    }
  }, [requestedChannelId]);

  const loadSchedule = useCallback(
    async (channelId: string) => {
      const requestId = ++scheduleRequestRef.current;
      setLoadingSchedule(true);
      setScheduleError(null);
      try {
        const res = await createAdminApiClient().adminGetLiveTvSchedule(channelId);
        if (requestId !== scheduleRequestRef.current) return;
        applySchedule(res.data);
      } catch (err) {
        if (requestId !== scheduleRequestRef.current) return;
        setSchedule(null);
        setRows([]);
        setScheduleError(describeApiError(err, "Unable to load the channel schedule."));
      } finally {
        if (requestId === scheduleRequestRef.current) setLoadingSchedule(false);
      }
    },
    [applySchedule],
  );

  useEffect(() => {
    if (!accessToken) return;
    void loadChannels();
  }, [accessToken, loadChannels]);

  useEffect(() => {
    if (!accessToken || !selectedChannelId) return;
    setSchedule(null);
    setRows([]);
    setScheduleError(null);
    setStatusMessage(null);
    setErrorMessage(null);
    void loadSchedule(selectedChannelId);
  }, [accessToken, selectedChannelId, loadSchedule]);

  function handleChannelChange(channelId: string) {
    setSelectedChannelId(channelId);
    if (typeof window !== "undefined") {
      const query = channelId ? `?channel=${encodeURIComponent(channelId)}` : "";
      window.history.replaceState(null, "", `/content/live/schedule${query}`);
    }
  }

  function updateRow(key: string, patch: Partial<ProgrammeRow>) {
    setRows((prev) => prev.map((row) => (row.key === key ? { ...row, ...patch } : row)));
    setErrorMessage(null);
  }

  function addRow() {
    if (rows.length >= MAX_PROGRAMMES) {
      setErrorMessage(`A channel can have at most ${MAX_PROGRAMMES} programmes.`);
      return;
    }
    const slot = nextDefaultSlot(rows);
    setRows((prev) => [
      ...prev,
      {
        key: newRowKey(),
        title: "",
        description: "",
        episode: "",
        start: slot.start,
        end: slot.end,
        isMovie: false,
      },
    ]);
    setErrorMessage(null);
  }

  function removeRow(key: string) {
    setRows((prev) => prev.filter((row) => row.key !== key));
    setErrorMessage(null);
  }

  async function handleSave() {
    if (!selectedChannelId) return;
    setStatusMessage(null);
    setErrorMessage(null);
    const validationError = validateRows(rows);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }
    setSaving(true);
    try {
      const programmes: LiveTvProgrammeInputDto[] = rows.map((row) => ({
        title: row.title.trim(),
        description: row.description.trim(),
        episode: row.episode.trim() || null,
        start: localInputToIso(row.start)!,
        end: localInputToIso(row.end)!,
        isMovie: row.isMovie,
      }));
      const res = await createAdminApiClient().adminReplaceLiveTvSchedule({
        channelId: selectedChannelId,
        programmes,
      });
      applySchedule(res.data);
      setStatusMessage(
        `Saved ${res.data.programmes.length} programme(s) for ${res.data.name}.`,
      );
    } catch (err) {
      setErrorMessage(describeApiError(err, "Unable to save the schedule."));
    } finally {
      setSaving(false);
    }
  }

  async function handleReload() {
    if (!selectedChannelId) return;
    setStatusMessage(null);
    setErrorMessage(null);
    await loadSchedule(selectedChannelId);
  }

  const hasChannels = !loadingChannels && !channelsError && channels.length > 0;

  return (
    <AdminShell
      title="Live TV Schedule & EPG"
      requiredRoles={["content_editor", "reviewer_publisher", "super_admin"]}
    >
      <div className="admin-stack-lg" data-testid="live-tv-schedule-page">
        <div className="admin-toolbar-group">
          <Link href="/content/live" className="admin-header-chip-btn">
            &laquo; Live TV Library
          </Link>
        </div>

        <p className="admin-muted-small" style={{ margin: 0 }}>
          Curate each channel&apos;s programme guide. Saved schedules are served to clients
          through the published Live TV schedule endpoint.
        </p>

        {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
        {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}

        <Card title="Channel">
          <div className="admin-stack-md">
            {loadingChannels ? (
              <Skeleton height={56} label="Loading Live TV channels" />
            ) : channelsError ? (
              <div className="admin-stack-sm">
                <Toast tone="danger" message={channelsError} />
                <div>
                  <Button variant="secondary" onClick={() => void loadChannels()}>
                    Retry channels
                  </Button>
                </div>
              </div>
            ) : channels.length === 0 ? (
              <div className="admin-stack-sm" data-testid="live-tv-no-channels">
                <p style={{ margin: 0 }}>
                  No Live TV channels yet. Create a channel first, then return here to add its
                  programmes.
                </p>
                <div className="admin-toolbar-group">
                  <Link href="/content/live/create" className="admin-header-chip-btn">
                    Create Live TV channel
                  </Link>
                  <Link href="/content/live" className="admin-header-chip-btn">
                    Back to Live TV library
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <label htmlFor="live-tv-channel-select" className="td-field">
                  <span className="td-label">Channel</span>
                  <select
                    id="live-tv-channel-select"
                    className="td-input"
                    value={selectedChannelId ?? ""}
                    onChange={(event: ChangeEvent<HTMLSelectElement>) =>
                      handleChannelChange(event.target.value)
                    }
                  >
                    {channels.map((channel) => (
                      <option key={channel.id} value={channel.id}>
                        {channel.channelNumber ? `${channel.channelNumber} - ` : ""}
                        {channel.title}
                      </option>
                    ))}
                  </select>
                </label>
                {schedule ? (
                  <div className="admin-toolbar-group" data-testid="live-tv-channel-meta">
                    <BadgeTag tone="neutral">{schedule.category}</BadgeTag>
                    <span className="admin-muted-small">/{schedule.slug}</span>
                    {schedule.channelNumber ? (
                      <span className="admin-muted-small">Channel {schedule.channelNumber}</span>
                    ) : null}
                    <Link
                      href={`/content/${schedule.channelId}`}
                      className="admin-header-chip-btn"
                    >
                      Edit channel
                    </Link>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </Card>

        {hasChannels && selectedChannelId ? (
          <Card title="Programmes">
            <div className="admin-stack-md">
              <div className="admin-section-header">
                <FooterMetaStrip
                  items={[
                    `${rows.length} programme(s)`,
                    "End time must be after start time",
                  ]}
                />
                <div className="admin-toolbar-group">
                  <Button
                    variant="secondary"
                    loading={saving}
                    disabled={loadingSchedule || saving}
                    hint="Replace this channel's schedule with the rows below"
                    onClick={() => void handleSave()}
                  >
                    Save schedule
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={loadingSchedule || saving}
                    hint="Discard local changes and reload from the server"
                    onClick={() => void handleReload()}
                  >
                    Reload
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={loadingSchedule || saving || rows.length >= MAX_PROGRAMMES}
                    hint="Append a blank programme row"
                    onClick={addRow}
                  >
                    Add programme
                  </Button>
                </div>
              </div>

              {loadingSchedule ? (
                <Skeleton height={120} label="Loading channel schedule" />
              ) : scheduleError ? (
                <div className="admin-stack-sm">
                  <Toast tone="danger" message={scheduleError} />
                  <div>
                    <Button variant="secondary" onClick={() => void handleReload()}>
                      Retry schedule
                    </Button>
                  </div>
                </div>
              ) : rows.length === 0 ? (
                <div className="admin-stack-sm" data-testid="live-tv-empty-schedule">
                  <p style={{ margin: 0 }}>
                    No programmes scheduled for this channel yet. Add a programme row, then save
                    the schedule.
                  </p>
                </div>
              ) : (
                <div className="admin-table-scroll">
                  <table className="admin-table-clean" data-testid="live-tv-programme-table">
                    <thead>
                      <tr>
                        <th scope="col">#</th>
                        <th scope="col">Title</th>
                        <th scope="col">Start</th>
                        <th scope="col">End</th>
                        <th scope="col">Episode</th>
                        <th scope="col">Movie</th>
                        <th scope="col">Description</th>
                        <th scope="col">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row, index) => {
                        const n = index + 1;
                        return (
                          <tr key={row.key}>
                            <td>{n}</td>
                            <td>
                              <input
                                className="td-input"
                                aria-label={`Programme ${n} title`}
                                value={row.title}
                                placeholder="Programme title"
                                onChange={(event) =>
                                  updateRow(row.key, { title: event.target.value })
                                }
                              />
                            </td>
                            <td>
                              <input
                                type="datetime-local"
                                className="td-input"
                                aria-label={`Programme ${n} start`}
                                value={row.start}
                                onChange={(event) =>
                                  updateRow(row.key, { start: event.target.value })
                                }
                              />
                            </td>
                            <td>
                              <input
                                type="datetime-local"
                                className="td-input"
                                aria-label={`Programme ${n} end`}
                                value={row.end}
                                onChange={(event) =>
                                  updateRow(row.key, { end: event.target.value })
                                }
                              />
                            </td>
                            <td>
                              <input
                                className="td-input"
                                aria-label={`Programme ${n} episode`}
                                value={row.episode}
                                placeholder="Optional"
                                onChange={(event) =>
                                  updateRow(row.key, { episode: event.target.value })
                                }
                              />
                            </td>
                            <td>
                              <input
                                type="checkbox"
                                aria-label={`Programme ${n} is a movie`}
                                checked={row.isMovie}
                                onChange={(event) =>
                                  updateRow(row.key, { isMovie: event.target.checked })
                                }
                              />
                            </td>
                            <td>
                              <input
                                className="td-input"
                                aria-label={`Programme ${n} description`}
                                value={row.description}
                                placeholder="Optional"
                                onChange={(event) =>
                                  updateRow(row.key, { description: event.target.value })
                                }
                              />
                            </td>
                            <td>
                              <Button
                                variant="danger"
                                aria-label={`Remove programme ${n}`}
                                hint={`Remove programme row ${n}`}
                                onClick={() => removeRow(row.key)}
                              >
                                Remove
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </Card>
        ) : null}
      </div>
    </AdminShell>
  );
}

// useSearchParams() in the inner component requires a Suspense boundary
// for static prerendering (Next.js csr-bailout rule).
export default function LiveTvSchedulePage(): JSX.Element {
  return (
    <Suspense fallback={null}>
      <LiveTvSchedulePageInner />
    </Suspense>
  );
}
