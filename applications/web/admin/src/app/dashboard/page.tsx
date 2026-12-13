"use client";

import Link from "next/link";
import { useEffect, useState, type JSX } from "react";
import { Card, Skeleton } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { ReadinessPanel } from "@/components/readiness-panel";
import { SystemHealthPanel } from "@/components/system-health-panel";
import { createAdminApiClient } from "@/lib/api";
import { useAdminSessionStore } from "@/stores/admin-session-store";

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

  const [metrics, setMetrics] = useState<SummaryMetrics>({
    loading: false,
    totalTitles: null,
    publishedTitles: null,
    activeSubscriptions: null,
    mediaJobs: null,
    auditEvents: null,
  });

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
    ]).then(([titleRes, commerceRes, jobsRes, auditRes]) => {
      if (!active) return;
      setMetrics({
        loading: false,
        totalTitles:
          titleRes.status === "fulfilled" && titleRes.value ? titleRes.value.total : null,
        publishedTitles:
          titleRes.status === "fulfilled" && titleRes.value
            ? (titleRes.value.byStatus.published ?? 0)
            : null,
        activeSubscriptions:
          commerceRes.status === "fulfilled" && commerceRes.value
            ? commerceRes.value.activeSubscriptions
            : null,
        mediaJobs:
          jobsRes.status === "fulfilled" && jobsRes.value ? jobsRes.value.pagination.total : null,
        auditEvents:
          auditRes.status === "fulfilled" && auditRes.value
            ? auditRes.value.pagination.total
            : null,
      });
    });

    return () => {
      active = false;
    };
  }, [accessToken, mfaVerified, isContentRole, isFinanceOrSupport, isSuperAdmin]);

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

        <div className="admin-grid-2">
          <ReadinessPanel />
          <SystemHealthPanel />
        </div>
      </div>
    </AdminShell>
  );
}
