package com.tilawah.android.app

import kotlinx.serialization.Serializable

/** Each tab has its own NavHost, so its back stack survives switching tabs. */
sealed interface Route {

    @Serializable
    data object Library : Route

    @Serializable
    data class Practice(val surahId: String, val ayahNumber: Int) : Route

    @Serializable
    data class Result(val jobId: String) : Route

    @Serializable
    data object History : Route
}
