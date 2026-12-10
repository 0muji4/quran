package com.tilawah.android.reminder

import com.tilawah.android.storage.InMemoryHistoryStore
import com.tilawah.android.storage.LastPracticed
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.time.Instant
import java.time.LocalDateTime
import java.time.ZoneId

class ReminderAlarmsTest {

    private val tokyo = ZoneId.of("Asia/Tokyo")
    private val on = ReminderSetting(enabled = true, time = "08:00")
    private val settings = InMemoryReminderSettingStore()
    private val history = InMemoryHistoryStore()
    private val suggestions = InMemorySuggestionStore()
    private val scheduler = FakeAlarmScheduler()
    private val notifier = FakeReminderNotifier()
    private var clock = local("2026-12-10T07:00")
    private val alarms = ReminderAlarms(
        settings = settings,
        historyStore = history,
        suggestions = suggestions,
        scheduler = scheduler,
        notifier = notifier,
        now = { clock },
        zone = { tokyo },
    )

    private fun local(text: String): Instant = LocalDateTime.parse(text).atZone(tokyo).toInstant()

    // apply

    @Test
    fun `switching the reminder on stores it and sets the alarm for the next time`() = runTest {
        alarms.apply(on)

        assertEquals(on, settings.setting())
        assertEquals(local("2026-12-10T08:00"), scheduler.scheduledAt)
    }

    @Test
    fun `switching the reminder off cancels the alarm`() = runTest {
        alarms.apply(on)

        alarms.apply(on.copy(enabled = false))

        assertNull(scheduler.scheduledAt)
    }

    // alarmFired

    @Test
    fun `the alarm notifies when the user has not practised today and sets tomorrow's`() = runTest {
        alarms.apply(on)
        clock = local("2026-12-10T08:00")

        alarms.alarmFired()

        assertEquals(1, notifier.shownCount)
        assertEquals(local("2026-12-11T08:00"), scheduler.scheduledAt)
    }

    @Test
    fun `the notification names the stored suggestion`() = runTest {
        alarms.apply(on)
        suggestions.setSuggestion(Ikhlas)
        clock = local("2026-12-10T08:00")

        alarms.alarmFired()

        assertEquals(listOf(Ikhlas), notifier.shown)
    }

    @Test
    fun `without a stored suggestion the notification is the general nudge`() = runTest {
        alarms.apply(on)
        clock = local("2026-12-10T08:00")

        alarms.alarmFired()

        assertEquals(listOf<SuggestedSurah?>(null), notifier.shown)
    }

    @Test
    fun `the alarm stays silent when the user has practised today and sets tomorrow's`() = runTest {
        alarms.apply(on)
        history.setLastPracticed(practice(at = local("2026-12-10T06:30")))
        clock = local("2026-12-10T08:00")

        alarms.alarmFired()

        assertEquals(0, notifier.shownCount)
        assertEquals(local("2026-12-11T08:00"), scheduler.scheduledAt)
    }

    @Test
    fun `a practice yesterday does not silence today's alarm`() = runTest {
        alarms.apply(on)
        history.setLastPracticed(practice(at = local("2026-12-09T21:00")))
        clock = local("2026-12-10T08:00")

        alarms.alarmFired()

        assertEquals(1, notifier.shownCount)
    }

    @Test
    fun `an alarm left over after sign-out neither notifies nor sets another`() = runTest {
        clock = local("2026-12-10T08:00")

        alarms.alarmFired()

        assertEquals(0, notifier.shownCount)
        assertNull(scheduler.scheduledAt)
    }

    // reschedule and clear

    @Test
    fun `reschedule sets the alarm at the set time in the new time zone`() = runTest {
        alarms.apply(on)
        val newYork = ZoneId.of("America/New_York")
        val movedAlarms = ReminderAlarms(settings, history, suggestions, scheduler, notifier, now = { clock }, zone = { newYork })

        movedAlarms.reschedule()

        assertEquals(
            LocalDateTime.parse("2026-12-10T08:00").atZone(newYork).toInstant(),
            scheduler.scheduledAt,
        )
    }

    @Test
    fun `clear removes the setting and cancels the alarm`() = runTest {
        alarms.apply(on)

        alarms.clear()

        assertNull(settings.setting())
        assertNull(scheduler.scheduledAt)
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
