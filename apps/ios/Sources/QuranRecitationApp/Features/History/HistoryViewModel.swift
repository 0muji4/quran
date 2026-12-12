import Combine
import Foundation
import SwiftUI

@MainActor
@Observable
final class HistoryViewModel {
  private(set) var attempts: [Attempt] = []
  var filter: Filter = .all

  enum Filter: Hashable {
    case all
    case surah(id: String, nameEn: String)
  }

  private let historyStore: HistoryStore
  private let telemetry: Telemetry

  init(historyStore: HistoryStore, telemetry: Telemetry) {
    self.historyStore = historyStore
    self.telemetry = telemetry
  }

  var historyChanges: AnyPublisher<Void, Never> { historyStore.changes }

  func reload() {
    attempts = historyStore.recentAttempts()
  }

  var filteredAttempts: [Attempt] {
    switch filter {
    case .all: return attempts
    case .surah(let id, _): return attempts.filter { $0.surahId == id }
    }
  }

  var filterOptions: [Filter] {
    var seen = Set<String>()
    var result: [Filter] = [.all]
    for attempt in attempts {
      if seen.insert(attempt.surahId).inserted {
        result.append(.surah(id: attempt.surahId, nameEn: attempt.surahNameEn))
        if result.count >= 5 { break }
      }
    }
    return result
  }
}
