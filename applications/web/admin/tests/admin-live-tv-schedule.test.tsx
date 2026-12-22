import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

let mockChannelParam = "";

vi.mock("next/navigation", () => ({
  useParams: () => ({}),
  usePathname: () => "/content/live/schedule",
  useSearchParams: () =>
    new URLSearchParams(mockChannelParam ? { channel: mockChannelParam } : {}),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

import { AdminProviders } from "@/components/admin-providers";
import LiveTvSchedulePage from "@/app/content/live/schedule/page";
import { useAdminSessionStore } from "@/stores/admin-session-store";

afterEach(() => {
  cleanup();
  mockChannelParam = "";
  useAdminSessionStore.getState().clearSession();
  window.history.replaceState(null, "", "/");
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

const NEWS_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CINEMA_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const CHANNELS = [
  {
    id: NEWS_ID,
    slug: "tongdon-news",
    type: "live_tv",
    title: "Tongdon News",
    channelNumber: "2",
    maturityRating: "pg",
    genres: ["News"],
    editorialStatus: "published",
    version: 1,
  },
  {
    id: CINEMA_ID,
    slug: "tongdon-cinema",
    type: "live_tv",
    title: "Tongdon Cinema",
    channelNumber: "3",
    maturityRating: "pg13",
    genres: ["Movies"],
    editorialStatus: "published",
    version: 1,
  },
];

function newsSchedule() {
  return {
    channelId: NEWS_ID,
    slug: "tongdon-news",
    name: "Tongdon News",
    channelNumber: "2",
    streamUrl: "https://stream.tongdontv.local/live/tongdon-news.m3u8",
    category: "News",
    genres: ["News"],
    artworkUrl: null,
    programmes: [
      {
        id: "prog-1",
        title: "Morning Bulletin",
        description: "Headlines",
        episode: "Bulletin 1",
        start: "2026-12-22T08:00:00.000Z",
        end: "2026-12-22T09:00:00.000Z",
        isMovie: false,
      },
    ],
  };
}

function cinemaSchedule() {
  return {
    channelId: CINEMA_ID,
    slug: "tongdon-cinema",
    name: "Tongdon Cinema",
    channelNumber: "3",
    streamUrl: "https://stream.tongdontv.local/live/tongdon-cinema.m3u8",
    category: "Movies",
    genres: ["Movies", "Drama"],
    artworkUrl: null,
    programmes: [
      {
        id: "prog-2",
        title: "Feature Film",
        description: "Evening movie",
        episode: null,
        start: "2026-12-22T20:00:00.000Z",
        end: "2026-12-22T22:00:00.000Z",
        isMovie: true,
      },
    ],
  };
}

interface ScheduleFixture {
  channelId: string;
  slug: string;
  name: string;
  channelNumber: string | null;
  streamUrl: string | null;
  category: string;
  genres: string[];
  artworkUrl: string | null;
  programmes: Array<{
    id: string;
    title: string;
    description: string;
    episode: string | null;
    start: string;
    end: string;
    isMovie: boolean;
  }>;
}

interface FetchOptions {
  channels?: unknown[];
  schedules?: Record<string, ScheduleFixture>;
  failSchedule?: boolean;
  failPut?: boolean;
}

function installFetch(options: FetchOptions = {}) {
  const schedules: Record<string, ScheduleFixture> = {
    ...(options.schedules ?? {
      [NEWS_ID]: newsSchedule(),
      [CINEMA_ID]: cinemaSchedule(),
    }),
  };
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const method = (init?.method ?? "GET").toUpperCase();

    if (method === "GET" && url.includes("/api/v1/admin/titles")) {
      const channels = options.channels ?? CHANNELS;
      return json({
        data: channels,
        pagination: { total: channels.length, page: 1, limit: 100, pages: 1 },
      });
    }

    if (method === "GET" && url.includes("/api/v1/admin/live-tv/schedule")) {
      if (options.failSchedule) {
        return json({ error: { code: "ERR_INTERNAL", message: "Schedule unavailable" } }, 500);
      }
      const channelId = new URL(url, "http://localhost").searchParams.get("channelId") ?? "";
      const schedule = schedules[channelId];
      if (!schedule) {
        return json({ error: { code: "ERR_NOT_FOUND", message: "Live TV channel not found" } }, 404);
      }
      return json({ data: schedule });
    }

    if (method === "PUT" && url.includes("/api/v1/admin/live-tv/schedule")) {
      if (options.failPut) {
        return json(
          { error: { code: "ERR_VALIDATION", message: "Programme end must be after start" } },
          400,
        );
      }
      const body = JSON.parse(String((init as RequestInit | undefined)?.body ?? "{}")) as {
        channelId: string;
        programmes: Array<{
          title: string;
          description?: string;
          episode?: string | null;
          start: string;
          end: string;
          isMovie?: boolean;
        }>;
      };
      const base = schedules[body.channelId] ?? newsSchedule();
      const saved: ScheduleFixture = {
        ...base,
        programmes: body.programmes.map((programme, index) => ({
          id: `saved-${index}`,
          title: programme.title,
          description: programme.description ?? "",
          episode: programme.episode ?? null,
          start: programme.start,
          end: programme.end,
          isMovie: Boolean(programme.isMovie),
        })),
      };
      schedules[body.channelId] = saved;
      return json({ data: saved });
    }

    return json({ data: [] });
  });
}

function renderPage() {
  return render(
    <AdminProviders>
      <LiveTvSchedulePage />
    </AdminProviders>,
  );
}

describe("CR-041 Live TV Schedule & EPG editor", () => {
  it("loads channels and schedule, edits/adds/removes programmes, saves via PUT and passes axe", async () => {
    signInContentEditor();
    const fetchSpy = installFetch();
    const { container } = renderPage();

    const select = await screen.findByRole("combobox", { name: "Channel" });
    expect(within(select).getByRole("option", { name: "2 - Tongdon News" })).toBeInTheDocument();
    expect(
      within(select).getByRole("option", { name: "3 - Tongdon Cinema" }),
    ).toBeInTheDocument();
    expect(select).toHaveValue(NEWS_ID);

    expect(await screen.findByLabelText("Programme 1 title")).toHaveValue("Morning Bulletin");
    expect(screen.getByLabelText("Programme 1 episode")).toHaveValue("Bulletin 1");
    expect(screen.getByLabelText("Programme 1 description")).toHaveValue("Headlines");
    expect(screen.getByLabelText("Programme 1 is a movie")).not.toBeChecked();
    expect(screen.getByTestId("live-tv-channel-meta")).toHaveTextContent("News");
    expect(screen.getByRole("link", { name: "Edit channel" })).toHaveAttribute(
      "href",
      `/content/${NEWS_ID}`,
    );

    // Edit the existing row.
    fireEvent.change(screen.getByLabelText("Programme 1 title"), {
      target: { value: "Midnight Bulletin" },
    });
    fireEvent.change(screen.getByLabelText("Programme 1 description"), {
      target: { value: "Late headlines" },
    });
    fireEvent.click(screen.getByLabelText("Programme 1 is a movie"));

    // Add a row then remove it (covers both actions).
    fireEvent.click(screen.getByRole("button", { name: "Add programme" }));
    expect(await screen.findByLabelText("Programme 2 title")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove programme 2" }));
    await waitFor(() =>
      expect(screen.queryByLabelText("Programme 2 title")).not.toBeInTheDocument(),
    );

    // Add it back and fill it in.
    fireEvent.click(screen.getByRole("button", { name: "Add programme" }));
    const secondTitle = await screen.findByLabelText("Programme 2 title");
    fireEvent.change(secondTitle, { target: { value: "Late News" } });
    fireEvent.change(screen.getByLabelText("Programme 2 start"), {
      target: { value: "2026-12-22T10:00" },
    });
    fireEvent.change(screen.getByLabelText("Programme 2 end"), {
      target: { value: "2026-12-22T11:00" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Save schedule" }));

    await waitFor(() =>
      expect(
        screen.getByText(/Saved 2 programme\(s\) for Tongdon News\./i),
      ).toBeInTheDocument(),
    );

    const putCall = fetchSpy.mock.calls.find(
      ([, init]) => ((init as RequestInit | undefined)?.method ?? "").toUpperCase() === "PUT",
    );
    expect(putCall).toBeTruthy();
    expect(String(putCall?.[0])).toContain("/api/v1/admin/live-tv/schedule");
    expect(JSON.parse(String((putCall?.[1] as RequestInit)?.body))).toEqual({
      channelId: NEWS_ID,
      programmes: [
        {
          title: "Midnight Bulletin",
          description: "Late headlines",
          episode: "Bulletin 1",
          start: "2026-12-22T08:00:00.000Z",
          end: "2026-12-22T09:00:00.000Z",
          isMovie: true,
        },
        {
          title: "Late News",
          description: "",
          episode: null,
          start: new Date("2026-12-22T10:00").toISOString(),
          end: new Date("2026-12-22T11:00").toISOString(),
          isMovie: false,
        },
      ],
    });

    const axeResults = await axe.run(container);
    expect(axeResults.violations).toHaveLength(0);
  }, 30000);

  it("validates rows client-side before saving and surfaces PUT errors as danger toasts", async () => {
    signInContentEditor();
    installFetch({ schedules: { [NEWS_ID]: { ...newsSchedule(), programmes: [] } }, failPut: true });
    renderPage();

    await screen.findByRole("combobox", { name: "Channel" });
    expect(await screen.findByTestId("live-tv-empty-schedule")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add programme" }));

    // Missing title blocks the request.
    fireEvent.click(screen.getByRole("button", { name: "Save schedule" }));
    expect(await screen.findByText("Programme 1: title is required.")).toBeInTheDocument();

    // End before start blocks the request.
    fireEvent.change(screen.getByLabelText("Programme 1 title"), {
      target: { value: "Late News" },
    });
    fireEvent.change(screen.getByLabelText("Programme 1 start"), {
      target: { value: "2026-12-22T10:00" },
    });
    fireEvent.change(screen.getByLabelText("Programme 1 end"), {
      target: { value: "2026-12-22T09:00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save schedule" }));
    expect(
      await screen.findByText("Programme 1: end time must be after start time."),
    ).toBeInTheDocument();

    // Fix the time; server-side failure is shown as a danger toast.
    fireEvent.change(screen.getByLabelText("Programme 1 end"), {
      target: { value: "2026-12-22T11:00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save schedule" }));
    expect(
      await screen.findByText("Programme end must be after start"),
    ).toBeInTheDocument();
  }, 30000);

  it("shows an empty state linking to channel creation when no Live TV channels exist", async () => {
    signInContentEditor();
    installFetch({ channels: [] });
    renderPage();

    expect(await screen.findByTestId("live-tv-no-channels")).toBeInTheDocument();
    const createLink = screen.getByRole("link", { name: "Create Live TV channel" });
    expect(createLink).toHaveAttribute("href", "/content/live/create");
  });

  it("honours ?channel=, switches channels, and shows schedule load errors with retry", async () => {
    signInContentEditor();
    mockChannelParam = CINEMA_ID;
    const fetchSpy = installFetch({
      schedules: { [CINEMA_ID]: cinemaSchedule() },
    });
    renderPage();

    const select = await screen.findByRole("combobox", { name: "Channel" });
    expect(select).toHaveValue(CINEMA_ID);
    expect(await screen.findByLabelText("Programme 1 title")).toHaveValue("Feature Film");
    expect(screen.getByLabelText("Programme 1 is a movie")).toBeChecked();

    // Switching to the News channel updates the URL and loads its schedule,
    // then switching back to Cinema (which has no 404 in this fixture).
    fireEvent.change(select, { target: { value: NEWS_ID } });
    await waitFor(() =>
      expect(window.location.search).toBe(`?channel=${encodeURIComponent(NEWS_ID)}`),
    );
    expect(
      await screen.findByRole("button", { name: "Retry schedule" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Live TV channel not found").length).toBeGreaterThan(0);

    const scheduleGets = fetchSpy.mock.calls.filter(([input, init]) => {
      const url =
        typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      return (
        url.includes("/api/v1/admin/live-tv/schedule") &&
        ((init as RequestInit | undefined)?.method ?? "GET").toUpperCase() === "GET"
      );
    });
    expect(scheduleGets.length).toBeGreaterThanOrEqual(2);
    expect(String(scheduleGets[0]?.[0])).toContain(`channelId=${CINEMA_ID}`);
    expect(String(scheduleGets[1]?.[0])).toContain(`channelId=${NEWS_ID}`);
  }, 30000);

  it("caps a channel at 500 programmes", async () => {
    signInContentEditor();
    const programme = newsSchedule().programmes[0]!;
    installFetch({
      schedules: {
        [NEWS_ID]: {
          ...newsSchedule(),
          programmes: Array.from({ length: 500 }, (_, index) => ({
            ...programme,
            id: `prog-${index + 1}`,
          })),
        },
      },
      channels: [CHANNELS[0]],
    });
    renderPage();

    expect(await screen.findByLabelText("Programme 1 title")).toHaveValue("Morning Bulletin");
    expect(screen.getByRole("button", { name: "Add programme" })).toBeDisabled();
  }, 30000);
});
