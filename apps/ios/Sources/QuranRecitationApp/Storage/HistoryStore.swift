import Combine
import Foundation

// MARK: - DTOs

/// Field names and JSON match apps/web/app/lib/storage.ts.

struct LastPracticed: Codable, Equatable {
  let surahId: String
  let ayahNumber: Int
  let surahNameEn: String
  let surahNameAr: String
  let ayahCount: Int
  let practicedAt: Date
}

struct BestScoreEntry: Codable, Equatable {
  let score: Int
  let achievedAt: Date
}

enum AttemptStatus: String, Codable {
  case completed = "COMPLETED"
  case failed = "FAILED"
}

struct Attempt: Codable, Equatable, Identifiable {
  let id: String
  let surahId: String
  let surahNameEn: String
  let ayahNumber: Int
  let score: Int?
  let jobId: String
  let createdAt: Date
  let status: AttemptStatus
  let durationMs: Int?
}

// MARK: - Protocol

protocol HistoryStore {
  func lastPracticed() -> LastPracticed?
  func setLastPracticed(_ entry: LastPracticed)

  func bestScore(surahId: String, ayahNumber: Int) -> BestScoreEntry?
  func bestScoresBySurah() -> [String: Int]
  func recordBestScore(surahId: String, ayahNumber: Int, score: Int, achievedAt: Date)

  func recentAttempts(limit: Int) -> [Attempt]
  func recordAttempt(_ attempt: Attempt)

  func clear()

  /// Fires on the caller's thread after every write, including `clear()`.
  /// Screens that keep a copy of what they read re-read on it.
  var changes: AnyPublisher<Void, Never> { get }

  /// A no-op except in `RemoteSyncedHistoryStore`.
  @MainActor
  func refreshFromRemote() async
}

extension HistoryStore {
  /// 50 attempts, as on the web.
  func recentAttempts() -> [Attempt] {
    recentAttempts(limit: HistoryStoreConstants.historyLimit)
  }
}

enum HistoryStoreConstants {
  static let historyLimit = 50

  enum Key {
    static let lastPracticed = "tilawah:last-practiced"
    static let bestScores = "tilawah:best-scores"
    static let recentAttempts = "tilawah:recent-attempts"
  }
}

extension Dictionary where Key == String, Value == BestScoreEntry {
  func maxBySurah() -> [String: Int] {
    reduce(into: [:]) { result, entry in
      let surahId = String(entry.key.prefix { $0 != ":" })
      result[surahId] = Swift.max(result[surahId] ?? entry.value.score, entry.value.score)
    }
  }
}
