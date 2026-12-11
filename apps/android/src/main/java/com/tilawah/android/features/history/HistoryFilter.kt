package com.tilawah.android.features.history

sealed interface HistoryFilter {
    data object All : HistoryFilter
    data class Surah(val id: String, val nameEn: String) : HistoryFilter
}
