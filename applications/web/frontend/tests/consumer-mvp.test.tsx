import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/components/providers";
import BrowsePage from "@/app/browse/page";
import SearchPage from "@/app/search/page";
import { TitleDetailClient } from "@/components/title-detail-client";
import PlansPage from "@/app/plans/page";
import { WatchPlayerClient } from "@/components/watch-player-client";
import { useSessionStore } from "@/stores/session-store";

afterEach(() => {
  cleanup();
  useSessionStore.getState().clearSession();
  vi.restoreAllMocks();
});

describe("Consumer Web MVP Slice (UF-001, WF-002, WF-003, DR-005, NFR-A11Y-001)", () => {
  it("renders CMS homepage rails, continue watching, and catalog browse with zero axe-core violations", async () => {
    useSessionStore.getState().setSession({
      user: { id: "u-1", email: "viewer@tongdontv.local", status: "active" },
      accessToken: "jwt-1",
      refreshToken: "rt-1",
    });
    useSessionStore.getState().setActiveProfileId("p-1");

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            hero: { titleId: "t-1", slug: "stellar-drift", title: "Stellar Drift", maturityRating: "pg13" },
            rails: [
              {
                id: "rail-1",
                title: "Featured Premieres",
                items: [
                  { id: "t-1", slug: "stellar-drift", type: "movie", title: "Stellar Drift", synopsis: "Sci-fi", maturityRating: "pg13" },
                ],
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [{ id: "t-1", slug: "stellar-drift", type: "movie", title: "Stellar Drift", synopsis: "Sci-fi", maturityRating: "pg13" }],
            pagination: { total: 1, page: 1, limit: 20, pages: 1 },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              {
                title: { id: "t-1", slug: "stellar-drift", type: "movie", title: "Stellar Drift", synopsis: "Sci-fi", maturityRating: "pg13" },
                positionSeconds: 180,
                durationSeconds: 3600,
                updatedAt: "2026-12-12T18:00:00Z",
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );

    const { container } = render(
      <Providers>
        <BrowsePage />
      </Providers>,
    );

    expect(await screen.findByRole("heading", { name: "Featured Premieres" })).toBeInTheDocument();
    expect(await screen.findByText(/Continue Watching/i)).toBeInTheDocument();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("queries search results and renders Title details cleanly", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: [{ id: "t-1", slug: "stellar-drift", type: "movie", title: "Stellar Drift", synopsis: "Orbit rescue", maturityRating: "pg13" }],
          pagination: { total: 1, page: 1, limit: 20, pages: 1 },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const { container } = render(
      <Providers>
        <SearchPage />
      </Providers>,
    );

    fireEvent.change(screen.getByLabelText("Search catalog"), { target: { value: "Stellar" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(await screen.findByText("Stellar Drift")).toBeInTheDocument();
    const res1 = await axe.run(container);
    expect(res1.violations).toEqual([]);
    cleanup();

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: {
            id: "t-1",
            slug: "stellar-drift",
            type: "movie",
            title: "Stellar Drift",
            synopsis: "Deep space mission",
            maturityRating: "pg13",
            territoryAvailable: true,
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    render(
      <Providers>
        <TitleDetailClient slug="stellar-drift" />
      </Providers>,
    );
    expect(await screen.findByText("Deep space mission")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Watch Now" })).toHaveAttribute("href", "/watch/t-1");
  });

  it("shows WF-003 pending state on checkout before server entitlement confirmation, and handles playback auth allow + deny", async () => {
    useSessionStore.getState().setSession({
      user: { id: "u-1", email: "viewer@tongdontv.local", status: "active" },
      accessToken: "jwt-1",
      refreshToken: "rt-1",
    });
    useSessionStore.getState().setActiveProfileId("p-1");

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              {
                id: "plan-1",
                code: "standard_monthly",
                name: "Standard Monthly",
                billingInterval: "monthly",
                priceMinor: 1299,
                currency: "USD",
                maxConcurrentStreams: 2,
                maxDevices: 5,
                trialDays: 0,
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            checkoutSessionId: "cs_1",
            redirectUrl: "https://sandbox.stripe.local/pay/cs_1",
            provider: "stripe",
          }),
          { status: 201, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );

    render(
      <Providers>
        <PlansPage />
      </Providers>,
    );

    const startBtn = await screen.findByRole("button", { name: "Subscribe Standard Monthly" });
    fireEvent.click(startBtn);
    expect(await screen.findByText(/Pending payment webhook confirmation/i)).toBeInTheDocument();
    cleanup();

    // Negative case: playback denied (403)
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [{ id: "dev-1", fingerprint: "web-1", platform: "web", displayName: "Chrome", lastSeenAt: "2026-12-12T18:00:00Z" }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: "ERR_PLAYBACK_DENIED",
              message: "Active subscription or purchase required",
              correlationId: "c-1",
            },
          }),
          { status: 403, headers: { "content-type": "application/json" } },
        ),
      );

    render(
      <Providers>
        <WatchPlayerClient titleId="t-1" />
      </Providers>,
    );
    expect(await screen.findByText(/Active subscription or purchase required/i)).toBeInTheDocument();
    cleanup();

    // Positive case: playback authorized -> player + stop button
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [{ id: "dev-1", fingerprint: "web-1", platform: "web", displayName: "Chrome", lastSeenAt: "2026-12-12T18:00:00Z" }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            sessionId: "sess-1",
            protocol: "hls",
            streamUrl: "http://localhost:8888/packaged/t-1/master.m3u8?token=abc",
            expiresAt: "2026-12-12T19:00:00Z",
            heartbeatIntervalSec: 30,
            captions: [],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    render(
      <Providers>
        <WatchPlayerClient titleId="t-1" />
      </Providers>,
    );
    await waitFor(() => {
      expect(screen.getByLabelText("TongdonTV Video Player")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: "Stop Playback" }));
  });
});
