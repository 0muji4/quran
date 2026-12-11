package com.tilawah.android.features.profile

/** Ids match the BFF's KNOWN_RECITER_IDS. */
data class ReciterOption(val id: String, val label: String, val helper: String) {
    companion object {
        const val FallbackId = "husary-muallim"

        val All = listOf(
            ReciterOption(FallbackId, "Husary Mu'allim", "Slow teaching pace"),
        )

        /**
         * Falls back to the first option, so an unknown stored id still
         * renders.
         */
        fun forId(id: String): ReciterOption = All.firstOrNull { it.id == id } ?: All.first()
    }
}

/** Bounds match the BFF validation, [0.5, 2.0]. */
object PlaybackSpeedOption {
    val All = listOf(0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0)

    fun label(speed: Double): String {
        val whole = speed % 1.0 == 0.0
        val number = if (whole) speed.toInt().toString() else speed.toString().trimEnd('0').trimEnd('.')
        return "${number}×"
    }
}

object ReminderClock {
    /**
     * Falls back to 08:00, the column default, for a malformed value: a picker
     * needs a time.
     */
    fun parse(hhmm: String): Pair<Int, Int> {
        val parts = hhmm.split(":")
        val hour = parts.getOrNull(0)?.toIntOrNull()
        val minute = parts.getOrNull(1)?.toIntOrNull()
        return if (parts.size == 2 && hour != null && minute != null &&
            hour in 0..23 && minute in 0..59
        ) {
            hour to minute
        } else {
            8 to 0
        }
    }

    /** Matches the BFF regex and the TIME column. */
    fun format(hour: Int, minute: Int): String = "%02d:%02d".format(hour, minute)

    fun displayLabel(hhmm: String): String {
        val (hour, minute) = parse(hhmm)
        val period = if (hour < 12) "AM" else "PM"
        val hour12 = when {
            hour == 0 -> 12
            hour > 12 -> hour - 12
            else -> hour
        }
        return "%d:%02d %s".format(hour12, minute, period)
    }
}
