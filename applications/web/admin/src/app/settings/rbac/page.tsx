"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import { Button, Card, DataTable, Input, Toast } from "@tongdontv/react-design-system";
import type { RoleDto } from "@tongdontv/react-shared-models";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import { useAdminSessionStore } from "@/stores/admin-session-store";

export default function RbacSettingsPage(): JSX.Element {
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const roles = useAdminSessionStore((s) => s.roles);
  const queryClient = useQueryClient();

  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const rolesQuery = useQuery({
    queryKey: ["admin-roles", accessToken],
    enabled: Boolean(accessToken) && roles.includes("super_admin"),
    queryFn: () => createAdminApiClient().adminListRoles(),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createAdminApiClient().adminCreateRole({
        slug: slug.trim(),
        ...(description.trim() ? { description: description.trim() } : {}),
        permissions: [{ resource: "audit_events", action: "read", scope: "all" }],
      }),
    onSuccess: async () => {
      setSlug("");
      setDescription("");
      setFormError(null);
      await queryClient.invalidateQueries({ queryKey: ["admin-roles"] });
    },
    onError: (err) => {
      setFormError(err instanceof ApiClientError ? err.message : "Could not save role.");
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    if (!slug.trim()) {
      setFormError("Role slug is required.");
      return;
    }
    createMutation.mutate();
  }

  const roleRows: RoleDto[] = rolesQuery.data?.data ?? [];

  return (
    <AdminShell title="RBAC Roles & Permissions" requiredRoles={["super_admin"]}>
      <div style={{ display: "grid", gap: "16px" }}>
        <Card title="Configured Roles">
          {rolesQuery.isError ? (
            <Toast tone="danger" message="Unable to load RBAC roles." />
          ) : (
            <DataTable
              caption="RBAC roles"
              loading={rolesQuery.isLoading}
              columns={[
                { key: "slug", header: "Role" },
                { key: "description", header: "Description", render: (r) => r.description ?? "—" },
                {
                  key: "permissions",
                  header: "Permissions",
                  render: (r) => `${r.permissions.length} rule(s)`,
                },
              ]}
              rows={roleRows}
              getRowKey={(r) => r.id}
            />
          )}
        </Card>

        <Card title="Create or Update Role">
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
            {formError ? <Toast tone="danger" message={formError} /> : null}
            <Button type="submit" loading={createMutation.isPending}>
              Save role
            </Button>
          </form>
        </Card>
      </div>
    </AdminShell>
  );
}
