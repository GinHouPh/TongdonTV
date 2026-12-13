"use client";

import Link from "next/link";
import { useEffect, useState, type JSX } from "react";
import type {
  AnalyticsRange,
  BusinessAnalyticsDto,
  StreamingAnalyticsDto,
} from "@tongdontv/react-shared-models";
import { Button, Card, Skeleton } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { ReadinessPanel } from "@/components/readiness-panel";
import { SystemHealthPanel } from "@/components/system-health-panel";
import { createAdminApiClient } from "@/lib/api";
import { useBookmarkableFilters } from "@/lib/url-filters";
import { useAdminSessionStore } from "@/stores/admin-session-store";

const DEFAULT_DASHBOARD_FILTERS = {
  range: "30d",
};

function asAnalyticsRange(value: string): AnalyticsRange {
  return value === "7d" || value === "90d" ? value : "30d";
}

interface SummaryMetrics {
  loading: boolean;
  totalTitles: number | null;
  publishedTitles: number | null;
  activeSubscriptions: number | null;
  mediaJobs: number | null;
  auditEvents: number | null;
}

export default function AdminDashboardPage(): JSX.Element {
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const mfaVerified = useAdminSessionStore((s) => s.mfaVerified);
  const user = useAdminSessionStore((s) => s.user);
  const roles = useAdminSessionStore((s) => s.roles);

  const isSuperAdmin = roles.includes("super_admin");
  const isContentRole =
    isSuperAdmin || roles.includes("content_editor") || roles.includes("reviewer_publisher");
  const isFinanceOrSupport =
    isSuperAdmin || roles.includes("finance_operator") || roles.includes("support_operator");

  const { filters, setFilter } = useBookmarkableFilters(DEFAULT_DASHBOARD_FILTERS);
  const analyticsRange = asAnalyticsRange(filters.range);

  const [metrics, setMetrics] = useState<SummaryMetrics>({
    loading: false,
    totalTitles: null,
    publishedTitles: null,
    activeSubscriptions: null,
    mediaJobs: null,
    auditEvents: null,
  });
  const [businessAnalytics, setBusinessAnalytics] = useState<BusinessAnalyticsDto | null>(null);
  const [streamingAnalytics, setStreamingAnalytics] = useState<StreamingAnalyticsDto | null>(null);
  const [csvExportText, setCsvExportText] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken || !mfaVerified) return;
    let active = true;
    setMetrics((prev) => ({ ...prev, loading: true }));
    const client = createAdminApiClient();

    void Promise.allSettled([
      isContentRole ? client.adminGetTitleSummary() : Promise.resolve(null),
      isFinanceOrSupport ? client.adminGetCommerceSummary() : Promise.resolve(null),
      isContentRole ? client.adminListMediaJobs({ page: 1, limit: 1 }) : Promise.resolve(null),
      isSuperAdmin ? client.adminListAuditLogs({ page: 1, limit: 1 }) : Promise.resolve(null),
      isFinanceOrSupport
        ? client.adminGetBusinessAnalytics(analyticsRange)
        : Promise.resolve(null),
      isContentRole
        ? client.adminGetStreamingAnalytics(analyticsRange)
        : Promise.resolve(null),
    ]).then(([titleRes, commerceRes, jobsRes, auditRes, bizRes, streamRes]) => {
      if (!active) return;
      setMetrics({
        loading: false,
        totalTitles:
          titleRes.status === "fulfilled" && titleRes.value && typeof titleRes.value.total === "number"
            ? titleRes.value.total
            : null,
        publishedTitles:
          titleRes.status === "fulfilled" && titleRes.value && titleRes.value.byStatus
            ? (titleRes.value.byStatus.published ?? 0)
            : null,
        activeSubscriptions:
          commerceRes.status === "fulfilled" &&
          commerceRes.value &&
          typeof commerceRes.value.activeSubscriptions === "number"
            ? commerceRes.value.activeSubscriptions
            : null,
        mediaJobs:
          jobsRes.status === "fulfilled" && jobsRes.value?.pagination
            ? jobsRes.value.pagination.total
            : null,
        auditEvents:
          auditRes.status === "fulfilled" && auditRes.value?.pagination
            ? auditRes.value.pagination.total
            : null,
      });
      if (
        bizRes.status === "fulfilled" &&
        bizRes.value &&
        typeof bizRes.value.revenueMinor === "number"
      ) {
        setBusinessAnalytics(bizRes.value);
      }
      if (
        streamRes.status === "fulfilled" &&
        streamRes.value &&
        typeof streamRes.value.activeSessions === "number"
      ) {
        setStreamingAnalytics(streamRes.value);
      }
    });

    return () => {
      active = false;
    };
  }, [accessToken, mfaVerified, isContentRole, isFinanceOrSupport, isSuperAdmin, analyticsRange]);

  function handleExportBusinessCsv() {
    if (!businessAnalytics) return;
    const rows = [
      "metric,value",
      `range,${businessAnalytics.range}`,
      `revenueMinor,${businessAnalytics.revenueMinor}`,
      `refundedMinor,${businessAnalytics.refundedMinor}`,
      `refundCount,${businessAnalytics.refundCount}`,
      `transactionCount,${businessAnalytics.transactionCount}`,
      `activeSubscriptions,${businessAnalytics.activeSubscriptions}`,
      `trialingSubscriptions,${businessAnalytics.trialingSubscriptions}`,
      `canceledSubscriptions,${businessAnalytics.canceledSubscriptions}`,
    ];
    setCsvExportText(rows.join("\n"));
  }

  return (
    <AdminShell title="Admin Dashboard">
      <div style={{ display: "grid", gap: "16px" }}>
        <div className="admin-grid-2">
          <Card title="Operator Session">
            <p>Operator: {user?.email ?? "—"}</p>
            <p>Assigned roles: {roles.join(", ") || "none"}</p>
          </Card>

          <Card title="Operational Modules">
            <ul style={{ margin: 0, paddingLeft: "1.25rem", display: "grid", gap: "6px" }}>
              {isContentRole ? (
                <li>
                  <Link href="/content">Content Studio &amp; WF-001 Workflow</Link>
                </li>
              ) : null}
              {isContentRole ? (
                <li>
                  <Link href="/jobs">Media Processing Queue &amp; Retries</Link>
                </li>
              ) : null}
              {isSuperAdmin || roles.includes("content_editor") ? (
                <li>
                  <Link href="/experience">Experience Rails &amp; 10-Foot TV Preview</Link>
                </li>
              ) : null}
              {isFinanceOrSupport ? (
                <li>
                  <Link href="/finance">Customer Support &amp; Audited Refunds</Link>
                </li>
              ) : null}
              {isSuperAdmin ? (
                <li>
                  <Link href="/settings/admins">Admin Users &amp; MFA Provisioning</Link>
                </li>
              ) : null}
              {isSuperAdmin ? (
                <li>
                  <Link href="/settings/security">Security &amp; Access Policies</Link>
                </li>
              ) : null}
              {isSuperAdmin ? (
                <li>
                  <Link href="/settings/providers">Providers, Masked Secrets &amp; Governance</Link>
                </li>
              ) : null}
            </ul>
          </Card>
        </div>

        <Card title="Operational Summary">
          {metrics.loading ? (
            <Skeleton height={44} />
          ) : (
            <dl style={{ margin: 0 }}>
              {isContentRole ? (
                <div>
                  <dt>Total Titles</dt>
                  <dd>{metrics.totalTitles ?? "—"}</dd>
                </div>
              ) : null}
              {isContentRole ? (
                <div>
                  <dt>Published Titles</dt>
                  <dd>{metrics.publishedTitles ?? "—"}</dd>
                </div>
              ) : null}
              {isContentRole ? (
                <div>
                  <dt>Media Jobs</dt>
                  <dd>{metrics.mediaJobs ?? "—"}</dd>
                </div>
              ) : null}
              {isFinanceOrSupport ? (
                <div>
                  <dt>Active Subscriptions</dt>
                  <dd>{metrics.activeSubscriptions ?? "—"}</dd>
                </div>
              ) : null}
              {isSuperAdmin ? (
                <div>
                  <dt>Audit Events</dt>
                  <dd>{metrics.auditEvents ?? "—"}</dd>
                </div>
              ) : null}
            </dl>
          )}
        </Card>

        <Card title="Analytics Window">
          <div className="admin-filter-row">
            <label htmlFor="analytics-range-select" style={{ display: "grid", gap: "6px" }}>
              <span>Analytics range</span>
              <select
                id="analytics-range-select"
                value={analyticsRange}
                onChange={(e) => setFilter("range", asAnalyticsRange(e.target.value))}
                style={{ padding: "8px", borderRadius: "6px" }}
              >
                <option value="7d">Last 7 days</option>
                <option value="30d">Last 30 days</option>
                <option value="90d">Last 90 days</option>
              </select>
            </label>
          </div>
        </Card>

        <div className="admin-grid-2">
          {isFinanceOrSupport ? (
            <Card title="Business Analytics">
              {!businessAnalytics ? (
                <p style={{ margin: 0, color: "var(--text-muted)" }}>
                  Business analytics snapshot unavailable.
                </p>
              ) : (
                <div style={{ display: "grid", gap: "10px" }}>
                  <dl style={{ margin: 0 }}>
                    <div>
                      <dt>Gross Revenue</dt>
                      <dd>{businessAnalytics.revenueMinor} minor</dd>
                    </div>
                    <div>
                      <dt>Refunds</dt>
                      <dd>
                        {businessAnalytics.refundedMinor} minor ({businessAnalytics.refundCount} refund(s))
                      </dd>
                    </div>
                    <div>
                      <dt>Subscriptions (Active / Trial / Canceled)</dt>
                      <dd>
                        {businessAnalytics.activeSubscriptions} /{" "}
                        {businessAnalytics.trialingSubscriptions} /{" "}
                        {businessAnalytics.canceledSubscriptions}
                      </dd>
                    </div>
                    <div>
                      <dt>Transactions ({businessAnalytics.range})</dt>
                      <dd>{businessAnalytics.transactionCount}</dd>
                    </div>
                  </dl>
                  <div>
                    <strong>Subscriptions by Plan</strong>
                    {businessAnalytics.subscriptionsByPlan.length === 0 ? (
                      <p style={{ margin: "4px 0 0" }}>No plans recorded.</p>
                    ) : (
                      <ul style={{ margin: "4px 0 0", paddingLeft: "1.25rem" }}>
                        {businessAnalytics.subscriptionsByPlan.map((p) => (
                          <li key={p.planCode}>
                            {p.planName} ({p.planCode}): {p.count}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div>
                    <Button variant="secondary" onClick={handleExportBusinessCsv}>
                      Export Business Analytics CSV
                    </Button>
                  </div>
                  {csvExportText ? (
                    <pre
                      style={{
                        margin: 0,
                        padding: "8px",
                        borderRadius: "6px",
                        background: "var(--surface)",
                        overflowX: "auto",
                      }}
                    >
                      {csvExportText}
                    </pre>
                  ) : null}
                </div>
              )}
            </Card>
          ) : null}

          {isContentRole ? (
            <Card title="Streaming Analytics">
              {!streamingAnalytics ? (
                <p style={{ margin: 0, color: "var(--text-muted)" }}>
                  Streaming analytics snapshot unavailable.
                </p>
              ) : (
                <div style={{ display: "grid", gap: "10px" }}>
                  <dl style={{ margin: 0 }}>
                    <div>
                      <dt>Active Streams</dt>
                      <dd>{streamingAnalytics.activeSessions}</dd>
                    </div>
                    <div>
                      <dt>Total Sessions ({streamingAnalytics.range})</dt>
                      <dd>{streamingAnalytics.totalSessions}</dd>
                    </div>
                    <div>
                      <dt>Completed Watches</dt>
                      <dd>{streamingAnalytics.completedWatches}</dd>
                    </div>
                    <div>
                      <dt>Average Watch Position</dt>
                      <dd>{streamingAnalytics.averagePositionSeconds}s</dd>
                    </div>
                  </dl>
                  <div>
                    <strong>Sessions by Platform:</strong>{" "}
                    {Object.keys(streamingAnalytics.sessionsByPlatform).length === 0
                      ? "none"
                      : Object.entries(streamingAnalytics.sessionsByPlatform)
                          .map(([plat, count]) => `${plat}: ${count}`)
                          .join(", ")}
                  </div>
                  <div>
                    <strong>Top Streamed Titles</strong>
                    {streamingAnalytics.topTitles.length === 0 ? (
                      <p style={{ margin: "4px 0 0" }}>No playback sessions recorded.</p>
                    ) : (
                      <ul style={{ margin: "4px 0 0", paddingLeft: "1.25rem" }}>
                        {streamingAnalytics.topTitles.map((t) => (
                          <li key={t.titleId}>
                            {t.title}: {t.sessions} session(s)
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </Card>
          ) : null}
        </div>

        <div className="admin-grid-2">
          <ReadinessPanel />
          <SystemHealthPanel />
        </div>
      </div>
    </AdminShell>
  );
}
