package com.tilawah.android.reminder

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.Instant
import java.time.LocalDateTime
import java.time.ZoneId
import java.time.ZonedDateTime

class ReminderCoordinatorTest {

    private val tokyo = ZoneId.of("Asia/Tokyo")
    private val on = ReminderSetting(enabled = true, time = "08:00")

    private fun at(text: String, zone: ZoneId = tokyo): ZonedDateTime =
        LocalDateTime.parse(text).atZone(zone)

    // nextAlarm

    @Test
    fun `before the set time the alarm is today`() {
        assertEquals(at("2026-12-10T08:00"), ReminderCoordinator.nextAlarm(on, at("2026-12-10T07:00")))
    }

    @Test
    fun `at the set time the alarm moves to tomorrow`() {
        assertEquals(at("2026-12-11T08:00"), ReminderCoordinator.nextAlarm(on, at("2026-12-10T08:00")))
    }

    @Test
    fun `after the set time the alarm is tomorrow`() {
        assertEquals(at("2026-12-11T08:00"), ReminderCoordinator.nextAlarm(on, at("2026-12-10T21:00")))
    }

    @Test
    fun `the alarm is at the set time in the current time zone`() {
        val newYork = ZoneId.of("America/New_York")

        assertEquals(
            at("2026-12-10T08:00", newYork),
            ReminderCoordinator.nextAlarm(on, at("2026-12-10T07:00", newYork)),
        )
    }

    @Test
    fun `the alarm stays at the local time across a daylight saving change`() {
        val newYork = ZoneId.of("America/New_York")

        // Clocks go forward at 02:00 on 2027-03-14.
        val next = ReminderCoordinator.nextAlarm(on, at("2027-03-13T09:00", newYork))

        assertEquals(at("2027-03-14T08:00", newYork), next)
    }

    @Test
    fun `no alarm when the reminder is off`() {
        assertNull(ReminderCoordinator.nextAlarm(on.copy(enabled = false), at("2026-12-10T07:00")))
    }

    @Test
    fun `an unreadable time falls back to 08 00`() {
        assertEquals(
            at("2026-12-10T08:00"),
            ReminderCoordinator.nextAlarm(on.copy(time = "8am"), at("2026-12-10T07:00")),
        )
    }

    // practicedToday

    @Test
    fun `a practice earlier on the same local day counts as today`() {
        val practicedAt = at("2026-12-10T00:30").toInstant()

        assertTrue(ReminderCoordinator.practicedToday(practicedAt, at("2026-12-10T08:00")))
    }

    @Test
    fun `a practice late yesterday does not count as today`() {
        val practicedAt = at("2026-12-09T23:59").toInstant()

        assertFalse(ReminderCoordinator.practicedToday(practicedAt, at("2026-12-10T08:00")))
    }

    @Test
    fun `the day is the local day, not the UTC day`() {
        // 2026-12-09T16:00Z is already 2026-12-10 in Tokyo.
        val practicedAt = Instant.parse("2026-12-09T16:00:00Z")

        assertTrue(ReminderCoordinator.practicedToday(practicedAt, at("2026-12-10T08:00")))
    }

    @Test
    fun `no practice yet does not count as today`() {
        assertFalse(ReminderCoordinator.practicedToday(null, at("2026-12-10T08:00")))
    }
}
