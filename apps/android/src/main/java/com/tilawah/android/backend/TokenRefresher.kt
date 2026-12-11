package com.tilawah.android.backend

import com.tilawah.android.app.AppError
import com.tilawah.android.storage.AuthSession
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

/**
 * Coalesces concurrent refreshes: the BFF treats a refresh token presented
 * twice as a replay and revokes all the user's tokens.
 */
class TokenRefresher(
    private val authApi: AuthApi,
    private val authSession: AuthSession,
    private val scope: CoroutineScope = CoroutineScope(SupervisorJob() + Dispatchers.IO),
) {
    private val mutex = Mutex()
    @Volatile
    private var inFlight: Deferred<RefreshedTokens>? = null

    suspend fun refresh(): RefreshedTokens {
        inFlight?.takeIf { it.isActive }?.let { return it.await() }

        // Under the lock, so two refreshes never run back to back.
        val deferred = mutex.withLock {
            inFlight?.takeIf { it.isActive } ?: scope.async { performRefresh() }
                .also { inFlight = it }
        }
        return try {
            deferred.await()
        } finally {
            // Only clear the slot if we're still the active task —
            // a newer one started in the meantime should remain.
            mutex.withLock {
                if (inFlight === deferred) inFlight = null
            }
        }
    }

    private suspend fun performRefresh(): RefreshedTokens {
        val current = authSession.sessionFlow().first()
            ?: throw AppError.InvalidCredentials
        val rotated = authApi.refresh(current.refreshToken)
        authSession.updateTokens(
            accessToken = rotated.accessToken,
            refreshToken = rotated.refreshToken,
        )
        return rotated
    }
}
