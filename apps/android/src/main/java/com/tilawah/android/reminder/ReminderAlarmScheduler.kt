package com.tilawah.android.reminder

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import java.time.Instant

interface ReminderAlarmScheduler {
    /** Replaces any alarm already set. */
    fun schedule(at: Instant)
    fun cancel()
}

class AlarmManagerReminderScheduler(private val context: Context) : ReminderAlarmScheduler {

    private val alarmManager = context.getSystemService(AlarmManager::class.java)

    // Inexact, because exact alarms need SCHEDULE_EXACT_ALARM, which is
    // not granted on install, and a reminder does not need to be on the
    // minute.
    override fun schedule(at: Instant) {
        alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at.toEpochMilli(), alarmIntent())
    }

    override fun cancel() {
        alarmManager.cancel(alarmIntent())
    }

    private fun alarmIntent(): PendingIntent = PendingIntent.getBroadcast(
        context,
        0,
        Intent(context, ReminderAlarmReceiver::class.java),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
}
