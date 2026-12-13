import fs from "node:fs";
import path from "node:path";
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BadgeTag,
  Button,
  Card,
  CircularIconContainer,
  DataTable,
  FooterMetaStrip,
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
  it("renders CR-010 primitives, handles Escape on Modal, and passes axe-core with zero violations", async () => {
    const onClose = vi.fn();
    const onSelect = vi.fn();
    const { container } = render(
      <main>
        <h1>UI Primitives</h1>
        <Card title="Sample Key Card" variant="key">
          <CircularIconContainer label="Command">
            <span aria-hidden="true">K</span>
          </CircularIconContainer>
          <BadgeTag>Beta</BadgeTag>
          <Input label="Email" name="email" error="Invalid email" defaultValue="bad" />
          <Button variant="primary" hint="Proceed to next step" onClick={onSelect}>
            Continue
          </Button>
          <Button variant="secondary" onClick={onSelect}>
            Secondary
          </Button>
          <Skeleton height={24} label="Loading row" />
          <Toast tone="success" message="Saved profile" />
        </Card>
        <Card title="Sample Edge Card" variant="edge">
          <FooterMetaStrip items={["v1.0.0", "Dark Cockpit", "MIT"]} />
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
    expect(screen.getByText("Beta")).toHaveClass("td-badge");
    expect(screen.getByText("Dark Cockpit")).toBeInTheDocument();
    const css = fs.readFileSync(path.resolve(import.meta.dirname, "styles.css"), "utf8");
    expect(css).toContain("#d90429");
    expect(css).toMatch(/\.td-btn\s*\{[\s\S]*?min-height:\s*36px/);
    expect(css).toMatch(/\.td-btn:hover:not\(:disabled\)\s*\{[\s\S]*?transform:\s*scale\(/);
    expect(css).toMatch(/\.td-input\s*\{[\s\S]*?min-height:\s*36px/);
    expect(css).toMatch(/\.td-card\s*\{[\s\S]*?padding:\s*16px/);
    expect(screen.getByRole("button", { name: "Continue" })).toHaveAttribute(
      "data-hint",
      "Proceed to next step",
    );
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
