package com.tilawah.android.reminder

import java.time.Instant

class FakeAlarmScheduler : ReminderAlarmScheduler {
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
    /** The suggestion each notification was shown with, oldest first. */
    val shown = mutableListOf<SuggestedSurah?>()
    val shownCount: Int get() = shown.size

    override fun show(suggestion: SuggestedSurah?) {
        shown += suggestion
    }
}

class FakeReminderPermission(
    var authorization: ReminderAuthorization = ReminderAuthorization.NotAsked,
    var answer: ReminderAuthorization = ReminderAuthorization.Denied,
) : ReminderPermission {
    var askedCount = 0
        private set

    override suspend fun authorization(): ReminderAuthorization = authorization

    override suspend fun markAsked() {
        askedCount += 1
        authorization = answer
    }
}
