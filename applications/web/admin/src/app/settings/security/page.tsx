"use client";

import { useCallback, useEffect, useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type { SecurityPolicyStatusDto } from "@tongdontv/react-shared-models";
import { Button, Card, Input, Skeleton, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import { useAdminSessionStore } from "@/stores/admin-session-store";

export default function SecurityPolicyPage(): JSX.Element {
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const roles = useAdminSessionStore((s) => s.roles);
  const isSuperAdmin = roles.includes("super_admin");

  const [statusData, setStatusData] = useState<SecurityPolicyStatusDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [mfaRequiredForAdmins, setMfaRequiredForAdmins] = useState(true);
  const [sessionIdleTimeoutMinutes, setSessionIdleTimeoutMinutes] = useState("60");
  const [maxFailedLoginAttempts, setMaxFailedLoginAttempts] = useState("5");
  const [lockoutDurationMinutes, setLockoutDurationMinutes] = useState("15");
  const [ipAllowlistText, setIpAllowlistText] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const applyPolicyResponse = useCallback((res: SecurityPolicyStatusDto) => {
    setStatusData(res);
    setMfaRequiredForAdmins(res.policy.mfaRequiredForAdmins);
    setSessionIdleTimeoutMinutes(String(res.policy.sessionIdleTimeoutMinutes));
    setMaxFailedLoginAttempts(String(res.policy.maxFailedLoginAttempts));
    setLockoutDurationMinutes(String(res.policy.lockoutDurationMinutes));
    setIpAllowlistText(res.policy.ipAllowlist.join(", "));
  }, []);

  const loadPolicy = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await createAdminApiClient().adminGetSecurityPolicy();
      applyPolicyResponse(res);
    } catch (err) {
      setLoadError(
        err instanceof ApiClientError ? err.message : "Failed to load security policies.",
      );
    } finally {
      setLoading(false);
    }
  }, [applyPolicyResponse]);

  useEffect(() => {
    if (!accessToken || !isSuperAdmin) return;
    void loadPolicy();
  }, [accessToken, isSuperAdmin, loadPolicy]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    const idle = Number(sessionIdleTimeoutMinutes);
    const maxAttempts = Number(maxFailedLoginAttempts);
    const lockout = Number(lockoutDurationMinutes);
    if (
      !Number.isFinite(idle) ||
      idle < 5 ||
      !Number.isFinite(maxAttempts) ||
      maxAttempts < 1 ||
      !Number.isFinite(lockout) ||
      lockout < 1
    ) {
      setErrorMessage("Valid positive policy numeric thresholds are required.");
      return;
    }

    const ipAllowlist = ipAllowlistText
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    setBusy(true);
    try {
      const updated = await createAdminApiClient().adminUpdateSecurityPolicy({
        mfaRequiredForAdmins,
        sessionIdleTimeoutMinutes: Math.trunc(idle),
        maxFailedLoginAttempts: Math.trunc(maxAttempts),
        lockoutDurationMinutes: Math.trunc(lockout),
        ipAllowlist,
      });
      applyPolicyResponse(updated);
      setStatusMessage("Security policy saved.");
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to save security policy.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminShell title="Security & Access Policies" requiredRoles={["super_admin"]}>
      <div style={{ display: "grid", gap: "20px" }}>
        <Card title="Security Posture Summary (24h)">
          {loading && !statusData ? (
            <Skeleton height={44} />
          ) : loadError ? (
            <div style={{ display: "grid", gap: "8px" }}>
              <Toast tone="danger" message={loadError} />
              <Button variant="secondary" onClick={() => void loadPolicy()}>
                Retry Security Summary
              </Button>
            </div>
          ) : (
            <dl style={{ margin: 0 }}>
              <div>
                <dt>Denied Events (24h)</dt>
                <dd>{statusData?.summary.deniedEvents24h ?? 0}</dd>
              </div>
              <div>
                <dt>Failed Auth Events (24h)</dt>
                <dd>{statusData?.summary.failedLogins24h ?? 0}</dd>
              </div>
              <div>
                <dt>Active Admin Sessions</dt>
                <dd>{statusData?.summary.activeAdminSessions ?? 0}</dd>
              </div>
            </dl>
          )}
        </Card>

        <Card title="Tenant Access & Lockout Policy">
          <form onSubmit={(e) => void handleSubmit(e)} noValidate style={{ display: "grid", gap: "12px" }}>
            <label style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <input
                type="checkbox"
                checked={mfaRequiredForAdmins}
                onChange={(e) => setMfaRequiredForAdmins(e.target.checked)}
              />
              <span>Require MFA for all administrators</span>
            </label>
            <Input
              label="Session idle timeout (minutes)"
              name="sessionIdleTimeoutMinutes"
              type="number"
              value={sessionIdleTimeoutMinutes}
              onChange={(e) => setSessionIdleTimeoutMinutes(e.target.value)}
            />
            <Input
              label="Max failed login attempts"
              name="maxFailedLoginAttempts"
              type="number"
              value={maxFailedLoginAttempts}
              onChange={(e) => setMaxFailedLoginAttempts(e.target.value)}
            />
            <Input
              label="Lockout duration (minutes)"
              name="lockoutDurationMinutes"
              type="number"
              value={lockoutDurationMinutes}
              onChange={(e) => setLockoutDurationMinutes(e.target.value)}
            />
            <Input
              label="IP allowlist (comma or newline separated CIDR)"
              name="ipAllowlist"
              value={ipAllowlistText}
              onChange={(e) => setIpAllowlistText(e.target.value)}
            />
            {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}
            {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
            <Button type="submit" loading={busy}>
              Save Security Policy
            </Button>
          </form>
        </Card>

        <Card title="Recent Security Alerts (Denied / Failure)">
          {!statusData || statusData.recentEvents.length === 0 ? (
            <p style={{ margin: 0 }}>No recent security alerts recorded.</p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: "1.25rem", display: "grid", gap: "6px" }}>
              {statusData.recentEvents.map((ev) => (
                <li key={ev.id}>
                  <strong>{ev.action}</strong> ({ev.outcome}) · {ev.actorRole} · {ev.createdAt}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </AdminShell>
  );
}
