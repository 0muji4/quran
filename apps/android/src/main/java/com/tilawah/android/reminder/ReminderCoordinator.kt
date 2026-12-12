package com.tilawah.android.reminder

import com.tilawah.android.features.profile.ReminderClock
import java.time.Instant
import java.time.ZonedDateTime

object ReminderCoordinator {

    /**
     * Computed from the local date each time, so a time zone or daylight saving
     * change does not shift it. Null when the reminder is off.
     */
    fun nextAlarm(setting: ReminderSetting, now: ZonedDateTime): ZonedDateTime? {
        if (!setting.enabled) return null
        val (hour, minute) = ReminderClock.parse(setting.time)
        val today = now.toLocalDate().atTime(hour, minute).atZone(now.zone)
        if (today.isAfter(now)) return today
        return now.toLocalDate().plusDays(1).atTime(hour, minute).atZone(now.zone)
    }

    fun practicedToday(lastPracticedAt: Instant?, now: ZonedDateTime): Boolean =
        lastPracticedAt?.atZone(now.zone)?.toLocalDate() == now.toLocalDate()
}
