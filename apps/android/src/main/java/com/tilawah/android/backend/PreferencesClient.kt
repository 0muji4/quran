package com.tilawah.android.backend

import com.tilawah.android.app.AppConfig
import com.tilawah.android.app.AppError
import kotlinx.serialization.SerializationException
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException

/**
 * PATCH sends only the edited fields, and the BFF echoes the merged row, which
 * then wins.
 */
interface PreferencesClient {
    suspend fun preferences(): PracticePreferences
    suspend fun updatePreferences(patch: PracticePreferencesPatch): PracticePreferences
}

class HttpPreferencesClient(
    private val http: AuthedHttpClient,
    private val baseUrl: String = AppConfig.restBaseUrl,
    private val json: Json = PreferencesJson,
) : PreferencesClient {

    override suspend fun preferences(): PracticePreferences =
        execute(
            request = Request.Builder()
                .url("${baseUrl}me/preferences")
                .header("Accept", "application/json")
                .get()
                .build(),
            operation = "me.preferences",
        )

    override suspend fun updatePreferences(patch: PracticePreferencesPatch): PracticePreferences {
        val body = json.encodeToString(PracticePreferencesPatch.serializer(), patch)
        return execute(
            request = Request.Builder()
                .url("${baseUrl}me/preferences")
                .header("Accept", "application/json")
                .patch(body.toRequestBody(JSON_MEDIA))
                .build(),
            operation = "me.preferences.patch",
        )
    }

    private suspend fun execute(request: Request, operation: String): PracticePreferences {
        val response = try {
            http.send(request)
        } catch (cause: AppError) {
            throw cause
        } catch (cause: IOException) {
            throw AppError.Network(cause)
        } catch (cause: Throwable) {
            throw AppError.BackendUnavailable(operation, cause)
        }
        return response.use { resp ->
            val payload = resp.body.string()
            when (resp.code) {
                in 200..299 -> parse(payload, operation)
                401 -> throw AppError.InvalidCredentials
                else -> throw AppError.BackendUnavailable(operation)
            }
        }
    }

    private fun parse(payload: String, operation: String): PracticePreferences = try {
        json.decodeFromString(PreferencesResponseDto.serializer(), payload).preferences
    } catch (_: SerializationException) {
        throw AppError.BackendUnavailable("$operation.parse")
    }

    private companion object {
        val JSON_MEDIA = "application/json; charset=utf-8".toMediaType()
    }
}

@Serializable
data class PracticePreferences(
    val referenceReciterId: String,
    /** Decimal in the closed range [0.5, 2.0] (BFF validation + column CHECK). */
    val defaultPlaybackSpeed: Double,
    val dailyReminderEnabled: Boolean,
    /** 24-hour "HH:mm" — matches the BFF regex and the Postgres TIME column. */
    val dailyReminderTime: String,
) {
    companion object {
        /** Server-side column defaults; the optimistic baseline before the first GET. */
        val Default = PracticePreferences(
            referenceReciterId = "husary-muallim",
            defaultPlaybackSpeed = 1.0,
            dailyReminderEnabled = false,
            dailyReminderTime = "08:00",
        )
    }
}

/**
 * Null fields are dropped on the wire, so an unsent field never overwrites its
 * column.
 */
@Serializable
data class PracticePreferencesPatch(
    val referenceReciterId: String? = null,
    val defaultPlaybackSpeed: Double? = null,
    val dailyReminderEnabled: Boolean? = null,
    val dailyReminderTime: String? = null,
)

@Serializable
internal data class PreferencesResponseDto(val preferences: PracticePreferences)

internal val PreferencesJson: Json = Json {
    ignoreUnknownKeys = true
    encodeDefaults = false
    explicitNulls = false
}
