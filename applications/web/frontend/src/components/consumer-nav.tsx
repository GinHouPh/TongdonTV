"use client";

import Link from "next/link";
import type { JSX } from "react";
import { Button } from "@tongdontv/react-design-system";
import { useSessionStore } from "@/stores/session-store";

export function ConsumerNav(): JSX.Element {
  const user = useSessionStore((s) => s.user);
  const accessToken = useSessionStore((s) => s.accessToken);
  const signOutEverywhere = useSessionStore((s) => s.signOutEverywhere);

  return (
    <nav
      aria-label="Main"
      style={{ display: "flex", gap: "16px", alignItems: "center", flexWrap: "wrap", marginBottom: "16px" }}
    >
      <Link href="/" className="wordmark">
        TongdonTV
      </Link>
      <Link href="/browse">Browse</Link>
      <Link href="/search">Search</Link>
      <Link href="/plans">Plans</Link>
      <Link href="/profiles">Profiles</Link>
      <Link href="/account">Account &amp; Devices</Link>
      {accessToken ? (
        <Button variant="ghost" onClick={signOutEverywhere}>
          Sign out ({user?.email ?? "viewer"})
        </Button>
      ) : (
        <>
          <Link href="/auth/login">Sign in</Link>
          <Link href="/auth/register">Register</Link>
        </>
      )}
    </nav>
  );
}
