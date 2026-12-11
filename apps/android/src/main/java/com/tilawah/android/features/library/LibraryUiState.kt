package com.tilawah.android.features.library

import com.tilawah.android.app.AppError
import com.tilawah.android.backend.SurahSummary

sealed interface LibraryUiState {
    data object Idle : LibraryUiState
    data object Loading : LibraryUiState
    data class Loaded(val surahs: List<SurahSummary>) : LibraryUiState
    data class Failed(val error: AppError) : LibraryUiState
}
