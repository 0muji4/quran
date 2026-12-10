package com.tilawah.android.features.profile

import com.tilawah.android.app.AppError
import com.tilawah.android.backend.MockPreferencesClient
import com.tilawah.android.backend.PracticePreferences
import com.tilawah.android.reminder.FakeAlarmScheduler
import com.tilawah.android.reminder.FakeReminderNotifier
import com.tilawah.android.reminder.FakeReminderPermission
import com.tilawah.android.reminder.InMemoryReminderSettingStore
import com.tilawah.android.reminder.InMemorySuggestionStore
import com.tilawah.android.reminder.ReminderAuthorization
import com.tilawah.android.reminder.ReminderAlarms
import com.tilawah.android.reminder.ReminderSetting
import com.tilawah.android.reminder.ReminderSync
import com.tilawah.android.storage.InMemoryHistoryStore
import com.tilawah.android.telemetry.TelemetrySpy
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.time.Instant

@OptIn(ExperimentalCoroutinesApi::class)
class PreferencesViewModelTest {

    private val dispatcher = UnconfinedTestDispatcher()

    @Before
    fun setUp() {
        Dispatchers.setMain(dispatcher)
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    @Test
    fun `load replaces the optimistic defaults with the stored row`() = runTest {
        val stored = PracticePreferences(
            referenceReciterId = "husary-muallim",
            defaultPlaybackSpeed = 1.5,
            dailyReminderEnabled = true,
            dailyReminderTime = "07:30",
        )
        val client = MockPreferencesClient(preferencesResult = Result.success(stored))
        val viewModel = PreferencesViewModel(client)

        viewModel.load()
        advanceUntilIdle()

        assertEquals(stored, viewModel.state.value.preferences)
        assertTrue(viewModel.state.value.isLoaded)
    }

    @Test
    fun `a failed load keeps the defaults but still marks loaded`() = runTest {
        val client = MockPreferencesClient(
            preferencesResult = Result.failure(AppError.BackendUnavailable("me.preferences")),
        )
        val viewModel = PreferencesViewModel(client)

        viewModel.load()
        advanceUntilIdle()

        assertEquals(PracticePreferences.Default, viewModel.state.value.preferences)
        assertTrue(viewModel.state.value.isLoaded)
    }

    @Test
    fun `load only fetches once`() = runTest {
        val client = MockPreferencesClient()
        val viewModel = PreferencesViewModel(client)

        viewModel.load()
        advanceUntilIdle()
        viewModel.load()
        advanceUntilIdle()

        assertEquals(1, client.callLog.count { it == "preferences" })
    }

    @Test
    fun `an edit reconciles to the server echo, not the local guess`() = runTest {
        // Server normalises 1.25 → 2.0; the echo (not the optimistic value)
        // must become the source of truth.
        val echo = PracticePreferences.Default.copy(defaultPlaybackSpeed = 2.0)
        val client = MockPreferencesClient(updateResult = { Result.success(echo) })
        val viewModel = PreferencesViewModel(client)

        viewModel.setPlaybackSpeed(1.25)
        advanceUntilIdle()

        assertEquals(2.0, viewModel.state.value.preferences.defaultPlaybackSpeed, 0.0)
        assertNull(viewModel.state.value.errorMessage)
    }

    @Test
    fun `an edit sends a single-field patch`() = runTest {
        val client = MockPreferencesClient(
            updateResult = { Result.success(PracticePreferences.Default.copy(referenceReciterId = "husary-muallim")) },
        )
        val viewModel = PreferencesViewModel(client)

        viewModel.setReciter("husary-muallim")
        advanceUntilIdle()

        val patch = client.patches.single()
        assertEquals("husary-muallim", patch.referenceReciterId)
        assertNull(patch.defaultPlaybackSpeed)
        assertNull(patch.dailyReminderEnabled)
        assertNull(patch.dailyReminderTime)
    }

    @Test
    fun `a rejected edit rolls back and surfaces an error`() = runTest {
        val client = MockPreferencesClient(
            updateResult = { Result.failure(AppError.BackendUnavailable("me.preferences.patch")) },
        )
        val viewModel = PreferencesViewModel(client)
        val before = viewModel.state.value.preferences

        viewModel.setReminderEnabled(true)
        advanceUntilIdle()

        assertEquals(before, viewModel.state.value.preferences)
        assertFalse(viewModel.state.value.preferences.dailyReminderEnabled)
        assertNotNull(viewModel.state.value.errorMessage)
    }

    @Test
    fun `switching the reminder on sets the alarm from the saved setting`() = runTest {
        val saved = PracticePreferences.Default.copy(dailyReminderEnabled = true, dailyReminderTime = "07:30")
        val client = MockPreferencesClient(updateResult = { Result.success(saved) })
        val reminders = ReminderFixture(client)
        val viewModel = PreferencesViewModel(client, reminders.sync)

        viewModel.setReminderEnabled(true)
        advanceUntilIdle()

        assertEquals(ReminderSetting(enabled = true, time = "07:30"), reminders.settings.setting())
        assertNotNull(reminders.alarm.scheduledAt)
    }

    @Test
    fun `changing the reminder time moves the alarm`() = runTest {
        val saved = PracticePreferences.Default.copy(dailyReminderEnabled = true, dailyReminderTime = "21:00")
        val client = MockPreferencesClient(updateResult = { Result.success(saved) })
        val reminders = ReminderFixture(client)
        val viewModel = PreferencesViewModel(client, reminders.sync)

        viewModel.setReminderTime("21:00")
        advanceUntilIdle()

        assertEquals(ReminderSetting(enabled = true, time = "21:00"), reminders.settings.setting())
    }

    @Test
    fun `a rejected reminder edit leaves the alarm as it was`() = runTest {
        val client = MockPreferencesClient(
            updateResult = { Result.failure(AppError.BackendUnavailable("me.preferences.patch")) },
        )
        val reminders = ReminderFixture(client)
        val viewModel = PreferencesViewModel(client, reminders.sync)

        viewModel.setReminderEnabled(true)
        advanceUntilIdle()

        assertNull(reminders.settings.setting())
        assertNull(reminders.alarm.scheduledAt)
    }

    // Notification permission notice

    private val reminderOn = PracticePreferences.Default.copy(dailyReminderEnabled = true)

    private fun permissionViewModel(
        permission: FakeReminderPermission,
        preferences: PracticePreferences = reminderOn,
    ): PreferencesViewModel {
        val viewModel = PreferencesViewModel(
            MockPreferencesClient(preferencesResult = Result.success(preferences)),
            permission = permission,
        )
        viewModel.load()
        return viewModel
    }

    @Test
    fun `no notice before this device's permission has been read`() = runTest {
        val viewModel = permissionViewModel(FakeReminderPermission(ReminderAuthorization.Denied))
        advanceUntilIdle()

        assertNull(viewModel.state.value.reminderPermissionNotice)
    }

    @Test
    fun `a reminder on a device never asked offers the system prompt`() = runTest {
        val viewModel = permissionViewModel(FakeReminderPermission(ReminderAuthorization.NotAsked))

        viewModel.refreshReminderAuthorization()
        advanceUntilIdle()

        assertEquals(ReminderPermissionNotice.NotAsked, viewModel.state.value.reminderPermissionNotice)
    }

    @Test
    fun `a reminder on a device that declined offers the settings`() = runTest {
        val viewModel = permissionViewModel(FakeReminderPermission(ReminderAuthorization.Denied))

        viewModel.refreshReminderAuthorization()
        advanceUntilIdle()

        assertEquals(ReminderPermissionNotice.Denied, viewModel.state.value.reminderPermissionNotice)
    }

    @Test
    fun `no notice when this device shows notifications`() = runTest {
        val viewModel = permissionViewModel(FakeReminderPermission(ReminderAuthorization.Allowed))

        viewModel.refreshReminderAuthorization()
        advanceUntilIdle()

        assertNull(viewModel.state.value.reminderPermissionNotice)
    }

    @Test
    fun `no notice while the reminder is off`() = runTest {
        val viewModel = permissionViewModel(
            FakeReminderPermission(ReminderAuthorization.Denied),
            preferences = PracticePreferences.Default,
        )

        viewModel.refreshReminderAuthorization()
        advanceUntilIdle()

        assertNull(viewModel.state.value.reminderPermissionNotice)
    }

    @Test
    fun `declining the prompt turns the notice into the settings one`() = runTest {
        val permission = FakeReminderPermission(ReminderAuthorization.NotAsked, answer = ReminderAuthorization.Denied)
        val viewModel = permissionViewModel(permission)
        viewModel.refreshReminderAuthorization()

        viewModel.notificationPromptAnswered()
        advanceUntilIdle()

        assertEquals(1, permission.askedCount)
        assertEquals(ReminderPermissionNotice.Denied, viewModel.state.value.reminderPermissionNotice)
    }

    @Test
    fun `allowing in the prompt hides the notice`() = runTest {
        val permission = FakeReminderPermission(ReminderAuthorization.NotAsked, answer = ReminderAuthorization.Allowed)
        val viewModel = permissionViewModel(permission)
        viewModel.refreshReminderAuthorization()

        viewModel.notificationPromptAnswered()
        advanceUntilIdle()

        assertNull(viewModel.state.value.reminderPermissionNotice)
    }

    private class ReminderFixture(client: MockPreferencesClient) {
        val settings = InMemoryReminderSettingStore()
        val alarm = FakeAlarmScheduler()
        val sync = ReminderSync(
            client = client,
            alarms = ReminderAlarms(
                settings = settings,
                historyStore = InMemoryHistoryStore(),
                suggestions = InMemorySuggestionStore(),
                scheduler = alarm,
                notifier = FakeReminderNotifier(),
                now = { Instant.parse("2026-12-10T07:00:00Z") },
            ),
            telemetry = TelemetrySpy(),
        )
    }
}
