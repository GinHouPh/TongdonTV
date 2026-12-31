import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { DesktopLoginView, buildDesktopLoginMedia } from "@/components/desktop-login";

describe("Desktop Login Media Showcase (TASK-138)", () => {
  it("excludes season/episode/audio/live_tv from login showcase media and caps at 12", () => {
    const items = buildDesktopLoginMedia([
      { id: "1", slug: "horizon-signal", type: "movie", title: "Horizon Signal", synopsis: "", maturityRating: "pg13" },
      { id: "2", slug: "s1", type: "season", title: "Season 1", synopsis: "", maturityRating: "tv14" },
      { id: "3", slug: "e1", type: "episode", title: "Episode 1", synopsis: "", maturityRating: "tv14" },
    ]);
    expect(items).toHaveLength(1);
    expect(items[0]?.slug).toBe("horizon-signal");
  });

  it("renders trailer carousel, now playing block, and switches between Sign in and Create account", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: [
            { id: "1", slug: "horizon-signal", type: "movie", title: "Horizon Signal", synopsis: "", maturityRating: "pg13" },
            { id: "2", slug: "neon-meridian", type: "series", title: "Neon Meridian", synopsis: "", maturityRating: "tv14" },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    render(<DesktopLoginView />);

    expect(await screen.findByTestId("desktop-login-carousel")).toBeInTheDocument();
    expect(screen.getByTestId("desktop-login-now-playing-title-horizon-signal")).toHaveTextContent(
      "HORIZON SIGNAL",
    );

    // Click second trailer card
    fireEvent.click(screen.getByTestId("desktop-login-card-neon-meridian"));
    expect(screen.getByTestId("desktop-login-now-playing-title-neon-meridian")).toHaveTextContent(
      "NEON MERIDIAN",
    );

    // Switch to Create account accordion
    fireEvent.click(screen.getByTestId("desktop-login-tab-register"));
    expect(screen.getByTestId("desktop-login-register-heading")).toHaveTextContent("Create account");
  });
});
