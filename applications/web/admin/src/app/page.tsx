import type { JSX } from "react";
import { ReadinessPanel } from "@/components/readiness-panel";

export default function DashboardPage(): JSX.Element {
  return (
    <main>
      <header>
        <p>TongdonTV</p>
        <h1>Operational health</h1>
        <p>Walking skeleton for the administration console.</p>
      </header>
      <ReadinessPanel />
    </main>
  );
}
