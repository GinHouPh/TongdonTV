import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

let mockSearch = "";
let mockPathname = "/content/live/create";

vi.mock("next/navigation", () => ({
  useParams: () => ({}),
  usePathname: () => mockPathname,
  useSearchParams: () => new URLSearchParams(mockSearch),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

import { AdminProviders } from "@/components/admin-providers";
import CreateLiveTvChannelPage from "@/app/content/live/create/page";
import NewTitlePage from "@/app/content/new/page";
import { useAdminSessionStore } from "@/stores/admin-session-store";

afterEach(() => {
  cleanup();
  mockSearch = "";
  mockPathname = "/content/live/create";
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

const CATEGORY_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const COLLECTION_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const TAG_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const CREATED_ID = "ffffffff-ffff-4fff-8fff-ffffffffffff";

const CATEGORIES = [
  { id: CATEGORY_ID, name: "News & Current Affairs", slug: "news", parentId: null, description: null },
];
const COLLECTIONS = [
  {
    id: COLLECTION_ID,
    slug: "news-picks",
    title: "News Picks",
    kind: "manual",
    sortOrder: 1,
    isActive: true,
    titleIds: [],
  },
];
const GENRES = [
  { id: "genre-1", name: "News", slug: "news", description: null },
  { id: "genre-2", name: "Drama", slug: "drama", description: null },
];
const TAGS = [{ id: TAG_ID, name: "Featured", slug: "featured" }];

interface FetchOptions {
  failTaxonomy?: boolean;
  failCreate?: boolean;
}

function installFetch(options: FetchOptions = {}) {
  let taxonomyFailed = false;
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const method = (init?.method ?? "GET").toUpperCase();

    if (method === "GET" && url.includes("/api/v1/admin/categories")) {
      if (options.failTaxonomy && !taxonomyFailed) {
        taxonomyFailed = true;
        return json({ error: { code: "ERR_INTERNAL", message: "Taxonomy unavailable" } }, 500);
      }
      return json({ data: CATEGORIES });
    }
    if (method === "GET" && url.includes("/api/v1/admin/collections")) {
      return json({ data: COLLECTIONS });
    }
    if (method === "GET" && url.includes("/api/v1/admin/genres")) {
      return json({ data: GENRES });
    }
    if (method === "GET" && url.includes("/api/v1/admin/tags")) {
      return json({ data: TAGS });
    }
    if (method === "POST" && url.includes("/api/v1/admin/titles")) {
      if (options.failCreate) {
        return json(
          { error: { code: "ERR_VALIDATION", message: "Genre News is not managed" } },
          400,
        );
      }
      return json(
        {
          data: {
            id: CREATED_ID,
            slug: "tongdon-news",
            type: "live_tv",
            title: "Tongdon News",
            maturityRating: "pg13",
            editorialStatus: "draft",
            version: 1,
          },
        },
        201,
      );
    }
    return json({ data: [] });
  });
}

function renderCreatePage() {
  return render(
    <AdminProviders>
      <CreateLiveTvChannelPage />
    </AdminProviders>,
  );
}

describe("CR-042 Live TV Create Channel & Stream screen", () => {
  it("creates a channel with channel/stream fields and assign-only taxonomy and passes axe", async () => {
    signInContentEditor();
    const fetchSpy = installFetch();
    const { container } = renderCreatePage();

    expect(await screen.findByTestId("live-tv-create-page")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "+ News" })).toBeInTheDocument();

    // Links to the Live TV-scoped taxonomy management pages.
    expect(
      screen.getByRole("link", { name: "Manage Live TV collections" }),
    ).toHaveAttribute("href", "/content/collections?from=live");
    expect(screen.getByRole("link", { name: "Manage Live TV genres" })).toHaveAttribute(
      "href",
      "/content/genres?from=live",
    );
    expect(screen.getByRole("link", { name: "Manage Live TV tags" })).toHaveAttribute(
      "href",
      "/content/tags?from=live",
    );

    // Auto-slug from the channel name until the slug is edited manually.
    fireEvent.change(screen.getByLabelText("Channel name"), {
      target: { value: "Tongdon News" },
    });
    expect(screen.getByLabelText("URL slug")).toHaveValue("tongdon-news");
    fireEvent.change(screen.getByLabelText("Channel number"), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText("Stream URL"), {
      target: { value: "https://stream.tongdontv.local/live/news.m3u8" },
    });
    fireEvent.change(screen.getByLabelText("Synopsis"), {
      target: { value: "24/7 rolling news." },
    });
    fireEvent.change(screen.getByLabelText("Category"), {
      target: { value: CATEGORY_ID },
    });
    fireEvent.click(screen.getByLabelText("News Picks"));

    // Ordered genres: first clicked becomes the public guide category.
    expect(screen.getByTestId("live-tv-guide-category")).toHaveTextContent(
      "public guide category falls back to Live",
    );
    fireEvent.click(screen.getByRole("button", { name: "+ News" }));
    fireEvent.click(screen.getByRole("button", { name: "+ Drama" }));
    expect(screen.getByRole("button", { name: "✓ 1. News" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "✓ 2. Drama" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByTestId("live-tv-guide-category")).toHaveTextContent("Guide category: News");
    expect(screen.getByTestId("live-tv-guide-category")).toHaveTextContent(
      "Order: News → Drama",
    );

    fireEvent.click(screen.getByRole("button", { name: "+ Featured" }));

    fireEvent.click(screen.getByRole("button", { name: "Create Channel" }));

    expect(await screen.findByText(/Created Live TV channel Tongdon News/i)).toBeInTheDocument();
    const result = await screen.findByTestId("live-tv-created-channel");
    expect(within(result).getByRole("link", { name: "Edit channel" })).toHaveAttribute(
      "href",
      `/content/${CREATED_ID}`,
    );
    expect(within(result).getByRole("link", { name: "Open schedule" })).toHaveAttribute(
      "href",
      `/content/live/schedule?channel=${CREATED_ID}`,
    );
    expect(within(result).getByRole("link", { name: "Back to Live TV" })).toHaveAttribute(
      "href",
      "/content/live",
    );

    const postCall = fetchSpy.mock.calls.find(([input, init]) =>
      String(input).includes("/api/v1/admin/titles") && (init?.method ?? "") === "POST",
    );
    expect(postCall).toBeDefined();
    const body = JSON.parse(String((postCall?.[1] as RequestInit)?.body));
    expect(body).toEqual({
      slug: "tongdon-news",
      type: "live_tv",
      title: "Tongdon News",
      synopsis: "24/7 rolling news.",
      maturityRating: "pg13",
      channelNumber: "2",
      streamUrl: "https://stream.tongdontv.local/live/news.m3u8",
      genres: ["News", "Drama"],
      categoryId: CATEGORY_ID,
      collectionIds: [COLLECTION_ID],
      tagIds: [TAG_ID],
    });

    const axeResults = await axe.run(container);
    expect(axeResults.violations).toHaveLength(0);
  }, 30000);

  it("validates required fields and http(s) stream URLs before calling the API", async () => {
    signInContentEditor();
    const fetchSpy = installFetch();
    renderCreatePage();

    await screen.findByRole("button", { name: "+ News" });

    fireEvent.click(screen.getByRole("button", { name: "Create Channel" }));
    expect(await screen.findByText("Channel name and URL slug are required.")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Channel name"), {
      target: { value: "Tongdon Cinema" },
    });
    expect(screen.getByLabelText("URL slug")).toHaveValue("tongdon-cinema");
    fireEvent.change(screen.getByLabelText("Stream URL"), {
      target: { value: "rtmp://stream.tongdontv.local/live" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create Channel" }));
    expect(
      await screen.findByText("Stream URL must be a valid http(s) URL."),
    ).toBeInTheDocument();

    const posts = fetchSpy.mock.calls.filter(([, init]) => init?.method === "POST");
    expect(posts).toHaveLength(0);
  });

  it("shows a taxonomy load error with retry and surfaces create API errors", async () => {
    signInContentEditor();
    installFetch({ failTaxonomy: true, failCreate: true });
    renderCreatePage();

    expect(await screen.findByText("Taxonomy unavailable")).toBeInTheDocument();
    const retry = screen.getByRole("button", { name: "Retry taxonomy" });
    fireEvent.click(retry);
    expect(await screen.findByRole("button", { name: "+ News" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Channel name"), {
      target: { value: "Tongdon News" },
    });
    fireEvent.click(screen.getByRole("button", { name: "+ News" }));
    fireEvent.click(screen.getByRole("button", { name: "Create Channel" }));
    expect(
      await screen.findByText("Genre News is not managed"),
    ).toBeInTheDocument();
  });

  it("renders the dedicated screen for the legacy /content/new?library=live route", async () => {
    signInContentEditor();
    mockPathname = "/content/new";
    mockSearch = "library=live";
    installFetch();
    render(
      <AdminProviders>
        <NewTitlePage />
      </AdminProviders>,
    );

    expect(await screen.findByTestId("live-tv-create-page")).toBeInTheDocument();
    expect(screen.queryByTestId("create-title-form")).not.toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Create Channel & Stream" })).toBeInTheDocument();
  });
});
