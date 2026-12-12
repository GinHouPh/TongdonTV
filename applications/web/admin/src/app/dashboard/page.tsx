"use client";

import type { JSX } from "react";
import { Card } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { ReadinessPanel } from "@/components/readiness-panel";
import { useAdminSessionStore } from "@/stores/admin-session-store";

export default function AdminDashboardPage(): JSX.Element {
  const user = useAdminSessionStore((s) => s.user);
  const roles = useAdminSessionStore((s) => s.roles);

  return (
    <AdminShell title="Admin Dashboard">
      <div style={{ display: "grid", gap: "16px" }}>
        <Card title="Operator Session">
          <p>Operator: {user?.email ?? "—"}</p>
          <p>Assigned roles: {roles.join(", ") || "none"}</p>
        </Card>
        <ReadinessPanel />
      </div>
    </AdminShell>
  );
}
