package com.tilawah.android.reminder

import android.content.Context
import android.content.Intent
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.tilawah.android.MainActivity

/** Where a tap on the daily reminder takes the user. */
sealed interface ReminderDestination {
    /** The suggested surah from its first ayah. */
    data class Practice(val surahId: String) : ReminderDestination

    /** A reminder without a suggestion. */
    data object Library : ReminderDestination
}

private const val ACTION_OPEN_REMINDER = "com.tilawah.android.action.OPEN_DAILY_REMINDER"
private const val EXTRA_SURAH_ID = "surahId"

/** The intent a tap on the daily reminder sends to [MainActivity]. */
fun reminderTapIntent(context: Context, suggestion: SuggestedSurah?): Intent =
    Intent(context, MainActivity::class.java)
        .setAction(ACTION_OPEN_REMINDER)
        // SINGLE_TOP hands the tap to the running activity through
        // onNewIntent instead of recreating it.
        .addFlags(
            Intent.FLAG_ACTIVITY_NEW_TASK or
                Intent.FLAG_ACTIVITY_CLEAR_TOP or
                Intent.FLAG_ACTIVITY_SINGLE_TOP,
        )
        .apply { suggestion?.let { putExtra(EXTRA_SURAH_ID, it.surahId) } }

/** Null for an intent that is not a tap on the daily reminder. */
fun reminderDestination(intent: Intent?): ReminderDestination? {
    if (intent?.action != ACTION_OPEN_REMINDER) return null
    // Reopening the app from Recents replays the intent that started it.
    if (intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0) return null
    return intent.getStringExtra(EXTRA_SURAH_ID)?.let { ReminderDestination.Practice(it) }
        ?: ReminderDestination.Library
}

/**
 * Holds the destination of a tapped daily reminder until `AppRoot` opens
 * it. The tap can arrive before `AppRoot` exists, when it is what started
 * the activity.
 */
class ReminderTapRouter {
    var pending: ReminderDestination? by mutableStateOf(null)
        private set

    /** Ignores intents that are not a tap on the daily reminder. */
    fun intentReceived(intent: Intent?) {
        reminderDestination(intent)?.let { pending = it }
    }

    /** Returns the pending destination once. */
    fun take(): ReminderDestination? = pending.also { pending = null }
}
