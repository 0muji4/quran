package com.tilawah.android.features.library

enum class LibraryFilter {
    All,
    Mecca,
    Medina,
    Short,
    ;

    companion object {
        /** Surahs of "Al-Ikhlas" length or shorter. Used by `Short`. */
        const val SHORT_AYAH_CUTOFF = 20
    }
}
