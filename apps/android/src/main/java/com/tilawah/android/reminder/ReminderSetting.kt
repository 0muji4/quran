package com.tilawah.android.reminder

import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.MutablePreferences
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import com.tilawah.android.app.AppError
import com.tilawah.android.backend.PracticePreferences
import kotlinx.coroutines.flow.first
import kotlinx.serialization.SerializationException
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import java.io.IOException

/** The account's daily reminder setting, kept on the device for the alarm. */
@Serializable
data class ReminderSetting(
    val enabled: Boolean,
    /** 24-hour "HH:mm", as the BFF stores it. */
    val time: String,
)

fun PracticePreferences.reminderSetting() = ReminderSetting(dailyReminderEnabled, dailyReminderTime)

interface ReminderSettingStore {
    suspend fun setting(): ReminderSetting?
    suspend fun setSetting(setting: ReminderSetting)
    suspend fun clear()
}

class DataStoreReminderSettingStore(
    private val dataStore: DataStore<Preferences>,
) : ReminderSettingStore {

    private val key = stringPreferencesKey("tilawah:reminder-setting")

    override suspend fun setting(): ReminderSetting? {
        val raw = try {
            dataStore.data.first()[key]
        } catch (_: IOException) {
            null
        } ?: return null
        return try {
            Json.decodeFromString(ReminderSetting.serializer(), raw)
        } catch (_: SerializationException) {
            null
        }
    }

    override suspend fun setSetting(setting: ReminderSetting) {
        write { it[key] = Json.encodeToString(ReminderSetting.serializer(), setting) }
    }

    override suspend fun clear() {
        write { it.remove(key) }
    }

    private suspend fun write(block: (MutablePreferences) -> Unit) {
        try {
            dataStore.edit(block)
        } catch (_: IOException) {
            throw AppError.StorageUnavailable
        }
    }
}

/** In-process [ReminderSettingStore] for unit tests and Compose previews. */
class InMemoryReminderSettingStore(private var stored: ReminderSetting? = null) : ReminderSettingStore {
    override suspend fun setting(): ReminderSetting? = stored

    override suspend fun setSetting(setting: ReminderSetting) {
        stored = setting
    }

    override suspend fun clear() {
        stored = null
    }
}
