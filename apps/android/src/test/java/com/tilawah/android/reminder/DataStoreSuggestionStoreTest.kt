package com.tilawah.android.reminder

import androidx.datastore.preferences.core.PreferenceDataStoreFactory
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

class DataStoreSuggestionStoreTest {

    @get:Rule
    val folder = TemporaryFolder()

    @Test
    fun `suggestion is null before anything is stored`() = runTest {
        val store = DataStoreSuggestionStore(
            PreferenceDataStoreFactory.create(scope = backgroundScope) { folder.newFile("reminder.preferences_pb") },
        )

        assertNull(store.suggestion())
    }

    @Test
    fun `setSuggestion round-trips and clear removes it`() = runTest {
        val store = DataStoreSuggestionStore(
            PreferenceDataStoreFactory.create(scope = backgroundScope) { folder.newFile("reminder.preferences_pb") },
        )

        store.setSuggestion(Ikhlas)
        assertEquals(Ikhlas, store.suggestion())

        store.clear()
        assertNull(store.suggestion())
    }
}
