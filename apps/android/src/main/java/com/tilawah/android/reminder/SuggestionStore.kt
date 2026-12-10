package com.tilawah.android.reminder

import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import com.tilawah.android.app.AppError
import kotlinx.coroutines.flow.first
import kotlinx.serialization.SerializationException
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import java.io.IOException

/** The suggested surah with what the reminder needs to name it. */
@Serializable
data class SuggestedSurah(
    val surahId: String,
    val nameEn: String,
    val ayahCount: Int,
)

interface SuggestionStore {
    suspend fun suggestion(): SuggestedSurah?
    suspend fun setSuggestion(suggestion: SuggestedSurah)
    suspend fun clear()
}

class DataStoreSuggestionStore(
    private val dataStore: DataStore<Preferences>,
) : SuggestionStore {

    private val key = stringPreferencesKey("tilawah:suggestion")

    override suspend fun suggestion(): SuggestedSurah? {
        val raw = try {
            dataStore.data.first()[key]
        } catch (_: IOException) {
            null
        } ?: return null
        return try {
            Json.decodeFromString(SuggestedSurah.serializer(), raw)
        } catch (_: SerializationException) {
            null
        }
    }

    override suspend fun setSuggestion(suggestion: SuggestedSurah) {
        write { it[key] = Json.encodeToString(SuggestedSurah.serializer(), suggestion) }
    }

    override suspend fun clear() {
        write { it.remove(key) }
    }

    private suspend fun write(block: (androidx.datastore.preferences.core.MutablePreferences) -> Unit) {
        try {
            dataStore.edit(block)
        } catch (_: IOException) {
            throw AppError.StorageUnavailable
        }
    }
}

/** In-process [SuggestionStore] for unit tests and Compose previews. */
class InMemorySuggestionStore(private var stored: SuggestedSurah? = null) : SuggestionStore {
    override suspend fun suggestion(): SuggestedSurah? = stored

    override suspend fun setSuggestion(suggestion: SuggestedSurah) {
        stored = suggestion
    }

    override suspend fun clear() {
        stored = null
    }
}
