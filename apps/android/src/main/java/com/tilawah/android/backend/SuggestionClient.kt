package com.tilawah.android.backend

import com.tilawah.android.app.AppConfig
import com.tilawah.android.app.AppError
import kotlinx.serialization.SerializationException
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import okhttp3.Request
import java.io.IOException

/** The surah the BFF suggests practising next, from `GET /me/suggestions`. */
interface SuggestionClient {
    suspend fun suggestion(): SurahSuggestion
}

class HttpSuggestionClient(
    private val http: AuthedHttpClient,
    private val baseUrl: String = AppConfig.restBaseUrl,
    private val json: Json = SuggestionJson,
) : SuggestionClient {

    override suspend fun suggestion(): SurahSuggestion {
        val request = Request.Builder()
            .url("${baseUrl}me/suggestions")
            .header("Accept", "application/json")
            .get()
            .build()
        val response = try {
            http.send(request)
        } catch (cause: AppError) {
            throw cause
        } catch (cause: IOException) {
            throw AppError.Network(cause)
        } catch (cause: Throwable) {
            throw AppError.BackendUnavailable(OPERATION, cause)
        }
        return response.use { resp ->
            val payload = resp.body.string()
            when (resp.code) {
                in 200..299 -> parse(payload)
                401 -> throw AppError.InvalidCredentials
                else -> throw AppError.BackendUnavailable(OPERATION)
            }
        }
    }

    private fun parse(payload: String): SurahSuggestion = try {
        json.decodeFromString(SuggestionsResponseDto.serializer(), payload).suggested
    } catch (_: SerializationException) {
        throw AppError.BackendUnavailable("$OPERATION.parse")
    }

    private companion object {
        const val OPERATION = "me.suggestions"
    }
}

@Serializable
data class SurahSuggestion(val surahId: String)

/** 2xx response shape for `GET /me/suggestions`. */
@Serializable
internal data class SuggestionsResponseDto(val suggested: SurahSuggestion)

internal val SuggestionJson: Json = Json { ignoreUnknownKeys = true }
