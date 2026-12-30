import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useInsertionEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useBookmarkableFilters } from "@/lib/url-filters";
import { useLocationSearch } from "@/lib/use-location-search";

const DEFAULTS = {
  q: "",
  status: "all",
};

function SearchListener() {
  const search = useLocationSearch();
  return <div data-testid="location-search">{search}</div>;
}

function FilterHarness() {
  const { filters, setFilter, setFilters, resetFilters } = useBookmarkableFilters(DEFAULTS);
  return (
    <div>
      <div data-testid="filter-state">{JSON.stringify(filters)}</div>
      <button type="button" onClick={() => setFilter("status", "published")}>
        Set Status
      </button>
      <button type="button" onClick={() => setFilters({ q: "neon", status: "draft" })}>
        Set All
      </button>
      <button type="button" onClick={() => resetFilters()}>
        Reset
      </button>
    </div>
  );
}

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/content");
  vi.restoreAllMocks();
});

describe("useBookmarkableFilters", () => {
  it("syncs URL query params after commit without triggering setState-in-render warnings", async () => {
    window.history.replaceState(null, "", "/content");
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    render(
      <>
        <SearchListener />
        <FilterHarness />
      </>,
    );

    expect(screen.getByTestId("location-search")).toHaveTextContent("");

    await act(async () => {
      fireEvent.click(screen.getByText("Set Status"));
    });
    expect(screen.getByTestId("filter-state")).toHaveTextContent('{"q":"","status":"published"}');
    expect(screen.getByTestId("location-search")).toHaveTextContent("?status=published");

    await act(async () => {
      fireEvent.click(screen.getByText("Set All"));
    });
    expect(screen.getByTestId("filter-state")).toHaveTextContent('{"q":"neon","status":"draft"}');
    expect(screen.getByTestId("location-search")).toHaveTextContent("?status=draft&q=neon");

    await act(async () => {
      fireEvent.click(screen.getByText("Reset"));
    });
    expect(screen.getByTestId("filter-state")).toHaveTextContent('{"q":"","status":"all"}');
    expect(screen.getByTestId("location-search")).toHaveTextContent("");

    expect(errorSpy).not.toHaveBeenCalled();
  });

  it("does not schedule updates synchronously when replaceState runs inside useInsertionEffect", async () => {
    window.history.replaceState(null, "", "/content");
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    function InsertionCaller() {
      useInsertionEffect(() => {
        window.history.replaceState(null, "", "/content?tab=live");
      }, []);
      return null;
    }

    await act(async () => {
      render(
        <>
          <SearchListener />
          <InsertionCaller />
        </>,
      );
    });

    expect(screen.getByTestId("location-search")).toHaveTextContent("?tab=live");
    expect(errorSpy).not.toHaveBeenCalled();
  });
});
