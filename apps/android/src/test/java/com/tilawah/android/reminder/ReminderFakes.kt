package com.tilawah.android.reminder

import java.time.Instant

class FakeAlarmScheduler : ReminderAlarmScheduler {
    /** The alarm currently set, or null when none is. */
    var scheduledAt: Instant? = null
        private set

    override fun schedule(at: Instant) {
        scheduledAt = at
    }

    override fun cancel() {
        scheduledAt = null
    }
}

class FakeReminderNotifier : ReminderNotifier {
    var shownCount = 0
        private set

    override fun show() {
        shownCount += 1
    }
}
