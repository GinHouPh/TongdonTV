"use client";

import { useCallback, useEffect, useState, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type { MediaJobDto } from "@tongdontv/react-shared-models";
import { Button, Card, Skeleton, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import { useBookmarkableFilters } from "@/lib/url-filters";
import { useAdminSessionStore } from "@/stores/admin-session-store";

const DEFAULT_JOBS_FILTERS = {
  status: "all",
};

export default function MediaJobsPage(): JSX.Element {
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const { filters, setFilter, resetFilters } = useBookmarkableFilters(DEFAULT_JOBS_FILTERS);

  const [jobs, setJobs] = useState<MediaJobDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const fetchJobs = useCallback(async (statusFilter: string) => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await createAdminApiClient().adminListMediaJobs({
        ...(statusFilter !== "all" ? { status: statusFilter } : {}),
        page: 1,
        limit: 50,
      });
      setJobs(res.data);
    } catch (err) {
      setLoadError(err instanceof ApiClientError ? err.message : "Failed to load media jobs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    void fetchJobs(filters.status);
  }, [accessToken, filters.status, fetchJobs]);

  async function handleRetry(jobId: string) {
    setActionError(null);
    setStatusMessage(null);
    setRetryingId(jobId);
    try {
      const res = await createAdminApiClient().adminRetryMediaJob(jobId);
      setJobs((prev) => prev.map((j) => (j.id === jobId ? res.data : j)));
      setStatusMessage(`Job ${jobId} queued for retry (attempt #${res.data.attempts}).`);
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : "Unable to retry job.");
    } finally {
      setRetryingId(null);
    }
  }

  return (
    <AdminShell
      title="Media Processing Queue"
      requiredRoles={["content_editor", "reviewer_publisher", "super_admin"]}
    >
      <div style={{ display: "grid", gap: "var(--space-4)" }}>
        <Toast
          tone="info"
          message="Safe retry re-queues failed or stalled transcode jobs without altering published assets."
        />

        <Card title="Filter Processing Jobs">
          <div className="admin-filter-row">
            <label htmlFor="job-status-filter" style={{ display: "grid", gap: "var(--space-2)" }}>
              <span>Job status</span>
              <select
                id="job-status-filter"
                value={filters.status}
                onChange={(e) => setFilter("status", e.target.value)}
                style={{ padding: "var(--space-2)", borderRadius: "6px" }}
              >
                <option value="all">All statuses</option>
                <option value="queued">Queued</option>
                <option value="processing">Processing</option>
                <option value="completed">Completed</option>
                <option value="failed">Failed</option>
              </select>
            </label>
            <Button variant="secondary" onClick={() => void fetchJobs(filters.status)}>
              Refresh Jobs
            </Button>
            {filters.status !== "all" ? (
              <Button variant="ghost" onClick={resetFilters}>
                Clear job filter
              </Button>
            ) : null}
          </div>
        </Card>

        {actionError ? <Toast tone="danger" message={actionError} /> : null}
        {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}

        <Card title={`Transcode Jobs (${jobs.length})`}>
          {loading ? (
            <div style={{ display: "grid", gap: "8px" }} aria-busy="true">
              <Skeleton height={36} />
              <Skeleton height={36} />
            </div>
          ) : loadError ? (
            <div style={{ display: "grid", gap: "10px" }}>
              <Toast tone="danger" message={loadError} />
              <div>
                <Button variant="secondary" onClick={() => void fetchJobs(filters.status)}>
                  Retry Loading Jobs
                </Button>
              </div>
            </div>
          ) : jobs.length === 0 ? (
            <p>No transcode jobs match the selected filter.</p>
          ) : (
            <div style={{ display: "grid", gap: "12px" }}>
              {jobs.map((job) => (
                <div
                  key={job.id}
                  style={{
                    border: "1px solid var(--border)",
                    borderRadius: "8px",
                    padding: "12px",
                    display: "grid",
                    gap: "6px",
                  }}
                >
                  <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
                    <strong>{job.titleName ?? job.titleId}</strong>
                    <span>
                      {job.kind} · <strong>{job.status}</strong> · attempts: {job.attempts}
                    </span>
                  </div>
                  <div style={{ fontSize: "0.875rem", color: "var(--text-muted)" }}>
                    Key: {job.storageKey} · Job: {job.id}
                  </div>
                  {job.errorSummary ? (
                    <Toast tone="warning" message={job.errorSummary} />
                  ) : null}
                  {job.status === "failed" || job.status === "queued" ? (
                    <div>
                      <Button
                        variant="secondary"
                        aria-label={`Retry job ${job.id}`}
                        loading={retryingId === job.id}
                        onClick={() => void handleRetry(job.id)}
                      >
                        Retry Job
                      </Button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </AdminShell>
  );
}
