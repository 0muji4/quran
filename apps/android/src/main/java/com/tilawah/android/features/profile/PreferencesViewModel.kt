package com.tilawah.android.features.profile

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.tilawah.android.app.AppError
import com.tilawah.android.backend.PracticePreferences
import com.tilawah.android.backend.PracticePreferencesPatch
import com.tilawah.android.backend.PreferencesClient
import com.tilawah.android.reminder.ReminderAuthorization
import com.tilawah.android.reminder.ReminderPermission
import com.tilawah.android.reminder.ReminderSync
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/**
 * Edits apply at once and roll back if the PATCH fails. The server's echo wins,
 * so its normalisation sticks.
 */
class PreferencesViewModel(
    private val client: PreferencesClient,
    private val reminders: ReminderSync? = null,
    private val permission: ReminderPermission? = null,
) : ViewModel() {

    private val _state = MutableStateFlow(
        PreferencesUiState(
            preferences = PracticePreferences.Default,
            isLoaded = false,
            errorMessage = null,
        ),
    )
    val state: StateFlow<PreferencesUiState> = _state.asStateFlow()

    /**
     * A failed load keeps the defaults, which the BFF would return for a user
     * without a row anyway.
     */
    fun load() {
        if (_state.value.isLoaded) return
        viewModelScope.launch {
            val loaded = try {
                client.preferences()
            } catch (_: Throwable) {
                null
            }
            _state.update { it.copy(preferences = loaded ?: it.preferences, isLoaded = true) }
        }
    }

    /** Read on every resume: the user can change it in the system settings. */
    fun refreshReminderAuthorization() {
        val permission = permission ?: return
        viewModelScope.launch {
            val authorization = permission.authorization()
            _state.update { it.copy(reminderAuthorization = authorization) }
        }
    }

    fun notificationPromptAnswered() {
        val permission = permission ?: return
        viewModelScope.launch {
            try {
                permission.markAsked()
            } catch (_: AppError) {
                // The notice then offers the prompt again, which Android
                // answers at once if the user has declined for good.
            }
            val authorization = permission.authorization()
            _state.update { it.copy(reminderAuthorization = authorization) }
        }
    }

    fun setReciter(id: String) =
        applyEdit(PracticePreferencesPatch(referenceReciterId = id)) { it.copy(referenceReciterId = id) }

    fun setPlaybackSpeed(speed: Double) =
        applyEdit(PracticePreferencesPatch(defaultPlaybackSpeed = speed)) { it.copy(defaultPlaybackSpeed = speed) }

    fun setReminderEnabled(enabled: Boolean) =
        applyEdit(
            PracticePreferencesPatch(dailyReminderEnabled = enabled),
            onSaved = { reminders?.preferencesSaved(it) },
        ) { it.copy(dailyReminderEnabled = enabled) }

    fun setReminderTime(time: String) =
        applyEdit(
            PracticePreferencesPatch(dailyReminderTime = time),
            onSaved = { reminders?.preferencesSaved(it) },
        ) { it.copy(dailyReminderTime = time) }

    private fun applyEdit(
        patch: PracticePreferencesPatch,
        onSaved: suspend (PracticePreferences) -> Unit = {},
        optimistic: (PracticePreferences) -> PracticePreferences,
    ) {
        val previous = _state.value.preferences
        _state.update { it.copy(preferences = optimistic(it.preferences), errorMessage = null) }
        viewModelScope.launch {
            val echoed = try {
                client.updatePreferences(patch)
            } catch (_: Throwable) {
                _state.update { it.copy(preferences = previous, errorMessage = SAVE_FAILED_MESSAGE) }
                return@launch
            }
            _state.update { it.copy(preferences = echoed) }
            onSaved(echoed)
        }
    }

    private companion object {
        const val SAVE_FAILED_MESSAGE = "Couldn't save preference. Try again."
    }
}

data class PreferencesUiState(
    val preferences: PracticePreferences,
    val isLoaded: Boolean,
    val errorMessage: String?,
    val reminderAuthorization: ReminderAuthorization? = null,
) {
    val reminderPermissionNotice: ReminderPermissionNotice?
        get() = if (!preferences.dailyReminderEnabled) {
            null
        } else {
            when (reminderAuthorization) {
                ReminderAuthorization.NotAsked -> ReminderPermissionNotice.NotAsked
                ReminderAuthorization.Denied -> ReminderPermissionNotice.Denied
                ReminderAuthorization.Allowed, null -> null
            }
        }
}

enum class ReminderPermissionNotice {
    NotAsked,

    Denied,
}
