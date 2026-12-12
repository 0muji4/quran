package com.tilawah.android.audio

import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import com.tilawah.android.app.AppError

/**
 * Loss callbacks go to [onFocusLoss], which the active client sets when it
 * takes focus.
 */
class AudioFocusCoordinator(private val audioManager: AudioManager) {

    enum class Mode { Idle, Playback, Record }

    @Volatile private var currentMode: Mode = Mode.Idle
    @Volatile private var currentRequest: AudioFocusRequest? = null
    @Volatile private var onFocusLoss: (() -> Unit)? = null

    private val listener = AudioManager.OnAudioFocusChangeListener { change ->
        if (change == AudioManager.AUDIOFOCUS_LOSS ||
            change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT
        ) {
            onFocusLoss?.invoke()
        }
    }

    /** No-op when [mode] already holds focus. */
    @Synchronized
    fun ensureMode(mode: Mode, onLoss: () -> Unit = {}) {
        if (mode == currentMode && currentRequest != null) {
            onFocusLoss = onLoss
            return
        }
        releaseCurrent()
        if (mode == Mode.Idle) {
            currentMode = Mode.Idle
            return
        }
        val usage = when (mode) {
            Mode.Playback -> AudioAttributes.USAGE_MEDIA
            Mode.Record -> AudioAttributes.USAGE_VOICE_COMMUNICATION
            Mode.Idle -> error("unreachable")
        }
        val attrs = AudioAttributes.Builder()
            .setUsage(usage)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
            .build()
        val request = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
            .setAudioAttributes(attrs)
            .setOnAudioFocusChangeListener(listener)
            .setAcceptsDelayedFocusGain(false)
            .build()
        val outcome = audioManager.requestAudioFocus(request)
        if (outcome != AudioManager.AUDIOFOCUS_REQUEST_GRANTED) {
            currentRequest = null
            currentMode = Mode.Idle
            throw when (mode) {
                Mode.Playback -> AppError.AudioPlaybackFailed(
                    IllegalStateException("audio focus denied")
                )
                Mode.Record -> AppError.AudioRecordingFailed(
                    IllegalStateException("audio focus denied")
                )
                Mode.Idle -> error("unreachable")
            }
        }
        currentRequest = request
        currentMode = mode
        onFocusLoss = onLoss
    }

    @Synchronized
    fun release() {
        releaseCurrent()
        currentMode = Mode.Idle
    }

    private fun releaseCurrent() {
        currentRequest?.let { audioManager.abandonAudioFocusRequest(it) }
        currentRequest = null
        onFocusLoss = null
    }
}
