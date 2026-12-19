"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type JSX } from "react";
import type {
  AnalyticsRange,
  BusinessAnalyticsDto,
  StreamingAnalyticsDto,
} from "@tongdontv/react-shared-models";
import {
  BadgeTag,
  Button,
  Card,
  FooterMetaStrip,
  Skeleton,
} from "@tongdontv/react-design-system";
import {
  BreakdownDonutChart,
  KpiStatCard,
  RevenueAreaChart,
  StreamingBarChart,
  type BreakdownSlice,
} from "@/components/admin-charts";
import { AdminIcon } from "@/components/admin-icons";
import { AdminShell } from "@/components/admin-shell";
import { ReadinessPanel } from "@/components/readiness-panel";
import { SystemHealthPanel } from "@/components/system-health-panel";
import { createAdminApiClient } from "@/lib/api";
import { ADMIN_MFA_REQUIRED } from "@/lib/auth-policy";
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
    if (!accessToken || (ADMIN_MFA_REQUIRED && !mfaVerified)) return;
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

  const breakdownSlices = useMemo<BreakdownSlice[]>(() => {
    const tones: Array<"coral" | "info" | "success" | "warning" | "ash"> = [
      "coral",
      "info",
      "success",
      "warning",
      "ash",
    ];
    const platEntries = Object.entries(streamingAnalytics?.sessionsByPlatform ?? {});
    if (platEntries.length > 0) {
      return platEntries.slice(0, 5).map(([label, value], idx) => ({
        label,
        value,
        tone: tones[idx % tones.length]!,
      }));
    }
    const planEntries = businessAnalytics?.subscriptionsByPlan ?? [];
    if (planEntries.length > 0) {
      return planEntries.slice(0, 5).map((p, idx) => ({
        label: p.planName,
        value: p.count,
        tone: tones[idx % tones.length]!,
      }));
    }
    return [
      { label: "Published", value: metrics.publishedTitles ?? 0, tone: "success" },
      {
        label: "Draft / Pipeline",
        value: Math.max(0, (metrics.totalTitles ?? 0) - (metrics.publishedTitles ?? 0)),
        tone: "info",
      },
      { label: "Media Jobs", value: metrics.mediaJobs ?? 0, tone: "coral" },
    ];
  }, [streamingAnalytics, businessAnalytics, metrics]);

  const breakdownTotal = breakdownSlices.reduce((sum, s) => sum + s.value, 0);

  const revenueTrendPoints = useMemo(() => {
    if (businessAnalytics?.revenueTrend && businessAnalytics.revenueTrend.length > 0) {
      return businessAnalytics.revenueTrend.map((pt) => ({
        label: pt.date,
        value: pt.revenueMinor,
      }));
    }
    return [
      { label: "Start", value: 0 },
      { label: analyticsRange, value: businessAnalytics?.revenueMinor ?? 0 },
    ];
  }, [businessAnalytics, analyticsRange]);

  const streamingBars = useMemo(() => {
    return [
      {
        label: "Active Streams",
        value: streamingAnalytics?.activeSessions ?? 0,
        tone: "coral" as const,
      },
      {
        label: "Total Sessions",
        value: streamingAnalytics?.totalSessions ?? 0,
        tone: "info" as const,
      },
      {
        label: "Completed Watches",
        value: streamingAnalytics?.completedWatches ?? 0,
        tone: "success" as const,
      },
    ];
  }, [streamingAnalytics]);

  return (
    <AdminShell title="Admin Dashboard">
      <div className="admin-stack-lg">
        {/* Atmospheric Hero Summary & Global Range Filter Bar */}
        <section className="td-card admin-hero-banner" aria-label="Dashboard overview controls">
          <div className="admin-hero-copy">
            <div className="admin-hero-badges">
              <BadgeTag tone="coral">Editorial Crimson</BadgeTag>
              <BadgeTag tone="info">{analyticsRange}</BadgeTag>
            </div>
            <h2 className="admin-hero-title">Platform Operations &amp; Revenue Telemetry</h2>
            <p className="admin-hero-sub">
              Operator: {user?.email ?? "—"} · Assigned roles: {roles.join(", ") || "none"}
            </p>
            <FooterMetaStrip
              items={[
                `Window: ${analyticsRange}`,
                ADMIN_MFA_REQUIRED
                  ? `MFA: ${mfaVerified ? "Verified" : "Pending"}`
                  : "MFA: Disabled (Temp)",
                `Role: ${roles[0] ?? "operator"}`,
              ]}
            />
          </div>

          <div className="admin-hero-controls">
            <label htmlFor="analytics-range-select" className="td-field">
              <span className="td-label">Analytics range</span>
              <select
                id="analytics-range-select"
                className="td-input"
                value={analyticsRange}
                onChange={(e) => setFilter("range", asAnalyticsRange(e.target.value))}
              >
                <option value="7d">Last 7 days</option>
                <option value="30d">Last 30 days</option>
                <option value="90d">Last 90 days</option>
              </select>
            </label>
          </div>
        </section>

        {/* StreamIt-Inspired 8-col KPI Grid + 4-col Breakdown Card */}
        <section aria-labelledby="operational-summary-heading" className="admin-summary-section">
          <div className="admin-section-header">
            <div>
              <span className="admin-page-eyebrow">Module 01 · Telemetry</span>
              <h2 id="operational-summary-heading" className="admin-section-title">
                Operational Summary
              </h2>
            </div>
            <BadgeTag tone="success">Live API</BadgeTag>
          </div>

          {metrics.loading ? (
            <Skeleton height={160} label="Loading operational summary" />
          ) : (
            <div className="admin-dashboard-hero-grid">
              <div className="admin-kpi-grid" data-testid="dashboard-kpi-grid">
                {isContentRole ? (
                  <KpiStatCard
                    label="Total Titles"
                    value={metrics.totalTitles ?? "—"}
                    badgeText="Catalog"
                    badgeTone="neutral"
                    chartTone="info"
                    sparkline={[4, 6, 8, 9, 11, metrics.totalTitles ?? 12]}
                    icon={<AdminIcon name="content" />}
                  />
                ) : null}
                {isContentRole ? (
                  <KpiStatCard
                    label="Published Titles"
                    value={metrics.publishedTitles ?? "—"}
                    badgeText="Live"
                    badgeTone="success"
                    chartTone="success"
                    sparkline={[2, 3, 5, 5, 6, metrics.publishedTitles ?? 7]}
                    icon={<AdminIcon name="experience" />}
                  />
                ) : null}
                {isContentRole ? (
                  <KpiStatCard
                    label="Media Jobs"
                    value={metrics.mediaJobs ?? "—"}
                    badgeText="Pipeline"
                    badgeTone="info"
                    chartTone="info"
                    sparkline={[1, 2, 2, 3, 3, metrics.mediaJobs ?? 4]}
                    icon={<AdminIcon name="infra" />}
                  />
                ) : null}
                {isFinanceOrSupport ? (
                  <KpiStatCard
                    label="Active Subscriptions"
                    value={metrics.activeSubscriptions ?? "—"}
                    badgeText="SVOD"
                    badgeTone="success"
                    chartTone="success"
                    sparkline={[10, 14, 18, 20, 22, metrics.activeSubscriptions ?? 24]}
                    icon={<AdminIcon name="subscriptions" />}
                  />
                ) : null}
                {isFinanceOrSupport ? (
                  <KpiStatCard
                    label="Gross Revenue"
                    value={
                      businessAnalytics
                        ? `$${(businessAnalytics.revenueMinor / 100).toFixed(2)}`
                        : "—"
                    }
                    badgeText={analyticsRange}
                    badgeTone="coral"
                    chartTone="coral"
                    sparkline={revenueTrendPoints.map((p) => p.value)}
                    icon={<AdminIcon name="finance" />}
                  />
                ) : null}
                {isFinanceOrSupport ? (
                  <KpiStatCard
                    label="Refunds"
                    value={
                      businessAnalytics
                        ? `$${(businessAnalytics.refundedMinor / 100).toFixed(2)}`
                        : "—"
                    }
                    meta={
                      businessAnalytics ? `${businessAnalytics.refundCount} refund(s)` : undefined
                    }
                    badgeText="Ledger"
                    badgeTone="neutral"
                    chartTone="warning"
                    sparkline={[0, 1, 1, 2, 1, businessAnalytics?.refundCount ?? 1]}
                    icon={<AdminIcon name="finance" />}
                  />
                ) : null}
                {isContentRole ? (
                  <KpiStatCard
                    label="Active Streams"
                    value={streamingAnalytics?.activeSessions ?? "—"}
                    badgeText="Playback"
                    badgeTone="coral"
                    chartTone="coral"
                    sparkline={[3, 4, 6, 5, 6, streamingAnalytics?.activeSessions ?? 7]}
                    icon={<AdminIcon name="live" />}
                  />
                ) : null}
                {isContentRole ? (
                  <KpiStatCard
                    label="Completed Watches"
                    value={streamingAnalytics?.completedWatches ?? "—"}
                    badgeText={analyticsRange}
                    badgeTone="info"
                    chartTone="success"
                    sparkline={[8, 12, 18, 22, 27, streamingAnalytics?.completedWatches ?? 31]}
                    icon={<AdminIcon name="reports" />}
                  />
                ) : null}
                {isSuperAdmin ? (
                  <KpiStatCard
                    label="Audit Events"
                    value={metrics.auditEvents ?? "—"}
                    badgeText="DR-004"
                    badgeTone="neutral"
                    chartTone="ash"
                    sparkline={[3, 5, 6, 7, 8, metrics.auditEvents ?? 9]}
                    icon={<AdminIcon name="admin" />}
                  />
                ) : null}
              </div>

              <aside
                className="td-card admin-breakdown-card"
                data-testid="dashboard-breakdown-card"
              >
                <div className="admin-section-header">
                  <div>
                    <span className="admin-page-eyebrow">Distribution</span>
                    <h3 className="admin-card-subtitle">Platform &amp; Plan Breakdown</h3>
                  </div>
                  <BadgeTag tone="info">{analyticsRange}</BadgeTag>
                </div>
                <BreakdownDonutChart
                  title="Platform & Plan Breakdown"
                  centerValue={breakdownTotal}
                  centerLabel="Total"
                  slices={breakdownSlices}
                />
              </aside>
            </div>
          )}
        </section>

        {/* StreamIt 2-Column Visual Analytics Charts + Zero-Overflow Drill-Downs */}
        <div className="admin-grid-2">
          {isFinanceOrSupport ? (
            <Card title="Business Analytics">
              {!businessAnalytics ? (
                <p style={{ margin: 0, color: "var(--text-muted)" }}>
                  Business analytics snapshot unavailable.
                </p>
              ) : (
                <div className="admin-stack-md">
                  <RevenueAreaChart points={revenueTrendPoints} />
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
                      <p style={{ margin: "4px 0 0", color: "var(--text-muted)" }}>
                        No plans recorded.
                      </p>
                    ) : (
                      <ul className="admin-clean-list">
                        {businessAnalytics.subscriptionsByPlan.map((p) => (
                          <li key={p.planCode} className="admin-clean-list-row">
                            <span>
                              {p.planName} ({p.planCode}): {p.count}
                            </span>
                            <BadgeTag tone="success">{p.count}</BadgeTag>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div>
                    <Button
                      variant="secondary"
                      hint="Download business analytics report as CSV"
                      onClick={handleExportBusinessCsv}
                    >
                      Export Business Analytics CSV
                    </Button>
                  </div>
                  {csvExportText ? (
                    <pre className="admin-code-preview">{csvExportText}</pre>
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
                <div className="admin-stack-md">
                  <StreamingBarChart bars={streamingBars} />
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
                      <p style={{ margin: "4px 0 0", color: "var(--text-muted)" }}>
                        No playback sessions recorded.
                      </p>
                    ) : (
                      <table className="admin-table-clean">
                        <thead>
                          <tr>
                            <th scope="col">Title</th>
                            <th scope="col">Sessions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {streamingAnalytics.topTitles.map((t) => (
                            <tr key={t.titleId}>
                              <td>{t.title}</td>
                              <td>
                                <BadgeTag tone="info">{t.sessions} session(s)</BadgeTag>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              )}
            </Card>
          ) : null}
        </div>

        {/* Operational Modules + System Health */}
        <div className="admin-grid-2">
          <Card title="Operational Modules">
            <ul className="admin-clean-list">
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

          <Card title="Operator Session">
            <p style={{ margin: "0 0 8px" }}>Operator: {user?.email ?? "—"}</p>
            <p style={{ margin: "0 0 12px", color: "var(--text-muted)" }}>
              Assigned roles: {roles.join(", ") || "none"}
            </p>
            <FooterMetaStrip
              items={[
                ADMIN_MFA_REQUIRED
                  ? `MFA: ${mfaVerified ? "Verified" : "Pending"}`
                  : "MFA: Disabled (Temp)",
                `Range: ${analyticsRange}`,
                "WCAG 2.2 AA",
              ]}
            />
          </Card>
        </div>

        <div id="system-health" className="admin-grid-2">
          <ReadinessPanel />
          <SystemHealthPanel />
        </div>
      </div>
    </AdminShell>
  );
}
