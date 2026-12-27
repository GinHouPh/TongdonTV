import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

let currentPathname = "/content/publishing/review";
const replaceMock = vi.fn();

vi.mock("next/navigation", () => ({
  useParams: () => ({}),
  usePathname: () => currentPathname,
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: replaceMock }),
}));

import { AdminProviders } from "@/components/admin-providers";
import PublishingWorkflowIndexPage from "@/app/content/publishing/page";
import PublishingReviewPage from "@/app/content/publishing/review/page";
import PublishingApprovePage from "@/app/content/publishing/approve/page";
import PublishingPublishedPage from "@/app/content/publishing/published/page";
import { useAdminSessionStore } from "@/stores/admin-session-store";

afterEach(() => {
  cleanup();
  useAdminSessionStore.getState().clearSession();
  window.history.replaceState(null, "", "/");
  vi.restoreAllMocks();
  replaceMock.mockReset();
  currentPathname = "/content/publishing/review";
});

function signInPublisher() {
  useAdminSessionStore.getState().setSession({
    user: { id: "pub-1", email: "publisher@tongdontv.local", status: "active" },
    accessToken: "publisher-jwt",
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

const DRAFT_ID = "11111111-1111-4111-8111-111111111111";
const REVIEW_ID = "22222222-2222-4222-8222-222222222222";
const APPROVED_ID = "33333333-3333-4333-8333-333333333333";
const SCHEDULED_ID = "44444444-4444-4444-8444-444444444444";
const PUBLISHED_ID = "55555555-5555-4555-8555-555555555555";

function queueResponse() {
  return json({
    data: [
      {
        id: DRAFT_ID,
        slug: "draft-movie",
        type: "movie",
        title: "Draft Movie",
        maturityRating: "pg13",
        genres: ["Drama"],
        editorialStatus: "draft",
        version: 1,
      },
      {
        id: REVIEW_ID,
        slug: "review-series",
        type: "series",
        title: "Review Series",
        maturityRating: "tv14",
        genres: ["Sci-Fi"],
        editorialStatus: "review",
        version: 2,
      },
      {
        id: APPROVED_ID,
        slug: "approved-short",
        type: "short",
        title: "Approved Short",
        maturityRating: "g",
        genres: ["Comedy"],
        editorialStatus: "approved",
        version: 3,
      },
      {
        id: SCHEDULED_ID,
        slug: "scheduled-movie",
        type: "movie",
        title: "Scheduled Movie",
        maturityRating: "pg",
        genres: ["Action"],
        editorialStatus: "scheduled",
        publishAt: "2026-12-30T12:00:00.000Z",
        version: 4,
      },
      {
        id: PUBLISHED_ID,
        slug: "published-doc",
        type: "movie",
        title: "Published Doc",
        maturityRating: "r",
        genres: ["Documentary"],
        editorialStatus: "published",
        version: 5,
      },
    ],
    pagination: { total: 5, page: 1, limit: 100, pages: 1 },
  });
}

describe("Separated Publishing Workflow pages (WF-001, CR-049)", () => {
  it("redirects /content/publishing to /content/publishing/review", () => {
    currentPathname = "/content/publishing";
    render(<PublishingWorkflowIndexPage />);
    expect(replaceMock).toHaveBeenCalledWith("/content/publishing/review");
  });

  it("Review Queue shows draft & review titles, supports search/filter mode/bulk transitions, and passes axe", async () => {
    currentPathname = "/content/publishing/review";
    signInPublisher();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValueOnce(queueResponse());
    // Bulk approve call
    fetchSpy.mockResolvedValueOnce(
      json({
        data: [{ id: REVIEW_ID, status: "updated" }],
      }),
    );
    // Reload after bulk transition
    fetchSpy.mockResolvedValueOnce(queueResponse());

    const { container } = render(
      <AdminProviders>
        <PublishingReviewPage />
      </AdminProviders>,
    );

    const list = await screen.findByTestId("publishing-title-list");
    expect(within(list).getByText("Draft Movie")).toBeInTheDocument();
    expect(within(list).getByText("Review Series")).toBeInTheDocument();
    expect(within(list).queryByText("Approved Short")).not.toBeInTheDocument();
    expect(within(list).queryByText("Published Doc")).not.toBeInTheDocument();

    // Title links deep-link into the editor's Publishing & WF-001 tab.
    expect(within(list).getByRole("link", { name: /Draft Movie/i })).toHaveAttribute(
      "href",
      `/content/${DRAFT_ID}?section=publishing`,
    );

    // Filter Mode: filter by stage "review"
    fireEvent.change(screen.getByLabelText("Filter by stage"), {
      target: { value: "review" },
    });
    expect(within(screen.getByTestId("publishing-title-list")).queryByText("Draft Movie")).not.toBeInTheDocument();
    expect(within(screen.getByTestId("publishing-title-list")).getByText("Review Series")).toBeInTheDocument();

    // Toggle Filter Mode closed & back open
    fireEvent.click(screen.getByRole("button", { name: /Toggle filter mode/i }));
    expect(screen.queryByTestId("publishing-filter-mode")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Toggle filter mode/i }));
    expect(screen.getByTestId("publishing-filter-mode")).toBeInTheDocument();

    // Search filters by title/slug
    fireEvent.change(screen.getByLabelText("Search publishing titles"), {
      target: { value: "review-series" },
    });
    expect(within(screen.getByTestId("publishing-title-list")).getByText("Review Series")).toBeInTheDocument();

    // Select Review Series and bulk approve
    fireEvent.click(screen.getByLabelText("Select Review Series"));
    expect(screen.getByText("1 selected")).toBeInTheDocument();
    const toolbar = screen.getByTestId("publishing-toolbar");
    fireEvent.click(within(toolbar).getByRole("button", { name: /^Approve$/i }));

    expect(await screen.findByText(/Approve: 1 updated, 0 blocked/i)).toBeInTheDocument();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("Approve & Schedule shows approved & scheduled titles, supports bulk schedule with publishAt, surfaces blockers, and passes axe", async () => {
    currentPathname = "/content/publishing/approve";
    signInPublisher();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValueOnce(queueResponse());
    // Single publish blocked by territory rights
    fetchSpy.mockResolvedValueOnce(
      json(
        {
          error: {
            code: "ERR_PUBLISH_BLOCKED",
            message: "Publish blockers remain unresolved",
            details: { blockers: ["MISSING_TERRITORY_RIGHT"] },
          },
        },
        400,
      ),
    );
    // Bulk schedule call
    fetchSpy.mockResolvedValueOnce(
      json({
        data: [{ id: APPROVED_ID, status: "updated" }],
      }),
    );
    // Reload
    fetchSpy.mockResolvedValueOnce(queueResponse());

    const { container } = render(
      <AdminProviders>
        <PublishingApprovePage />
      </AdminProviders>,
    );

    const list = await screen.findByTestId("publishing-title-list");
    expect(within(list).getByText("Approved Short")).toBeInTheDocument();
    expect(within(list).getByText("Scheduled Movie")).toBeInTheDocument();
    expect(within(list).queryByText("Draft Movie")).not.toBeInTheDocument();

    // Single Publish surfaces blocker
    const approvedRow = screen.getByTestId(`publishing-row-${APPROVED_ID}`);
    fireEvent.click(within(approvedRow).getByRole("button", { name: /^Publish$/i }));
    expect(await screen.findByText(/MISSING_TERRITORY_RIGHT/)).toBeInTheDocument();

    // Set schedule date, select Approved Short, and bulk schedule
    fireEvent.change(screen.getByLabelText("Schedule publish date and time"), {
      target: { value: "2026-12-31T10:30" },
    });
    fireEvent.click(screen.getByLabelText("Select Approved Short"));
    const toolbar = screen.getByTestId("publishing-toolbar");
    fireEvent.click(within(toolbar).getByRole("button", { name: /^Schedule$/i }));

    expect(await screen.findByText(/Schedule: 1 updated, 0 blocked/i)).toBeInTheDocument();
    const bulkCall = fetchSpy.mock.calls.find(
      ([url]) => typeof url === "string" && url.includes("/api/v1/admin/titles/bulk-transition"),
    );
    expect(bulkCall).toBeTruthy();
    const bulkBody = JSON.parse(String((bulkCall?.[1] as RequestInit | undefined)?.body ?? "{}"));
    expect(bulkBody.targetStatus).toBe("scheduled");
    expect(bulkBody.publishAt).toMatch(/^2026-12-31T/);

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("Published Catalog shows published titles, supports bulk unpublish, and passes axe", async () => {
    currentPathname = "/content/publishing/published";
    signInPublisher();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValueOnce(queueResponse());
    fetchSpy.mockResolvedValueOnce(
      json({
        data: [{ id: PUBLISHED_ID, status: "updated" }],
      }),
    );
    fetchSpy.mockResolvedValueOnce(
      json({ data: [], pagination: { total: 0, page: 1, limit: 100, pages: 1 } }),
    );

    const { container } = render(
      <AdminProviders>
        <PublishingPublishedPage />
      </AdminProviders>,
    );

    const list = await screen.findByTestId("publishing-title-list");
    expect(within(list).getByText("Published Doc")).toBeInTheDocument();
    expect(within(list).queryByText("Draft Movie")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Select all filtered/i }));
    expect(screen.getByText("1 selected")).toBeInTheDocument();
    const toolbar = screen.getByTestId("publishing-toolbar");
    fireEvent.click(within(toolbar).getByRole("button", { name: /^Unpublish$/i }));

    expect(await screen.findByText(/Unpublish: 1 updated, 0 blocked/i)).toBeInTheDocument();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
