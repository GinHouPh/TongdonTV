"use client";

import Link from "next/link";
import type { JSX } from "react";
import { Card } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { ReadinessPanel } from "@/components/readiness-panel";
import { SystemHealthPanel } from "@/components/system-health-panel";
import { useAdminSessionStore } from "@/stores/admin-session-store";

export default function AdminDashboardPage(): JSX.Element {
  const user = useAdminSessionStore((s) => s.user);
  const roles = useAdminSessionStore((s) => s.roles);

  const isSuperAdmin = roles.includes("super_admin");
  const isContentRole =
    isSuperAdmin || roles.includes("content_editor") || roles.includes("reviewer_publisher");
  const isFinanceOrSupport =
    isSuperAdmin || roles.includes("finance_operator") || roles.includes("support_operator");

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
                  <Link href="/settings/providers">Providers, Masked Secrets &amp; Governance</Link>
                </li>
              ) : null}
            </ul>
          </Card>
        </div>
        <div className="admin-grid-2">
          <ReadinessPanel />
          <SystemHealthPanel />
        </div>
      </div>
    </AdminShell>
  );
}
