package com.tilawah.android.reminder

import android.content.Intent
import com.tilawah.android.MainActivity
import com.tilawah.android.snapshot.SNAPSHOT_SDK
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [SNAPSHOT_SDK])
class ReminderTapTest {

    private val context = RuntimeEnvironment.getApplication()

    @Test
    fun `a reminder with a suggestion opens that surah in Practice`() {
        val intent = reminderTapIntent(context, Ikhlas)

        assertEquals(ReminderDestination.Practice(Ikhlas.surahId), reminderDestination(intent))
    }

    @Test
    fun `a reminder without a suggestion opens the Library`() {
        val intent = reminderTapIntent(context, null)

        assertEquals(ReminderDestination.Library, reminderDestination(intent))
    }

    @Test
    fun `launching the app from its icon is not a reminder tap`() {
        val intent = Intent(context, MainActivity::class.java)
            .setAction(Intent.ACTION_MAIN)
            .addCategory(Intent.CATEGORY_LAUNCHER)

        assertNull(reminderDestination(intent))
    }

    @Test
    fun `reopening from Recents does not open the reminder again`() {
        val intent = reminderTapIntent(context, Ikhlas)
            .addFlags(Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY)

        assertNull(reminderDestination(intent))
    }

    @Test
    fun `the router hands out a destination once`() {
        val router = ReminderTapRouter()
        router.intentReceived(reminderTapIntent(context, Ikhlas))

        assertEquals(ReminderDestination.Practice(Ikhlas.surahId), router.take())
        assertNull(router.take())
    }

    @Test
    fun `the router keeps the pending destination when another intent arrives`() {
        val router = ReminderTapRouter()
        router.intentReceived(reminderTapIntent(context, null))

        router.intentReceived(Intent(Intent.ACTION_MAIN))

        assertEquals(ReminderDestination.Library, router.take())
    }
}
