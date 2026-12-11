package com.tilawah.android.reminder

import android.Manifest
import android.app.NotificationManager
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import com.tilawah.android.app.AppError
import com.tilawah.android.app.reminderDataStore
import kotlinx.coroutines.flow.first
import java.io.IOException

enum class ReminderAuthorization {
    Allowed,

    NotAsked,

    Denied,
}

interface ReminderPermission {
    suspend fun authorization(): ReminderAuthorization

    suspend fun markAsked()
}

class SystemReminderPermission(
    private val context: Context,
    private val dataStore: DataStore<Preferences> = context.applicationContext.reminderDataStore,
) : ReminderPermission {

    // Android does not say whether the prompt has been shown: an app that
    // has never asked and one whose user declined both just lack the
    // permission.
    private val askedKey = booleanPreferencesKey("tilawah:notification-permission-asked")

    override suspend fun authorization(): ReminderAuthorization {
        val manager = NotificationManagerCompat.from(context)
        val channelBlocked = manager.getNotificationChannel(REMINDER_CHANNEL_ID)?.importance ==
            NotificationManager.IMPORTANCE_NONE
        if (manager.areNotificationsEnabled() && !channelBlocked) return ReminderAuthorization.Allowed
        val canPrompt = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) !=
            PackageManager.PERMISSION_GRANTED &&
            !asked()
        return if (canPrompt) ReminderAuthorization.NotAsked else ReminderAuthorization.Denied
    }

    override suspend fun markAsked() {
        try {
            dataStore.edit { it[askedKey] = true }
        } catch (_: IOException) {
            throw AppError.StorageUnavailable
        }
    }

    private suspend fun asked(): Boolean = try {
        dataStore.data.first()[askedKey] ?: false
    } catch (_: IOException) {
        false
    }
}
