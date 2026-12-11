/**
 * Canonical clean-room design tokens for TongdonTV (DR-006).
 * Synchronized to TypeScript/ESM, CSS Custom Properties, JSON, and Flutter Dart.
 */
export const tokens = Object.freeze({
  color: Object.freeze({
    accent: Object.freeze({
      primary: "#f5c518",
      hover: "#e0b312",
      textOnLight: "#785b00",
    }),
    surface: Object.freeze({
      dark: Object.freeze({
        canvas: "#1b1919",
        elevated: "#262323",
        subtle: "#322e2e",
        border: "#443f3f",
      }),
      light: Object.freeze({
        canvas: "#f4f7fe",
        elevated: "#ffffff",
        subtle: "#e8eefb",
        border: "#cbd5e1",
      }),
    }),
    text: Object.freeze({
      dark: Object.freeze({
        primary: "#ffffff",
        secondary: "#cbd5e1",
        muted: "#b8c0cc",
      }),
      light: Object.freeze({
        primary: "#0b0f19",
        secondary: "#334155",
        muted: "#475569",
      }),
    }),
    semantic: Object.freeze({
      dark: Object.freeze({
        danger: "#f87171",
        warning: "#fbbf24",
        success: "#4ade80",
        info: "#60a5fa",
      }),
      light: Object.freeze({
        danger: "#b91c1c",
        warning: "#92400e",
        success: "#166534",
        info: "#1d4ed8",
      }),
    }),
    focus: Object.freeze({
      ring: "#f5c518",
      ringLight: "#1d4ed8",
    }),
  }),
  font: Object.freeze({
    family: Object.freeze({
      sans: "'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    }),
    size: Object.freeze({
      xs: 12,
      sm: 14,
      base: 16,
      lg: 18,
      xl: 22,
      "2xl": 28,
      "3xl": 36,
      tvDisplay: 48,
    }),
    weight: Object.freeze({
      regular: 400,
      medium: 500,
      semibold: 600,
      bold: 700,
    }),
    lineHeight: Object.freeze({
      tight: 1.2,
      normal: 1.5,
      relaxed: 1.65,
    }),
  }),
  space: Object.freeze({
    1: 4,
    2: 8,
    3: 12,
    4: 16,
    5: 24,
    6: 32,
    7: 48,
    8: 64,
  }),
  radius: Object.freeze({
    sm: 4,
    md: 8,
    lg: 16,
    full: 9999,
  }),
  breakpoint: Object.freeze({
    mobile: 0,
    tablet: 768,
    desktop: 1024,
    tvHd: 1280,
    tvFhd: 1920,
  }),
  motion: Object.freeze({
    fastMs: 150,
    normalMs: 250,
    slowMs: 400,
    reducedMotionMs: 0,
  }),
  layout: Object.freeze({
    tvOverscanPx: 48,
    focusRingWidthPx: 3,
    minTapTargetPx: 44,
  }),
});
