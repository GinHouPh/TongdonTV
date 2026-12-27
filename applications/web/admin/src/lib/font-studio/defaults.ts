import type { ExperienceSectionDto, ExperienceSectionType, TitleSummaryDto } from "@tongdontv/react-shared-models";
import { CORE_PAGE_TABS, SECTION_TYPE_META, availableSectionTypesForPage } from "../experience-helpers";
import type {
  AlignSelfMode,
  DecorationLineMode,
  DecorationStyleMode,
  EasingMode,
  EntranceAnimation,
  FontStudioProject,
  FontStudioRoleId,
  FontStyleMode,
  HoverEffect,
  LoopAnimation,
  TextAlignMode,
  TextOverflowMode,
  TextTransformMode,
  TransformOriginMode,
  TypographyConfig,
  TypographyLayer,
  WhiteSpaceMode,
  WidthMode,
  WordBreakMode,
} from "./types";

export function makeFontStudioId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export interface RoleDefinition {
  id: FontStudioRoleId;
  label: string;
  description: string;
  defaultSampleText: string;
  /** CSS selector inside the OTT preview that receives this layer when live-bound. */
  previewSelector: string;
}

export const FONT_STUDIO_ROLES: readonly RoleDefinition[] = [
  {
    id: "sectionTitle",
    label: "Section Title",
    description: "Row and section headings rendered by the OTT layout.",
    defaultSampleText: "Trending Now",
    previewSelector: ".fs-preview [data-fs-role='sectionTitle']",
  },
  {
    id: "sectionSubtitle",
    label: "Section Subtitle",
    description: "Supporting copy under a section heading or hero headline.",
    defaultSampleText: "Handpicked stories for tonight's queue.",
    previewSelector: ".fs-preview [data-fs-role='sectionSubtitle']",
  },
  {
    id: "eyebrow",
    label: "Eyebrow / Label",
    description: "Small uppercase kicker above a headline.",
    defaultSampleText: "TONGDON ORIGINAL",
    previewSelector: ".fs-preview [data-fs-role='eyebrow']",
  },
  {
    id: "cardTitle",
    label: "Card Title",
    description: "Title text on posters, landscape cards and hero slides.",
    defaultSampleText: "Orbit Zero",
    previewSelector: ".fs-preview [data-fs-role='cardTitle']",
  },
  {
    id: "cardMeta",
    label: "Card Metadata",
    description: "Type, rating and genre metadata under a card title.",
    defaultSampleText: "2026 · PG-13 · Sci-Fi",
    previewSelector: ".fs-preview [data-fs-role='cardMeta']",
  },
  {
    id: "badge",
    label: "Badge",
    description: "Compact labels such as Top 10 ranks, maturity ratings and tags.",
    defaultSampleText: "TOP 10",
    previewSelector: ".fs-preview [data-fs-role='badge']",
  },
  {
    id: "ctaLabel",
    label: "CTA Label",
    description: "Call-to-action button text such as Watch Now or More Info.",
    defaultSampleText: "Watch Now",
    previewSelector: ".fs-preview [data-fs-role='ctaLabel']",
  },
  {
    id: "footerText",
    label: "Footer / Meta Copy",
    description: "Footer lines, disclaimers and fine print.",
    defaultSampleText: "© 2026 TongdonTV. All rights reserved.",
    previewSelector: ".fs-preview [data-fs-role='footerText']",
  },
];

export const DEFAULT_ROLE_ID: FontStudioRoleId = "sectionTitle";

export const BASE_TYPOGRAPHY_CONFIG: TypographyConfig = {
  fontFamily: "Inter",
  fontSource: "desktop-assets",
  fontWeight: 600,
  fontStyle: "normal",
  fontSize: 20,
  lineHeight: 1.25,
  letterSpacing: 0,
  textTransform: "none",
  textAlign: "left",

  maxLines: 2,
  textOverflow: "ellipsis",
  whiteSpace: "normal",
  wordBreak: "normal",
  textIndent: 0,

  color: "#FFFFFF",
  textOpacity: 1,
  gradientEnabled: false,
  gradientFrom: "#FF4D63",
  gradientTo: "#E11D48",
  gradientAngle: 90,

  shadowEnabled: false,
  shadowColor: "#000000",
  shadowBlur: 12,
  shadowOffsetX: 0,
  shadowOffsetY: 6,
  glowEnabled: false,
  glowColor: "#E11D48",
  glowRadius: 14,

  strokeEnabled: false,
  strokeWidth: 1.5,
  strokeColor: "#FFFFFF",
  strokeOpacity: 1,

  backgroundEnabled: false,
  backgroundColor: "#0C0C0C",
  backgroundOpacity: 0.55,
  backgroundRadius: 10,
  backgroundBorderEnabled: false,
  backgroundBorderColor: "#FFFFFF",
  backgroundBorderWidth: 1,

  widthMode: "auto",
  fixedWidth: 320,
  paddingX: 0,
  paddingY: 0,
  marginTop: 0,
  marginBottom: 0,
  alignSelf: "flex-start",

  translateX: 0,
  translateY: 0,
  scale: 1,
  rotate: 0,
  skewX: 0,
  transformOrigin: "center",

  decorationLine: "none",
  decorationColor: "#FFFFFF",
  decorationStyle: "solid",
  decorationThickness: 1.5,
  decorationOffset: 0,
  accentBarEnabled: false,
  accentBarColor: "#E11D48",
  accentBarWidth: 4,

  entrance: "none",
  entranceDurationMs: 600,
  entranceDelayMs: 0,
  easing: "ease-out",
  loop: "none",
  loopDurationMs: 2400,
  hoverEffect: "none",
};

const ROLE_OVERRIDES: Record<FontStudioRoleId, Partial<TypographyConfig>> = {
  sectionTitle: {
    fontWeight: 800,
    fontSize: 34,
    lineHeight: 1.1,
    letterSpacing: 0.2,
    maxLines: 2,
  },
  sectionSubtitle: {
    fontWeight: 500,
    fontSize: 15,
    lineHeight: 1.45,
    color: "#B4B4C0",
    maxLines: 3,
  },
  eyebrow: {
    fontWeight: 700,
    fontSize: 12,
    lineHeight: 1.2,
    letterSpacing: 1.8,
    textTransform: "uppercase",
    color: "#FF4D63",
    maxLines: 1,
  },
  cardTitle: {
    fontWeight: 700,
    fontSize: 16,
    lineHeight: 1.25,
    maxLines: 2,
  },
  cardMeta: {
    fontWeight: 500,
    fontSize: 12,
    lineHeight: 1.3,
    letterSpacing: 0.2,
    color: "#B4B4C0",
    maxLines: 1,
  },
  badge: {
    fontWeight: 800,
    fontSize: 11,
    lineHeight: 1.1,
    letterSpacing: 1,
    textTransform: "uppercase",
    textAlign: "center",
    color: "#FFFFFF",
    backgroundEnabled: true,
    backgroundColor: "#E11D48",
    backgroundOpacity: 1,
    backgroundRadius: 999,
    paddingX: 10,
    paddingY: 4,
    maxLines: 1,
    alignSelf: "flex-start",
  },
  ctaLabel: {
    fontWeight: 700,
    fontSize: 14,
    lineHeight: 1.2,
    letterSpacing: 0.4,
    textAlign: "center",
    color: "#FFFFFF",
    backgroundEnabled: true,
    backgroundColor: "#E11D48",
    backgroundOpacity: 1,
    backgroundRadius: 999,
    paddingX: 18,
    paddingY: 10,
    maxLines: 1,
    hoverEffect: "lift",
  },
  footerText: {
    fontWeight: 400,
    fontSize: 12,
    lineHeight: 1.5,
    color: "#828282",
    maxLines: 2,
  },
};

export function createDefaultTypographyConfig(
  role: FontStudioRoleId,
  overrides: Partial<TypographyConfig> = {},
): TypographyConfig {
  return {
    ...BASE_TYPOGRAPHY_CONFIG,
    ...ROLE_OVERRIDES[role],
    ...overrides,
  };
}

export function createLayerId(): FontStudioRoleId {
  return DEFAULT_ROLE_ID;
}

export function createTypographyLayer(
  role: FontStudioRoleId,
  overrides: Partial<TypographyLayer> = {},
): TypographyLayer {
  const definition = FONT_STUDIO_ROLES.find((item) => item.id === role) ?? FONT_STUDIO_ROLES[0]!;
  return {
    id: role,
    label: definition.label,
    sampleText: definition.defaultSampleText,
    visible: true,
    locked: false,
    config: createDefaultTypographyConfig(role),
    ...overrides,
  };
}

export function createDefaultLayers(
  overrides: Partial<Record<FontStudioRoleId, Partial<TypographyConfig>>> = {},
): TypographyLayer[] {
  return FONT_STUDIO_ROLES.map((role) =>
    createTypographyLayer(role.id, {
      config: createDefaultTypographyConfig(role.id, overrides[role.id] ?? {}),
    }),
  );
}

export interface CreateProjectInput {
  name: string;
  description?: string;
  sectionType?: ExperienceSectionType;
  targetPageSlug?: string | null;
  targetSectionId?: string | null;
}

export function createDefaultProject(input: CreateProjectInput): FontStudioProject {
  const now = new Date().toISOString();
  return {
    id: makeFontStudioId("fsp"),
    name: input.name.trim() || "Untitled Font Project",
    description: input.description?.trim() ?? "",
    sectionType: input.sectionType ?? "main_banner",
    targetPageSlug: input.targetPageSlug ?? "home",
    targetSectionId: input.targetSectionId ?? null,
    layers: createDefaultLayers(),
    activeLayerId: DEFAULT_ROLE_ID,
    createdAt: now,
    updatedAt: now,
    savedAt: null,
    savedSnapshot: null,
    appliedAt: null,
    appliedSnapshot: null,
    archived: false,
  };
}

// ---------------------------------------------------------------------------
// Option lists used by the editor wizard controls
// ---------------------------------------------------------------------------

export const FONT_WEIGHT_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 300, label: "300 · Light" },
  { value: 400, label: "400 · Regular" },
  { value: 500, label: "500 · Medium" },
  { value: 600, label: "600 · Semi Bold" },
  { value: 700, label: "700 · Bold" },
  { value: 800, label: "800 · Extra Bold" },
  { value: 900, label: "900 · Black" },
];

export const FONT_STYLE_OPTIONS: ReadonlyArray<{ value: FontStyleMode; label: string }> = [
  { value: "normal", label: "Normal" },
  { value: "italic", label: "Italic" },
];

export const TEXT_TRANSFORM_OPTIONS: ReadonlyArray<{ value: TextTransformMode; label: string }> = [
  { value: "none", label: "None" },
  { value: "uppercase", label: "UPPERCASE" },
  { value: "lowercase", label: "lowercase" },
  { value: "capitalize", label: "Capitalize" },
];

export const TEXT_ALIGN_OPTIONS: ReadonlyArray<{ value: TextAlignMode; label: string }> = [
  { value: "left", label: "Left" },
  { value: "center", label: "Center" },
  { value: "right", label: "Right" },
  { value: "justify", label: "Justify" },
];

export const TEXT_OVERFLOW_OPTIONS: ReadonlyArray<{ value: TextOverflowMode; label: string }> = [
  { value: "wrap", label: "Wrap" },
  { value: "ellipsis", label: "Ellipsis (…)" },
  { value: "clip", label: "Clip" },
];

export const WHITE_SPACE_OPTIONS: ReadonlyArray<{ value: WhiteSpaceMode; label: string }> = [
  { value: "normal", label: "Normal" },
  { value: "nowrap", label: "No wrap" },
  { value: "pre-wrap", label: "Preserve line breaks" },
];

export const WORD_BREAK_OPTIONS: ReadonlyArray<{ value: WordBreakMode; label: string }> = [
  { value: "normal", label: "Normal" },
  { value: "break-word", label: "Break long words" },
  { value: "break-all", label: "Break anywhere" },
];

export const WIDTH_MODE_OPTIONS: ReadonlyArray<{ value: WidthMode; label: string }> = [
  { value: "auto", label: "Fit content" },
  { value: "full", label: "Full width" },
  { value: "fixed", label: "Fixed width (px)" },
];

export const ALIGN_SELF_OPTIONS: ReadonlyArray<{ value: AlignSelfMode; label: string }> = [
  { value: "flex-start", label: "Start" },
  { value: "center", label: "Center" },
  { value: "flex-end", label: "End" },
  { value: "stretch", label: "Stretch" },
];

export const TRANSFORM_ORIGIN_OPTIONS: ReadonlyArray<{ value: TransformOriginMode; label: string }> = [
  { value: "center", label: "Center" },
  { value: "top left", label: "Top left" },
  { value: "top center", label: "Top center" },
  { value: "bottom right", label: "Bottom right" },
];

export const DECORATION_LINE_OPTIONS: ReadonlyArray<{ value: DecorationLineMode; label: string }> = [
  { value: "none", label: "None" },
  { value: "underline", label: "Underline" },
  { value: "overline", label: "Overline" },
  { value: "line-through", label: "Line through" },
];

export const DECORATION_STYLE_OPTIONS: ReadonlyArray<{ value: DecorationStyleMode; label: string }> = [
  { value: "solid", label: "Solid" },
  { value: "double", label: "Double" },
  { value: "dotted", label: "Dotted" },
  { value: "dashed", label: "Dashed" },
  { value: "wavy", label: "Wavy" },
];

export const ENTRANCE_OPTIONS: ReadonlyArray<{ value: EntranceAnimation; label: string }> = [
  { value: "none", label: "None" },
  { value: "fade", label: "Fade in" },
  { value: "slide-up", label: "Slide up" },
  { value: "slide-left", label: "Slide from right" },
  { value: "scale", label: "Scale in" },
  { value: "blur", label: "Blur focus" },
];

export const LOOP_OPTIONS: ReadonlyArray<{ value: LoopAnimation; label: string }> = [
  { value: "none", label: "None" },
  { value: "pulse", label: "Pulse" },
  { value: "float", label: "Float" },
  { value: "glow", label: "Glow" },
  { value: "shine", label: "Shine sweep" },
];

export const EASING_OPTIONS: ReadonlyArray<{ value: EasingMode; label: string }> = [
  { value: "ease-out", label: "Ease out" },
  { value: "ease-in-out", label: "Ease in-out" },
  { value: "linear", label: "Linear" },
  { value: "spring", label: "Spring" },
];

export const HOVER_EFFECT_OPTIONS: ReadonlyArray<{ value: HoverEffect; label: string }> = [
  { value: "none", label: "None" },
  { value: "lift", label: "Lift" },
  { value: "scale", label: "Scale" },
  { value: "glow", label: "Glow" },
];

export const SECTION_TYPE_OPTIONS: ReadonlyArray<{ value: ExperienceSectionType; label: string }> = (
  Object.keys(SECTION_TYPE_META) as ExperienceSectionType[]
).map((type) => ({ value: type, label: SECTION_TYPE_META[type].label }));

/** Section type options restricted to widgets the selected page can render. */
export function sectionTypeOptionsForPage(
  pageSlug: string | null | undefined,
): Array<{ value: ExperienceSectionType; label: string }> {
  return availableSectionTypesForPage(pageSlug).map((type) => ({
    value: type,
    label: SECTION_TYPE_META[type].label,
  }));
}

/** Section types rendered with the shared hero components in the live preview. */
export const HERO_PREVIEW_TYPES: ReadonlySet<ExperienceSectionType> = new Set([
  "main_banner",
  "hero_banner",
  "simple_banner",
  "promo_banner",
]);
export const SLIDER_PREVIEW_TYPES: ReadonlySet<ExperienceSectionType> = new Set([
  "main_card_slider",
  "hero_carousel",
]);

export const DEVICE_PREVIEW_WIDTHS = {
  desktop: 1180,
  tablet: 820,
  mobile: 390,
} as const;

export type PreviewDevice = keyof typeof DEVICE_PREVIEW_WIDTHS;

export const PREVIEW_DEVICE_OPTIONS: ReadonlyArray<{ value: PreviewDevice; label: string }> = [
  { value: "desktop", label: "Desktop" },
  { value: "tablet", label: "Web Tablet" },
  { value: "mobile", label: "Mobile" },
];

export const DEFAULT_PREVIEW_PAGES: ReadonlyArray<{ slug: string; label: string }> = CORE_PAGE_TABS.map(
  (tab) => ({ slug: tab.slug, label: tab.label }),
);

// ---------------------------------------------------------------------------
// Sample OTT content for previewing when Admin pages are unavailable
// ---------------------------------------------------------------------------

const SAMPLE_TITLES: readonly TitleSummaryDto[] = [
  {
    id: "sample-orbit-zero",
    slug: "orbit-zero",
    type: "movie",
    title: "Orbit Zero",
    synopsis: "A salvage crew chases a derelict station across the outer ring.",
    maturityRating: "PG-13",
    genres: ["Sci-Fi", "Thriller"],
  },
  {
    id: "sample-neon-meridian",
    slug: "neon-meridian",
    type: "series",
    title: "Neon Meridian",
    synopsis: "Night-shift detectives police a city that never logs off.",
    maturityRating: "TV-MA",
    genres: ["Crime", "Drama"],
  },
  {
    id: "sample-horizon-signal",
    slug: "horizon-signal",
    type: "movie",
    title: "Horizon Signal",
    synopsis: "A deep-space relay picks up a transmission from tomorrow.",
    maturityRating: "PG-13",
    genres: ["Sci-Fi"],
  },
  {
    id: "sample-crimson-tide",
    slug: "crimson-tide",
    type: "movie",
    title: "Crimson Tide",
    synopsis: "A harbour town keeps its secrets beneath the tide line.",
    maturityRating: "R",
    genres: ["Drama"],
  },
  {
    id: "sample-midnight-atlas",
    slug: "midnight-atlas",
    type: "series",
    title: "Midnight Atlas",
    synopsis: "Cartographers map the streets that appear after midnight.",
    maturityRating: "TV-14",
    genres: ["Mystery"],
  },
  {
    id: "sample-golden-hour",
    slug: "golden-hour",
    type: "short",
    title: "Golden Hour",
    synopsis: "One last summer evening before everything changes.",
    maturityRating: "G",
    genres: ["Family"],
  },
];

export function getSampleTitles(count = 6): TitleSummaryDto[] {
  const result: TitleSummaryDto[] = [];
  for (let i = 0; i < count; i += 1) {
    const base = SAMPLE_TITLES[i % SAMPLE_TITLES.length]!;
    result.push(
      i < SAMPLE_TITLES.length
        ? base
        : { ...base, id: `${base.id}-${i}`, slug: `${base.slug}-${i}` },
    );
  }
  return result;
}

/** Builds a fully populated sample section of the requested type. */
export function createSampleSection(
  type: ExperienceSectionType,
  title?: string,
  overrides: Partial<ExperienceSectionDto> = {},
): ExperienceSectionDto {
  const meta = SECTION_TYPE_META[type] ?? SECTION_TYPE_META.collection_rail;
  const hero = HERO_PREVIEW_TYPES.has(type) || type === "vertical_thumbnail_banner";
  return {
    id: `sample-${type}`,
    type,
    title: title ?? meta.defaultTitle,
    cardStyle:
      type === "top_ten_slider"
        ? "top_10_ranked"
        : type === "collection_grid"
          ? "portrait"
          : "landscape_16_9",
    ...(type === "top_ten_slider" ? { showRankNumbers: true, maxItems: 10 } : {}),
    ...(type === "continue_watching" ? { autoForSignedIn: true, maxItems: 12 } : {}),
    ...(type === "live_tv_guide"
      ? { layoutVariant: "follow_live", displayMode: "tabs" as const }
      : {}),
    ...(type === "genre_tag_widget"
      ? { genres: ["Action", "Drama", "Sci-Fi", "Comedy"], tags: ["Trending", "New"] }
      : {}),
    ...(type === "persons_card_rail"
      ? {
          persons: [
            { name: "Maya Lin", role: "Director" },
            { name: "Jonas Reed", role: "Lead Actor" },
            { name: "Aria Cole", role: "Composer" },
            { name: "Theo Grant", role: "Cinematographer" },
          ],
        }
      : {}),
    ...(hero
      ? {
          headline: "Orbit Zero",
          subheadline: "A salvage crew chases a derelict station across the outer ring.",
          ctaLabel: "Watch Now",
          ctaHref: "/p/movies/orbit-zero",
        }
      : {}),
    items: getSampleTitles(6),
    ...overrides,
  };
}
