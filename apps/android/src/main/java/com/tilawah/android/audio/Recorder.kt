package com.tilawah.android.audio

import kotlinx.coroutines.flow.StateFlow
import java.io.File

/**
 * Throws AppError.AudioPermissionDenied without RECORD_AUDIO, and
 * AppError.AudioRecordingFailed otherwise.
 */
interface Recorder {
    val state: StateFlow<RecorderState>

    suspend fun start()

    suspend fun stop(): RecordingResult

    fun cancel()
}

/** [meters] are 0.0..1.0. */
data class RecorderState(
    val isRecording: Boolean = false,
    val meters: List<Float> = emptyList(),
    val durationMs: Long = 0L,
)

data class RecordingResult(
    val file: File,
    val durationMs: Long,
)

const val WAVEFORM_SAMPLE_COUNT: Int = 64
