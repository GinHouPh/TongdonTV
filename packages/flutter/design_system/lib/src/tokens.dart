import 'dart:ui' show Color;

/// Clean-room design tokens synchronized from `packages/shared/design_tokens` (`CR-014` Editorial Crimson Dark, `DR-006`).
class TongdonDesignTokens {
  const TongdonDesignTokens._();

  // CR-014 Editorial Crimson Dark Palette (agapeinfosys schema)
  static const Color ink = Color(0xFF0C0C0C);
  static const Color surface = Color(0xFF141414);
  static const Color box = Color(0xFF2C2C2C);
  static const Color line = Color(0xFF383838);
  static const Color muted = Color(0xFF828282);
  static const Color mutedAa = Color(0xFF949494);
  static const Color body = Color(0xFFD8D8D8);
  static const Color headline = Color(0xFFFFFFFF);
  static const Color pureWhite = Color(0xFFFFFFFF);
  static const Color accent = Color(0xFFD90429);
  static const Color accentText = Color(0xFFFF4D63);
  static const Color onAccent = Color(0xFFFFFFFF);
  static const Color infoBlue = Color(0xFF56C2FF);
  static const Color successGreen = Color(0xFF59D499);

  // Action & Accent Roles
  static const Color actionPrimaryBg = Color(0xFFD90429);
  static const Color actionPrimaryFg = Color(0xFFFFFFFF);
  static const Color actionSolidBg = Color(0xFF2C2C2C);
  static const Color actionSolidFg = Color(0xFFFFFFFF);
  static const Color accentPrimary = Color(0xFFD90429);
  static const Color accentHover = Color(0xFFEF233C);
  static const Color accentTint = Color(0xFF2A0A0F);
  static const Color accentTextOnLight = Color(0xFFA4031F);

  // Dark Architectural Surfaces
  static const Color surfaceDarkCanvas = Color(0xFF141414);
  static const Color surfaceDarkElevated = Color(0xFF0C0C0C);
  static const Color surfaceDarkRecessed = Color(0xFF0C0C0C);
  static const Color surfaceDarkSubtle = Color(0xFF141414);
  static const Color surfaceDarkBadge = Color(0xFF2C2C2C);
  static const Color surfaceDarkBorder = Color(0xFF383838);

  // Optional Warm-Bone Light Surface Palette
  static const Color surfaceLightCanvas = Color(0xFFF6F6F3);
  static const Color surfaceLightElevated = Color(0xFFECEBE7);
  static const Color surfaceLightSubtle = Color(0xFFE1E0DB);
  static const Color surfaceLightBorder = Color(0xFFCDCCC6);

  // Text Tokens
  static const Color textDarkPrimary = Color(0xFFFFFFFF);
  static const Color textDarkSecondary = Color(0xFFD8D8D8);
  static const Color textDarkMuted = Color(0xFF828282);
  static const Color textLightPrimary = Color(0xFF0C0C0C);
  static const Color textLightSecondary = Color(0xFF2B2A28);
  static const Color textLightMuted = Color(0xFF64635E);

  // Semantic Tokens
  static const Color semanticDarkDanger = Color(0xFFFF4D63);
  static const Color semanticDarkDangerSolid = Color(0xFFD90429);
  static const Color semanticDarkWarning = Color(0xFFFBBF24);
  static const Color semanticDarkSuccess = Color(0xFF59D499);
  static const Color semanticDarkInfo = Color(0xFF56C2FF);
  static const Color semanticLightDanger = Color(0xFFB91C1C);
  static const Color semanticLightWarning = Color(0xFF92400E);
  static const Color semanticLightSuccess = Color(0xFF166534);
  static const Color semanticLightInfo = Color(0xFF1D4ED8);
  static const Color focusRing = Color(0xFFD90429);

  // Spacing (8px base)
  static const double spaceUnit = 8.0;
  static const double space1 = 4.0;
  static const double space2 = 8.0;
  static const double space3 = 12.0;
  static const double space4 = 16.0;
  static const double space5 = 24.0;
  static const double space6 = 32.0;
  static const double space8 = 8.0;
  static const double space16 = 16.0;
  static const double space24 = 24.0;
  static const double space32 = 32.0;
  static const double space40 = 40.0;
  static const double space48 = 48.0;
  static const double space56 = 56.0;
  static const double space64 = 64.0;
  static const double space72 = 72.0;
  static const double space144 = 144.0;

  // Sharp Architectural Radii & Layout
  static const double radiusSharp = 0.0;
  static const double radiusSm = 0.0;
  static const double radiusBadges = 0.0;
  static const double radiusMd = 0.0;
  static const double radiusInputs = 0.0;
  static const double radiusButtons = 0.0;
  static const double radiusLg = 0.0;
  static const double radiusCards = 0.0;
  static const double radiusLargeCards = 0.0;
  static const double radiusPills = 9999.0;
  static const double radiusIconContainers = 99999.0;
  static const double cardPaddingPx = 24.0;
  static const double minTapTargetPx = 44.0;
  static const double tvOverscanPx = 48.0;
}
