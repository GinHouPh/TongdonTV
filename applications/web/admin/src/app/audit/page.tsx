"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo, useState, type FormEvent, type JSX } from "react";
import { Button, Card, DataTable, Input, Toast } from "@tongdontv/react-design-system";
import type { AuditEventDto } from "@tongdontv/react-shared-models";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import { useBookmarkableFilters } from "@/lib/url-filters";
import { useAdminSessionStore } from "@/stores/admin-session-store";

const DEFAULT_AUDIT_FILTERS = {
  action: "",
  outcome: "all",
};

export default function AuditLogsPage(): JSX.Element {
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const roles = useAdminSessionStore((s) => s.roles);
  const { filters, setFilters, resetFilters } = useBookmarkableFilters(DEFAULT_AUDIT_FILTERS);

  const [actionInput, setActionInput] = useState(filters.action);
  const [outcomeInput, setOutcomeInput] = useState(filters.outcome);

  const auditQuery = useQuery({
    queryKey: ["admin-audit-logs", accessToken, filters.action],
    enabled: Boolean(accessToken) && roles.includes("super_admin"),
    queryFn: () =>
      createAdminApiClient().adminListAuditLogs({
        ...(filters.action ? { action: filters.action } : {}),
        page: 1,
        limit: 50,
      }),
  });

  function handleFilter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFilters({
      action: actionInput.trim(),
      outcome: outcomeInput,
    });
  }

  function handleReset() {
    setActionInput("");
    setOutcomeInput("all");
    resetFilters();
  }

  const events: AuditEventDto[] = useMemo(() => {
    const raw = auditQuery.data?.data ?? [];
    if (filters.outcome === "all") return raw;
    return raw.filter((ev) => ev.outcome === filters.outcome);
  }, [auditQuery.data, filters.outcome]);

  return (
    <AdminShell title="Immutable Audit Logs" requiredRoles={["super_admin"]}>
      <div style={{ display: "grid", gap: "var(--space-4)" }}>
        <Card title="Filter audit events">
          <form onSubmit={handleFilter} className="admin-filter-row">
            <Input
              label="Filter by action"
              name="action"
              value={actionInput}
              onChange={(e) => setActionInput(e.target.value)}
            />
            <label htmlFor="audit-outcome-filter" style={{ display: "grid", gap: "var(--space-2)" }}>
              <span>Outcome filter</span>
              <select
                id="audit-outcome-filter"
                value={outcomeInput}
                onChange={(e) => setOutcomeInput(e.target.value)}
                style={{ padding: "var(--space-2)", borderRadius: "6px" }}
              >
                <option value="all">All outcomes</option>
                <option value="success">Success</option>
                <option value="denied">Denied</option>
                <option value="failure">Failure</option>
              </select>
            </label>
            <Button type="submit">Apply filters</Button>
            {(filters.action || filters.outcome !== "all") ? (
              <Button type="button" variant="ghost" onClick={handleReset}>
                Clear audit filters
              </Button>
            ) : null}
          </form>
        </Card>

        <Card title="Audit Trail">
          {auditQuery.isError ? (
            <div style={{ display: "grid", gap: "10px" }}>
              <Toast tone="danger" message="Unable to load audit events." />
              <div>
                <Button variant="secondary" onClick={() => void auditQuery.refetch()}>
                  Retry Audit Query
                </Button>
              </div>
            </div>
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
