package com.tilawah.android.reminder

import com.tilawah.android.snapshot.SNAPSHOT_SDK
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [SNAPSHOT_SDK])
class ReminderContentTest {

    private val resources = RuntimeEnvironment.getApplication().resources

    @Test
    fun `the body names the suggested surah and its ayah count`() {
        assertEquals("Today's suggestion: Al-Ikhlas (4 ayahs)", reminderBody(resources, Ikhlas))
    }

    @Test
    fun `without a suggestion the body is the general nudge`() {
        assertEquals("A gentle nudge to practise each day.", reminderBody(resources, null))
    }
}
