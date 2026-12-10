import Foundation

/// The surah the BFF suggests practising next.
struct SurahSuggestion: Codable, Equatable {
  let surahId: String
}

/// A `SurahSuggestion` with what the reminder needs to name the surah.
struct SuggestedSurah: Codable, Equatable {
  let surahId: String
  let nameEn: String
  let ayahCount: Int
}

protocol SuggestionStore {
  func suggestion() -> SuggestedSurah?
  func setSuggestion(_ suggestion: SuggestedSurah)
  func clear()
}

final class UserDefaultsSuggestionStore: SuggestionStore {
  static let key = "tilawah:suggestion"

  private let defaults: UserDefaults

  init(defaults: UserDefaults = .standard) {
    self.defaults = defaults
  }

  func suggestion() -> SuggestedSurah? {
    guard let data = defaults.data(forKey: Self.key) else { return nil }
    return try? JSONDecoder().decode(SuggestedSurah.self, from: data)
  }

  func setSuggestion(_ suggestion: SuggestedSurah) {
    // Encoding strings and an integer cannot fail.
    guard let data = try? JSONEncoder().encode(suggestion) else { return }
    defaults.set(data, forKey: Self.key)
  }

  func clear() {
    defaults.removeObject(forKey: Self.key)
  }
}

/// In-memory `SuggestionStore` for SwiftUI Previews and unit tests.
final class InMemorySuggestionStore: SuggestionStore {
  private var stored: SuggestedSurah?

  init(suggestion: SuggestedSurah? = nil) {
    self.stored = suggestion
  }

  func suggestion() -> SuggestedSurah? {
    stored
  }

  func setSuggestion(_ suggestion: SuggestedSurah) {
    stored = suggestion
  }

  func clear() {
    stored = nil
  }
}
