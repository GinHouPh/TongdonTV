import Link from "next/link";
import type { JSX } from "react";
import { ServiceStatus } from "@/components/service-status";

export default function LandingPage(): JSX.Element {
  return (
    <main>
      <nav aria-label="Main" style={{ display: "flex", gap: "16px", alignItems: "center", flexWrap: "wrap" }}>
        <span className="wordmark">TongdonTV</span>
        <Link href="/auth/login">Sign in</Link>
        <Link href="/auth/register">Register</Link>
        <Link href="/profiles">Profiles</Link>
        <Link href="/account">Account &amp; Devices</Link>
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
