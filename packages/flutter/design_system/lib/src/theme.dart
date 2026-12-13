import 'package:flutter/material.dart';
import 'tokens.dart';

class TongdonTheme {
  const TongdonTheme._();

  static ThemeData dark() {
    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      scaffoldBackgroundColor: TongdonDesignTokens.surface,
      colorScheme: const ColorScheme.dark(
        primary: TongdonDesignTokens.accent,
        onPrimary: TongdonDesignTokens.onAccent,
        secondary: TongdonDesignTokens.box,
        onSecondary: TongdonDesignTokens.headline,
        surface: TongdonDesignTokens.ink,
        onSurface: TongdonDesignTokens.headline,
        error: TongdonDesignTokens.accentText,
        outline: TongdonDesignTokens.line,
      ),
      cardTheme: CardThemeData(
        color: TongdonDesignTokens.ink,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(TongdonDesignTokens.radiusCards),
          side: const BorderSide(color: TongdonDesignTokens.line),
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: TongdonDesignTokens.accent,
          foregroundColor: TongdonDesignTokens.onAccent,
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
        primary: TongdonDesignTokens.accent,
        onPrimary: TongdonDesignTokens.onAccent,
        surface: TongdonDesignTokens.surfaceLightElevated,
        onSurface: TongdonDesignTokens.textLightPrimary,
        error: TongdonDesignTokens.semanticLightDanger,
        outline: TongdonDesignTokens.surfaceLightBorder,
      ),
    );
  }
}
