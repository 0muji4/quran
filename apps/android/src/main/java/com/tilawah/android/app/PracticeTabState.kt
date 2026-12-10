package com.tilawah.android.app

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.Saver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import com.tilawah.android.storage.LastPracticed
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/** A graded recording the Practice tab shows in place of the ayah. */
@Serializable
data class PracticeResult(val jobId: String, val recordingPath: String?)

/** A [PracticeTabState] kept across activity recreation, such as a rotation. */
@Composable
fun rememberPracticeTabState(initial: LastPracticed): PracticeTabState =
    rememberSaveable(saver = PracticeTabState.Saver) { PracticeTabState(initial) }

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

    @Serializable
    private data class Saved(val target: LastPracticed, val result: PracticeResult?)

    companion object {
        val Saver: Saver<PracticeTabState, String> = Saver(
            save = { Json.encodeToString(Saved.serializer(), Saved(it.target, it.result)) },
            restore = { json ->
                val saved = Json.decodeFromString(Saved.serializer(), json)
                PracticeTabState(saved.target).apply { result = saved.result }
            },
        )
    }
}
