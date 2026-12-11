package com.tilawah.android.storage

import com.tilawah.android.app.AppError
import com.tilawah.android.backend.HistoryRemoteClient
import com.tilawah.android.telemetry.Telemetry
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.launch
import java.time.Instant

/**
 * Writes update the cache, then go to the BFF in the background; a failed write
 * is reported to telemetry, not to the user.
 */
class RemoteSyncedHistoryStore(
    private val cache: HistoryCache,
    private val remote: HistoryRemoteClient,
    private val telemetry: Telemetry,
    private val scope: CoroutineScope = CoroutineScope(SupervisorJob() + Dispatchers.IO),
) : HistoryStore {

    // MARK: - Reads (pass-through)

    override fun lastPracticed(): Flow<LastPracticed?> = cache.lastPracticed()

    override fun bestScore(surahId: String, ayahNumber: Int): Flow<BestScoreEntry?> =
        cache.bestScore(surahId, ayahNumber)

    override fun bestScoresBySurah(): Flow<Map<String, Int>> = cache.bestScoresBySurah()

    override fun recentAttempts(limit: Int): Flow<List<Attempt>> = cache.recentAttempts(limit)

    // MARK: - Writes (cache then fire-and-forget remote)

    override suspend fun setLastPracticed(entry: LastPracticed) {
        cache.setLastPracticed(entry)
        scheduleRemote(operation = "me.last-practiced.put") {
            remote.putLastPracticed(entry)
        }
    }

    override suspend fun recordBestScore(
        surahId: String,
        ayahNumber: Int,
        score: Int,
        achievedAt: Instant,
    ) {
        cache.recordBestScore(surahId, ayahNumber, score, achievedAt)
        val entry = BestScoreEntry(score, achievedAt)
        scheduleRemote(
            operation = "me.best-scores.put",
            context = mapOf(
                "surah_id" to surahId,
                "ayah_number" to ayahNumber.toString(),
            ),
        ) {
            remote.putBestScore(surahId, ayahNumber, entry)
        }
    }

    override suspend fun recordAttempt(attempt: Attempt) {
        cache.recordAttempt(attempt)
        scheduleRemote(
            operation = "me.attempts.post",
            context = mapOf(
                "surah_id" to attempt.surahId,
                "ayah_number" to attempt.ayahNumber.toString(),
                "attempt_id" to attempt.id,
            ),
        ) {
            remote.recordAttempt(attempt)
        }
    }

    override suspend fun clear() {
        cache.clear()
    }

    // MARK: - Remote refresh

    /**
     * Replaces the cache in one write, so nothing from another account survives
     * and a reader never sees it empty. Failures leave the cache as it is.
     */
    override suspend fun refreshFromRemote() {
        try {
            val (last, scores, attempts) = coroutineScope {
                val lastDef = async { remote.lastPracticed() }
                val scoresDef = async { remote.bestScores() }
                val attemptsDef =
                    async { remote.attempts(limit = HistoryStoreConstants.HISTORY_LIMIT) }
                Triple(lastDef.await(), scoresDef.await(), attemptsDef.await())
            }

            val bestScores = scores.entries.mapNotNull { (key, entry) ->
                val (surahId, ayahNumber) = parseBestScoreKey(key) ?: return@mapNotNull null
                bestScoreKey(surahId, ayahNumber) to entry
            }.toMap()
            // The BFF returns attempts newest-first, the order the cache keeps.
            cache.replaceAll(HistorySnapshot(last, bestScores, attempts))
        } catch (cause: AppError) {
            telemetry.error(cause, context = mapOf("operation" to "history.refresh"))
        } catch (cause: Throwable) {
            telemetry.error(
                AppError.BackendUnavailable("me.refresh", cause),
                context = mapOf(
                    "operation" to "history.refresh",
                    "raw_error" to (cause.message ?: cause.javaClass.simpleName),
                ),
            )
        }
    }

    suspend fun awaitPendingWrites() {
        scope.coroutineContext[Job]?.children?.toList()?.forEach { it.join() }
    }

    // MARK: - Helpers

    private fun scheduleRemote(
        operation: String,
        context: Map<String, String> = emptyMap(),
        block: suspend () -> Unit,
    ) {
        scope.launch {
            try {
                block()
            } catch (cause: AppError) {
                telemetry.error(
                    cause,
                    context = context + ("operation" to operation),
                )
            } catch (cause: Throwable) {
                telemetry.error(
                    AppError.BackendUnavailable(operation, cause),
                    context = context + (
                        "operation" to operation
                    ) + (
                        "raw_error" to (cause.message ?: cause.javaClass.simpleName)
                    ),
                )
            }
        }
    }

    /**
     * A malformed key is skipped, so one bad entry does not fail the refresh.
     */
    private fun parseBestScoreKey(key: String): Pair<String, Int>? {
        val parts = key.split(":", limit = 2)
        if (parts.size != 2) return null
        val surahId = parts[0].takeIf { it.isNotEmpty() } ?: return null
        val ayahNumber = parts[1].toIntOrNull()?.takeIf { it >= 1 } ?: return null
        return surahId to ayahNumber
    }
}
