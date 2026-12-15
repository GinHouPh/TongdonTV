import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminProviders } from "@/components/admin-providers";
import ExperienceBuilderPage from "@/app/experience/studio/page";
import ExperiencePagesManagerPage from "@/app/experience/pages/page";
import ExperienceAppearancePage from "@/app/experience/appearance/page";
import { useAdminSessionStore } from "@/stores/admin-session-store";

vi.mock("next/navigation", () => ({
  usePathname: () => "/experience",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

afterEach(() => {
  cleanup();
  useAdminSessionStore.getState().clearSession();
  window.history.replaceState(null, "", "/");
  vi.restoreAllMocks();
});

function signInEditor() {
  useAdminSessionStore.getState().setSession({
    user: { id: "ed-1", email: "editor@tongdontv.local", status: "active" },
    accessToken: "editor-jwt",
    refreshToken: "rt-1",
    roles: ["content_editor"],
    mfaVerified: true,
  });
}

function jsonOk(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function resolveFetchUrl(input: string | URL | Request): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

describe("TASK-060 CR-017 App Experience SDUI Admin Views", () => {
  it("supports typed SDUI sections, Title/Collection picker, DR-002 draft badges, version rollback, and 0 axe violations on /experience", async () => {
    window.history.replaceState(null, "", "/experience?platform=web&pageSlug=home");
    signInEditor();

    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = resolveFetchUrl(input);
      const method = init?.method ?? "GET";
      if (url.includes("/api/v1/admin/experience/history")) {
        return jsonOk({
          data: [
            {
              id: "ver-2",
              pageSlug: "home",
              platform: "web",
              status: "published",
              version: 2,
              publishedAt: "2026-12-14T09:00:00Z",
              createdAt: "2026-12-14T09:00:00Z",
            },
            {
              id: "ver-1",
              pageSlug: "home",
              platform: "web",
              status: "published",
              version: 1,
              publishedAt: "2026-12-14T08:00:00Z",
              createdAt: "2026-12-14T08:00:00Z",
            },
          ],
        });
      }
      if (url.includes("/api/v1/admin/experience/pages")) {
        return jsonOk({
          data: [
            {
              pageSlug: "home",
              platform: "web",
              status: "published",
              version: 2,
              sectionCount: 1,
              publishedAt: "2026-12-14T09:00:00Z",
            },
          ],
        });
      }
      if (url.includes("/api/v1/admin/experience/rollback") && method === "POST") {
        return jsonOk({
          id: "ver-3",
          pageSlug: "home",
          platform: "web",
          status: "published",
          version: 3,
          hero: null,
          sections: [
            {
              id: "sec-1",
              type: "collection_rail",
              title: "Restored Classics",
              cardStyle: "portrait",
              items: [],
            },
          ],
          rails: [],
        });
      }
      if (url.includes("/api/v1/admin/experience")) {
        return jsonOk({
          id: "ver-2",
          pageSlug: "home",
          platform: "web",
          status: "published",
          version: 2,
          hero: { titleId: "11111111-1111-4111-8111-111111111111" },
          sections: [
            {
              id: "sec-1",
              type: "collection_rail",
              title: "Featured Movies",
              cardStyle: "landscape_16_9",
              collectionId: "col-1",
              items: [
                {
                  id: "22222222-2222-4222-8222-222222222222",
                  slug: "draft-hidden-gem",
                  type: "movie",
                  title: "Draft Hidden Gem",
                  maturityRating: "pg13",
                },
              ],
            },
          ],
          rails: [],
        });
      }
      if (url.includes("/api/v1/admin/collections")) {
        return jsonOk({
          data: [
            {
              id: "col-1",
              slug: "curated-picks",
              title: "Curated Picks",
              kind: "curated",
              sortOrder: 0,
              isActive: true,
              titleIds: ["22222222-2222-4222-8222-222222222222"],
            },
          ],
        });
      }
      if (url.includes("/api/v1/admin/titles")) {
        return jsonOk({
          data: [
            {
              id: "11111111-1111-4111-8111-111111111111",
              slug: "stellar-drift",
              type: "movie",
              title: "Stellar Drift",
              maturityRating: "pg13",
              editorialStatus: "published",
            },
            {
              id: "22222222-2222-4222-8222-222222222222",
              slug: "draft-hidden-gem",
              type: "movie",
              title: "Draft Hidden Gem",
              maturityRating: "pg",
              editorialStatus: "draft",
            },
          ],
          pagination: { total: 2, page: 1, limit: 50, pages: 1 },
        });
      }
      return jsonOk({});
    });

    const { container } = render(
      <AdminProviders>
        <ExperienceBuilderPage />
      </AdminProviders>,
    );

    expect((await screen.findAllByText(/Curated Picks/i)).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Draft Hidden Gem/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Unpublished \(DR-002\)/i).length).toBeGreaterThan(0);

    // Version history & rollback trigger
    const restoreButtons = await screen.findAllByRole("button", { name: /Restore/i });
    expect(restoreButtons.length).toBeGreaterThan(0);
    fireEvent.click(restoreButtons[0]!);
    expect((await screen.findAllByText(/Restored Classics/i)).length).toBeGreaterThan(0);
    expect(fetchMock).toHaveBeenCalled();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("manages multi-page slugs and cross-client navigation links on /experience/pages with 0 axe violations", async () => {
    signInEditor();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = resolveFetchUrl(input);
      const method = init?.method ?? "GET";
      if (url.includes("/api/v1/admin/experience/pages")) {
        return jsonOk({
          data: [
            {
              pageSlug: "home",
              platform: "web",
              status: "published",
              version: 1,
              sectionCount: 3,
              publishedAt: "2026-12-14T08:00:00Z",
            },
            {
              pageSlug: "movies",
              platform: "web",
              status: "draft",
              version: 1,
              sectionCount: 2,
              publishedAt: null,
            },
          ],
        });
      }
      if (url.includes("/api/v1/admin/experience/navigation")) {
        if (method === "PUT") {
          return jsonOk({
            id: "nav-2",
            platform: "all",
            status: "published",
            version: 2,
            items: [
              {
                id: "nav-home",
                label: "Home",
                targetPageSlug: "home",
                sortOrder: 0,
                isActive: true,
                platforms: ["web", "tv"],
              },
              {
                id: "nav-movies",
                label: "Movies",
                targetPageSlug: "movies",
                sortOrder: 1,
                isActive: true,
                platforms: ["web", "mobile"],
              },
            ],
          });
        }
        return jsonOk({
          id: "nav-1",
          platform: "all",
          status: "published",
          version: 1,
          items: [
            {
              id: "nav-home",
              label: "Home",
              targetPageSlug: "home",
              sortOrder: 0,
              isActive: true,
              platforms: ["web", "tv"],
            },
          ],
        });
      }
      return jsonOk({});
    });

    const { container } = render(
      <AdminProviders>
        <ExperiencePagesManagerPage />
      </AdminProviders>,
    );

    expect((await screen.findAllByText(/movies/i)).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Add Navigation Link" }));
    fireEvent.click(screen.getByRole("button", { name: "Publish Navigation" }));
    expect(await screen.findByText(/Navigation menu published/i)).toBeInTheDocument();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("configures theme presets and scheduled popups on /experience/appearance with 0 axe violations", async () => {
    signInEditor();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = resolveFetchUrl(input);
      const method = init?.method ?? "GET";
      if (url.includes("/api/v1/admin/experience/appearance")) {
        if (method === "PUT") {
          return jsonOk({
            id: "app-2",
            platform: "all",
            status: "published",
            version: 2,
            theme: {
              presetName: "Editorial Crimson Dark",
              accentColor: "#D90429",
              surfaceMode: "dark",
              bannerText: "Winter Film Festival",
            },
            popups: [
              {
                id: "pop-1",
                title: "Premiere Pass",
                message: "Watch in 4K tonight.",
                ctaLabel: "Upgrade",
                ctaHref: "/plans",
                validFrom: null,
                validUntil: null,
                isActive: true,
              },
            ],
          });
        }
        return jsonOk({
          id: "app-1",
          platform: "all",
          status: "draft",
          version: 1,
          theme: {
            presetName: "Editorial Crimson Dark",
            accentColor: "#D90429",
            surfaceMode: "dark",
            bannerText: "Early Access",
          },
          popups: [],
        });
      }
      return jsonOk({});
    });

    const { container } = render(
      <AdminProviders>
        <ExperienceAppearancePage />
      </AdminProviders>,
    );

    expect(await screen.findByDisplayValue("Early Access")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add Popup Modal" }));
    fireEvent.click(screen.getByRole("button", { name: "Publish Appearance" }));
    expect(await screen.findByText(/Appearance & popups published/i)).toBeInTheDocument();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
