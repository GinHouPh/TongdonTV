/**
 * Isolated 10-foot Smart TV spatial D-pad navigation state machine (SPK-001 / R2 prep).
 */
export function createTvFocusEngine(config) {
  const rails = (config?.rails ?? []).filter((r) => Array.isArray(r.items) && r.items.length > 0);
  let railIndex = 0;
  let itemIndex = 0;
  let activeOverlay = null;
  let savedFocus = null;

  function clampColumn(nextRailIdx, targetCol) {
    const items = rails[nextRailIdx]?.items ?? [];
    if (items.length === 0) return 0;
    return Math.min(Math.max(0, targetCol), items.length - 1);
  }

  return {
    getFocusedPosition() {
      return { railIndex, itemIndex };
    },

    getFocusedItem() {
      return rails[railIndex]?.items?.[itemIndex] ?? null;
    },

    getActiveOverlay() {
      return activeOverlay;
    },

    openOverlay(name) {
      savedFocus = { railIndex, itemIndex };
      activeOverlay = name;
    },

    handleKey(key) {
      if (activeOverlay !== null) {
        if (key === "Escape" || key === "Backspace" || key === "Back") {
          activeOverlay = null;
          if (savedFocus) {
            railIndex = savedFocus.railIndex;
            itemIndex = savedFocus.itemIndex;
            savedFocus = null;
          }
          return { action: "close_overlay" };
        }
        return { action: "noop" };
      }

      if (rails.length === 0) {
        return { action: "noop" };
      }

      const currentItems = rails[railIndex]?.items ?? [];
      if (key === "ArrowRight") {
        itemIndex = Math.min(itemIndex + 1, Math.max(0, currentItems.length - 1));
        return { action: "focus", itemId: this.getFocusedItem() };
      }
      if (key === "ArrowLeft") {
        itemIndex = Math.max(0, itemIndex - 1);
        return { action: "focus", itemId: this.getFocusedItem() };
      }
      if (key === "ArrowDown") {
        if (railIndex + 1 < rails.length) {
          railIndex += 1;
          itemIndex = clampColumn(railIndex, itemIndex);
        }
        return { action: "focus", itemId: this.getFocusedItem() };
      }
      if (key === "ArrowUp") {
        if (railIndex - 1 >= 0) {
          railIndex -= 1;
          itemIndex = clampColumn(railIndex, itemIndex);
        }
        return { action: "focus", itemId: this.getFocusedItem() };
      }
      if (key === "Enter" || key === "Select") {
        return { action: "open_detail", itemId: this.getFocusedItem() };
      }
      return { action: "noop" };
    },
  };
}
