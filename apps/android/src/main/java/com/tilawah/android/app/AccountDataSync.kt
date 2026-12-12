package com.tilawah.android.app

import com.tilawah.android.reminder.ReminderSync
import com.tilawah.android.reminder.SuggestionSync
import com.tilawah.android.storage.HistoryStore
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import java.time.Duration
import java.time.Instant

/**
 * Wipes the account's data on sign-out, so it never shows for the next account.
 */
class AccountDataSync(
    private val historyStore: HistoryStore,
    private val suggestionSync: SuggestionSync,
    private val reminderSync: ReminderSync,
    private val now: () -> Instant = Instant::now,
) {
    private var lastRefreshAt: Instant? = null
    private var lastSeenPracticedAt: Instant? = null

    suspend fun sessionChanged(signedIn: Boolean) {
        if (signedIn) {
            refresh()
        } else {
            historyStore.clear()
            suggestionSync.clear()
            reminderSync.clear()
            lastRefreshAt = null
            lastSeenPracticedAt = null
        }
    }

    suspend fun didBecomeActive(signedIn: Boolean) {
        // Without a previous refresh, `sessionChanged` has not run yet and
        // will do the first one.
        val last = lastRefreshAt ?: return
        if (!signedIn || Duration.between(last, now()) < FOREGROUND_REFRESH_THROTTLE) return
        refresh()
    }

    suspend fun historyChanged(signedIn: Boolean) {
        val practicedAt = historyStore.lastPracticed().first()?.practicedAt ?: return
        if (!signedIn || practicedAt == lastSeenPracticedAt) return
        lastSeenPracticedAt = practicedAt
        suggestionSync.refresh()
    }

    private suspend fun refresh() {
        // This refresh fetches the suggestion itself; only a practice newer
        // than the one already on the device makes `historyChanged` fetch
        // it again.
        lastSeenPracticedAt = historyStore.lastPracticed().first()?.practicedAt
        coroutineScope {
            launch { historyStore.refreshFromRemote() }
            launch { suggestionSync.refresh() }
            launch { reminderSync.refreshPreferences() }
        }
        lastRefreshAt = now()
    }

    companion object {
        /** Matches the web client's REFRESH_INTERVAL_MS. */
        val FOREGROUND_REFRESH_THROTTLE: Duration = Duration.ofSeconds(30)
    }
}
