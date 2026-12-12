package com.tilawah.android.storage

import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import java.time.Instant

/**
 * Gating at the storage seam means a new write path cannot forget the signed-in
 * check. Reads follow [signedIn]; writes check its current value.
 */
@OptIn(ExperimentalCoroutinesApi::class)
class SignInGatedHistoryStore(
    private val base: HistoryStore,
    private val signedIn: StateFlow<Boolean>,
) : HistoryStore {

    override fun lastPracticed(): Flow<LastPracticed?> =
        whenSignedIn(signedOut = null) { base.lastPracticed() }

    override suspend fun setLastPracticed(entry: LastPracticed) {
        if (!signedIn.value) return
        base.setLastPracticed(entry)
    }

    override fun bestScore(surahId: String, ayahNumber: Int): Flow<BestScoreEntry?> =
        whenSignedIn(signedOut = null) { base.bestScore(surahId, ayahNumber) }

    override fun bestScoresBySurah(): Flow<Map<String, Int>> =
        whenSignedIn(signedOut = emptyMap()) { base.bestScoresBySurah() }

    override suspend fun recordBestScore(
        surahId: String,
        ayahNumber: Int,
        score: Int,
        achievedAt: Instant,
    ) {
        if (!signedIn.value) return
        base.recordBestScore(surahId, ayahNumber, score, achievedAt)
    }

    override fun recentAttempts(limit: Int): Flow<List<Attempt>> =
        whenSignedIn(signedOut = emptyList()) { base.recentAttempts(limit) }

    override suspend fun recordAttempt(attempt: Attempt) {
        if (!signedIn.value) return
        base.recordAttempt(attempt)
    }

    /**
     * Always delegates: sign-out must wipe the cache even after [signedIn] has
     * flipped.
     */
    override suspend fun clear() {
        base.clear()
    }

    /** Not gated: AppRoot calls this just as the gate flips to signed in. */
    override suspend fun refreshFromRemote() {
        base.refreshFromRemote()
    }

    private fun <T> whenSignedIn(signedOut: T, read: () -> Flow<T>): Flow<T> =
        signedIn.flatMapLatest { if (it) read() else flowOf(signedOut) }
}
