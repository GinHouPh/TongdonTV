import Link from "next/link";
import type { JSX } from "react";
import { ReadinessPanel } from "@/components/readiness-panel";
import { SystemHealthPanel } from "@/components/system-health-panel";

export default function HomeHealthPage(): JSX.Element {
  return (
    <main>
      <nav aria-label="Primary" style={{ display: "flex", gap: "16px", marginBottom: "16px" }}>
        <Link href="/login">Operator Sign in</Link>
        <Link href="/dashboard">Dashboard</Link>
        <Link href="/settings/rbac">RBAC</Link>
        <Link href="/audit">Audit Logs</Link>
      </nav>
      <header>
        <p>TongdonTV</p>
        <h1>Operational health</h1>
        <p>Walking skeleton for the administration console.</p>
      </header>
      <ReadinessPanel />
      <SystemHealthPanel />
    </main>
  );
}
