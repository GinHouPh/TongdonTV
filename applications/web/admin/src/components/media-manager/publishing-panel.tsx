"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type { TitleSummaryDto } from "@tongdontv/react-shared-models";
import { BadgeTag, Button, Card, Input, Toast } from "@tongdontv/react-design-system";
import { createAdminApiClient } from "@/lib/api";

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
  const [titles, setTitles] = useState<TitleSummaryDto[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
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
        limit: 100,
      });
      setTitles(res.data);
      setSelectedIds(new Set());
    } catch {
      setError("Failed to load publishing queue.");
    } finally {
      setLoading(false);
    }
  }, [stage]);

  useEffect(() => {
    void loadStage();
  }, [loadStage]);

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
    <div className="admin-stack-md" data-testid="mm-publishing-panel">
      {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
      {error ? <Toast tone="danger" message={error} /> : null}

      <div className="admin-row-actions">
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
      </div>

      <Card>
        <div className="admin-row-actions" data-testid="mm-publishing-actions">
          <span className="admin-muted-small">{selectedIds.size} selected</span>
          <Button
            type="button"
            variant="secondary"
            disabled={submitting || selectedIds.size === 0}
            onClick={() => void runBulkTransition("review")}
          >
            Submit for Review
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={submitting || selectedIds.size === 0}
            onClick={() => void runBulkTransition("approved")}
          >
            Approve
          </Button>
          <Input
            label="Schedule ISO"
            placeholder="2027-01-15T12:00:00Z"
            value={publishAt}
            onChange={(e) => setPublishAt(e.target.value)}
          />
          <Button
            type="button"
            variant="secondary"
            disabled={submitting || selectedIds.size === 0}
            onClick={() => void runBulkTransition("scheduled")}
          >
            Schedule
          </Button>
          <Button
            type="button"
            disabled={submitting || selectedIds.size === 0}
            onClick={() => void runBulkTransition("published")}
          >
            Publish Now
          </Button>
        </div>
      </Card>

      <Card>
        {loading ? (
          <p className="admin-muted-small">Loading {stage} items…</p>
        ) : titles.length === 0 ? (
          <p className="admin-muted-small">No items in {stage} stage.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table" data-testid="mm-publishing-table">
              <thead>
                <tr>
                  <th style={{ width: 32 }}>
                    <input
                      type="checkbox"
                      aria-label="Select all stage items"
                      checked={
                        titles.length > 0 &&
                        titles.every((t) => selectedIds.has(t.id))
                      }
                      onChange={(e) =>
                        setSelectedIds(
                          e.target.checked
                            ? new Set(titles.map((t) => t.id))
                            : new Set(),
                        )
                      }
                    />
                  </th>
                  <th>Title</th>
                  <th>Type</th>
                  <th>Stage</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {titles.map((t) => (
                  <tr key={t.id}>
                    <td>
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
                      <strong>{t.title}</strong>
                    </td>
                    <td>{t.type}</td>
                    <td>
                      <BadgeTag tone="info">{stage}</BadgeTag>
                    </td>
                    <td>
                      <Link href={`/content/${t.id}?section=publishing`}>
                        Checklist →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
