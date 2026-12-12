package com.tilawah.android.backend

import com.tilawah.android.app.AppError
import com.tilawah.android.storage.AuthSession
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response

/**
 * A 401 triggers one refresh and retry; only a second 401 or a failed refresh
 * drops the session.
 */
interface AuthedHttpClient {
    /**
     * Throws [AppError.InvalidCredentials] when there is no session or the
     * refreshed token is rejected too.
     */
    suspend fun send(request: Request): Response
}

class DefaultAuthedHttpClient(
    private val authSession: AuthSession,
    private val httpClient: OkHttpClient = OkHttpClient(),
    private val tokenRefresher: TokenRefresher? = null,
) : AuthedHttpClient {

    override suspend fun send(request: Request): Response {
        val accessToken = authSession.sessionFlow().first()?.accessToken
            ?: throw AppError.InvalidCredentials

        val first = execute(request, accessToken)
        if (first.code != 401 || tokenRefresher == null) {
            return first
        }
        // Consume the 401 body before retrying — leaving it open holds
        // the connection and trips OkHttp's "response body left open"
        // guard on the next call.
        first.close()

        val rotated = try {
            tokenRefresher.refresh()
        } catch (cause: AppError.InvalidCredentials) {
            // The refresh token was revoked or replayed: the session is dead.
            authSession.clear()
            throw cause
        } catch (cause: AppError) {
            // Transient (network / 5xx). Let the caller surface it
            // without stranding the user.
            throw cause
        }

        val second = execute(request, rotated.accessToken)
        if (second.code == 401) {
            // Rotation succeeded but the BFF still says no — treat as
            // a confirmed sign-out rather than looping.
            second.close()
            authSession.clear()
            throw AppError.InvalidCredentials
        }
        return second
    }

    private suspend fun execute(request: Request, accessToken: String): Response {
        val authed = request.newBuilder()
            .header("Authorization", "Bearer $accessToken")
            .build()
        return withContext(Dispatchers.IO) {
            httpClient.newCall(authed).execute()
        }
    }
}
