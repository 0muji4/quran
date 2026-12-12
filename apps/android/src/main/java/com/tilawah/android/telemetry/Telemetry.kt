package com.tilawah.android.telemetry

import com.tilawah.android.app.AppError

interface Telemetry {
    /** [name] must be one of [TelemetryEvent]. */
    fun event(name: String, attributes: Map<String, String> = emptyMap())

    /** Emits `<name>.succeeded` or `<name>.failed` with `duration_ms`. */
    suspend fun <T> measure(name: String, block: suspend () -> T): T

    fun error(error: AppError, context: Map<String, String> = emptyMap())
}

/** Must match iOS Telemetry.swift and docs/telemetry.md. */
object TelemetryEvent {
    const val LIBRARY_TAB_SELECTED = "library.tab.selected"
    const val LIBRARY_SURAH_OPENED = "library.surah.opened"
    const val LIBRARY_CONTINUE_TAPPED = "library.continue.tapped"

    const val PRACTICE_REFERENCE_PLAYED = "practice.reference.played"
    const val PRACTICE_RECORDING_STARTED = "practice.recording.started"
    const val PRACTICE_RECORDING_STOPPED = "practice.recording.stopped"
    const val PRACTICE_UPLOAD_COMPLETED = "practice.upload.completed"
    const val PRACTICE_SCORING_COMPLETED = "practice.scoring.completed"
    const val PRACTICE_SCORING_FAILED = "practice.scoring.failed"

    const val RESULT_TRY_AGAIN_TAPPED = "result.try_again.tapped"
    const val RESULT_CONTINUE_TAPPED = "result.continue.tapped"
}

object TelemetryAttribute {
    const val SURAH_ID = "surah_id"
    const val AYAH = "ayah"
    const val AYAH_NUMBER = "ayah_number"
    const val NEXT_AYAH = "next_ayah"
    const val DURATION_MS = "duration_ms"
    const val ERROR_CODE = "error_code"
}
