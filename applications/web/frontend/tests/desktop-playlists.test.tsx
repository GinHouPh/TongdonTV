import "@testing-library/jest-dom/vitest";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { TitleSummaryDto } from "@tongdontv/react-shared-models";
import { DesktopPlaylistProvider } from "@/components/desktop-playlist-provider";
import { DesktopPlaylistsPage } from "@/components/desktop-playlists";

const sampleCatalog: TitleSummaryDto[] = [
  {
    id: "t-1",
    slug: "horizon-signal",
    type: "movie",
    title: "Horizon Signal",
    synopsis: "Space.",
    maturityRating: "pg13",
  },
  {
    id: "t-2",
    slug: "neon-meridian",
    type: "series",
    title: "Neon Meridian",
    synopsis: "Cyber.",
    maturityRating: "tv14",
  },
];

describe("Desktop Playlists & Queue (TASK-136)", () => {
  it("renders seed playlists, creates a new playlist, opens detail, adds movies, and clears queue", () => {
    render(
      <DesktopPlaylistProvider>
        <DesktopPlaylistsPage catalog={sampleCatalog} />
      </DesktopPlaylistProvider>,
    );

    expect(screen.getByTestId("desktop-playlist-count")).toHaveTextContent("4");

    // Create a new playlist
    fireEvent.click(screen.getByTestId("desktop-playlist-create"));
    fireEvent.change(screen.getByTestId("desktop-playlist-name-field"), {
      target: { value: "Sci-Fi Marathon" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByTestId("desktop-playlist-detail")).toBeInTheDocument();
    expect(screen.getByTestId("desktop-playlist-title")).toHaveTextContent("Sci-Fi Marathon");

    // Add movies
    fireEvent.click(screen.getByTestId("desktop-playlist-add-movies"));
    const option = screen.getByTestId("desktop-playlist-add-option-horizon-signal");
    fireEvent.click(option.querySelector("input")!);
    fireEvent.click(screen.getByRole("button", { name: "Add Selected" }));

    expect(screen.getByTestId("desktop-playlist-row-0")).toHaveTextContent("Horizon Signal");

    // Clear queue
    fireEvent.click(screen.getByTestId("desktop-playlist-clear"));
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(screen.getByTestId("desktop-playlist-queue-empty")).toBeInTheDocument();
  });
});
