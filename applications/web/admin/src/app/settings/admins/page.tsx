"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type { AdminOperatorSummaryDto } from "@tongdontv/react-shared-models";
import { Button, Card, Input, Skeleton, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import { useBookmarkableFilters } from "@/lib/url-filters";
import { useAdminSessionStore } from "@/stores/admin-session-store";

const DEFAULT_ADMIN_FILTERS = {
  status: "all",
};

export default function AdminUsersPage(): JSX.Element {
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const roles = useAdminSessionStore((s) => s.roles);
  const currentUser = useAdminSessionStore((s) => s.user);
  const isSuperAdmin = roles.includes("super_admin");
  const { filters, setFilter, resetFilters } = useBookmarkableFilters(DEFAULT_ADMIN_FILTERS);

  const [admins, setAdmins] = useState<AdminOperatorSummaryDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rolesInput, setRolesInput] = useState("support_operator");
  const [editingTarget, setEditingTarget] = useState<AdminOperatorSummaryDto | null>(null);
  const [editRolesInput, setEditRolesInput] = useState("");
  const [oneTimeSecretNotice, setOneTimeSecretNotice] = useState<{
    email: string;
    secret: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadAdmins = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await createAdminApiClient().adminListAdmins();
      setAdmins(res.data);
    } catch (err) {
      setLoadError(
        err instanceof ApiClientError ? err.message : "Failed to load administrator accounts.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!accessToken || !isSuperAdmin) return;
    void loadAdmins();
  }, [accessToken, isSuperAdmin, loadAdmins]);

  const filteredAdmins = useMemo(() => {
    if (filters.status === "all") return admins;
    return admins.filter((a) => a.status === filters.status);
  }, [admins, filters.status]);

  async function handleInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setOneTimeSecretNotice(null);
    const parsedRoles = rolesInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!email.trim() || password.length < 12 || parsedRoles.length === 0) {
      setErrorMessage("Email, password (>= 12 chars), and at least one role are required.");
      return;
    }
    setBusy(true);
    try {
      const res = await createAdminApiClient().adminCreateAdmin({
        email: email.trim(),
        password,
        roles: parsedRoles,
      });
      setAdmins((prev) => [res.data, ...prev]);
      setOneTimeSecretNotice({ email: res.data.email, secret: res.oneTimeMfaSecret });
      setStatusMessage(`Provisioned operator ${res.data.email}.`);
      setEmail("");
      setPassword("");
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Could not invite operator.");
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleStatus(target: AdminOperatorSummaryDto) {
    setErrorMessage(null);
    setStatusMessage(null);
    const nextStatus = target.status === "suspended" ? "active" : "suspended";
    setBusy(true);
    try {
      const res = await createAdminApiClient().adminUpdateAdmin(target.id, { status: nextStatus });
      setAdmins((prev) => prev.map((a) => (a.id === target.id ? res.data : a)));
      setStatusMessage(`Operator ${res.data.email} status set to ${res.data.status}.`);
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Failed to update operator.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveRoles(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingTarget) return;
    const parsedRoles = editRolesInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parsedRoles.length === 0) {
      setErrorMessage("At least one role slug is required.");
      return;
    }
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await createAdminApiClient().adminUpdateAdmin(editingTarget.id, {
        roles: parsedRoles,
      });
      setAdmins((prev) => prev.map((a) => (a.id === editingTarget.id ? res.data : a)));
      setStatusMessage(`Updated roles for ${res.data.email}.`);
      setEditingTarget(null);
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Failed to update roles.");
    } finally {
      setBusy(false);
    }
  }

  async function handleResetMfa(target: AdminOperatorSummaryDto) {
    setErrorMessage(null);
    setStatusMessage(null);
    setBusy(true);
    try {
      const res = await createAdminApiClient().adminResetAdminMfa(target.id);
      setAdmins((prev) => prev.map((a) => (a.id === target.id ? res.data : a)));
      setOneTimeSecretNotice({ email: res.data.email, secret: res.oneTimeMfaSecret });
      setStatusMessage(`MFA reset and active sessions revoked for ${res.data.email}.`);
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "MFA reset failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminShell title="Admin Users & MFA Provisioning" requiredRoles={["super_admin"]}>
      <div style={{ display: "grid", gap: "20px" }}>
        <Card title="Invite Administrator Operator">
          <form onSubmit={(e) => void handleInvite(e)} noValidate style={{ display: "grid", gap: "12px" }}>
            <Input
              label="New operator email"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              label="Initial password (min 12 chars)"
              name="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Input
              label="Assigned roles (comma-separated)"
              name="roles"
              value={rolesInput}
              onChange={(e) => setRolesInput(e.target.value)}
            />
            <Button type="submit" loading={busy}>
              Invite Operator
            </Button>
          </form>
        </Card>

        {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}
        {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}

        {oneTimeSecretNotice ? (
          <Card title={`One-Time TOTP Enrollment Secret (${oneTimeSecretNotice.email})`}>
            <p style={{ margin: "0 0 8px" }}>
              DR-005: Record this TOTP base32 secret once in your authenticator app. It is never displayed again:
            </p>
            <code data-testid="one-time-mfa-secret">{oneTimeSecretNotice.secret}</code>
          </Card>
        ) : null}

        {editingTarget ? (
          <Card title={`Edit Operator Roles (${editingTarget.email})`}>
            <form onSubmit={(e) => void handleSaveRoles(e)} style={{ display: "grid", gap: "12px" }}>
              <Input
                label="Operator roles (comma-separated)"
                name="editRoles"
                value={editRolesInput}
                onChange={(e) => setEditRolesInput(e.target.value)}
              />
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <Button type="submit" loading={busy}>
                  Save Operator Roles
                </Button>
                <Button type="button" variant="ghost" onClick={() => setEditingTarget(null)}>
                  Cancel Role Edit
                </Button>
              </div>
            </form>
          </Card>
        ) : null}

        <Card title={`Configured Operators (${filteredAdmins.length})`}>
          <div className="admin-filter-row" style={{ marginBottom: "12px" }}>
            <label htmlFor="admin-status-filter" style={{ display: "grid", gap: "6px" }}>
              <span>Operator status filter</span>
              <select
                id="admin-status-filter"
                value={filters.status}
                onChange={(e) => setFilter("status", e.target.value)}
                style={{ padding: "8px", borderRadius: "6px" }}
              >
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </select>
            </label>
            {filters.status !== "all" ? (
              <Button variant="ghost" onClick={resetFilters}>
                Clear status filter
              </Button>
            ) : null}
          </div>

          {loading ? (
            <Skeleton height={48} />
          ) : loadError ? (
            <div style={{ display: "grid", gap: "8px" }}>
              <Toast tone="danger" message={loadError} />
              <Button variant="secondary" onClick={() => void loadAdmins()}>
                Retry Operators Query
              </Button>
            </div>
          ) : filteredAdmins.length === 0 ? (
            <p>No operator accounts matched.</p>
          ) : (
            <ul style={{ display: "grid", gap: "10px", paddingLeft: "1.25rem", margin: 0 }}>
              {filteredAdmins.map((op) => {
                const isSelf = op.id === currentUser?.id;
                return (
                  <li
                    key={op.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "12px",
                      flexWrap: "wrap",
                    }}
                  >
                    <span>
                      <strong>{op.email}</strong> · {op.status} · MFA {op.mfaEnabled ? "enabled" : "pending"} · roles:{" "}
                      {op.roles.join(", ")}
                    </span>
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      <Button
                        variant="ghost"
                        onClick={() => {
                          setEditingTarget(op);
                          setEditRolesInput(op.roles.join(", "));
                        }}
                      >
                        Edit Roles {op.email}
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={isSelf || busy}
                        aria-label={`${op.status === "suspended" ? "Activate" : "Suspend"} ${op.email}`}
                        onClick={() => void handleToggleStatus(op)}
                      >
                        {op.status === "suspended" ? "Activate" : "Suspend"}
                      </Button>
                      <Button
                        variant="ghost"
                        disabled={busy}
                        aria-label={`Reset MFA ${op.email}`}
                        onClick={() => void handleResetMfa(op)}
                      >
                        Reset MFA
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </AdminShell>
  );
}
