package com.tilawah.android.reminder

import android.content.Context
import com.tilawah.android.app.historyDataStore
import com.tilawah.android.app.reminderDataStore
import com.tilawah.android.storage.DataStoreHistoryStore
import com.tilawah.android.storage.HistoryStore
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.time.Instant
import java.time.ZoneId

// One lock for the process: the app and each broadcast receiver make their
// own instance, and all of them change the same stored setting and alarm.
private val mutex = Mutex()

/**
 * Keeps one alarm set for the next reminder and decides, when it goes
 * off, whether to notify. Works from what is on the device, because the
 * alarm and the system broadcasts run it with no network or UI.
 */
class ReminderAlarms(
    private val settings: ReminderSettingStore,
    private val historyStore: HistoryStore,
    private val suggestions: SuggestionStore,
    private val scheduler: ReminderAlarmScheduler,
    private val notifier: ReminderNotifier,
    private val now: () -> Instant = Instant::now,
    private val zone: () -> ZoneId = ZoneId::systemDefault,
) {
    suspend fun apply(setting: ReminderSetting) = mutex.withLock {
        settings.setSetting(setting)
        schedule(setting)
    }

    /** Sets the alarm again after the system has dropped it or the local time has moved. */
    suspend fun reschedule() = mutex.withLock {
        schedule(settings.setting())
    }

    suspend fun alarmFired() = mutex.withLock {
        val setting = settings.setting()
        val localNow = now().atZone(zone())
        val lastPracticedAt = historyStore.lastPracticed().first()?.practicedAt
        if (setting?.enabled == true && !ReminderCoordinator.practicedToday(lastPracticedAt, localNow)) {
            notifier.show(suggestions.suggestion())
        }
        schedule(setting)
    }

    suspend fun clear() = mutex.withLock {
        settings.clear()
        scheduler.cancel()
    }

    private fun schedule(setting: ReminderSetting?) {
        val next = setting?.let { ReminderCoordinator.nextAlarm(it, now().atZone(zone())) }
        if (next == null) scheduler.cancel() else scheduler.schedule(next.toInstant())
    }

    companion object {
        fun create(context: Context): ReminderAlarms {
            val app = context.applicationContext
            return ReminderAlarms(
                settings = DataStoreReminderSettingStore(app.reminderDataStore),
                historyStore = DataStoreHistoryStore(app.historyDataStore),
                suggestions = DataStoreSuggestionStore(app.reminderDataStore),
                scheduler = AlarmManagerReminderScheduler(app),
                notifier = SystemReminderNotifier(app),
            )
        }
    }
}
