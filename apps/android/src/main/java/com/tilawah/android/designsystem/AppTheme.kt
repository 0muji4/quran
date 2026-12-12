package com.tilawah.android.designsystem

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.sp
import com.tilawah.android.R
import com.tilawah.android.designsystem.generated.AppColors
import com.tilawah.android.designsystem.generated.DarkAppColors
import com.tilawah.android.designsystem.generated.DarkColorScheme
import com.tilawah.android.designsystem.generated.LightAppColors
import com.tilawah.android.designsystem.generated.LightColorScheme
import com.tilawah.android.designsystem.generated.TokenShape
import com.tilawah.android.designsystem.generated.TokenSpacing

/**
 * The only file outside `designsystem.generated` that imports it; components
 * read tokens through [AppTheme].
 */
object AppTheme {
    val colorScheme: ColorScheme
        @Composable @ReadOnlyComposable get() = MaterialTheme.colorScheme

    val appColors: AppColors
        @Composable @ReadOnlyComposable get() = LocalAppColors.current

    val spacing: TokenSpacing
        get() = TokenSpacing

    val shapes: Shapes
        @Composable @ReadOnlyComposable get() = MaterialTheme.shapes

    val typography: Typography
        @Composable @ReadOnlyComposable get() = MaterialTheme.typography

    val quranTypography: QuranTypography
        get() = AppQuranTypography
}

/** Sizes are `sp`, so they follow the font scale. */
data class QuranTypography(
    val ayah: TextStyle,
    /** An ayah too long for [ayah], such as 2:255. */
    val ayahLong: TextStyle,
    val ayahNumber: TextStyle,
)

private val AmiriQuran = FontFamily(Font(R.font.tilawah_amiri_quran_regular))

internal val AppQuranTypography = QuranTypography(
    ayah = TextStyle(fontFamily = AmiriQuran, fontSize = 34.sp),
    ayahLong = TextStyle(fontFamily = AmiriQuran, fontSize = 28.sp),
    ayahNumber = TextStyle(fontFamily = AmiriQuran, fontSize = 20.sp),
)

internal data class AppThemeColors(
    val colorScheme: ColorScheme,
    val appColors: AppColors,
)

internal fun appThemeColors(darkTheme: Boolean): AppThemeColors =
    if (darkTheme) {
        AppThemeColors(DarkColorScheme, DarkAppColors)
    } else {
        AppThemeColors(LightColorScheme, LightAppColors)
    }

internal val AppShapes = Shapes(
    extraSmall = RoundedCornerShape(TokenShape.extraSmall),
    small = RoundedCornerShape(TokenShape.small),
    medium = RoundedCornerShape(TokenShape.medium),
    large = RoundedCornerShape(TokenShape.large),
    extraLarge = RoundedCornerShape(TokenShape.extraLarge),
)

private val LocalAppColors = staticCompositionLocalOf<AppColors> {
    error("AppColors not provided — wrap your composable with AppTheme { ... }")
}

/**
 * Dynamic colour is not used, so the brand palette applies whatever the
 * wallpaper.
 */
@Composable
fun AppTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit,
) {
    val colors = appThemeColors(darkTheme)
    CompositionLocalProvider(LocalAppColors provides colors.appColors) {
        MaterialTheme(
            colorScheme = colors.colorScheme,
            shapes = AppShapes,
            content = content,
        )
    }
}
