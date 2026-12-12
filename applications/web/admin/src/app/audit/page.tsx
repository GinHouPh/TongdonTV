"use client";

import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent, type JSX } from "react";
import { Button, Card, DataTable, Input, Toast } from "@tongdontv/react-design-system";
import type { AuditEventDto } from "@tongdontv/react-shared-models";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import { useAdminSessionStore } from "@/stores/admin-session-store";

export default function AuditLogsPage(): JSX.Element {
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const roles = useAdminSessionStore((s) => s.roles);
  const [actionInput, setActionInput] = useState("");
  const [appliedAction, setAppliedAction] = useState("");

  const auditQuery = useQuery({
    queryKey: ["admin-audit-logs", accessToken, appliedAction],
    enabled: Boolean(accessToken) && roles.includes("super_admin"),
    queryFn: () =>
      createAdminApiClient().adminListAuditLogs({
        ...(appliedAction ? { action: appliedAction } : {}),
        page: 1,
        limit: 50,
      }),
  });

  function handleFilter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAppliedAction(actionInput.trim());
  }

  const events: AuditEventDto[] = auditQuery.data?.data ?? [];

  return (
    <AdminShell title="Immutable Audit Logs" requiredRoles={["super_admin"]}>
      <div style={{ display: "grid", gap: "16px" }}>
        <Card title="Filter audit events">
          <form onSubmit={handleFilter} style={{ display: "flex", gap: "12px", alignItems: "end" }}>
            <Input
              label="Filter by action"
              name="action"
              value={actionInput}
              onChange={(e) => setActionInput(e.target.value)}
            />
            <Button type="submit">Apply filters</Button>
          </form>
        </Card>

        <Card title="Audit Trail">
          {auditQuery.isError ? (
            <Toast tone="danger" message="Unable to load audit events." />
          ) : (
            <DataTable
              caption="Audit events"
              loading={auditQuery.isLoading}
              columns={[
                { key: "createdAt", header: "Timestamp" },
                { key: "actorRole", header: "Actor Role" },
                { key: "action", header: "Action" },
                { key: "targetType", header: "Target" },
                { key: "outcome", header: "Outcome" },
                { key: "correlationId", header: "Correlation ID" },
              ]}
              rows={events}
              getRowKey={(ev) => ev.id}
              emptyMessage="No audit events match the filter."
            />
          )}
        </Card>
      </div>
    </AdminShell>
  );
}
