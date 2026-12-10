package com.tilawah.android.reminder

import androidx.datastore.preferences.core.PreferenceDataStoreFactory
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

class DataStoreReminderSettingStoreTest {

    @get:Rule
    val folder = TemporaryFolder()

    @Test
    fun `setting is null before anything is stored`() = runTest {
        val store = DataStoreReminderSettingStore(
            PreferenceDataStoreFactory.create(scope = backgroundScope) { folder.newFile("reminder.preferences_pb") },
        )

        assertNull(store.setting())
    }

    @Test
    fun `setSetting round-trips and clear removes it`() = runTest {
        val store = DataStoreReminderSettingStore(
            PreferenceDataStoreFactory.create(scope = backgroundScope) { folder.newFile("reminder.preferences_pb") },
        )
        val setting = ReminderSetting(enabled = true, time = "07:30")

        store.setSetting(setting)
        assertEquals(setting, store.setting())

        store.clear()
        assertNull(store.setting())
    }
}
