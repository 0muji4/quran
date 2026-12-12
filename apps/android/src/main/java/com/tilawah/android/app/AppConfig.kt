package com.tilawah.android.app

import com.tilawah.android.BuildConfig

object AppConfig {
    val baseUrl: String = normalize(BuildConfig.BFF_BASE_URL)

    val graphqlUrl: String = "${baseUrl}graphql"

    val restBaseUrl: String = baseUrl

    /** Blank when unset at build time, which disables the Google button. */
    val googleServerClientId: String = BuildConfig.GOOGLE_SERVER_CLIENT_ID

    const val TELEMETRY_SUBSYSTEM: String = "com.tilawah.android"

    private fun normalize(url: String): String =
        if (url.endsWith("/")) url else "$url/"
}
