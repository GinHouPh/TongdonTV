import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/content",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

import { AdminProviders } from "@/components/admin-providers";
import { CreateTitleForm } from "@/components/import/create-title-form";
import { ADMIN_NAVIGATION_TREE } from "@/lib/admin-navigation";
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

  // CR-036: standalone Categories & Collections page removed from both the
  // file tree and the nav tree; taxonomy is now assigned per item on the
  // shared /content/[id] editor (covered by admin-cr016-content-edit.test.tsx).
  it("exposes no standalone Categories & Collections nav entry (CR-036)", () => {
    const content = ADMIN_NAVIGATION_TREE.find((m) => m.id === "content")!;
    const allHrefs: string[] = [];
    const allLabels: string[] = [];
    for (const level2 of content.level2) {
      allHrefs.push(level2.href);
      allLabels.push(level2.label);
      for (const level3 of level2.level3 ?? []) {
        allHrefs.push(level3.href);
        allLabels.push(level3.label);
      }
    }
    // CR-037: no standalone level-2 Collections entry; per-library level-3
    // entries (?from=) replace it (bare href never appears as a nav target).
    expect(allHrefs.some((h) => h === "/content/collections")).toBe(false);
    expect(allLabels.some((l) => l === "Categories & Collections")).toBe(false);
  });
});
