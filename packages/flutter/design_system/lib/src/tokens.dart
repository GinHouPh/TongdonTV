import 'dart:ui' show Color;

/// Clean-room design tokens synchronized from `packages/shared/design_tokens` (CR-010, DR-006).
class TongdonDesignTokens {
  const TongdonDesignTokens._();

  // CR-010 Midnight Cockpit Palette
  static const Color voidBlack = Color(0xFF040506);
  static const Color ink = Color(0xFF07080A);
  static const Color obsidian = Color(0xFF111214);
  static const Color graphite = Color(0xFF1B1C1E);
  static const Color edgeBorder = Color(0xFF363739);
  static const Color slate = Color(0xFF2F3031);
  static const Color iron = Color(0xFF454647);
  static const Color smoke = Color(0xFF6A6B6C);
  static const Color ash = Color(0xFF9C9C9D);
  static const Color mutedAa = Color(0xFF8C8D8E);
  static const Color mist = Color(0xFFE6E6E6);
  static const Color pureWhite = Color(0xFFFFFFFF);
  static const Color coralPulse = Color(0xFFFF6363);
  static const Color emberHush = Color(0xFF452324);
  static const Color electricSky = Color(0xFF63A1FF);
  static const Color cobaltEdge = Color(0xFF143CA3);
  static const Color deepSpace = Color(0xFF02193B);
  static const Color infoBlue = Color(0xFF56C2FF);
  static const Color successGreen = Color(0xFF59D499);

  // Action & Accent Roles
  static const Color actionPrimaryBg = Color(0xFFE6E6E6);
  static const Color actionPrimaryFg = Color(0xFF454647);
  static const Color accentPrimary = Color(0xFFFF6363);
  static const Color accentHover = Color(0xFFFF7A7A);
  static const Color accentTint = Color(0xFF452324);
  static const Color accentTextOnLight = Color(0xFF785B00);

  // Dark Surfaces (Levels 0-4)
  static const Color surfaceDarkCanvas = Color(0xFF040506);
  static const Color surfaceDarkElevated = Color(0xFF07080A);
  static const Color surfaceDarkRecessed = Color(0xFF111214);
  static const Color surfaceDarkSubtle = Color(0xFF111214);
  static const Color surfaceDarkBadge = Color(0xFF1B1C1E);
  static const Color surfaceDarkAccentTint = Color(0xFF452324);
  static const Color surfaceDarkBorder = Color(0xFF363739);

  // Deprecated M1 Light Surface Aliases
  static const Color surfaceLightCanvas = Color(0xFFF4F7FE);
  static const Color surfaceLightElevated = Color(0xFFFFFFFF);
  static const Color surfaceLightSubtle = Color(0xFFE8EEFB);
  static const Color surfaceLightBorder = Color(0xFFCBD5E1);

  // Text Tokens
  static const Color textDarkPrimary = Color(0xFFFFFFFF);
  static const Color textDarkSecondary = Color(0xFF9C9C9D);
  static const Color textDarkMuted = Color(0xFF8C8D8E);
  static const Color textDarkMetaLarge = Color(0xFF6A6B6C);
  static const Color textLightPrimary = Color(0xFF0B0F19);
  static const Color textLightSecondary = Color(0xFF334155);
  static const Color textLightMuted = Color(0xFF475569);

  // Semantic Tokens
  static const Color semanticDarkDanger = Color(0xFFFF6363);
  static const Color semanticDarkDangerSolid = Color(0xFF991B1B);
  static const Color semanticDarkWarning = Color(0xFFFBBF24);
  static const Color semanticDarkSuccess = Color(0xFF59D499);
  static const Color semanticDarkInfo = Color(0xFF56C2FF);
  static const Color semanticLightDanger = Color(0xFFB91C1C);
  static const Color semanticLightWarning = Color(0xFF92400E);
  static const Color semanticLightSuccess = Color(0xFF166534);
  static const Color semanticLightInfo = Color(0xFF1D4ED8);
  static const Color focusRing = Color(0xFFFFFFFF);

  // Spacing (8px base + M1 4-pt aliases)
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
  static const double space80 = 80.0;
  static const double space96 = 96.0;
  static const double space120 = 120.0;
  static const double space224 = 224.0;

  // Radii & Layout
  static const double radiusSm = 4.0;
  static const double radiusBadges = 6.0;
  static const double radiusMd = 8.0;
  static const double radiusInputs = 8.0;
  static const double radiusButtons = 8.0;
  static const double radiusLg = 16.0;
  static const double radiusCards = 16.0;
  static const double radiusLargeCards = 20.0;
  static const double radiusPills = 9999.0;
  static const double radiusIconContainers = 99999.0;
  static const double cardPaddingPx = 24.0;
  static const double glassBlurPx = 48.0;
  static const double minTapTargetPx = 44.0;
}
