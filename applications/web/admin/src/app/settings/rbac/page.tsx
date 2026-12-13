"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import { Button, Card, DataTable, Input, Toast } from "@tongdontv/react-design-system";
import type { RoleDto, RolePermissionDto } from "@tongdontv/react-shared-models";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import { useAdminSessionStore } from "@/stores/admin-session-store";

function parsePermissionsText(raw: string): RolePermissionDto[] {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0) {
    return [{ resource: "audit_events", action: "read", scope: "all" }];
  }
  return lines.map((line) => {
    const [resource = "audit_events", action = "read", scopeRaw = "all"] = line
      .split(":")
      .map((part) => part.trim());
    const scope: "own" | "all" = scopeRaw === "own" ? "own" : "all";
    return { resource, action, scope };
  });
}

function formatPermissionsText(perms: RolePermissionDto[]): string {
  return perms.map((p) => `${p.resource}:${p.action}:${p.scope}`).join("\n");
}

export default function RbacSettingsPage(): JSX.Element {
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const roles = useAdminSessionStore((s) => s.roles);
  const queryClient = useQueryClient();

  const [mode, setMode] = useState<"create" | "update">("create");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [permissionsText, setPermissionsText] = useState("audit_events:read:all");
  const [formError, setFormError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const rolesQuery = useQuery({
    queryKey: ["admin-roles", accessToken],
    enabled: Boolean(accessToken) && roles.includes("super_admin"),
    queryFn: () => createAdminApiClient().adminListRoles(),
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        slug: slug.trim(),
        ...(description.trim() ? { description: description.trim() } : {}),
        permissions: parsePermissionsText(permissionsText),
      };
      return mode === "update"
        ? createAdminApiClient().adminUpdateRole(payload)
        : createAdminApiClient().adminCreateRole(payload);
    },
    onSuccess: async (res) => {
      setStatusMessage(
        mode === "update"
          ? `Role ${res.data.slug} updated (${res.data.permissions.length} permission(s)).`
          : `Role ${res.data.slug} created.`,
      );
      setSlug("");
      setDescription("");
      setPermissionsText("audit_events:read:all");
      setMode("create");
      setFormError(null);
      await queryClient.invalidateQueries({ queryKey: ["admin-roles"] });
    },
    onError: (err) => {
      setFormError(err instanceof ApiClientError ? err.message : "Could not save role.");
    },
  });

  function handleSelectForEdit(role: RoleDto) {
    setMode("update");
    setSlug(role.slug);
    setDescription(role.description ?? "");
    setPermissionsText(formatPermissionsText(role.permissions));
    setFormError(null);
    setStatusMessage(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setStatusMessage(null);
    if (!slug.trim()) {
      setFormError("Role slug is required.");
      return;
    }
    saveMutation.mutate();
  }

  const roleRows: RoleDto[] = rolesQuery.data?.data ?? [];

  return (
    <AdminShell title="RBAC Roles & Permissions" requiredRoles={["super_admin"]}>
      <div style={{ display: "grid", gap: "16px" }}>
        <Card title="Configured Roles">
          {rolesQuery.isError ? (
            <Toast tone="danger" message="Unable to load RBAC roles." />
          ) : (
            <div style={{ display: "grid", gap: "12px" }}>
              <DataTable
                caption="RBAC roles"
                loading={rolesQuery.isLoading}
                columns={[
                  { key: "slug", header: "Role" },
                  { key: "description", header: "Description", render: (r) => r.description ?? "—" },
                  {
                    key: "permissions",
                    header: "Permissions",
                    render: (r) =>
                      r.permissions.length === 0
                        ? "0 rule(s)"
                        : r.permissions.map((p) => `${p.resource}:${p.action}`).join(", "),
                  },
                ]}
                rows={roleRows}
                getRowKey={(r) => r.id}
              />
              {roleRows.length > 0 ? (
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  {roleRows.map((r) => (
                    <Button
                      key={r.id}
                      variant="ghost"
                      aria-label={`Edit role ${r.slug}`}
                      onClick={() => handleSelectForEdit(r)}
                    >
                      Edit {r.slug}
                    </Button>
                  ))}
                </div>
              ) : null}
            </div>
          )}
        </Card>

        <Card title={mode === "update" ? `Edit Role (${slug})` : "Create or Update Role"}>
          <form onSubmit={handleSubmit} noValidate style={{ display: "grid", gap: "12px" }}>
            <Input
              label="Role slug"
              name="slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
            />
            <Input
              label="Description"
              name="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <label htmlFor="role-permissions-textarea" style={{ display: "grid", gap: "6px" }}>
              <span>Permissions (resource:action:scope per line)</span>
              <textarea
                id="role-permissions-textarea"
                rows={4}
                value={permissionsText}
                onChange={(e) => setPermissionsText(e.target.value)}
                style={{
                  padding: "8px",
                  borderRadius: "6px",
                  border: "1px solid var(--border)",
                  background: "var(--surface)",
                  color: "var(--text)",
                  fontFamily: "monospace",
                }}
              />
            </label>
            {formError ? <Toast tone="danger" message={formError} /> : null}
            {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <Button type="submit" loading={saveMutation.isPending}>
                {mode === "update" ? "Update role" : "Save role"}
              </Button>
              {mode === "update" ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setMode("create");
                    setSlug("");
                    setDescription("");
                    setPermissionsText("audit_events:read:all");
                  }}
                >
                  Cancel edit
                </Button>
              ) : null}
            </div>
          </form>
        </Card>
      </div>
    </AdminShell>
  );
}
