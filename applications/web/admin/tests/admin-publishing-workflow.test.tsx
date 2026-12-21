import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

let currentPathname = "/content/publishing";

vi.mock("next/navigation", () => ({
  useParams: () => ({}),
  usePathname: () => currentPathname,
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

import { AdminProviders } from "@/components/admin-providers";
import PublishingWorkflowPage from "@/app/content/publishing/page";
import { useAdminSessionStore } from "@/stores/admin-session-store";

afterEach(() => {
  cleanup();
  useAdminSessionStore.getState().clearSession();
  window.history.replaceState(null, "", "/");
  vi.restoreAllMocks();
  currentPathname = "/content/publishing";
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
    ],
    pagination: { total: 3, page: 1, limit: 100, pages: 1 },
  });
}

describe("Publishing Workflow page (WF-001)", () => {
  it("groups titles by stage, transitions draft->review and review->approved, surfaces blockers, and passes axe", async () => {
    signInPublisher();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    // 1. Initial queue load
    fetchSpy.mockResolvedValueOnce(queueResponse());
    // 2. draft -> review transition
    fetchSpy.mockResolvedValueOnce(
      json({
        data: {
          id: DRAFT_ID,
          slug: "draft-movie",
          type: "movie",
          title: "Draft Movie",
          maturityRating: "pg13",
          genres: ["Drama"],
          editorialStatus: "review",
          version: 2,
        },
      }),
    );
    // 3. review -> approved transition
    fetchSpy.mockResolvedValueOnce(
      json({
        data: {
          id: REVIEW_ID,
          slug: "review-series",
          type: "series",
          title: "Review Series",
          maturityRating: "tv14",
          genres: ["Sci-Fi"],
          editorialStatus: "approved",
          version: 3,
        },
      }),
    );
    // 4. approved -> published blocked by territory rights (gate stays)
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

    const { container } = render(
      <AdminProviders>
        <PublishingWorkflowPage />
      </AdminProviders>,
    );

    // Queues render per stage with counts.
    const draftQueue = await screen.findByTestId("queue-draft");
    expect(within(draftQueue).getByText("Draft Movie")).toBeInTheDocument();
    expect(within(screen.getByTestId("queue-review")).getByText("Review Series")).toBeInTheDocument();
    expect(within(screen.getByTestId("queue-approved")).getByText("Approved Short")).toBeInTheDocument();
    expect(screen.getByTestId("queue-scheduled")).toBeInTheDocument();
    expect(screen.getByTestId("queue-published")).toBeInTheDocument();

    // Title links deep-link into the editor's Publishing & WF-001 tab.
    const editorLink = within(draftQueue).getByRole("link", { name: /Draft Movie/i });
    expect(editorLink).toHaveAttribute("href", `/content/${DRAFT_ID}?section=publishing`);

    // Draft -> Review moves the title into the review queue.
    fireEvent.click(within(draftQueue).getByRole("button", { name: /Submit Review/i }));
    expect(await within(screen.getByTestId("queue-review")).findByText("Draft Movie")).toBeInTheDocument();
    expect(within(screen.getByTestId("queue-draft")).queryByText("Draft Movie")).not.toBeInTheDocument();

    // Review -> Approve moves the series into the approved queue.
    const reviewQueue = screen.getByTestId("queue-review");
    const reviewRow = within(reviewQueue).getByText("Review Series").closest("li") as HTMLElement;
    fireEvent.click(within(reviewRow).getByRole("button", { name: /^Approve$/i }));
    expect(await within(screen.getByTestId("queue-approved")).findByText("Review Series")).toBeInTheDocument();

    // Approved -> Publish without an active territory right surfaces the blocker.
    const approvedQueue = screen.getByTestId("queue-approved");
    const approvedRow = within(approvedQueue).getByText("Approved Short").closest("li") as HTMLElement;
    fireEvent.click(within(approvedRow).getByRole("button", { name: /^Publish$/i }));
    expect(await screen.findByText(/MISSING_TERRITORY_RIGHT/)).toBeInTheDocument();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
