"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  LiveTvProgrammeInputDto,
  TitleSummaryDto,
} from "@tongdontv/react-shared-models";
import { BadgeTag, Button, Input, Toast } from "@tongdontv/react-design-system";
import { createAdminApiClient } from "@/lib/api";
import { slugifyTitle } from "@/components/import/prep/prep-types";
import { MmEditIcon, MmPlusIcon } from "./media-manager-icons";

export function LiveTvEpgPanel(): JSX.Element {
  const [channels, setChannels] = useState<TitleSummaryDto[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [programmes, setProgrammes] = useState<LiveTvProgrammeInputDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Inline Create Channel modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newChannelNumber, setNewChannelNumber] = useState("");
  const [newStreamUrl, setNewStreamUrl] = useState("");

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

  async function handleCreateChannel() {
    const title = newTitle.trim();
    if (!title) return;
    setSaving(true);
    setError(null);
    try {
      const res = await createAdminApiClient().adminCreateTitle({
        slug: slugifyTitle(title),
        type: "live_tv",
        title,
        maturityRating: "pg",
        ...(newChannelNumber.trim() ? { channelNumber: newChannelNumber.trim() } : {}),
        ...(newStreamUrl.trim() ? { streamUrl: newStreamUrl.trim() } : {}),
      });
      setNewTitle("");
      setNewChannelNumber("");
      setNewStreamUrl("");
      setShowCreateModal(false);
      setSelectedId(res.data.id);
      setStatusMessage(`Created channel "${res.data.title}".`);
      await loadChannels();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to create channel.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mm-shell" data-testid="mm-live-panel">
      {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
      {error ? <Toast tone="danger" message={error} /> : null}

      <div className="mm-command-bar">
        <strong>Live TV Channels &amp; EPG ({channels.length})</strong>
        <div className="mm-command-actions">
          <button
            type="button"
            className="admin-icon-action"
            aria-label="New Channel"
            title="New Channel"
            data-hint="New Channel"
            data-hint-pos="bottom"
            onClick={() => setShowCreateModal(true)}
          >
            <MmPlusIcon />
          </button>
          <button
            type="button"
            className="admin-icon-action"
            data-active={inspectorOpen ? "true" : "false"}
            aria-label={inspectorOpen ? "Collapse EPG Preview" : "Open EPG Preview"}
            title={inspectorOpen ? "Collapse EPG Preview" : "Open EPG Preview"}
            data-hint={inspectorOpen ? "Collapse EPG" : "Open EPG"}
            data-hint-pos="bottom"
            onClick={() => setInspectorOpen((o) => !o)}
          >
            <MmEditIcon />
          </button>
          <Link href="/content/live/create" className="admin-header-chip-btn">
            Full Channel Form →
          </Link>
        </div>
      </div>

      <div
        className={`mm-split-pane${inspectorOpen ? "" : " mm-split-pane--full"}`}
      >
        <div className="mm-list-pane">
          {loading ? (
            <p className="admin-muted-small" style={{ padding: "16px" }}>
              Loading channels…
            </p>
          ) : channels.length === 0 ? (
            <p className="admin-muted-small" style={{ padding: "16px" }}>
              No Live TV channels found.
            </p>
          ) : (
            <div className="mm-table-scroll">
              <table className="mm-table" data-testid="mm-live-table">
                <thead>
                  <tr>
                    <th>Ch #</th>
                    <th>Channel</th>
                    <th>Type</th>
                    <th>Maturity</th>
                    <th>Stream</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {channels.map((ch) => (
                    <tr
                      key={ch.id}
                      data-selected={ch.id === selectedId ? "true" : "false"}
                      onClick={() => {
                        setSelectedId(ch.id);
                        setInspectorOpen(true);
                      }}
                    >
                      <td>{ch.channelNumber ?? "—"}</td>
                      <td>
                        <strong>{ch.title}</strong>
                      </td>
                      <td>{ch.type}</td>
                      <td>
                        <BadgeTag tone="neutral">
                          {(ch.maturityRating ?? "nr").toUpperCase()}
                        </BadgeTag>
                      </td>
                      <td>
                        {ch.streamUrl ? (
                          <BadgeTag tone="success">Configured</BadgeTag>
                        ) : (
                          <BadgeTag tone="neutral">Missing</BadgeTag>
                        )}
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <Link
                          href={`/content/${ch.id}`}
                          className="admin-icon-action"
                          aria-label={`Edit ${ch.title}`}
                          title="Edit Channel"
                          data-hint="Edit"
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
        </div>

        {inspectorOpen ? (
          <aside className="mm-inspector-pane">
            {!selectedChannel ? (
              <p className="admin-muted-small">
                Select a channel on the left to inspect its stream and edit EPG programmes.
              </p>
            ) : (
              <div className="admin-stack-md" data-testid="mm-live-inspector">
                <div className="mm-inspector-header">
                  <div>
                    <h2 className="mm-inspector-title">{selectedChannel.title}</h2>
                    <div className="admin-muted-small">
                      Ch {selectedChannel.channelNumber ?? "—"} ·{" "}
                      {selectedChannel.streamUrl || "No stream URL"}
                    </div>
                  </div>
                  <div className="mm-command-actions">
                    <Link href={`/content/${selectedChannel.id}`}>Edit Channel →</Link>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setInspectorOpen(false)}
                    >
                      Collapse
                    </Button>
                  </div>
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

              <Button type="button" disabled={saving} onClick={saveSchedule}>
                {saving ? "Saving…" : "Save EPG Schedule"}
              </Button>
            </div>
            )}
          </aside>
        ) : null}
      </div>

      {showCreateModal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create Live TV Channel"
          className="mm-modal-backdrop"
          onClick={() => setShowCreateModal(false)}
        >
          <div
            className="mm-modal-dialog mm-modal-dialog--sm"
            onClick={(e) => e.stopPropagation()}
          >
            <strong>New Live TV Channel</strong>
            <Input
              label="Channel name"
              placeholder="e.g. World News 24"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
            <Input
              label="Channel number"
              placeholder="e.g. 101"
              value={newChannelNumber}
              onChange={(e) => setNewChannelNumber(e.target.value)}
            />
            <Input
              label="Stream URL (HLS/DASH)"
              placeholder="https://..."
              value={newStreamUrl}
              onChange={(e) => setNewStreamUrl(e.target.value)}
            />
            <div className="admin-row-actions" style={{ justifyContent: "flex-end" }}>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowCreateModal(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={saving || !newTitle.trim()}
                onClick={handleCreateChannel}
              >
                {saving ? "Creating…" : "Create Channel"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
