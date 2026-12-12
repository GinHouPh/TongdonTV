import type { JSX } from "react";
import { ServiceStatus } from "@/components/service-status";

export default function LandingPage(): JSX.Element {
  return (
    <main>
      <nav aria-label="Main">
        <span className="wordmark">TongdonTV</span>
      </nav>
      <header className="hero">
        <h1>Films and series on every screen</h1>
        <p>
          One account for web, mobile, desktop and TV. This page is the walking skeleton for the
          TongdonTV consumer web app.
        </p>
      </header>
      <ServiceStatus />
    </main>
  );
}
