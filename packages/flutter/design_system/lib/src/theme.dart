import 'package:flutter/material.dart';
import 'tokens.dart';

class TongdonTheme {
  const TongdonTheme._();

  static ThemeData dark() {
    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      scaffoldBackgroundColor: TongdonDesignTokens.voidBlack,
      colorScheme: const ColorScheme.dark(
        primary: TongdonDesignTokens.mist,
        onPrimary: TongdonDesignTokens.iron,
        secondary: TongdonDesignTokens.coralPulse,
        onSecondary: TongdonDesignTokens.pureWhite,
        surface: TongdonDesignTokens.ink,
        onSurface: TongdonDesignTokens.pureWhite,
        error: TongdonDesignTokens.coralPulse,
        outline: TongdonDesignTokens.edgeBorder,
      ),
      cardTheme: CardThemeData(
        color: TongdonDesignTokens.ink,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(TongdonDesignTokens.radiusCards),
          side: const BorderSide(color: TongdonDesignTokens.edgeBorder),
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: TongdonDesignTokens.mist,
          foregroundColor: TongdonDesignTokens.iron,
          minimumSize: const Size(0, TongdonDesignTokens.minTapTargetPx),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(TongdonDesignTokens.radiusButtons),
          ),
        ),
      ),
      focusColor: TongdonDesignTokens.focusRing,
    );
  }

  static ThemeData light() {
    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.light,
      scaffoldBackgroundColor: TongdonDesignTokens.surfaceLightCanvas,
      colorScheme: const ColorScheme.light(
        primary: TongdonDesignTokens.accentTextOnLight,
        onPrimary: TongdonDesignTokens.textDarkPrimary,
        surface: TongdonDesignTokens.surfaceLightElevated,
        onSurface: TongdonDesignTokens.textLightPrimary,
        error: TongdonDesignTokens.semanticLightDanger,
      ),
    );
  }
}
