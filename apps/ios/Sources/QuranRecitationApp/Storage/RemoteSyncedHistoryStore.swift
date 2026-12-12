import Combine
import Foundation

/// Writes update the cache, then go to the BFF in the background; a failed
/// write is reported to telemetry, not to the user.
final class RemoteSyncedHistoryStore: HistoryStore {
  private let cache: HistoryStore
  private let me: MeClient
  private let telemetry: Telemetry

  /// For tests to await the last background write. Production never reads it.
  private(set) var pendingWriteTask: Task<Void, Never>?

  init(cache: HistoryStore, me: MeClient, telemetry: Telemetry) {
    self.cache = cache
    self.me = me
    self.telemetry = telemetry
  }

  // MARK: - LastPracticed

  func lastPracticed() -> LastPracticed? {
    cache.lastPracticed()
  }

  func setLastPracticed(_ entry: LastPracticed) {
    cache.setLastPracticed(entry)
    pendingWriteTask = Task { [me, telemetry] in
      do {
        _ = try await me.putLastPracticed(entry)
      } catch let error as AppError {
        telemetry.error(
          error,
          context: [
            "operation": "history.write",
            "kind": "lastPracticed",
            "surah_id": entry.surahId
          ]
        )
      } catch {
        // MeClient throws only AppError, but a generic error must not crash the
        // task.
        telemetry.error(
          AppError.backendUnavailable(operation: "me.last-practiced.put"),
          context: [
            "operation": "history.write",
            "kind": "lastPracticed",
            "surah_id": entry.surahId,
            "raw_error": String(describing: error)
          ]
        )
      }
    }
  }

  // MARK: - BestScores

  func bestScore(surahId: String, ayahNumber: Int) -> BestScoreEntry? {
    cache.bestScore(surahId: surahId, ayahNumber: ayahNumber)
  }

  func bestScoresBySurah() -> [String: Int] {
    cache.bestScoresBySurah()
  }

  func recordBestScore(surahId: String, ayahNumber: Int, score: Int, achievedAt: Date) {
    cache.recordBestScore(
      surahId: surahId,
      ayahNumber: ayahNumber,
      score: score,
      achievedAt: achievedAt
    )
    let entry = BestScoreEntry(score: score, achievedAt: achievedAt)
    pendingWriteTask = Task { [me, telemetry] in
      do {
        _ = try await me.putBestScore(surahId: surahId, ayahNumber: ayahNumber, entry: entry)
      } catch let error as AppError {
        telemetry.error(
          error,
          context: [
            "operation": "history.write",
            "kind": "bestScore",
            "surah_id": surahId,
            "ayah_number": String(ayahNumber)
          ]
        )
      } catch {
        telemetry.error(
          AppError.backendUnavailable(operation: "me.best-scores.put"),
          context: [
            "operation": "history.write",
            "kind": "bestScore",
            "surah_id": surahId,
            "ayah_number": String(ayahNumber),
            "raw_error": String(describing: error)
          ]
        )
      }
    }
  }

  // MARK: - Attempts

  func recentAttempts(limit: Int) -> [Attempt] {
    cache.recentAttempts(limit: limit)
  }

  func recordAttempt(_ attempt: Attempt) {
    cache.recordAttempt(attempt)
    pendingWriteTask = Task { [me, telemetry] in
      do {
        _ = try await me.recordAttempt(attempt)
      } catch let error as AppError {
        telemetry.error(
          error,
          context: [
            "operation": "history.write",
            "kind": "attempt",
            "surah_id": attempt.surahId,
            "ayah_number": String(attempt.ayahNumber),
            "attempt_id": attempt.id
          ]
        )
      } catch {
        telemetry.error(
          AppError.backendUnavailable(operation: "me.attempts.post"),
          context: [
            "operation": "history.write",
            "kind": "attempt",
            "attempt_id": attempt.id,
            "raw_error": String(describing: error)
          ]
        )
      }
    }
  }

  // MARK: - Clear

  func clear() {
    cache.clear()
  }

  var changes: AnyPublisher<Void, Never> { cache.changes }

  // MARK: - Remote refresh

  /// The previous cache is wiped, so nothing from another account survives. A
  /// failed fetch leaves the cache as it is.
  @MainActor
  func refreshFromRemote() async {
    async let remoteLast = me.lastPracticed()
    async let remoteScores = me.bestScores()
    async let remoteAttempts = me.attempts(limit: HistoryStoreConstants.historyLimit)

    do {
      let (last, scores, attempts) = try await (remoteLast, remoteScores, remoteAttempts)
      cache.clear()
      if let last { cache.setLastPracticed(last) }
      for (key, entry) in scores {
        guard let (surahId, ayahNumber) = Self.parseBestScoreKey(key) else { continue }
        cache.recordBestScore(
          surahId: surahId,
          ayahNumber: ayahNumber,
          score: entry.score,
          achievedAt: entry.achievedAt
        )
      }
      // The server returns attempts newest-first; `cache.recordAttempt`
      // prepends, so replaying oldest-first yields the same ordering
      // the server presented.
      for attempt in attempts.reversed() {
        cache.recordAttempt(attempt)
      }
    } catch let error as AppError {
      telemetry.error(error, context: ["operation": "history.refresh"])
    } catch {
      telemetry.error(
        AppError.backendUnavailable(operation: "me.refresh"),
        context: [
          "operation": "history.refresh",
          "raw_error": String(describing: error)
        ]
      )
    }
  }

  // MARK: - Helpers

  /// A malformed key is skipped, so one bad entry does not fail the refresh.
  private static func parseBestScoreKey(_ key: String) -> (String, Int)? {
    let parts = key.split(separator: ":", maxSplits: 1, omittingEmptySubsequences: false)
    guard
      parts.count == 2,
      !parts[0].isEmpty,
      let ayahNumber = Int(parts[1]),
      ayahNumber >= 1
    else {
      return nil
    }
    return (String(parts[0]), ayahNumber)
  }
}
