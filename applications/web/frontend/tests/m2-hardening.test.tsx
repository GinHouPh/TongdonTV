import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import nextConfig from "../next.config";
import { ConsumerNav } from "@/components/consumer-nav";
import { Providers } from "@/components/providers";
import { WatchPlayerClient } from "@/components/watch-player-client";
import { generateMetadata as generateTitleMetadata } from "@/app/title/[slug]/page";
import robots from "@/app/robots";
import {
  CROSS_TAB_SIGNOUT_KEY,
  broadcastSignOut,
} from "@/lib/cross-tab-auth";
import {
  detectPlaybackCapabilities,
  sanitizePlaybackErrorMessage,
} from "@/lib/playback-capabilities";
import { useSessionStore } from "@/stores/session-store";

const FRONTEND_DIR = path.resolve(import.meta.dirname, "..");

afterEach(() => {
  cleanup();
  useSessionStore.getState().clearSession();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("TASK-025 Consumer Web M2 Hardening (CSP, SEO/noindex, Cross-Tab Sign-Out, Codec/EME Fallback & Recovery)", () => {
  it("configures strict CSP, security headers, and no-store cache headers on private routes in next.config.ts", async () => {
    expect(typeof nextConfig.headers).toBe("function");
    const headerRules = await nextConfig.headers!();
    const globalRule = headerRules.find((r) => r.source === "/(.*)" || r.source === "/:path*");
    expect(globalRule).toBeDefined();

    const headerMap = new Map(globalRule!.headers.map((h) => [h.key.toLowerCase(), h.value]));
    expect(headerMap.get("content-security-policy")).toContain("default-src 'self'");
    expect(headerMap.get("content-security-policy")).toContain("object-src 'none'");
    expect(headerMap.get("content-security-policy")).toContain("frame-ancestors 'none'");
    expect(headerMap.get("x-content-type-options")).toBe("nosniff");
    expect(headerMap.get("x-frame-options")).toBe("DENY");
    expect(headerMap.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(headerMap.get("permissions-policy")).toContain("camera=()");

    const privatePaths = ["/account", "/profiles", "/watch/:path*", "/auth/:path*"];
    for (const p of privatePaths) {
      const rule = headerRules.find((r) => r.source === p);
      expect(rule).toBeDefined();
      const cc = rule!.headers.find((h) => h.key.toLowerCase() === "cache-control");
      expect(cc?.value).toContain("no-store");
    }
  });

  it("enforces SEO canonical/OpenGraph on public title pages, robots.ts disallow list, and noindex on private/auth routes", async () => {
    const publicMeta = await generateTitleMetadata({
      params: Promise.resolve({ slug: "stellar-drift" }),
    });
    expect(publicMeta.alternates?.canonical).toBe("/title/stellar-drift");
    expect(publicMeta.robots).toEqual({ index: true, follow: true });

    const robotsRules = robots();
    const rulesList = Array.isArray(robotsRules.rules) ? robotsRules.rules : [robotsRules.rules];
    const disallow = rulesList.flatMap((r) =>
      Array.isArray(r.disallow) ? r.disallow : r.disallow ? [r.disallow] : [],
    );
    expect(disallow).toEqual(
      expect.arrayContaining(["/account", "/profiles", "/watch/", "/auth/", "/api/"]),
    );

    const noindexLayouts = [
      "src/app/account/layout.tsx",
      "src/app/profiles/layout.tsx",
      "src/app/auth/login/layout.tsx",
      "src/app/auth/register/layout.tsx",
      "src/app/auth/recover/layout.tsx",
      "src/app/watch/[titleId]/page.tsx",
    ];
    for (const relPath of noindexLayouts) {
      const src = fs.readFileSync(path.join(FRONTEND_DIR, relPath), "utf8");
      expect(src).toContain("index: false");
    }
  });

  it("invalidates active session across tabs on sign-out without storing tokens in localStorage", async () => {
    useSessionStore.getState().setSession({
      user: { id: "u-1", email: "viewer@tongdontv.local", status: "active" },
      accessToken: "secret-access-jwt",
      refreshToken: "secret-refresh-token",
    });
    useSessionStore.getState().setActiveProfileId("prof-1");

    render(
      <Providers>
        <ConsumerNav />
      </Providers>,
    );

    expect(screen.getByRole("button", { name: /Sign out \(viewer@tongdontv\.local\)/i })).toBeInTheDocument();

    // Simulate receiving storage sign-out event from a sibling browser tab
    window.dispatchEvent(
      new StorageEvent("storage", {
        key: CROSS_TAB_SIGNOUT_KEY,
        newValue: JSON.stringify({ event: "signout", ts: Date.now() }),
      }),
    );

    await waitFor(() => {
      expect(useSessionStore.getState().accessToken).toBeNull();
      expect(useSessionStore.getState().activeProfileId).toBeNull();
    });
    expect(screen.getByRole("link", { name: "Sign in" })).toBeInTheDocument();

    // Re-sign in and click Sign out: marker written, tokens NEVER stored in localStorage (DR-005)
    useSessionStore.getState().setSession({
      user: { id: "u-1", email: "viewer@tongdontv.local", status: "active" },
      accessToken: "secret-access-jwt-2",
      refreshToken: "secret-refresh-token-2",
    });
    fireEvent.click(await screen.findByRole("button", { name: /Sign out/i }));
    expect(useSessionStore.getState().accessToken).toBeNull();
    const rawStorage = JSON.stringify(window.localStorage);
    expect(rawStorage).not.toContain("secret-access-jwt");
    expect(rawStorage).not.toContain("secret-refresh-token");

    broadcastSignOut();
    expect(window.localStorage.getItem(CROSS_TAB_SIGNOUT_KEY)).toBeTruthy();
  });

  it("detects codec/EME capabilities, redacts signed stream tokens in error text, recovers playback on retry, and passes axe-core", async () => {
    const unsupportedCaps = detectPlaybackCapabilities({
      canPlayType: () => "",
      MediaSource: { isTypeSupported: () => false },
      hasRequestMediaKeySystemAccess: false,
    });
    expect(unsupportedCaps.hlsNative).toBe(false);
    expect(unsupportedCaps.mseSupported).toBe(false);
    expect(unsupportedCaps.emeSupported).toBe(false);
    expect(unsupportedCaps.unsupportedReason).toMatch(/codec|MSE|MediaSource/i);

    const emeMissingCaps = detectPlaybackCapabilities({
      canPlayType: (mime) => (mime.includes("mpegurl") ? "maybe" : ""),
      MediaSource: { isTypeSupported: () => true },
      hasRequestMediaKeySystemAccess: false,
    });
    expect(emeMissingCaps.emeSupported).toBe(false);
    expect(emeMissingCaps.hlsNative).toBe(true);

    expect(
      sanitizePlaybackErrorMessage(
        "Failed to load https://cdn.tongdontv.local/master.m3u8?token=SECRET_TOKEN_123&sig=abc",
      ),
    ).not.toContain("SECRET_TOKEN_123");

    useSessionStore.getState().setSession({
      user: { id: "u-1", email: "viewer@tongdontv.local", status: "active" },
      accessToken: "jwt-1",
      refreshToken: "rt-1",
    });
    useSessionStore.getState().setActiveProfileId("prof-1");

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [{ id: "dev-1", fingerprint: "web-1", platform: "web", displayName: "Chrome", lastSeenAt: "2026-12-13T00:00:00Z" }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            sessionId: "sess-1",
            protocol: "hls",
            streamUrl: "http://localhost:8888/packaged/t-1/master.m3u8?token=sig1",
            expiresAt: "2026-12-14T10:00:00Z",
            heartbeatIntervalSec: 30,
            captions: [],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [{ id: "dev-1", fingerprint: "web-1", platform: "web", displayName: "Chrome", lastSeenAt: "2026-12-13T00:00:00Z" }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            sessionId: "sess-2",
            protocol: "hls",
            streamUrl: "http://localhost:8888/packaged/t-1/master.m3u8?token=sig2",
            expiresAt: "2026-12-14T10:05:00Z",
            heartbeatIntervalSec: 30,
            captions: [],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );

    const { container } = render(
      <Providers>
        <WatchPlayerClient titleId="t-1" />
      </Providers>,
    );

    const videoEl = await screen.findByLabelText("TongdonTV Video Player");
    fireEvent.error(videoEl);

    const retryBtn = await screen.findByRole("button", { name: "Retry Playback" });
    expect(screen.getByText(/Stream playback interrupted/i)).toBeInTheDocument();
    expect(container.textContent).not.toContain("sig1");

    fireEvent.click(retryBtn);
    await waitFor(() => {
      expect(screen.getByLabelText("TongdonTV Video Player")).toHaveAttribute(
        "src",
        "http://localhost:8888/packaged/t-1/master.m3u8?token=sig2",
      );
    });

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
