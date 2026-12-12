import 'package:flutter/material.dart';
import 'tokens.dart';

class TongdonTheme {
  const TongdonTheme._();

  static ThemeData dark() {
    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      scaffoldBackgroundColor: TongdonDesignTokens.surfaceDarkCanvas,
      colorScheme: const ColorScheme.dark(
        primary: TongdonDesignTokens.accentPrimary,
        onPrimary: TongdonDesignTokens.textLightPrimary,
        surface: TongdonDesignTokens.surfaceDarkElevated,
        onSurface: TongdonDesignTokens.textDarkPrimary,
        error: TongdonDesignTokens.semanticDarkDanger,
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
