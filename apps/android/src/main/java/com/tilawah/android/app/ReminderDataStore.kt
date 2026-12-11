package com.tilawah.android.app

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.preferencesDataStore

/**
 * Separate from the other stores, so a corrupt entry never affects history or
 * sign-in.
 */
val Context.reminderDataStore: DataStore<Preferences> by preferencesDataStore(
    name = "tilawah-reminder",
)
