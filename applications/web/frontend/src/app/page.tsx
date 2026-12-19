import type { JSX } from "react";
import { ConsumerNav } from "@/components/consumer-nav";
import { ServiceStatus } from "@/components/service-status";

export default function LandingPage(): JSX.Element {
  return (
    <main className="studio-backdrop">
      <ConsumerNav />
      <header className="hero">
        <h1>Films and series on every screen</h1>
        <p>
          One account for web, mobile, desktop and TV. Browse, subscribe, and stream across all your
          registered devices.
        </p>
      </header>
      <ServiceStatus />
    </main>
  );
}
