package com.tilawah.android.app

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.tilawah.android.storage.LastPracticed

/** A graded recording the Practice tab shows in place of the ayah. */
data class PracticeResult(val jobId: String, val recordingPath: String?)

/** What the Practice tab shows: the ayah being practised and, once graded, its result. */
class PracticeTabState(initial: LastPracticed) {
    var target: LastPracticed by mutableStateOf(initial)
        private set
    var result: PracticeResult? by mutableStateOf(null)
        private set

    /** Starts practising [target]. A result from an earlier ayah no longer applies. */
    fun open(target: LastPracticed) {
        this.target = target
        result = null
    }

    fun goToAyah(ayahNumber: Int) {
        target = target.copy(ayahNumber = ayahNumber)
    }

    fun showResult(jobId: String, recordingPath: String?) {
        result = PracticeResult(jobId, recordingPath)
    }

    fun closeResult() {
        result = null
    }

    fun continueToNextAyah() {
        open(target.copy(ayahNumber = target.ayahNumber + 1))
    }
}
