package com.tilawah.android.reminder

import com.tilawah.android.app.AppError
import com.tilawah.android.backend.SurahSuggestion
import com.tilawah.android.telemetry.TelemetrySpy
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.IOException

class SuggestionSyncTest {

    private val client = FakeSuggestionClient()
    private val store = InMemorySuggestionStore(Ikhlas)
    private val telemetry = TelemetrySpy()
    private val sync = SuggestionSync(client, backendKnowingSuggestedSurahs(), store, telemetry)

    @Test
    fun `refresh stores the suggested surah with its name and ayah count`() = runTest {
        client.result = Result.success(SurahSuggestion(Asr.surahId))

        sync.refresh()

        assertEquals(Asr, store.suggestion())
        assertTrue(telemetry.records.isEmpty())
    }

    @Test
    fun `refresh when the fetch fails keeps the stored suggestion and reports it`() = runTest {
        client.result = Result.failure(AppError.Network(IOException("offline")))

        sync.refresh()

        assertEquals(Ikhlas, store.suggestion())
        val error = telemetry.records.filterIsInstance<TelemetrySpy.Record.Error>().single()
        assertEquals("network", error.code)
        assertEquals("suggestion.refresh", error.context["operation"])
    }

    @Test
    fun `refresh when the surah is unknown keeps the stored suggestion and reports it`() = runTest {
        client.result = Result.success(SurahSuggestion("999"))

        sync.refresh()

        assertEquals(Ikhlas, store.suggestion())
        val error = telemetry.records.filterIsInstance<TelemetrySpy.Record.Error>().single()
        assertEquals("backend_unavailable", error.code)
    }

    @Test
    fun `clear removes the stored suggestion`() = runTest {
        sync.clear()

        assertNull(store.suggestion())
    }
}
