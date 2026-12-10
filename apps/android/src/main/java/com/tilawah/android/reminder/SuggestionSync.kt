package com.tilawah.android.reminder

import com.tilawah.android.app.AppError
import com.tilawah.android.backend.QuranBackend
import com.tilawah.android.backend.SuggestionClient
import com.tilawah.android.telemetry.Telemetry
import kotlinx.coroutines.CancellationException

class SuggestionSync(
    private val client: SuggestionClient,
    private val surahs: QuranBackend,
    private val store: SuggestionStore,
    private val telemetry: Telemetry,
) {
    /** On failure the stored suggestion stays: an older one is better than none. */
    suspend fun refresh() {
        try {
            val suggestion = client.suggestion()
            val surah = surahs.surah(suggestion.surahId)
                ?: throw AppError.BackendUnavailable("suggestion.surah")
            store.setSuggestion(SuggestedSurah(surah.id, surah.nameEn, surah.ayahCount))
        } catch (cause: CancellationException) {
            throw cause
        } catch (cause: AppError) {
            telemetry.error(cause, mapOf("operation" to "suggestion.refresh"))
        } catch (cause: Throwable) {
            telemetry.error(
                AppError.BackendUnavailable("suggestion.refresh", cause),
                mapOf(
                    "operation" to "suggestion.refresh",
                    "raw_error" to (cause.message ?: cause.javaClass.simpleName),
                ),
            )
        }
    }

    suspend fun clear() {
        store.clear()
    }
}
