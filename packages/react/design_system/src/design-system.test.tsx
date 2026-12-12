import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  Button,
  Card,
  DataTable,
  Input,
  MediaRail,
  Modal,
  Skeleton,
  TitleCard,
  Toast,
} from "./index.js";

afterEach(() => {
  cleanup();
});

describe("@tongdontv/react-design-system primitives and WCAG 2.2 AA", () => {
  it("renders primitives, handles Escape on Modal, and passes axe-core with zero violations", async () => {
    const onClose = vi.fn();
    const onSelect = vi.fn();
    const { container } = render(
      <main>
        <h1>UI Primitives</h1>
        <Card title="Sample Card">
          <Input label="Email" name="email" error="Invalid email" defaultValue="bad" />
          <Button variant="primary" onClick={onSelect}>
            Continue
          </Button>
          <Skeleton height={24} label="Loading row" />
          <Toast tone="success" message="Saved profile" />
        </Card>
        <DataTable
          caption="Devices"
          columns={[
            { key: "name", header: "Name" },
            { key: "platform", header: "Platform" },
          ]}
          rows={[{ id: "1", name: "Chrome", platform: "web" }]}
          getRowKey={(r) => r.id}
        />
        <MediaRail
          title="Featured"
          state="populated"
          items={[
            {
              id: "t-1",
              slug: "night-sky",
              type: "movie" as const,
              title: "Night Sky",
              maturityRating: "PG-13",
              synopsis: "Space drama",
            },
          ]}
          renderItem={(item) => (
            <TitleCard key={item.id} title={item} availability="available" onSelect={onSelect} />
          )}
        />
        <Modal open={true} title="Confirm Action" onClose={onClose}>
          <p>Modal content</p>
        </Modal>
      </main>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Invalid email");
    expect(screen.getByRole("dialog", { name: "Confirm Action" })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
