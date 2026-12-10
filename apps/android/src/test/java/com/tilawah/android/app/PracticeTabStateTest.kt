package com.tilawah.android.app

import com.tilawah.android.storage.LastPracticed
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.time.Instant

class PracticeTabStateTest {

    private val fatihah = practice(surahId = "1", ayahNumber = 1)
    private val ikhlas = practice(surahId = "112", ayahNumber = 1)

    @Test
    fun `opening another surah closes the result of the previous one`() {
        val state = PracticeTabState(fatihah)
        state.showResult(jobId = "job-1", recordingPath = "/rec.m4a")

        state.open(ikhlas)

        assertEquals(ikhlas, state.target)
        assertNull(state.result)
    }

    @Test
    fun `a result is shown for the ayah being practised`() {
        val state = PracticeTabState(fatihah)

        state.showResult(jobId = "job-1", recordingPath = "/rec.m4a")

        assertEquals(PracticeResult("job-1", "/rec.m4a"), state.result)
        assertEquals(fatihah, state.target)
    }

    @Test
    fun `closing the result returns to the same ayah`() {
        val state = PracticeTabState(fatihah)
        state.showResult(jobId = "job-1", recordingPath = null)

        state.closeResult()

        assertNull(state.result)
        assertEquals(fatihah, state.target)
    }

    @Test
    fun `continuing moves to the next ayah without the result`() {
        val state = PracticeTabState(fatihah)
        state.showResult(jobId = "job-1", recordingPath = null)

        state.continueToNextAyah()

        assertEquals(2, state.target.ayahNumber)
        assertNull(state.result)
    }

    @Test
    fun `going to an ayah keeps the surah`() {
        val state = PracticeTabState(fatihah)

        state.goToAyah(5)

        assertEquals(fatihah.copy(ayahNumber = 5), state.target)
    }

    private fun practice(surahId: String, ayahNumber: Int) = LastPracticed(
        surahId = surahId,
        ayahNumber = ayahNumber,
        surahNameEn = "",
        surahNameAr = "",
        ayahCount = 7,
        practicedAt = Instant.EPOCH,
    )
}
