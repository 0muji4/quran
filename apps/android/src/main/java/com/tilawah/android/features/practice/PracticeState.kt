package com.tilawah.android.features.practice

import com.tilawah.android.app.AppError

sealed interface PracticeState {

    data object Idle : PracticeState

    data class Recording(
        val meters: List<Float>,
        val durationMs: Long,
    ) : PracticeState

    data object Uploading : PracticeState

    data class Analysing(val step: AnalysingStep) : PracticeState

    data class Done(val score: Int?, val jobId: String) : PracticeState

    data class Error(val error: AppError) : PracticeState

    val isBusy: Boolean
        get() = this is Uploading || this is Analysing
}

enum class AnalysingStep {
    Transcribing,
    Comparing,
    Calculating,
}
