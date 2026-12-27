import type { ExperienceSectionType } from "@tongdontv/react-shared-models";

/** Typography roles that a Font Studio project can style independently. */
export type FontStudioRoleId =
  | "sectionTitle"
  | "sectionSubtitle"
  | "eyebrow"
  | "cardTitle"
  | "cardMeta"
  | "badge"
  | "ctaLabel"
  | "footerText";

export type FontSourceKind = "repo-assets" | "desktop-assets" | "public" | "custom" | "system";

export type TextTransformMode = "none" | "uppercase" | "lowercase" | "capitalize";
export type TextAlignMode = "left" | "center" | "right" | "justify";
export type TextOverflowMode = "wrap" | "ellipsis" | "clip";
export type FontStyleMode = "normal" | "italic";
export type WhiteSpaceMode = "normal" | "nowrap" | "pre-wrap";
export type WordBreakMode = "normal" | "break-word" | "break-all";

export type WidthMode = "auto" | "full" | "fixed";
export type AlignSelfMode = "flex-start" | "center" | "flex-end" | "stretch";
export type TransformOriginMode = "center" | "top left" | "top center" | "bottom right";

export type DecorationLineMode = "none" | "underline" | "overline" | "line-through";
export type DecorationStyleMode = "solid" | "double" | "dotted" | "dashed" | "wavy";

export type EntranceAnimation = "none" | "fade" | "slide-up" | "slide-left" | "scale" | "blur";
export type LoopAnimation = "none" | "pulse" | "float" | "glow" | "shine";
export type HoverEffect = "none" | "lift" | "scale" | "glow";
export type EasingMode = "ease-out" | "ease-in-out" | "linear" | "spring";

/**
 * Complete, serialisable typography configuration for a single text layer.
 * Every field maps directly to a live preview style and exported CSS.
 */
export interface TypographyConfig {
  // Typography
  fontFamily: string;
  fontSource: FontSourceKind;
  fontWeight: number;
  fontStyle: FontStyleMode;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  textTransform: TextTransformMode;
  textAlign: TextAlignMode;

  // Formatting
  maxLines: number;
  textOverflow: TextOverflowMode;
  whiteSpace: WhiteSpaceMode;
  wordBreak: WordBreakMode;
  textIndent: number;

  // Colour
  color: string;
  textOpacity: number;
  gradientEnabled: boolean;
  gradientFrom: string;
  gradientTo: string;
  gradientAngle: number;

  // Effects
  shadowEnabled: boolean;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  glowEnabled: boolean;
  glowColor: string;
  glowRadius: number;

  // Stroke
  strokeEnabled: boolean;
  strokeWidth: number;
  strokeColor: string;
  strokeOpacity: number;

  // Background
  backgroundEnabled: boolean;
  backgroundColor: string;
  backgroundOpacity: number;
  backgroundRadius: number;
  backgroundBorderEnabled: boolean;
  backgroundBorderColor: string;
  backgroundBorderWidth: number;

  // Layout
  widthMode: WidthMode;
  fixedWidth: number;
  paddingX: number;
  paddingY: number;
  marginTop: number;
  marginBottom: number;
  alignSelf: AlignSelfMode;

  // Transform
  translateX: number;
  translateY: number;
  scale: number;
  rotate: number;
  skewX: number;
  transformOrigin: TransformOriginMode;

  // Decorations
  decorationLine: DecorationLineMode;
  decorationColor: string;
  decorationStyle: DecorationStyleMode;
  decorationThickness: number;
  decorationOffset: number;
  accentBarEnabled: boolean;
  accentBarColor: string;
  accentBarWidth: number;

  // Animation
  entrance: EntranceAnimation;
  entranceDurationMs: number;
  entranceDelayMs: number;
  easing: EasingMode;
  loop: LoopAnimation;
  loopDurationMs: number;
  hoverEffect: HoverEffect;
}

export interface TypographyLayer {
  id: FontStudioRoleId;
  label: string;
  sampleText: string;
  visible: boolean;
  locked: boolean;
  config: TypographyConfig;
}

export interface FontStudioProject {
  id: string;
  name: string;
  description: string;
  sectionType: ExperienceSectionType;
  targetPageSlug: string | null;
  targetSectionId: string | null;
  layers: TypographyLayer[];
  activeLayerId: FontStudioRoleId;
  createdAt: string;
  updatedAt: string;
  /** Last time Save Project persisted the draft. */
  savedAt: string | null;
  /** JSON of layers at last Save Project, used to detect unsaved edits. */
  savedSnapshot: string | null;
  /** Last time Apply Changes pushed the typography into the applied registry. */
  appliedAt: string | null;
  /** JSON of layers at last Apply Changes. */
  appliedSnapshot: string | null;
  archived: boolean;
}

export type ProjectSaveState = "draft" | "saved" | "modified";

export interface AppliedTypographySnapshot {
  projectId: string;
  projectName: string;
  sectionType: ExperienceSectionType;
  appliedAt: string;
  layers: Array<{
    id: FontStudioRoleId;
    label: string;
    visible: boolean;
    config: TypographyConfig;
  }>;
}

/** A reusable typography preset; built-in presets ship with the editor. */
export interface TypographyPreset {
  id: string;
  name: string;
  description: string;
  category: string;
  builtIn: boolean;
  createdAt?: string;
  config: Partial<TypographyConfig>;
}

/** Descriptor for a font usable in Font Studio (discovered, custom or system). */
export interface FontDescriptor {
  id: string;
  family: string;
  displayName: string;
  fileName: string;
  source: FontSourceKind;
  format: "truetype" | "opentype" | "woff" | "woff2" | "system";
  url: string | null;
  sizeBytes?: number;
}

/** Metadata for a user-imported font stored in IndexedDB. */
export interface CustomFontRecord extends FontDescriptor {
  source: "custom";
  storedAt: string;
}

/** Page + section selection used by the editor's live preview. */
export interface PreviewSectionSelection {
  pageSlug: string;
  sectionId: string | null;
}
