import "@testing-library/jest-dom/vitest";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { buildDesktopLiveTvSchedule } from "@/lib/desktop-live-tv";
import { DesktopLiveTvPage } from "@/components/desktop-live-tv";

describe("Desktop Live TV & EPG Guide (TASK-135)", () => {
  const fixedNow = new Date(2026, 11, 31, 14, 30, 0);

  it("builds deterministic 29-hour mock schedule across 5 seed channels", () => {
    const channels = buildDesktopLiveTvSchedule(fixedNow);
    expect(channels).toHaveLength(5);
    expect(channels[0]?.programmes).toHaveLength(15);
  });

  it("renders hero, Now/Movies tabs, channel filter, 4h window shift, and floating preview", () => {
    render(<DesktopLiveTvPage now={fixedNow} />);

    expect(screen.getByTestId("desktop-live-hero")).toBeInTheDocument();
    expect(screen.getByTestId("desktop-live-epg-grid")).toBeInTheDocument();
    expect(screen.getByTestId("desktop-live-preview")).toBeInTheDocument();
    expect(screen.getByTestId("desktop-live-time-0")).toHaveTextContent("14:00");

    // Shift +1h
    fireEvent.click(screen.getByTestId("desktop-live-window-next"));
    expect(screen.getByTestId("desktop-live-time-0")).toHaveTextContent("15:00");

    // Filter to Movies tab
    fireEvent.click(screen.getByTestId("desktop-live-tab-movies"));
    expect(screen.getByTestId("desktop-live-row-cinema")).toBeInTheDocument();

    // Filter by channel dropdown
    fireEvent.change(screen.getByTestId("desktop-live-channel-filter"), {
      target: { value: "cinema" },
    });
    expect(screen.queryByTestId("desktop-live-row-one")).not.toBeInTheDocument();
  });
});
