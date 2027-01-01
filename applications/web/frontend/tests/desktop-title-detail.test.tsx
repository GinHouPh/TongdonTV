import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { TitleDetailClient } from "@/components/title-detail-client";
import { DesktopPlaylistProvider } from "@/components/desktop-playlist-provider";

vi.mock("next/navigation", () => ({
  usePathname: () => "/title/horizon-signal",
  useRouter: () => ({ push: vi.fn() }),
}));

describe("Desktop Title Detail (TASK-137)", () => {
  it("renders backdrop, fact strip, accordion tabs, Watch List toggle, and Download notice", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: {
            id: "t-1",
            slug: "horizon-signal",
            type: "movie",
            title: "Horizon Signal",
            synopsis: "A".repeat(180),
            maturityRating: "pg13",
            genres: ["Sci-Fi", "Thriller"],
            castCrew: [{ name: "Alex Chen", role: "Lead" }],
            metadata: { runtimeMinutes: 124, rating: 8.4, spokenLanguages: ["English"] },
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    render(
      <DesktopPlaylistProvider>
        <TitleDetailClient slug="horizon-signal" />
      </DesktopPlaylistProvider>,
    );

    expect(await screen.findByTestId("desktop-detail-title")).toHaveTextContent("Horizon Signal");
    expect(screen.getByTestId("desktop-detail-read-more")).toHaveTextContent("Read More");
    expect(screen.getByTestId("desktop-detail-fact-runtime")).toHaveTextContent("124 min");

    // Toggle Watch List
    const saveBtn = screen.getByTestId("desktop-title-save");
    fireEvent.click(saveBtn);
    expect(saveBtn).toHaveTextContent("In Watch List");

    // Download notice
    fireEvent.click(screen.getByTestId("desktop-title-download"));
    expect(screen.getByTestId("desktop-detail-notice")).toHaveTextContent(
      "Downloads are not available for this title yet.",
    );

    // Switch accordion tab to Casts
    fireEvent.click(screen.getByTestId("desktop-detail-tab-casts"));
    expect(screen.getByTestId("desktop-detail-cast-0")).toHaveTextContent("Alex Chen");
  });
});
