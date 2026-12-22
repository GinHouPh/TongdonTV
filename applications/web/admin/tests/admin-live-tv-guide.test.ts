import { describe, expect, it } from "vitest";
import {
  DEFAULT_STARTER_PAGES,
  SECTION_TYPE_META,
  WIDGET_TOOLBOX,
  buildExperienceLayoutPayload,
  createSectionDraft,
} from "@/lib/experience-helpers";

describe("CR-039: live_tv_guide widget", () => {
  it("exposes a dedicated Live TV Guide entry in the widget toolbox and meta", () => {
    const tool = WIDGET_TOOLBOX.find((item) => item.type === "live_tv_guide");
    expect(tool).toMatchObject({
      category: "Media Rows & Filters",
      label: "Live TV Guide",
      badge: "Live TV",
      defaultTitle: "Live TV Guide",
    });
    expect(SECTION_TYPE_META.live_tv_guide.badge).toBe("Live TV");
  });

  it("defaults a new guide draft to follow-live hero and tabs", () => {
    const draft = createSectionDraft("live_tv_guide");
    expect(draft.type).toBe("live_tv_guide");
    expect(draft.title).toBe("Live TV Guide");
    expect(draft.layoutVariant).toBe("follow_live");
    expect(draft.displayMode).toBe("tabs");
    expect(draft.titleIds).toEqual([]);
    expect(draft.collectionId).toBeNull();
  });

  it("uses live_tv_guide as the Live TV starter page widget", () => {
    const liveTv = DEFAULT_STARTER_PAGES.find((page) => page.pageSlug === "live-tv");
    expect(liveTv?.starterWidgetType).toBe("live_tv_guide");
  });

  it("preserves guide bindings in the experience layout payload", () => {
    const payload = buildExperienceLayoutPayload({
      heroTitleId: "",
      fallbackRailTitle: "Featured",
      fallbackTitleIdsCsv: "",
      sections: [
        {
          ...createSectionDraft("live_tv_guide"),
          id: "sec-live",
          title: "News Channels",
          collectionId: "col-live",
          titleIds: ["live-1", "live-2"],
          genres: ["News"],
          maxItems: 3,
          layoutVariant: "pinned",
          displayMode: "grid",
        },
      ],
    });
    const sections = payload.sections as Array<Record<string, unknown>>;
    expect(sections).toHaveLength(1);
    expect(sections[0]).toMatchObject({
      id: "sec-live",
      type: "live_tv_guide",
      title: "News Channels",
      collectionId: "col-live",
      titleIds: ["live-1", "live-2"],
      genres: ["News"],
      maxItems: 3,
      layoutVariant: "pinned",
      displayMode: "grid",
    });
  });
});
