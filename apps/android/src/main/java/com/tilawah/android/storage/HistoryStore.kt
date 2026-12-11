package com.tilawah.android.storage

import kotlinx.coroutines.flow.Flow
import java.time.Instant

interface HistoryStore {

    fun lastPracticed(): Flow<LastPracticed?>

    suspend fun setLastPracticed(entry: LastPracticed)

    fun bestScore(surahId: String, ayahNumber: Int): Flow<BestScoreEntry?>

    fun bestScoresBySurah(): Flow<Map<String, Int>>

    suspend fun recordBestScore(
        surahId: String,
        ayahNumber: Int,
        score: Int,
        achievedAt: Instant = Instant.now(),
    )

    fun recentAttempts(limit: Int = HistoryStoreConstants.HISTORY_LIMIT): Flow<List<Attempt>>

    suspend fun recordAttempt(attempt: Attempt)

    suspend fun clear()

    /**
     * A no-op except in RemoteSyncedHistoryStore; on the interface so
     * SignInGatedHistoryStore can delegate.
     */
    suspend fun refreshFromRemote() = Unit
}

data class HistorySnapshot(
    val lastPracticed: LastPracticed?,
    /** Keyed by [bestScoreKey]. */
    val bestScores: Map<String, BestScoreEntry>,
    /** Newest first. */
    val attempts: List<Attempt>,
)

interface HistoryCache : HistoryStore {
    /** Readers see either the previous content or [snapshot], never an empty or partly written cache. */
    suspend fun replaceAll(snapshot: HistorySnapshot)
}

/** Matches the web's `${surahId}:${ayahNumber}` key. */
internal fun bestScoreKey(surahId: String, ayahNumber: Int): String = "$surahId:$ayahNumber"

internal fun Map<String, BestScoreEntry>.maxBySurah(): Map<String, Int> =
    entries
        .groupBy { (key, _) -> key.substringBefore(':') }
        .mapValues { (_, perAyah) -> perAyah.maxOf { it.value.score } }
