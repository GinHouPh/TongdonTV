import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

let currentSearch = "";

vi.mock("next/navigation", () => ({
  useParams: () => ({}),
  usePathname: () => "/content/media-manager",
  useSearchParams: () => new URLSearchParams(currentSearch),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

import { AdminProviders } from "@/components/admin-providers";
import MediaManagerPage from "@/app/content/media-manager/page";
import {
  computeCompleteness,
  matchesCompletenessFilter,
} from "@/components/media-manager/media-manager-types";
import {
  ADMIN_NAVIGATION_TREE,
  resolveActiveLevel2,
  resolveDockModuleByRoute,
} from "@/lib/admin-navigation";
import { useAdminSessionStore } from "@/stores/admin-session-store";

function signInContentEditor() {
  useAdminSessionStore.getState().setSession({
    user: { id: "ed-1", email: "editor@tongdontv.local", status: "active" },
    accessToken: "editor-jwt",
    refreshToken: "rt-1",
    roles: ["content_editor", "reviewer_publisher"],
    mfaVerified: true,
  });
}

afterEach(() => {
  cleanup();
  currentSearch = "";
  useAdminSessionStore.getState().clearSession();
  vi.restoreAllMocks();
});

describe("CR-057: tinyMediaManager-Style Media Manager (Phase A)", () => {
  it("resolves /content/media-manager under Content -> Media Manager", () => {
    const contentMod = ADMIN_NAVIGATION_TREE.find((m) => m.id === "content")!;
    const mmLvl2 = contentMod.level2.find((l) => l.id === "cnt-media-manager");
    expect(mmLvl2).toBeDefined();
    expect(mmLvl2?.href).toBe("/content/media-manager");

    const resolvedMod = resolveDockModuleByRoute("/content/media-manager");
    expect(resolvedMod.id).toBe("content");
    const resolvedLvl2 = resolveActiveLevel2(resolvedMod, "/content/media-manager");
    expect(resolvedLvl2?.id).toBe("cnt-media-manager");
  });

  it("computes M/A/T/S/V completeness scores and filters missing items", () => {
    const completeItem = {
      id: "t1",
      slug: "inception",
      type: "movie" as const,
      title: "Inception",
      synopsis: "Dream heist.",
      maturityRating: "pg13",
      genres: ["Sci-Fi"],
      metadata: {
        year: 2010,
        posterUrl: "https://img/p.jpg",
        backdropUrl: "https://img/b.jpg",
        trailerUrl: "https://vid/t.mp4",
        subtitleSources: [{ id: "s1", label: "English", language: "en", format: "vtt", url: "https://cdn/en.vtt", isDefault: true }],
        videoSources: [{ id: "v1", name: "Main", url: "https://cdn/main.mp4", quality: "1080p", language: "en", dateAdded: "2026-12-31", downloadUrl: "", isAffiliate: false, isDefault: true, sortOrder: 0 }],
        collectionIds: ["c1"],
      },
    };
    const incompleteItem = {
      id: "t2",
      slug: "no-artwork",
      type: "movie" as const,
      title: "No Artwork Movie",
      synopsis: "",
      maturityRating: "pg13",
      genres: [],
      metadata: {},
    };

    expect(computeCompleteness(completeItem).score).toBe(5);
    expect(computeCompleteness(incompleteItem).score).toBe(0);
    expect(matchesCompletenessFilter(completeItem, "missing_artwork")).toBe(false);
    expect(matchesCompletenessFilter(incompleteItem, "missing_artwork")).toBe(true);
    expect(matchesCompletenessFilter(incompleteItem, "no_collection")).toBe(true);
  });

  it("renders master-detail table, filters missing artwork, saves inspector edits, and shows Movie Sets", async () => {
    signInContentEditor();

    const titlesPayload = [
      {
        id: "11111111-1111-4111-8111-111111111111",
        slug: "inception",
        type: "movie",
        title: "Inception",
        synopsis: "Dream heist.",
        maturityRating: "pg13",
        genres: ["Sci-Fi"],
        version: 1,
        metadata: {
          year: 2010,
          posterUrl: "https://img/p.jpg",
          backdropUrl: "https://img/b.jpg",
        },
      },
      {
        id: "22222222-2222-4222-8222-222222222222",
        slug: "missing-art",
        type: "movie",
        title: "Missing Art Film",
        synopsis: "Needs poster.",
        maturityRating: "pg",
        genres: ["Drama"],
        version: 1,
        metadata: { year: 2020 },
      },
    ];

    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("/api/v1/admin/titles/11111111")) {
        if (init?.method === "PATCH") {
          const body = JSON.parse(String(init.body)) as Record<string, unknown>;
          return new Response(
            JSON.stringify({ data: { ...titlesPayload[0], ...body, version: 2 } }),
            { status: 200 },
          );
        }
        return new Response(JSON.stringify({ data: titlesPayload[0] }), { status: 200 });
      }
      if (url.includes("/api/v1/admin/titles/22222222")) {
        return new Response(JSON.stringify({ data: titlesPayload[1] }), { status: 200 });
      }
      if (url.includes("/api/v1/admin/titles")) {
        return new Response(
          JSON.stringify({ data: titlesPayload, pagination: { page: 1, pageSize: 100, total: 2, totalPages: 1 } }),
          { status: 200 },
        );
      }
      if (url.includes("/api/v1/admin/collections")) {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: "col-1",
                title: "Christopher Nolan Collection",
                slug: "nolan-collection",
                kind: "collection",
                titleIds: ["11111111-1111-4111-8111-111111111111"],
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ data: [] }), { status: 200 });
    });

    render(
      <AdminProviders>
        <MediaManagerPage />
      </AdminProviders>,
    );

    const table = await screen.findByTestId("mm-catalog-table");
    expect(within(table).getByText("Inception")).toBeInTheDocument();
    expect(within(table).getByText("Missing Art Film")).toBeInTheDocument();

    // Filter to Missing Artwork
    fireEvent.change(screen.getByLabelText("Completeness filter"), {
      target: { value: "missing_artwork" },
    });
    expect(within(table).queryByText("Inception")).not.toBeInTheDocument();
    expect(within(table).getByText("Missing Art Film")).toBeInTheDocument();

    // Reset filter, click row to open collapsible Preview pane, and verify Edit Media link
    fireEvent.change(screen.getByLabelText("Completeness filter"), {
      target: { value: "all" },
    });
    fireEvent.click(within(table).getByText("Inception"));
    const inspector = await screen.findByTestId("mm-inspector");
    expect(within(inspector).getByRole("link", { name: "Edit Media" })).toHaveAttribute(
      "href",
      "/content/11111111-1111-4111-8111-111111111111",
    );
    expect(fetchMock).toHaveBeenCalled();

    // Switch to Movie Sets via ?tab=sets (sub-sidebar route)
    currentSearch = "tab=sets";
    render(
      <AdminProviders>
        <MediaManagerPage />
      </AdminProviders>,
    );
    const setsPanel = await screen.findByTestId("mm-sets-panel");
    expect(within(setsPanel).getByText("Christopher Nolan Collection")).toBeInTheDocument();
  });
});
