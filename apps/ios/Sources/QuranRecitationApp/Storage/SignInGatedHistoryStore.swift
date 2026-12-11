import Combine
import Foundation

/// Gating at the storage seam means a new write path cannot forget the
/// signed-in check. While signed out, reads return empty and writes are
/// dropped.
final class SignInGatedHistoryStore: HistoryStore {
  private let base: HistoryStore
  private let isSignedIn: () -> Bool

  init(base: HistoryStore, isSignedIn: @escaping () -> Bool) {
    self.base = base
    self.isSignedIn = isSignedIn
  }

  // MARK: - LastPracticed

  func lastPracticed() -> LastPracticed? {
    guard isSignedIn() else { return nil }
    return base.lastPracticed()
  }

  func setLastPracticed(_ entry: LastPracticed) {
    guard isSignedIn() else { return }
    base.setLastPracticed(entry)
  }

  // MARK: - BestScores

  func bestScore(surahId: String, ayahNumber: Int) -> BestScoreEntry? {
    guard isSignedIn() else { return nil }
    return base.bestScore(surahId: surahId, ayahNumber: ayahNumber)
  }

  func bestScoresBySurah() -> [String: Int] {
    guard isSignedIn() else { return [:] }
    return base.bestScoresBySurah()
  }

  func recordBestScore(surahId: String, ayahNumber: Int, score: Int, achievedAt: Date) {
    guard isSignedIn() else { return }
    base.recordBestScore(surahId: surahId, ayahNumber: ayahNumber, score: score, achievedAt: achievedAt)
  }

  // MARK: - Attempts

  func recentAttempts(limit: Int) -> [Attempt] {
    guard isSignedIn() else { return [] }
    return base.recentAttempts(limit: limit)
  }

  func recordAttempt(_ attempt: Attempt) {
    guard isSignedIn() else { return }
    base.recordAttempt(attempt)
  }

  // MARK: - Clear

  /// Always delegates: sign-out must wipe the cache even after `isSignedIn` has
  /// flipped.
  func clear() {
    base.clear()
  }

  var changes: AnyPublisher<Void, Never> { base.changes }

  /// Not gated: AppRoot calls this just as the gate flips to signed in.
  @MainActor
  func refreshFromRemote() async {
    await base.refreshFromRemote()
  }
}
