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

let currentPathname = "/content/import-prep";

vi.mock("next/navigation", () => ({
  useParams: () => ({}),
  usePathname: () => currentPathname,
  useSearchParams: () => new URLSearchParams(""),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

import { AdminProviders } from "@/components/admin-providers";
import ImportPrepPage from "@/app/content/import-prep/page";
import {
  buildImportPayloadRows,
  fromSearchResult,
  toCsvString,
  validatePrepItems,
} from "@/components/import/prep/prep-types";
import {
  ADMIN_NAVIGATION_TREE,
  resolveActiveLevel2,
  resolveActiveLevel3,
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
  if (typeof window.localStorage?.clear === "function") {
    window.localStorage.clear();
  }
  useAdminSessionStore.getState().clearSession();
  vi.restoreAllMocks();
  currentPathname = "/content/import-prep";
});

describe("CR-056: Media Data Preparation Panel", () => {
  it("places Data Preparation as the first Level 3 item under Content -> Import", () => {
    const contentMod = ADMIN_NAVIGATION_TREE.find((m) => m.id === "content")!;
    const importLvl2 = contentMod.level2.find((l) => l.id === "cnt-import")!;
    expect(importLvl2.level3[0]).toEqual({
      id: "cnt-imp-prep",
      label: "Data Preparation",
      href: "/content/import-prep",
    });

    const resolvedMod = resolveDockModuleByRoute("/content/import-prep");
    expect(resolvedMod.id).toBe("content");
    const resolvedLvl2 = resolveActiveLevel2(resolvedMod, "/content/import-prep");
    expect(resolvedLvl2?.id).toBe("cnt-import");
    const resolvedLvl3 = resolveActiveLevel3(resolvedLvl2!.level3, "/content/import-prep", "");
    expect(resolvedLvl3?.id).toBe("cnt-imp-prep");
  });

  it("validates duplicate slugs and exports TongdonTV-compatible CSV", () => {
    const slugs = new Set<string>();
    const a = fromSearchResult(
      {
        source: "tmdb",
        externalId: "603",
        mediaType: "movie",
        title: "The Matrix",
        year: 1999,
      },
      slugs,
    );
    const b = {
      ...fromSearchResult(
        {
          source: "tmdb",
          externalId: "604",
          mediaType: "movie",
          title: "The Matrix Reloaded",
          year: 2003,
        },
        slugs,
      ),
      slug: a.slug, // force duplicate
    };

    const validation = validatePrepItems([a, b]);
    expect(validation.get(a.key)?.valid).toBe(false);
    expect(validation.get(a.key)?.duplicateSlug).toBe(true);
    expect(validation.get(b.key)?.duplicateSlug).toBe(true);

    const fixedB = {
      ...b,
      slug: "the-matrix-reloaded-2003",
      genres: ["Action", "Sci-Fi"],
      collectionName: "The Matrix Collection",
      categoryId: "11111111-1111-4111-8111-111111111111",
      tagIds: ["22222222-2222-4222-8222-222222222222"],
      collectionIds: ["33333333-3333-4333-8333-333333333333"],
    };

    const csv = toCsvString([a, fixedB]);
    expect(csv).toContain("slug,type,title,maturityRating");
    expect(csv).toContain("Action;Sci-Fi");
    expect(csv).toContain("The Matrix Collection");

    const rows = buildImportPayloadRows([fixedB]);
    expect(rows[0]).toMatchObject({
      slug: "the-matrix-reloaded-2003",
      categoryId: "11111111-1111-4111-8111-111111111111",
      tagIds: ["22222222-2222-4222-8222-222222222222"],
      collectionIds: ["33333333-3333-4333-8333-333333333333"],
      collectionName: "The Matrix Collection",
    });
  });

  it("fetches TMDb results, stages into prep queue, bulk-assigns taxonomy, and imports directly", async () => {
    signInContentEditor();

    const catId = "11111111-1111-4111-8111-111111111111";
    const tagId = "22222222-2222-4222-8222-222222222222";
    const colId = "33333333-3333-4333-8333-333333333333";

    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("/api/v1/admin/categories")) {
        return new Response(JSON.stringify({ data: [{ id: catId, name: "Sci-Fi", slug: "sci-fi" }] }), { status: 200 });
      }
      if (url.includes("/api/v1/admin/tags")) {
        return new Response(JSON.stringify({ data: [{ id: tagId, name: "4K HDR", slug: "4k-hdr" }] }), { status: 200 });
      }
      if (url.includes("/api/v1/admin/genres")) {
        return new Response(JSON.stringify({ data: [{ id: "g1", name: "Action", slug: "action" }] }), { status: 200 });
      }
      if (url.includes("/api/v1/admin/collections")) {
        return new Response(
          JSON.stringify({ data: [{ id: colId, title: "Mind-Bending Hits", slug: "mind-bending-hits", kind: "collection", titleIds: [] }] }),
          { status: 200 },
        );
      }
      if (url.includes("/api/v1/admin/titles/import/search")) {
        return new Response(
          JSON.stringify({
            data: [
              {
                source: "tmdb",
                externalId: "27205",
                mediaType: "movie",
                title: "Inception",
                year: 2010,
                synopsis: "A thief steals secrets through dreams.",
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes("/api/v1/admin/titles/import/csv")) {
        return new Response(
          JSON.stringify({
            data: [
              {
                index: 0,
                slug: "inception-2010",
                status: "created",
                titleId: "99999999-9999-4999-8999-999999999999",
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
        <ImportPrepPage />
      </AdminProviders>,
    );

    const searchInput = await screen.findByLabelText("Search provider title");
    fireEvent.change(searchInput, { target: { value: "Inception" } });
    fireEvent.click(screen.getByRole("button", { name: /^Search$/i }));

    const resultsPanel = await screen.findByTestId("prep-search-results");
    fireEvent.click(within(resultsPanel).getByRole("button", { name: /\+ Stage/i }));

    const queueTable = await screen.findByTestId("prep-queue-table");
    expect(within(queueTable).getByDisplayValue("Inception")).toBeInTheDocument();

    // Select staged row and apply bulk category, tag, and collection
    fireEvent.click(within(queueTable).getByLabelText("Select staged Inception"));
    const toolbar = screen.getByTestId("prep-bulk-toolbar");
    fireEvent.change(within(toolbar).getByLabelText("Bulk category"), {
      target: { value: catId },
    });
    fireEvent.click(within(toolbar).getByRole("button", { name: "Apply Category" }));

    fireEvent.change(within(toolbar).getByLabelText("Bulk tag"), {
      target: { value: tagId },
    });
    fireEvent.click(within(toolbar).getByRole("button", { name: "Add Tag" }));

    fireEvent.change(within(toolbar).getByLabelText("Bulk collection"), {
      target: { value: colId },
    });
    fireEvent.click(within(toolbar).getByRole("button", { name: "Add to Collection" }));

    // Direct import
    fireEvent.click(screen.getByRole("button", { name: /Direct Import \(1 Ready\)/i }));

    await waitFor(() => {
      expect(screen.getByText(/Imported 1 title\(s\) as drafts/i)).toBeInTheDocument();
    });

    const csvCall = fetchMock.mock.calls.find(([input]) =>
      (typeof input === "string" ? input : input.toString()).includes("/api/v1/admin/titles/import/csv"),
    );
    expect(csvCall).toBeDefined();
    const body = JSON.parse(String(csvCall![1]?.body)) as { rows: Record<string, unknown>[] };
    expect(body.rows[0]).toMatchObject({
      slug: "inception-2010",
      title: "Inception",
      categoryId: catId,
      tagIds: [tagId],
      collectionIds: [colId],
      collectionName: "Mind-Bending Hits",
    });
  });
});
