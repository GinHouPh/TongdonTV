"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  LiveTvProgrammeInputDto,
  TitleSummaryDto,
} from "@tongdontv/react-shared-models";
import { BadgeTag, Button, Card, Input, Toast } from "@tongdontv/react-design-system";
import { createAdminApiClient } from "@/lib/api";

export function LiveTvEpgPanel(): JSX.Element {
  const [channels, setChannels] = useState<TitleSummaryDto[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [programmes, setProgrammes] = useState<LiveTvProgrammeInputDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadChannels = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await createAdminApiClient().adminListTitles({
        type: "live_tv",
        limit: 100,
      });
      setChannels(res.data);
      if (res.data.length > 0) {
        setSelectedId((prev) =>
          prev && res.data.some((c) => c.id === prev) ? prev : res.data[0]!.id,
        );
      }
    } catch {
      setError("Failed to load Live TV channels.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadChannels();
  }, [loadChannels]);

  useEffect(() => {
    if (!selectedId) {
      setProgrammes([]);
      return;
    }
    let active = true;
    createAdminApiClient()
      .adminGetLiveTvSchedule(selectedId)
      .then((res) => {
        if (!active) return;
        setProgrammes(
          res.data.programmes.map((p) => ({
            title: p.title,
            description: p.description,
            episode: p.episode,
            start: p.start,
            end: p.end,
            isMovie: p.isMovie,
          })),
        );
      })
      .catch(() => {
        if (active) setProgrammes([]);
      });
    return () => {
      active = false;
    };
  }, [selectedId]);

  const selectedChannel = channels.find((c) => c.id === selectedId) ?? null;

  function addProgrammeRow() {
    const now = new Date();
    const later = new Date(now.getTime() + 60 * 60 * 1000);
    setProgrammes((prev) => [
      ...prev,
      {
        title: "New Programme",
        description: "",
        start: now.toISOString(),
        end: later.toISOString(),
        isMovie: false,
      },
    ]);
  }

  async function saveSchedule() {
    if (!selectedId) return;
    setSaving(true);
    setError(null);
    setStatusMessage(null);
    try {
      await createAdminApiClient().adminReplaceLiveTvSchedule({
        channelId: selectedId,
        programmes,
      });
      setStatusMessage("EPG schedule saved.");
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to save EPG schedule.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-stack-md" data-testid="mm-live-panel">
      {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
      {error ? <Toast tone="danger" message={error} /> : null}

      <div className="admin-row-actions">
        <strong>Live TV Channels &amp; EPG ({channels.length})</strong>
        <Link href="/content/live/create">
          <Button type="button" variant="secondary">
            + New Channel
          </Button>
        </Link>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.1fr) minmax(0, 1.2fr)",
          gap: "1rem",
          alignItems: "start",
        }}
      >
        <Card>
          {loading ? (
            <p className="admin-muted-small">Loading channels…</p>
          ) : channels.length === 0 ? (
            <p className="admin-muted-small">No Live TV channels found.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table" data-testid="mm-live-table">
                <thead>
                  <tr>
                    <th>Ch #</th>
                    <th>Channel</th>
                    <th>Stream</th>
                  </tr>
                </thead>
                <tbody>
                  {channels.map((ch) => (
                    <tr
                      key={ch.id}
                      data-selected={ch.id === selectedId ? "true" : "false"}
                      style={{
                        cursor: "pointer",
                        background:
                          ch.id === selectedId
                            ? "rgba(225, 29, 72, 0.12)"
                            : undefined,
                      }}
                      onClick={() => setSelectedId(ch.id)}
                    >
                      <td>{ch.channelNumber ?? "—"}</td>
                      <td>
                        <strong>{ch.title}</strong>
                      </td>
                      <td>
                        {ch.streamUrl ? (
                          <BadgeTag tone="success">Configured</BadgeTag>
                        ) : (
                          <BadgeTag tone="neutral">Missing</BadgeTag>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card>
          {!selectedChannel ? (
            <p className="admin-muted-small">
              Select a channel on the left to inspect its stream and edit EPG programmes.
            </p>
          ) : (
            <div className="admin-stack-md" data-testid="mm-live-inspector">
              <div className="admin-row-actions">
                <div>
                  <strong>{selectedChannel.title}</strong>
                  <div className="admin-muted-small">
                    Ch {selectedChannel.channelNumber ?? "—"} ·{" "}
                    {selectedChannel.streamUrl || "No stream URL"}
                  </div>
                </div>
                <Link href={`/content/${selectedChannel.id}`}>Edit Channel →</Link>
              </div>

              <div className="admin-row-actions">
                <strong>EPG Programme Schedule ({programmes.length})</strong>
                <Button type="button" variant="secondary" onClick={addProgrammeRow}>
                  + Add Programme
                </Button>
              </div>

              {programmes.map((prog, idx) => (
                <div key={idx} className="admin-stack-xs">
                  <div className="admin-row-actions">
                    <Input
                      label={`Programme ${idx + 1}`}
                      value={prog.title}
                      onChange={(e) =>
                        setProgrammes((prev) =>
                          prev.map((p, i) =>
                            i === idx ? { ...p, title: e.target.value } : p,
                          ),
                        )
                      }
                    />
                    <Input
                      label="Start (ISO)"
                      value={prog.start}
                      onChange={(e) =>
                        setProgrammes((prev) =>
                          prev.map((p, i) =>
                            i === idx ? { ...p, start: e.target.value } : p,
                          ),
                        )
                      }
                    />
                    <Input
                      label="End (ISO)"
                      value={prog.end}
                      onChange={(e) =>
                        setProgrammes((prev) =>
                          prev.map((p, i) =>
                            i === idx ? { ...p, end: e.target.value } : p,
                          ),
                        )
                      }
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() =>
                        setProgrammes((prev) => prev.filter((_, i) => i !== idx))
                      }
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              ))}

              <Button
                type="button"
                disabled={saving}
                onClick={saveSchedule}
              >
                {saving ? "Saving…" : "Save EPG Schedule"}
              </Button>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
