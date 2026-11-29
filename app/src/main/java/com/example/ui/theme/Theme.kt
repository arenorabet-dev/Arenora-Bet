package com.example.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp

private val ArenoraDarkColorScheme = darkColorScheme(
    primary = AmberGold,
    onPrimary = ObsidianDeep,
    primaryContainer = AmberContainer,
    onPrimaryContainer = GoldHighlight,
    secondary = EmeraldWin,
    onSecondary = ObsidianDeep,
    secondaryContainer = EmeraldContainer,
    onSecondaryContainer = EmeraldHighlight,
    tertiary = SkyInfo,
    onTertiary = ObsidianDeep,
    tertiaryContainer = SkyContainer,
    onTertiaryContainer = TextPrimary,
    background = ObsidianBg,
    onBackground = TextPrimary,
    surface = SlateSurface,
    onSurface = TextPrimary,
    surfaceVariant = SlateCard,
    onSurfaceVariant = TextSecondary,
    surfaceContainerLow = SlateSurface,
    surfaceContainer = SlateCard,
    surfaceContainerHigh = SlateElevated,
    outline = SlateBorder,
    outlineVariant = SlateBorder,
    error = CrimsonAlert,
    onError = TextPrimary,
    errorContainer = CrimsonContainer,
    onErrorContainer = TextPrimary
)

val ArenoraShapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp),
    small = RoundedCornerShape(10.dp),
    medium = RoundedCornerShape(14.dp),
    large = RoundedCornerShape(18.dp),
    extraLarge = RoundedCornerShape(24.dp)
)

@Composable
fun ArenoraBetTheme(
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = ArenoraDarkColorScheme,
        typography = ArenoraTypography,
        shapes = ArenoraShapes,
        content = content
    )
}
