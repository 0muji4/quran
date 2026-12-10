package com.tilawah.android.app

import androidx.compose.ui.test.junit4.StateRestorationTester
import androidx.compose.ui.test.junit4.createComposeRule
import com.tilawah.android.snapshot.SNAPSHOT_SDK
import com.tilawah.android.storage.LastPracticed
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotSame
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.time.Instant

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [SNAPSHOT_SDK])
class PracticeTabStateRestorationTest {

    @get:Rule
    val compose = createComposeRule()

    private val fatihah = LastPracticed(
        surahId = "1",
        ayahNumber = 1,
        surahNameEn = "Al-Fatihah",
        surahNameAr = "الفاتحة",
        ayahCount = 7,
        practicedAt = Instant.EPOCH,
    )
    private val ikhlas = fatihah.copy(surahId = "112", ayahNumber = 3, ayahCount = 4)

    @Test
    fun `the ayah and its result survive recreation`() {
        val tester = StateRestorationTester(compose)
        lateinit var state: PracticeTabState
        tester.setContent { state = rememberPracticeTabState(fatihah) }
        val before = state
        compose.runOnIdle {
            state.open(ikhlas)
            state.showResult(jobId = "job-1", recordingPath = "/rec.m4a")
        }

        tester.emulateSavedInstanceStateRestore()

        compose.runOnIdle {
            assertNotSame(before, state)
            assertEquals(ikhlas, state.target)
            assertEquals(PracticeResult("job-1", "/rec.m4a"), state.result)
        }
    }

    @Test
    fun `an ayah without a result survives recreation`() {
        val tester = StateRestorationTester(compose)
        lateinit var state: PracticeTabState
        tester.setContent { state = rememberPracticeTabState(fatihah) }
        compose.runOnIdle { state.open(ikhlas) }

        tester.emulateSavedInstanceStateRestore()

        compose.runOnIdle {
            assertEquals(ikhlas, state.target)
            assertEquals(null, state.result)
        }
    }
}
