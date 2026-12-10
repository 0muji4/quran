package com.tilawah.android.backend

import com.tilawah.android.app.AppError
import com.tilawah.android.storage.InMemoryAuthSession
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.test.runTest
import okhttp3.OkHttpClient
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Before
import org.junit.Test

class HttpSuggestionClientTest {

    private lateinit var server: MockWebServer
    private lateinit var client: HttpSuggestionClient

    @Before
    fun start() {
        server = MockWebServer().apply { start() }
        val session = InMemoryAuthSession().apply {
            runBlocking {
                save(
                    AuthSessionPayload(
                        accessToken = "a-tok",
                        refreshToken = "r-tok",
                        user = AuthUser(id = "u-1", email = "noor@example.com", displayName = "Noor"),
                    ),
                )
            }
        }
        client = HttpSuggestionClient(
            http = DefaultAuthedHttpClient(session, OkHttpClient()),
            baseUrl = server.url("/").toString(),
        )
    }

    @After
    fun stop() {
        server.shutdown()
    }

    @Test
    fun `suggestion gets the suggestions and returns the suggested surah`() = runTest {
        server.enqueue(
            MockResponse().setResponseCode(200).setBody(
                """{"suggested":{"surahId":"112","reason":"weakest"},"difficulties":[{"surahId":"112","score":40}]}""",
            ),
        )

        val suggestion = client.suggestion()

        assertEquals(SurahSuggestion("112"), suggestion)
        val request = server.takeRequest()
        assertEquals("GET", request.method)
        assertEquals("/me/suggestions", request.path)
    }

    @Test
    fun `suggestion on 502 throws BackendUnavailable`() = runTest {
        server.enqueue(MockResponse().setResponseCode(502))

        val error = assertThrows(AppError.BackendUnavailable::class.java) {
            runBlocking { client.suggestion() }
        }

        assertEquals("me.suggestions", error.operation)
    }
}
