"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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
  const pathname = usePathname() ?? "";
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const roles = useAdminSessionStore((s) => s.roles);
  const mfaVerified = useAdminSessionStore((s) => s.mfaVerified);
  const user = useAdminSessionStore((s) => s.user);
  const clearSession = useAdminSessionStore((s) => s.clearSession);

  const isSuperAdmin = roles.includes("super_admin");
  const isContentRole =
    isSuperAdmin || roles.includes("content_editor") || roles.includes("reviewer_publisher");
  const isExperienceRole = isSuperAdmin || roles.includes("content_editor");
  const isFinanceOrSupport =
    isSuperAdmin || roles.includes("finance_operator") || roles.includes("support_operator");
  const hasPermission =
    !requiredRoles ||
    requiredRoles.length === 0 ||
    roles.some((r) => requiredRoles.includes(r));

  function navAriaCurrent(href: string): "page" | undefined {
    if (!pathname) return undefined;
    return pathname === href ? "page" : undefined;
  }

  return (
    <div className="admin-shell">
      <a href="#admin-main-content" className="admin-skip-link">
        Skip to main content
      </a>
      <header className="admin-header">
        <nav aria-label="Admin navigation" className="admin-nav">
          <strong>TongdonTV Admin</strong>
          <Link href="/" aria-current={navAriaCurrent("/")}>
            Health
          </Link>
          <Link href="/dashboard" aria-current={navAriaCurrent("/dashboard")}>
            Dashboard
          </Link>
          {isContentRole ? (
            <Link href="/content" aria-current={navAriaCurrent("/content")}>
              Content Studio
            </Link>
          ) : null}
          {isContentRole ? (
            <Link href="/jobs" aria-current={navAriaCurrent("/jobs")}>
              Media Queue
            </Link>
          ) : null}
          {isExperienceRole ? (
            <Link href="/experience" aria-current={navAriaCurrent("/experience")}>
              Experience Rails
            </Link>
          ) : null}
          {isFinanceOrSupport ? (
            <Link href="/finance" aria-current={navAriaCurrent("/finance")}>
              Finance &amp; Support
            </Link>
          ) : null}
          {isSuperAdmin ? (
            <Link href="/settings/admins" aria-current={navAriaCurrent("/settings/admins")}>
              Admin Users
            </Link>
          ) : null}
          {isSuperAdmin ? (
            <Link href="/settings/security" aria-current={navAriaCurrent("/settings/security")}>
              Security Policies
            </Link>
          ) : null}
          {isSuperAdmin ? (
            <Link href="/settings/rbac" aria-current={navAriaCurrent("/settings/rbac")}>
              RBAC &amp; Roles
            </Link>
          ) : null}
          {isSuperAdmin ? (
            <Link href="/settings/providers" aria-current={navAriaCurrent("/settings/providers")}>
              Providers &amp; Secrets
            </Link>
          ) : null}
          {isSuperAdmin ? (
            <Link href="/audit" aria-current={navAriaCurrent("/audit")}>
              Audit Logs
            </Link>
          ) : null}
          {accessToken ? (
            <Button variant="ghost" onClick={clearSession}>
              Sign out ({user?.email ?? "operator"})
            </Button>
          ) : (
            <Link href="/login" aria-current={navAriaCurrent("/login")}>
              Operator Sign in
            </Link>
          )}
        </nav>
      </header>
      <main id="admin-main-content" tabIndex={-1} className="admin-main">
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
