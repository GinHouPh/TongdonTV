"use client";

import Link from "next/link";
import { useEffect, useState, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type { TitleDetailDto } from "@tongdontv/react-shared-models";
import { BadgeTag, Button, Card, FooterMetaStrip, Skeleton, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import { mediaLibraryForType, statusBadgeTone } from "@/lib/content-helpers";

/**
 * Publishing workflow (WF-001) — dedicated surface for the editorial
 * pipeline: titles move draft -> review -> approved -> scheduled/published.
 * Grouped queues per stage with the valid next transitions per title.
 * Source/artwork no longer gate publishing; the territory-rights gate
 * stays server-side (`ERR_PUBLISH_BLOCKED` surfaces here on denial).
 */
const QUEUE_STATUSES = ["draft", "review", "approved", "scheduled", "published"] as const;
type QueueStatus = (typeof QUEUE_STATUSES)[number];

const QUEUE_LABELS: Record<QueueStatus, string> = {
  draft: "Drafts — submit for review",
  review: "In Review — approve or send back",
  approved: "Approved — schedule or publish",
  scheduled: "Scheduled — publish when ready",
  published: "Published — live catalog",
};

/** Valid next transitions shown in the queue (mirrors backend WF-001 rules). */
const NEXT_ACTIONS: Record<QueueStatus, readonly { target: QueueStatus; label: string }[]> = {
  draft: [{ target: "review", label: "Submit Review" }],
  review: [
    { target: "approved", label: "Approve" },
    { target: "published", label: "Publish" },
    { target: "draft", label: "Send to Draft" },
  ],
  approved: [
    { target: "published", label: "Publish" },
    { target: "scheduled", label: "Schedule" },
    { target: "draft", label: "Send to Draft" },
  ],
  scheduled: [
    { target: "published", label: "Publish Now" },
    { target: "draft", label: "Unschedule" },
  ],
  published: [{ target: "draft", label: "Unpublish" }],
};

interface TransitionTarget {
  label: string;
  target: QueueStatus;
}

export default function PublishingWorkflowPage(): JSX.Element {
  const [titles, setTitles] = useState<TitleDetailDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [transitioningId, setTransitioningId] = useState<string | null>(null);
  const [transitionError, setTransitionError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function loadTitles() {
    setErrorMessage(null);
    setLoading(true);
    try {
      // Server caps limit at 100 (AdminTitlesQuerySchema); fetch every page
      // so no queue stage is silently truncated.
      const client = createAdminApiClient();
      const all: TitleDetailDto[] = [];
      let page = 1;
      for (;;) {
        const res = await client.adminListTitles({ page, limit: 100 });
        all.push(...res.data);
        const { total, pages } = res.pagination;
        if (page >= pages || all.length >= total) break;
        page += 1;
      }
      setTitles(all);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to load titles for the publishing queue.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadTitles();
  }, []);

  async function handleTransition(title: TitleDetailDto, action: TransitionTarget) {
    setTransitionError(null);
    setStatusMessage(null);
    setTransitioningId(title.id);
    try {
      const res = await createAdminApiClient().adminTransitionTitle(title.id, {
        targetStatus: action.target,
      });
      setTitles((prev) => prev.map((t) => (t.id === title.id ? res.data : t)));
      setStatusMessage(`${title.title} moved to ${action.target}.`);
    } catch (err) {
      if (err instanceof ApiClientError) {
        const blockers = (err.details?.blockers as string[] | undefined) ?? [];
        setTransitionError(
          blockers.length > 0
            ? `${err.message} (${blockers.join(", ")})`
            : err.message,
        );
      } else {
        setTransitionError("Transition failed.");
      }
    } finally {
      setTransitioningId(null);
    }
  }

  const byStatus = new Map<QueueStatus, TitleDetailDto[]>();
  for (const status of QUEUE_STATUSES) byStatus.set(status, []);
  for (const title of titles) {
    const status = (title.editorialStatus ?? "draft") as QueueStatus;
    byStatus.get(status)?.push(title);
  }

  return (
    <AdminShell
      title="Publishing Workflow"
      requiredRoles={["content_editor", "reviewer_publisher", "super_admin"]}
    >
      <div className="admin-stack-lg" data-testid="publishing-workflow-page">
        {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
        {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}
        {transitionError ? <Toast tone="danger" message={transitionError} /> : null}

        <Card title="Editorial Workflow (WF-001)">
          <div className="admin-stack-md">
            <FooterMetaStrip
              items={QUEUE_STATUSES.map(
                (s) => `${QUEUE_LABELS[s].split(" — ")[0]}: ${byStatus.get(s)?.length ?? 0}`,
              )}
            />
            <p style={{ margin: 0 }}>
              Move titles through review, approval, and publishing. Source uploads and artwork are no longer
              required to publish; an active territory right is still required (add one from the title editor if
              publishing is blocked).
            </p>
            <div>
              <Button
                variant="secondary"
                loading={loading}
                hint="Reload the publishing queues"
                onClick={() => void loadTitles()}
              >
                Refresh Queues
              </Button>
            </div>
          </div>
        </Card>

        {loading ? (
          <div className="admin-stack-md" aria-busy="true">
            <Skeleton height={120} label="Loading publishing queues" />
            <Skeleton height={120} label="Loading publishing queues" />
            <Skeleton height={120} label="Loading publishing queues" />
          </div>
        ) : (
          QUEUE_STATUSES.map((status) => {
            const queue = byStatus.get(status) ?? [];
            return (
              <section key={status} aria-labelledby={`queue-${status}`} data-testid={`queue-${status}`}>
                <Card title={`${QUEUE_LABELS[status]} (${queue.length})`}>
                  {queue.length === 0 ? (
                    <p style={{ margin: 0 }}>No titles in this stage.</p>
                  ) : (
                    <ul className="admin-clean-list">
                      {queue.map((title) => (
                        <li key={title.id} className="admin-clean-list-row">
                          <span>
                            <Link href={`/content/${title.id}?section=publishing`}>
                              <strong>{title.title}</strong>
                            </Link>{" "}
                            <BadgeTag tone={statusBadgeTone(title.editorialStatus)}>
                              {title.editorialStatus ?? "draft"}
                            </BadgeTag>{" "}
                            <span className="admin-muted-small">
                              {title.type} · {mediaLibraryForType(title.type).label}
                              {title.publishAt ? ` · publishAt ${title.publishAt}` : ""}
                            </span>
                          </span>
                          <span className="admin-toolbar-group">
                            {NEXT_ACTIONS[status].map((action) => (
                              <Button
                                key={action.target}
                                variant={action.target === "published" ? "primary" : "secondary"}
                                loading={transitioningId === title.id}
                                disabled={transitioningId !== null}
                                hint={`${action.label} ${title.title}`}
                                onClick={() => void handleTransition(title, action)}
                              >
                                {action.label}
                              </Button>
                            ))}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </section>
            );
          })
        )}
      </div>
    </AdminShell>
  );
}
