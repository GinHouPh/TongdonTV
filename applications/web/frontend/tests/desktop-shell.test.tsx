import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  buildDesktopNavigation,
  defaultDesktopNavigation,
  desktopPageIsLinked,
  parseDesktopPageTarget,
} from "@/lib/desktop-experience";
import { DesktopHeader } from "@/components/desktop-chrome";
import { DesktopSectionMap } from "@/components/desktop-section-map";
import { useSessionStore } from "@/stores/session-store";

vi.mock("next/navigation", () => ({
  usePathname: () => "/browse",
  useRouter: () => ({ push: vi.fn() }),
}));

describe("Desktop Shell & Experience Parity (TASK-133)", () => {
  it("parses desktop page targets including /p/ prefix and dramas-<region>", () => {
    expect(parseDesktopPageTarget("")).toEqual({ pageSlug: "home", query: {} });
    expect(parseDesktopPageTarget("/browse")).toEqual({ pageSlug: "home", query: {} });
    expect(parseDesktopPageTarget("/p/movies")).toEqual({ pageSlug: "movies", query: {} });
    expect(parseDesktopPageTarget("dramas-korean")).toEqual({
      pageSlug: "dramas",
      query: { region: "korean" },
    });
    expect(parseDesktopPageTarget("https://tongdontv.app/p/dramas-japanese#hero")).toEqual({
      pageSlug: "dramas",
      query: { region: "japanese" },
    });
  });

  it("falls back to defaultDesktopNavigation with 8 drama regions when authored nav is empty", () => {
    const nav = buildDesktopNavigation(null);
    expect(nav.length).toBe(8);
    const dramas = nav.find((n) => n.pageSlug === "dramas");
    expect(dramas?.children.length).toBe(8);
    expect(dramas?.children[0]?.label).toContain("(KR)");
  });

  it("treats linked pages with id or published status as authoritative", () => {
    expect(desktopPageIsLinked(null)).toBe(false);
    expect(
      desktopPageIsLinked({
        platform: "web",
        pageSlug: "movies",
        page: { id: "pg-1", status: "published", hero: null, rails: [], sections: [] },
        navigation: { platform: "web", status: "published", version: 1, items: [] },
        appearance: {
          platform: "web",
          status: "published",
          version: 1,
          theme: { presetName: "crimson", accentColor: "#e11d48", surfaceMode: "dark", bannerText: "" },
          popups: [],
        },
      }),
    ).toBe(true);
  });

  it("renders 3-capsule DesktopHeader and opens Mega Menu on hover", () => {
    const nav = defaultDesktopNavigation();
    render(
      <DesktopHeader
        navigation={nav}
        activePageSlug="home"
        accentColor="#e11d48"
        visible
      />,
    );

    expect(screen.getByTestId("desktop-header-logo")).toBeInTheDocument();
    expect(screen.getByTestId("desktop-header-nav")).toBeInTheDocument();
    expect(screen.getByTestId("desktop-header-actions")).toBeInTheDocument();

    const dramasItem = screen.getByTestId("desktop-nav-item-nav-dramas").parentElement!;
    fireEvent.mouseEnter(dramasItem);
    expect(screen.getByTestId("desktop-mega-menu-nav-dramas")).toBeInTheDocument();
    expect(screen.getByTestId("desktop-nav-child-nav-dramas-korean")).toHaveTextContent("KR");
  });

  it("mounts DesktopSectionMap panel on edge hover and supports pinning", () => {
    render(
      <DesktopSectionMap
        entries={[
          { id: "sec-1", title: "Hero", type: "main_banner" },
          { id: "sec-2", title: "Trending", type: "collection_rail" },
        ]}
        accentColor="#e11d48"
      />,
    );

    expect(screen.queryByTestId("desktop-section-map-panel")).not.toBeInTheDocument();
    fireEvent.mouseEnter(screen.getByTestId("desktop-section-map-edge").parentElement!);
    expect(screen.getByTestId("desktop-section-map-panel")).toBeInTheDocument();

    const pinBtn = screen.getByTestId("desktop-section-map-pin");
    fireEvent.click(pinBtn);
    expect(pinBtn).toHaveTextContent("Pinned");
  });

  it("persists session state in useSessionStore", () => {
    useSessionStore.getState().setSession({
      user: { id: "u1", email: "viewer@tongdon.tv", role: "viewer" } as never,
      accessToken: "tok-123",
      refreshToken: "ref-456",
    });
    expect(useSessionStore.getState().accessToken).toBe("tok-123");
    useSessionStore.getState().clearSession();
    expect(useSessionStore.getState().accessToken).toBeNull();
  });
});
