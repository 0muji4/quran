import Foundation

@MainActor
final class SuggestionSync {
  private let me: MeClient
  private let store: SuggestionStore
  private let telemetry: Telemetry

  init(me: MeClient, store: SuggestionStore, telemetry: Telemetry) {
    self.me = me
    self.store = store
    self.telemetry = telemetry
  }

  /// On failure the stored suggestion stays: an older one is better
  /// than none.
  func refresh() async {
    do {
      store.setSuggestion(try await me.suggestion())
    } catch let error as AppError {
      telemetry.error(error, context: ["operation": "suggestion.refresh"])
    } catch {
      telemetry.error(
        AppError.backendUnavailable(operation: "me.suggestions"),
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
