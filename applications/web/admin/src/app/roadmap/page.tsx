"use client";

import Link from "next/link";
import { useEffect, useState, type JSX } from "react";
import { Card, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { ADMIN_NAVIGATION_TREE } from "@/lib/admin-navigation";

export default function AdminRoadmapPage(): JSX.Element {
  const [moduleId, setModuleId] = useState<string>("live");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mod = new URLSearchParams(window.location.search).get("module");
    if (mod) setModuleId(mod);
  }, []);

  const currentModule =
    ADMIN_NAVIGATION_TREE.find((m) => m.id === moduleId) ??
    ADMIN_NAVIGATION_TREE.find((m) => m.status === "planned") ??
    ADMIN_NAVIGATION_TREE[0]!;

  return (
    <AdminShell title={`${currentModule.label} Roadmap`}>
      <div style={{ display: "grid", gap: "16px" }}>
        <Toast
          tone="info"
          message={`Module status: ${currentModule.status.toUpperCase()} (${currentModule.capabilityRef}). Per EXECUTION_PLAN.md §6, operational controls activate when backend OpenAPI contracts and RBAC policies are added.`}
        />

        <Card title={currentModule.label}>
          <p style={{ margin: "0 0 14px", color: "var(--text-muted)" }}>{currentModule.summary}</p>
          <div style={{ display: "grid", gap: "14px" }}>
            {currentModule.level2.map((l2) => (
              <div key={l2.id} className="admin-roadmap-group">
                <div className="admin-roadmap-group-head">
                  <strong>{l2.label}</strong>
                  <span className={`admin-status-pill admin-status-pill--${l2.status}`}>
                    {l2.status}
                  </span>
                </div>
                <ul className="admin-roadmap-l3-list">
                  {l2.level3.map((l3) => (
                    <li key={l3.id}>
                      <strong>{l3.label}</strong>
                      <span> — {l3.description}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Explore Live Admin Modules">
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
            <Link href="/dashboard" className="admin-header-chip-btn">
              Dashboard &amp; Analytics
            </Link>
            <Link href="/content" className="admin-header-chip-btn">
              Content Studio
            </Link>
            <Link href="/experience" className="admin-header-chip-btn">
              App Experience Builder
            </Link>
            <Link href="/jobs" className="admin-header-chip-btn">
              Media Queue
            </Link>
            <Link href="/finance" className="admin-header-chip-btn">
              Finance &amp; Support
            </Link>
            <Link href="/settings/admins" className="admin-header-chip-btn">
              Administration
            </Link>
          </div>
        </Card>
      </div>
    </AdminShell>
  );
}
