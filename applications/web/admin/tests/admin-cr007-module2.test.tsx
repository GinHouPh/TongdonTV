import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminProviders } from "@/components/admin-providers";
import ContentStudioPage from "@/app/content/page";
import { useAdminSessionStore } from "@/stores/admin-session-store";

afterEach(() => {
  cleanup();
  useAdminSessionStore.getState().clearSession();
  window.history.replaceState(null, "", "/");
  vi.restoreAllMocks();
});

describe("CR-007 Module 2: Content Studio Hierarchy, Taxonomy/Collections, Cast & Assets Manager", () => {
  it("supports hierarchy type/parent/genres/cast creation, per-title Media Assets Manager, and Collections CRUD with 0 axe violations", async () => {
    useAdminSessionStore.getState().setSession({
      user: { id: "ed-1", email: "editor@tongdontv.local", status: "active" },
      accessToken: "ed-jwt",
      refreshToken: "rt-1",
      roles: ["content_editor", "reviewer_publisher"],
      mfaVerified: true,
    });

    const seriesId = "11111111-1111-4111-8111-111111111111";
    const episodeId = "22222222-2222-4222-8222-222222222222";
    const colId = "33333333-3333-4333-8333-333333333333";

    const fetchSpy = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              {
                id: seriesId,
                slug: "galaxy-chronicles",
                type: "series",
                title: "Galaxy Chronicles",
                synopsis: "Deep space",
                maturityRating: "pg13",
                genres: ["sci-fi"],
                castCrew: [{ name: "Aria Lin", role: "Creator" }],
                relatedTitleIds: [],
                editorialStatus: "draft",
                version: 1,
              },
            ],
            pagination: { total: 1, page: 1, limit: 50, pages: 1 },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              id: episodeId,
              slug: "galaxy-ep-1",
              type: "episode",
              parentTitleId: seriesId,
              title: "Galaxy Pilot",
              synopsis: "Episode 1",
              maturityRating: "pg13",
              genres: ["sci-fi", "adventure"],
              castCrew: [{ name: "Sam Park", role: "Director" }],
              relatedTitleIds: [seriesId],
              editorialStatus: "draft",
              version: 1,
            },
          }),
          { status: 201, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              {
                id: seriesId,
                slug: "galaxy-chronicles",
                type: "series",
                title: "Galaxy Chronicles",
                maturityRating: "pg13",
                editorialStatus: "draft",
                version: 1,
              },
              {
                id: episodeId,
                slug: "galaxy-ep-1",
                type: "episode",
                parentTitleId: seriesId,
                title: "Galaxy Pilot",
                maturityRating: "pg13",
                genres: ["sci-fi", "adventure"],
                editorialStatus: "draft",
                version: 1,
              },
            ],
            pagination: { total: 2, page: 1, limit: 50, pages: 1 },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              {
                id: "asset-1",
                titleId: seriesId,
                kind: "video_source",
                storageKey: "uploads/galaxy/master.mp4",
                processingStatus: "ready",
                durationSeconds: 1800,
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ data: [] }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              id: colId,
              slug: "sci-fi-essentials",
              title: "Sci-Fi Essentials",
              kind: "genre",
              sortOrder: 1,
              isActive: true,
              titleIds: [seriesId],
            },
          }),
          { status: 201, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchSpy);

    const { container } = render(
      <AdminProviders>
        <ContentStudioPage />
      </AdminProviders>,
    );

    expect(await screen.findByText("Galaxy Chronicles")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("New title type"), { target: { value: "episode" } });
    fireEvent.change(screen.getByLabelText("Parent title ID (optional)"), {
      target: { value: seriesId },
    });
    fireEvent.change(screen.getByLabelText("Title name"), { target: { value: "Galaxy Pilot" } });
    fireEvent.change(screen.getByLabelText("URL slug"), { target: { value: "galaxy-ep-1" } });
    fireEvent.change(screen.getByLabelText("Genres (comma-separated)"), {
      target: { value: "sci-fi, adventure" },
    });
    fireEvent.change(screen.getByLabelText("Cast & Crew (Name:Role per line)"), {
      target: { value: "Sam Park:Director" },
    });
    fireEvent.change(screen.getByLabelText("Related Title IDs (comma-separated UUIDs)"), {
      target: { value: seriesId },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create Draft Title" }));

    expect(await screen.findByText(/Created draft title Galaxy Pilot/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Assets Galaxy Chronicles" }));
    expect(await screen.findByText(/uploads\/galaxy\/master\.mp4/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Load Categories & Collections" }));
    fireEvent.change(screen.getByLabelText("Collection title"), {
      target: { value: "Sci-Fi Essentials" },
    });
    fireEvent.change(screen.getByLabelText("Collection slug"), {
      target: { value: "sci-fi-essentials" },
    });
    fireEvent.change(screen.getByLabelText("Collection title IDs (comma-separated UUIDs)"), {
      target: { value: seriesId },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Collection" }));
    expect(await screen.findByText("Sci-Fi Essentials")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Delete collection sci-fi-essentials" }));
    await waitFor(() => {
      expect(screen.queryByText("Sci-Fi Essentials")).not.toBeInTheDocument();
    });

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
