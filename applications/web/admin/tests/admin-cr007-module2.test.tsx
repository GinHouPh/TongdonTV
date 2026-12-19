import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/content",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

import { AdminProviders } from "@/components/admin-providers";
import ContentStudioPage from "@/app/content/page";
import { CreateTitleForm } from "@/components/import/create-title-form";
import { MEDIA_LIBRARIES } from "@/lib/content-helpers";
import { useAdminSessionStore } from "@/stores/admin-session-store";

afterEach(() => {
  cleanup();
  useAdminSessionStore.getState().clearSession();
  window.history.replaceState(null, "", "/");
  vi.restoreAllMocks();
});

const seriesId = "11111111-1111-4111-8111-111111111111";
const episodeId = "22222222-2222-4222-8222-222222222222";
const colId = "33333333-3333-4333-8333-333333333333";

function signInEditor() {
  useAdminSessionStore.getState().setSession({
    user: { id: "ed-1", email: "editor@tongdontv.local", status: "active" },
    accessToken: "ed-jwt",
    refreshToken: "rt-1",
    roles: ["content_editor", "reviewer_publisher"],
    mfaVerified: true,
  });
}

function jsonResponse(body: object, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const SERIES_ROW = {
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
};

const EPISODE_CREATED = {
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
};

describe("CR-007 Module 2: Content Studio Hierarchy, Taxonomy/Collections, Cast & Assets Manager", () => {
  it("creates hierarchy drafts from the standalone create form (moved off the library page)", async () => {
    signInEditor();
    const fetchSpy = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ data: { ...EPISODE_CREATED } }, 201));
    vi.stubGlobal("fetch", fetchSpy);

    const tvLibrary = MEDIA_LIBRARIES.find((l) => l.id === "tv")!;
    const { container } = render(
      <AdminProviders>
        <CreateTitleForm library={tvLibrary} />
      </AdminProviders>,
    );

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
    expect(screen.getByTestId("created-draft-link")).toHaveTextContent("Open Galaxy Pilot");

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  }, 30000);

  it("supports Collections CRUD on the library page with 0 axe violations", async () => {
    signInEditor();

    const fetchSpy = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse({
          data: [SERIES_ROW],
          pagination: { total: 1, page: 1, limit: 50, pages: 1 },
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ data: [] }))
      .mockResolvedValueOnce(
        jsonResponse(
          {
            data: {
              id: colId,
              slug: "sci-fi-essentials",
              title: "Sci-Fi Essentials",
              kind: "genre",
              sortOrder: 1,
              isActive: true,
              titleIds: [seriesId],
            },
          },
          201,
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

    expect(screen.getByRole("link", { name: "Edit Galaxy Chronicles" })).toHaveAttribute(
      "href",
      `/content/${seriesId}`,
    );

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
  }, 30000);
});
