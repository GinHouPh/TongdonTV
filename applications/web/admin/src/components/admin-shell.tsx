"use client";

import Link from "next/link";
import type { JSX, ReactNode } from "react";
import { Button, Toast } from "@tongdontv/react-design-system";
import { useAdminSessionStore } from "@/stores/admin-session-store";

export interface AdminShellProps {
  title: string;
  requiredRoles?: readonly string[];
  children: ReactNode;
}

export function AdminShell({
  title,
  requiredRoles,
  children,
}: AdminShellProps): JSX.Element {
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const roles = useAdminSessionStore((s) => s.roles);
  const mfaVerified = useAdminSessionStore((s) => s.mfaVerified);
  const user = useAdminSessionStore((s) => s.user);
  const clearSession = useAdminSessionStore((s) => s.clearSession);

  const isSuperAdmin = roles.includes("super_admin");
  const hasPermission =
    !requiredRoles ||
    requiredRoles.length === 0 ||
    roles.some((r) => requiredRoles.includes(r));

  return (
    <div style={{ display: "grid", gap: "20px" }}>
      <nav aria-label="Admin navigation" style={{ display: "flex", gap: "16px", alignItems: "center", flexWrap: "wrap" }}>
        <strong>TongdonTV Admin</strong>
        <Link href="/">Health</Link>
        <Link href="/dashboard">Dashboard</Link>
        {isSuperAdmin ? <Link href="/settings/rbac">RBAC &amp; Roles</Link> : null}
        {isSuperAdmin ? <Link href="/audit">Audit Logs</Link> : null}
        {accessToken ? (
          <Button variant="ghost" onClick={clearSession}>
            Sign out ({user?.email ?? "operator"})
          </Button>
        ) : (
          <Link href="/login">Operator Sign in</Link>
        )}
      </nav>
      <main>
        <h1>{title}</h1>
        {!accessToken || !mfaVerified ? (
          <div style={{ display: "grid", gap: "12px" }}>
            <Toast
              tone="warning"
              message="MFA-verified administrator session required."
            />
            <Link href="/login">Sign in with MFA</Link>
          </div>
        ) : !hasPermission ? (
          <Toast
            tone="danger"
            message={`403 Forbidden: role (${roles.join(", ") || "none"}) lacks permission. Requires ${requiredRoles?.join(" or ")}.`}
          />
        ) : (
          children
        )}
      </main>
    </div>
  );
}
