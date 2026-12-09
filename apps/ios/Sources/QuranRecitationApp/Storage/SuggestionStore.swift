import Foundation

/// The surah the BFF suggests practising next.
struct SurahSuggestion: Codable, Equatable {
  let surahId: String
}

protocol SuggestionStore {
  func suggestion() -> SurahSuggestion?
  func setSuggestion(_ suggestion: SurahSuggestion)
  func clear()
}

final class UserDefaultsSuggestionStore: SuggestionStore {
  static let key = "tilawah:suggestion"

  private let defaults: UserDefaults

  init(defaults: UserDefaults = .standard) {
    self.defaults = defaults
  }

  func suggestion() -> SurahSuggestion? {
    guard let data = defaults.data(forKey: Self.key) else { return nil }
    return try? JSONDecoder().decode(SurahSuggestion.self, from: data)
  }

  func setSuggestion(_ suggestion: SurahSuggestion) {
    // Encoding a struct of one String cannot fail.
    guard let data = try? JSONEncoder().encode(suggestion) else { return }
    defaults.set(data, forKey: Self.key)
  }

  func clear() {
    defaults.removeObject(forKey: Self.key)
  }
}

/// In-memory `SuggestionStore` for SwiftUI Previews and unit tests.
final class InMemorySuggestionStore: SuggestionStore {
  private var stored: SurahSuggestion?

  init(suggestion: SurahSuggestion? = nil) {
    self.stored = suggestion
  }

  func suggestion() -> SurahSuggestion? {
    stored
  }

  func setSuggestion(_ suggestion: SurahSuggestion) {
    stored = suggestion
  }

  func clear() {
    stored = nil
  }
}
