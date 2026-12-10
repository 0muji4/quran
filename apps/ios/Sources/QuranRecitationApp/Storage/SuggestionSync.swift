import Foundation

@MainActor
final class SuggestionSync {
  private let me: MeClient
  private let surahs: QuranBackend
  private let store: SuggestionStore
  private let telemetry: Telemetry

  init(me: MeClient, surahs: QuranBackend, store: SuggestionStore, telemetry: Telemetry) {
    self.me = me
    self.surahs = surahs
    self.store = store
    self.telemetry = telemetry
  }

  /// On failure the stored suggestion stays: an older one is better
  /// than none.
  func refresh() async {
    do {
      let suggestion = try await me.suggestion()
      guard let surah = try await surahs.surah(id: suggestion.surahId) else {
        throw AppError.backendUnavailable(operation: "suggestion.surah")
      }
      store.setSuggestion(SuggestedSurah(surahId: surah.id, nameEn: surah.nameEn, ayahCount: surah.ayahCount))
    } catch let error as AppError {
      telemetry.error(error, context: ["operation": "suggestion.refresh"])
    } catch {
      telemetry.error(
        AppError.backendUnavailable(operation: "suggestion.refresh"),
        context: [
          "operation": "suggestion.refresh",
          "raw_error": String(describing: error)
        ]
      )
    }
  }

  func clear() {
    store.clear()
  }
}
