import assert from "node:assert/strict";
import test from "node:test";
import { createTvFocusEngine } from "./dpad-focus.mjs";
import { TV_FEASIBILITY_MATRIX, validateFeasibilityMatrix } from "../feasibility-matrix.mjs";

test("D-pad spatial focus navigates 2D rails, selects, and restores previous focus on Back", () => {
  const engine = createTvFocusEngine({
    rails: [
      { id: "rail-hero", items: ["t-1", "t-2", "t-3"] },
      { id: "rail-trending", items: ["t-4", "t-5"] },
    ],
  });

  assert.equal(engine.getFocusedItem(), "t-1");

  engine.handleKey("ArrowRight");
  assert.equal(engine.getFocusedItem(), "t-2");

  engine.handleKey("ArrowDown");
  // Clamps column index when lower rail has fewer items
  assert.equal(engine.getFocusedItem(), "t-5");

  engine.handleKey("ArrowLeft");
  assert.equal(engine.getFocusedItem(), "t-4");

  const opened = engine.handleKey("Enter");
  assert.deepEqual(opened, { action: "open_detail", itemId: "t-4" });

  engine.openOverlay("player-overlay");
  assert.equal(engine.getActiveOverlay(), "player-overlay");

  engine.handleKey("Escape");
  assert.equal(engine.getActiveOverlay(), null);
  assert.equal(engine.getFocusedItem(), "t-4", "Back restores prior focus on rail");
});

test("SPK-001 Smart TV feasibility matrix covers all 7 candidate platforms with honest DRM/store status", () => {
  const report = validateFeasibilityMatrix(TV_FEASIBILITY_MATRIX);
  assert.equal(report.ok, true);
  for (const target of [
    "tizen",
    "webos",
    "android_tv",
    "fire_tv",
    "tvos",
    "roku",
    "chromecast_google_tv",
  ]) {
    assert.ok(report.targets.includes(target), `Missing platform in SPK-001 matrix: ${target}`);
  }
});
