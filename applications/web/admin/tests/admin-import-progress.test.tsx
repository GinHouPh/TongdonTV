import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useParams: () => ({}),
  usePathname: () => "/content/import-wizard",
  useSearchParams: () => new URLSearchParams("library=movies"),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

import { AdminProviders } from "@/components/admin-providers";
import ImportWizardPage from "@/app/content/import-wizard/page";
import { useAdminSessionStore } from "@/stores/admin-session-store";

afterEach(() => {
  cleanup();
  useAdminSessionStore.getState().clearSession();
  vi.restoreAllMocks();
});

function signInContentEditor() {
  useAdminSessionStore.getState().setSession({
    user: { id: "ed-1", email: "editor@tongdontv.local", status: "active" },
    accessToken: "editor-jwt",
    refreshToken: "rt-1",
    roles: ["content_editor", "reviewer_publisher"],
    mfaVerified: true,
  });
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const MATRIX_RESULT = {
  source: "tmdb",
  externalId: "603",
  mediaType: "movie",
  title: "The Matrix",
  year: 1999,
  synopsis: "A hacker learns the truth.",
  posterUrl: "https://image.tmdb.org/t/p/w500/matrix.jpg",
};

const CREATED_MATRIX = {
  data: {
    id: "33333333-3333-4333-8333-333333333333",
    slug: "the-matrix",
    type: "movie",
    parentTitleId: null,
    title: "The Matrix",
    synopsis: "A hacker learns the truth.",
    maturityRating: "r",
    genres: ["Action"],
    castCrew: [],
    relatedTitleIds: [],
    editorialStatus: "draft",
    publishAt: null,
    version: 1,
    importedFrom: { source: "tmdb", externalId: "603", imdbId: "tt0133093" },
  },
};

describe("Import Wizard progress & imported items indication", () => {
  it("shows active progress bar during import, completion summary, and Imported badge on search results", async () => {
    signInContentEditor();
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    let resolveImport!: (res: Response) => void;
    const pendingImport = new Promise<Response>((resolve) => {
      resolveImport = resolve;
    });

    fetchSpy.mockResolvedValueOnce(json({ data: [MATRIX_RESULT] }));
    fetchSpy.mockReturnValueOnce(pendingImport);

    const { container } = render(
      <AdminProviders>
        <ImportWizardPage />
      </AdminProviders>,
    );

    const wizard = await screen.findByTestId("tmdb-import-wizard");
    fireEvent.change(within(wizard).getByLabelText(/Search TMDb by title/i), {
      target: { value: "The Matrix" },
    });
    fireEvent.click(within(wizard).getByRole("button", { name: /Search TMDb/i }));

    const table = await within(wizard).findByTestId("metadata-import-results-table");
    fireEvent.click(within(table).getByRole("button", { name: /^Import$/i }));
    const dialog = await screen.findByTestId("import-confirm-dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /Confirm Import The Matrix/i }));

    const activeBanner = await within(wizard).findByTestId("import-progress-banner");
    expect(within(activeBanner).getByText(/Importing "The Matrix" from TMDb/i)).toBeInTheDocument();
    expect(within(activeBanner).getByRole("progressbar")).toBeInTheDocument();

    resolveImport(json(CREATED_MATRIX, 201));

    const summary = await within(wizard).findByTestId("import-progress-summary");
    expect(within(summary).getByText(/Imported "The Matrix" as draft/i)).toBeInTheDocument();
    expect(within(summary).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");

    // Search result row now clearly indicates it has been imported
    expect(within(table).getByText("Imported")).toBeInTheDocument();
    expect(within(table).getByRole("button", { name: /Re-import/i })).toBeInTheDocument();
    expect(within(table).getByRole("link", { name: /Open draft/i })).toHaveAttribute(
      "href",
      "/content/33333333-3333-4333-8333-333333333333",
    );

    // Session imported panel is shown
    const importedPanel = within(wizard).getByTestId("created-draft-links");
    expect(within(importedPanel).getByText("1 Imported")).toBeInTheDocument();
    expect(within(importedPanel).getByRole("link", { name: /Open The Matrix/i })).toBeInTheDocument();

    const axeResults = await axe.run(container);
    expect(axeResults.violations).toHaveLength(0);
  });

  it("persists imported session items across TMDb, OMDb, and CSV tabs and shows partial-failure summary", async () => {
    signInContentEditor();
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    fetchSpy.mockResolvedValueOnce(
      json({
        data: [
          {
            externalId: "603",
            status: "created",
            titleId: "55555555-5555-4555-8555-555555555555",
            title: "The Matrix",
            slug: "the-matrix",
          },
          {
            externalId: "999999",
            status: "error",
            error: "Not found",
          },
        ],
      }),
    );

    render(
      <AdminProviders>
        <ImportWizardPage />
      </AdminProviders>,
    );

    const tmdbWizard = await screen.findByTestId("tmdb-import-wizard");
    fireEvent.click(within(tmdbWizard).getByRole("tab", { name: /Bulk Import by ID/i }));
    fireEvent.change(within(tmdbWizard).getByLabelText(/TMDb IDs/i), {
      target: { value: "603\n999999" },
    });
    fireEvent.click(within(tmdbWizard).getByRole("button", { name: /Import TMDb IDs/i }));

    const summary = await within(tmdbWizard).findByTestId("import-progress-summary");
    expect(within(summary).getByText(/1 of 2 created/i)).toBeInTheDocument();
    expect(within(summary).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "50");

    // Switch to CSV tab: session imported items remain visible
    const section = screen.getByTestId("library-import-section");
    fireEvent.click(within(section).getByRole("tab", { name: /^CSV$/i }));
    const csvWizard = await screen.findByTestId("csv-import-wizard");
    const persistedPanel = within(csvWizard).getByTestId("created-draft-links");
    expect(within(persistedPanel).getByText("1 Imported")).toBeInTheDocument();
    expect(within(persistedPanel).getByRole("link", { name: /Open The Matrix/i })).toBeInTheDocument();
  });

  it("shows progress banner and imported summary for CSV import and passes axe-core", async () => {
    signInContentEditor();
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    let resolveCsv!: (res: Response) => void;
    const pendingCsv = new Promise<Response>((resolve) => {
      resolveCsv = resolve;
    });
    fetchSpy.mockReturnValueOnce(pendingCsv);

    const { container } = render(
      <AdminProviders>
        <ImportWizardPage />
      </AdminProviders>,
    );

    const section = await screen.findByTestId("library-import-section");
    fireEvent.click(within(section).getByRole("tab", { name: /^CSV$/i }));
    const csvWizard = await screen.findByTestId("csv-import-wizard");

    fireEvent.change(within(csvWizard).getByLabelText(/paste CSV content/i), {
      target: { value: "slug,type,title,maturityRating\ninception,movie,Inception,pg13" },
    });
    fireEvent.click(within(csvWizard).getByRole("button", { name: /Preview CSV/i }));
    const preview = await within(csvWizard).findByTestId("csv-preview");
    fireEvent.click(within(preview).getByRole("button", { name: /Import 1 Title/i }));

    const activeBanner = await within(csvWizard).findByTestId("import-progress-banner");
    expect(within(activeBanner).getByText(/Importing 1 CSV title/i)).toBeInTheDocument();

    resolveCsv(
      json({
        data: [
          {
            index: 0,
            slug: "inception",
            status: "created",
            titleId: "77777777-7777-4777-8777-777777777777",
          },
        ],
      }),
    );

    const summary = await within(csvWizard).findByTestId("import-progress-summary");
    expect(within(summary).getByText(/CSV import complete: 1 of 1 created/i)).toBeInTheDocument();
    const importedPanel = within(csvWizard).getByTestId("created-draft-links");
    expect(within(importedPanel).getByRole("link", { name: /Open Inception/i })).toHaveAttribute(
      "href",
      "/content/77777777-7777-4777-8777-777777777777",
    );

    await waitFor(async () => {
      const axeResults = await axe.run(container);
      expect(axeResults.violations).toHaveLength(0);
    });
  });
});
