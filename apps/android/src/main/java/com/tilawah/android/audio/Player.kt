package com.tilawah.android.audio

import kotlinx.coroutines.flow.StateFlow

/**
 * Throws [com.tilawah.android.app.AppError.AudioPlaybackFailed] when the source
 * fails to load or focus is denied.
 */
interface Player {
    val state: StateFlow<PlayerState>

    suspend fun load(source: String)

    fun play()
    fun pause()
    fun stop()
    fun seekTo(positionMs: Long)
    fun setRate(rate: Float)
    fun release()
}

data class PlayerState(
    val isLoading: Boolean = false,
    val isPlaying: Boolean = false,
    val currentMs: Long = 0L,
    val durationMs: Long = 0L,
    val rate: Float = 1.0f,
)
