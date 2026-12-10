package com.tilawah.android.reminder

import android.content.res.Resources
import com.tilawah.android.R

/** Names the suggested surah when there is one, and otherwise nudges in general. */
fun reminderBody(resources: Resources, suggestion: SuggestedSurah?): String =
    if (suggestion == null) {
        resources.getString(R.string.reminder_notification_body)
    } else {
        resources.getString(R.string.reminder_notification_body_suggested, suggestion.nameEn, suggestion.ayahCount)
    }
