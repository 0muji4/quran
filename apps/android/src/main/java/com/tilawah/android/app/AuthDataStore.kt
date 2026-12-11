package com.tilawah.android.app

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.preferencesDataStore

/**
 * Separate from historyDataStore, so a corrupt session never takes history with
 * it.
 */
val Context.authDataStore: DataStore<Preferences> by preferencesDataStore(
    name = "tilawah-auth",
)
