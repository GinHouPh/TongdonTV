import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ExperienceLayoutTransferControls,
  buildBundleFilename,
  isValidExperienceLayoutBundle,
} from "../src/components/experience-layout-transfer";

const mockExport = vi.fn();
const mockImport = vi.fn();

vi.mock("@/lib/api", () => ({
  createAdminApiClient: () => ({
    adminExportExperienceLayouts: (...args: unknown[]) => mockExport(...args),
    adminImportExperienceLayouts: (...args: unknown[]) => mockImport(...args),
  }),
}));

describe("CR-068 Experience Layout Transfer", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("validates bundle format and builds descriptive filenames", () => {
    expect(
      isValidExperienceLayoutBundle({
        format: "tongdontv.experience.layout",
        version: 1,
        exportedAt: "2027-01-02T00:00:00.000Z",
        pages: [],
        navigation: [],
      }),
    ).toBe(true);
    expect(isValidExperienceLayoutBundle({ format: "wrong", version: 1 })).toBe(false);
    expect(buildBundleFilename({ platform: "web", pageSlug: "movies" })).toMatch(
      /^tongdontv-experience-layouts-web-movies-\d{4}-\d{2}-\d{2}\.json$/,
    );
    expect(buildBundleFilename({ platform: "all" })).toMatch(
      /^tongdontv-experience-layouts-\d{4}-\d{2}-\d{2}\.json$/,
    );
  });

  it("exports layout bundle on click and imports selected JSON bundle with chosen mode", async () => {
    const createObjectURL = vi.fn(() => "blob:mock-url");
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, "createObjectURL", { value: createObjectURL, writable: true });
    Object.defineProperty(URL, "revokeObjectURL", { value: revokeObjectURL, writable: true });

    const bundle = {
      format: "tongdontv.experience.layout" as const,
      version: 1 as const,
      exportedAt: "2027-01-02T00:00:00.000Z",
      pages: [
        {
          pageSlug: "home",
          platform: "web" as const,
          status: "published" as const,
          layoutJson: { sections: [{ id: "s1", type: "main_banner", title: "Hero" }] },
        },
      ],
      navigation: [
        {
          platform: "web" as const,
          status: "published" as const,
          items: [],
        },
      ],
    };
    mockExport.mockResolvedValueOnce(bundle);
    mockImport.mockResolvedValueOnce({
      mode: "replace",
      importedPages: 1,
      importedNavigation: 1,
      skippedPages: 0,
      importedAt: "2027-01-02T00:01:00.000Z",
    });

    const onImported = vi.fn();
    const onStatus = vi.fn();

    render(
      <ExperienceLayoutTransferControls
        exportLabel="Export All Layouts"
        importLabel="Import Layouts"
        onImported={onImported}
        onStatus={onStatus}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Export All Layouts" }));
    await waitFor(() => expect(mockExport).toHaveBeenCalledTimes(1));
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(onStatus).toHaveBeenCalledWith(expect.stringContaining("Exported 1 page layout(s)"));

    const fileInput = screen.getByTestId("experience-layout-import-input") as HTMLInputElement;
    const file = new File([JSON.stringify(bundle)], "my-layouts.json", {
      type: "application/json",
    });
    Object.defineProperty(file, "text", {
      value: async () => JSON.stringify(bundle),
    });
    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => expect(screen.getByRole("dialog")).toBeTruthy());
    fireEvent.change(screen.getByLabelText("Import mode"), { target: { value: "replace" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm Import" }));

    await waitFor(() =>
      expect(mockImport).toHaveBeenCalledWith({
        bundle,
        mode: "replace",
      }),
    );
    expect(onImported).toHaveBeenCalledTimes(1);
    expect(onStatus).toHaveBeenCalledWith(expect.stringContaining("Imported 1 page layout(s)"));
  });
});
