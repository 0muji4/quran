package com.tilawah.android

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.Composable
import androidx.compose.ui.tooling.preview.Preview
import com.tilawah.android.app.AppConfig
import com.tilawah.android.app.AppRoot
import com.tilawah.android.app.authDataStore
import com.tilawah.android.backend.AuthApi
import com.tilawah.android.backend.OkHttpAuthApi
import com.tilawah.android.designsystem.AppTheme
import com.tilawah.android.reminder.ReminderTapRouter
import com.tilawah.android.storage.AuthSession
import com.tilawah.android.storage.DataStoreAuthSession
import com.tilawah.android.storage.InMemoryAuthSession
import com.tilawah.android.telemetry.NoOpTelemetry
import com.tilawah.android.telemetry.Telemetry
import com.tilawah.android.telemetry.TraceTelemetry

class MainActivity : ComponentActivity() {
    private val reminderTapRouter = ReminderTapRouter()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // A recreated activity has already opened its intent's destination.
        if (savedInstanceState == null) reminderTapRouter.intentReceived(intent)
        // AppTheme follows the system's light or dark setting, so the bars
        // take the default auto style, which follows it too.
        enableEdgeToEdge()
        val telemetry: Telemetry = TraceTelemetry(tag = AppConfig.TELEMETRY_SUBSYSTEM)
        val authApi: AuthApi = OkHttpAuthApi()
        // Mirrors the HistoryStore fallback in AppRoot: degrade to a
        // process-lifetime session if DataStore is unavailable so the
        // Profile tab still works for the current launch.
        val authSession: AuthSession = try {
            DataStoreAuthSession(applicationContext.authDataStore)
        } catch (_: Throwable) {
            InMemoryAuthSession()
        }
        setContent {
            AppTheme {
                AppRoot(
                    telemetry = telemetry,
                    authApi = authApi,
                    authSession = authSession,
                    reminderTapRouter = reminderTapRouter,
                )
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        reminderTapRouter.intentReceived(intent)
    }
}

@Preview(showBackground = true)
@Composable
private fun AppRootPreview() {
    AppTheme {
        AppRoot(
            telemetry = NoOpTelemetry,
            authApi = OkHttpAuthApi(),
            authSession = InMemoryAuthSession(),
        )
    }
}
