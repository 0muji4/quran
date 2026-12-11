package com.tilawah.android.features.auth

import androidx.compose.runtime.Immutable

/** [wireValue] is what the BFF stores. */
enum class Level(val label: String, val description: String, val wireValue: String) {
    Beginner(label = "Beginner", description = "Learning Arabic", wireValue = "beginner"),
    Intermediate(label = "Intermediate", description = "Working on tajweed", wireValue = "intermediate"),
    Advanced(label = "Advanced", description = "Polishing recitation", wireValue = "advanced"),
}

@Immutable
data class LevelOption(val level: Level)

val LevelOptions: List<LevelOption> = Level.entries.map(::LevelOption)

val DefaultLevel: Level = Level.Beginner
