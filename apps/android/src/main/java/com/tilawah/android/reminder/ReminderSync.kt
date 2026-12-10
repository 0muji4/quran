package com.tilawah.android.reminder

import com.tilawah.android.app.AppError
import com.tilawah.android.backend.PracticePreferences
import com.tilawah.android.backend.PreferencesClient
import com.tilawah.android.telemetry.Telemetry
import kotlinx.coroutines.CancellationException

/** Brings the account's reminder setting onto the device and its alarm. */
class ReminderSync(
    private val client: PreferencesClient,
    private val alarms: ReminderAlarms,
    private val telemetry: Telemetry,
) {
    /** On failure the setting already on the device stays. */
    suspend fun refreshPreferences() = report("reminder.preferences") {
        alarms.apply(client.preferences().reminderSetting())
    }

    suspend fun preferencesSaved(preferences: PracticePreferences) = report("reminder.apply") {
        alarms.apply(preferences.reminderSetting())
    }

    suspend fun clear() = report("reminder.clear") {
        alarms.clear()
    }

    private suspend fun report(operation: String, block: suspend () -> Unit) {
        try {
            block()
        } catch (cause: CancellationException) {
            throw cause
        } catch (cause: AppError) {
            telemetry.error(cause, mapOf("operation" to operation))
        } catch (cause: Throwable) {
            telemetry.error(
                AppError.BackendUnavailable(operation, cause),
                mapOf(
                    "operation" to operation,
                    "raw_error" to (cause.message ?: cause.javaClass.simpleName),
                ),
            )
        }
    }
}
