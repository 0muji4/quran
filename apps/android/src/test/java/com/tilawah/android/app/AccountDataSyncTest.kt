package com.tilawah.android.app

import com.tilawah.android.backend.MockPreferencesClient
import com.tilawah.android.backend.PracticePreferences
import com.tilawah.android.backend.SurahSuggestion
import com.tilawah.android.reminder.Asr
import com.tilawah.android.reminder.FakeAlarmScheduler
import com.tilawah.android.reminder.FakeReminderNotifier
import com.tilawah.android.reminder.FakeSuggestionClient
import com.tilawah.android.reminder.Ikhlas
import com.tilawah.android.reminder.InMemoryReminderSettingStore
import com.tilawah.android.reminder.InMemorySuggestionStore
import com.tilawah.android.reminder.ReminderAlarms
import com.tilawah.android.reminder.ReminderSetting
import com.tilawah.android.reminder.ReminderSync
import com.tilawah.android.reminder.SuggestionSync
import com.tilawah.android.reminder.backendKnowingSuggestedSurahs
import com.tilawah.android.storage.HistoryStore
import com.tilawah.android.storage.InMemoryHistoryStore
import com.tilawah.android.storage.LastPracticed
import com.tilawah.android.telemetry.TelemetrySpy
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test
import java.time.Instant

class AccountDataSyncTest {

    private val history = CountingHistoryStore()
    private val client = FakeSuggestionClient()
    private val suggestions = InMemorySuggestionStore()
    private val reminderSettings = InMemoryReminderSettingStore()
    private val alarm = FakeAlarmScheduler()
    private var clock = Instant.parse("2026-12-10T07:00:00Z")
    private val sync = AccountDataSync(
        historyStore = history,
        suggestionSync = SuggestionSync(client, backendKnowingSuggestedSurahs(), suggestions, TelemetrySpy()),
        reminderSync = ReminderSync(
            client = MockPreferencesClient(
                preferencesResult = Result.success(PracticePreferences.Default.copy(dailyReminderEnabled = true)),
            ),
            alarms = ReminderAlarms(reminderSettings, history, suggestions, alarm, FakeReminderNotifier(), now = { clock }),
            telemetry = TelemetrySpy(),
        ),
        now = { clock },
    )

    // Session changes

    @Test
    fun `sign-in refreshes the history, the suggestion and the reminder setting`() = runTest {
        sync.sessionChanged(signedIn = true)

        assertEquals(1, history.refreshCount)
        assertEquals(Ikhlas, suggestions.suggestion())
        assertEquals(true, reminderSettings.setting()?.enabled)
        assertNotNull(alarm.scheduledAt)
    }

    @Test
    fun `sign-out clears the history, the suggestion and the reminder without fetching`() = runTest {
        suggestions.setSuggestion(Asr)
        reminderSettings.setSetting(ReminderSetting(enabled = true, time = "08:00"))
        alarm.schedule(clock)

        sync.sessionChanged(signedIn = false)

        assertEquals(1, history.clearCount)
        assertNull(suggestions.suggestion())
        assertNull(reminderSettings.setting())
        assertNull(alarm.scheduledAt)
        assertEquals(0, history.refreshCount)
        assertEquals(0, client.callCount)
    }

    // History changes

    @Test
    fun `a new practice refetches the suggestion`() = runTest {
        sync.sessionChanged(signedIn = true)
        client.result = Result.success(SurahSuggestion(Asr.surahId))

        history.setLastPracticed(practice(at = clock))
        sync.historyChanged(signedIn = true)

        assertEquals(2, client.callCount)
        assertEquals(Asr, suggestions.suggestion())
    }

    @Test
    fun `the practice the refresh already saw does not refetch`() = runTest {
        history.setLastPracticed(practice(at = clock.minusSeconds(3600)))
        sync.sessionChanged(signedIn = true)

        sync.historyChanged(signedIn = true)

        assertEquals(1, client.callCount)
    }

    @Test
    fun `a practice while signed out does not fetch`() = runTest {
        history.setLastPracticed(practice(at = clock))

        sync.historyChanged(signedIn = false)

        assertEquals(0, client.callCount)
    }

    // Return to the foreground

    @Test
    fun `foreground before the first refresh does nothing`() = runTest {
        sync.didBecomeActive(signedIn = true)

        assertEquals(0, history.refreshCount)
        assertEquals(0, client.callCount)
    }

    @Test
    fun `foreground within the throttle does not refresh again`() = runTest {
        sync.sessionChanged(signedIn = true)
        clock = clock.plus(AccountDataSync.FOREGROUND_REFRESH_THROTTLE).minusSeconds(1)

        sync.didBecomeActive(signedIn = true)

        assertEquals(1, history.refreshCount)
        assertEquals(1, client.callCount)
    }

    @Test
    fun `foreground after the throttle refreshes the history and the suggestion`() = runTest {
        sync.sessionChanged(signedIn = true)
        clock = clock.plus(AccountDataSync.FOREGROUND_REFRESH_THROTTLE)

        sync.didBecomeActive(signedIn = true)

        assertEquals(2, history.refreshCount)
        assertEquals(2, client.callCount)
    }

    @Test
    fun `foreground while signed out does nothing`() = runTest {
        sync.sessionChanged(signedIn = true)
        clock = clock.plus(AccountDataSync.FOREGROUND_REFRESH_THROTTLE)

        sync.didBecomeActive(signedIn = false)

        assertEquals(1, history.refreshCount)
    }

    @Test
    fun `foreground after signing out and back in waits for the sign-in refresh`() = runTest {
        sync.sessionChanged(signedIn = true)
        sync.sessionChanged(signedIn = false)
        clock = clock.plus(AccountDataSync.FOREGROUND_REFRESH_THROTTLE)

        // The session flag flips before the sign-in refresh runs.
        sync.didBecomeActive(signedIn = true)

        assertEquals(1, history.refreshCount)
    }

    private fun practice(at: Instant) = LastPracticed(
        surahId = "112",
        ayahNumber = 1,
        surahNameEn = "Al-Ikhlas",
        surahNameAr = "الإخلاص",
        ayahCount = 4,
        practicedAt = at,
    )
}

/** [HistoryStore] that counts the calls [AccountDataSync] makes and keeps its data in memory. */
private class CountingHistoryStore(
    private val base: InMemoryHistoryStore = InMemoryHistoryStore(),
) : HistoryStore by base {
    var refreshCount = 0
        private set
    var clearCount = 0
        private set

    override suspend fun clear() {
        clearCount += 1
        base.clear()
    }

    override suspend fun refreshFromRemote() {
        refreshCount += 1
    }
}
