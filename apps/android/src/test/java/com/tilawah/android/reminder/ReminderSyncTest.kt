package com.tilawah.android.reminder

import com.tilawah.android.app.AppError
import com.tilawah.android.backend.MockPreferencesClient
import com.tilawah.android.backend.PracticePreferences
import com.tilawah.android.storage.InMemoryHistoryStore
import com.tilawah.android.telemetry.TelemetrySpy
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.IOException
import java.time.Instant
import java.time.ZoneId

class ReminderSyncTest {

    private val reminderOn = PracticePreferences.Default.copy(dailyReminderEnabled = true, dailyReminderTime = "08:00")
    private val client = MockPreferencesClient(preferencesResult = Result.success(reminderOn))
    private val settings = InMemoryReminderSettingStore()
    private val scheduler = FakeAlarmScheduler()
    private val telemetry = TelemetrySpy()
    private val sync = ReminderSync(
        client = client,
        alarms = ReminderAlarms(
            settings = settings,
            historyStore = InMemoryHistoryStore(),
            suggestions = InMemorySuggestionStore(),
            scheduler = scheduler,
            notifier = FakeReminderNotifier(),
            now = { Instant.parse("2026-12-09T22:00:00Z") },
            zone = { ZoneId.of("Asia/Tokyo") },
        ),
        telemetry = telemetry,
    )

    @Test
    fun `refreshPreferences stores the account's setting and sets the alarm`() = runTest {
        sync.refreshPreferences()

        assertEquals(ReminderSetting(enabled = true, time = "08:00"), settings.setting())
        assertEquals(Instant.parse("2026-12-09T23:00:00Z"), scheduler.scheduledAt)
        assertTrue(telemetry.records.isEmpty())
    }

    @Test
    fun `refreshPreferences when the fetch fails keeps the stored setting and reports it`() = runTest {
        settings.setSetting(ReminderSetting(enabled = true, time = "21:00"))
        client.preferencesResult = Result.failure(AppError.Network(IOException("offline")))

        sync.refreshPreferences()

        assertEquals(ReminderSetting(enabled = true, time = "21:00"), settings.setting())
        val error = telemetry.records.filterIsInstance<TelemetrySpy.Record.Error>().single()
        assertEquals("network", error.code)
        assertEquals("reminder.preferences", error.context["operation"])
    }

    @Test
    fun `preferencesSaved applies the saved setting`() = runTest {
        sync.preferencesSaved(reminderOn)

        assertNotNull(scheduler.scheduledAt)
    }

    @Test
    fun `clear removes the setting and cancels the alarm`() = runTest {
        sync.refreshPreferences()

        sync.clear()

        assertNull(settings.setting())
        assertNull(scheduler.scheduledAt)
    }
}
