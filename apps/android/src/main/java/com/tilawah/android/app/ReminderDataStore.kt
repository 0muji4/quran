package com.tilawah.android.app

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.preferencesDataStore

/**
 * Application-scoped DataStore for what the daily reminder needs on the
 * device. Kept apart from [historyDataStore] and [authDataStore] so a
 * corrupt entry here never affects history or sign-in.
 */
val Context.reminderDataStore: DataStore<Preferences> by preferencesDataStore(
    name = "tilawah-reminder",
)
