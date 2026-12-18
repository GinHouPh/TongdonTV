"use client";

import Link from "next/link";
import { useState, type JSX } from "react";
import { Button, ThemeSwatchPicker } from "@tongdontv/react-design-system";
import { useSessionStore } from "@/stores/session-store";

export function ConsumerNav(): JSX.Element {
  const user = useSessionStore((s) => s.user);
  const accessToken = useSessionStore((s) => s.accessToken);
  const signOutEverywhere = useSessionStore((s) => s.signOutEverywhere);
  const [swatchOpen, setSwatchOpen] = useState(false);

  return (
    <nav aria-label="Main" className="consumer-nav">
      <div className="consumer-nav-links">
        <Link href="/" className="wordmark">
          <span aria-hidden="true" className="wordmark-dot" />
          TongdonTV
        </Link>
        <Link href="/browse">Browse</Link>
        <Link href="/search">Search</Link>
        <Link href="/plans">Plans</Link>
        <Link href="/profiles">Profiles</Link>
        <Link href="/account">Account &amp; Devices</Link>
      </div>

      <div className="consumer-nav-actions">
        <div className="consumer-popover-anchor">
          <button
            type="button"
            className="consumer-swatch-btn"
            aria-label="Theme swatches"
            aria-expanded={swatchOpen}
            onClick={() => setSwatchOpen((v) => !v)}
          >
            Theme swatches
          </button>
          {swatchOpen ? (
            <div
              role="region"
              aria-label="Studio theme selector"
              className="consumer-popover"
            >
              <div className="consumer-popover-head">
                <strong>Studio Theme</strong>
                <button
                  type="button"
                  className="consumer-swatch-btn"
                  onClick={() => setSwatchOpen(false)}
                >
                  Close
                </button>
              </div>
              <ThemeSwatchPicker onChange={() => setSwatchOpen(false)} />
            </div>
          ) : null}
        </div>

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
      </div>
    </nav>
  );
}
