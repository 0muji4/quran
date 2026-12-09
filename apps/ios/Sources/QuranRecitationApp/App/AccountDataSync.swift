import Foundation

/// Decides when the signed-in account's data (history and suggestion)
/// is pulled from BFF into the device, and wipes it on sign-out so the
/// previous account's data never shows up for the next one.
@MainActor
final class AccountDataSync {
  /// Matches the web client's `REFRESH_INTERVAL_MS`, so both surfaces
  /// converge at the same rate when the user switches between them.
  static let foregroundRefreshThrottle: TimeInterval = 30

  private let historyStore: HistoryStore
  private let suggestionSync: SuggestionSync
  private let now: () -> Date
  private var lastRefreshAt: Date?

  init(
    historyStore: HistoryStore,
    suggestionSync: SuggestionSync,
    now: @escaping () -> Date = Date.init
  ) {
    self.historyStore = historyStore
    self.suggestionSync = suggestionSync
    self.now = now
  }

  func sessionChanged(isSignedIn: Bool) async {
    if isSignedIn {
      await refresh()
    } else {
      historyStore.clear()
      suggestionSync.clear()
      lastRefreshAt = nil
    }
  }

  /// Picks up practice done on another device while the app was in
  /// the background.
  func didBecomeActive(isSignedIn: Bool) async {
    // Without a previous refresh, `sessionChanged` has not run yet and
    // will do the first one.
    guard isSignedIn, let lastRefreshAt,
      now().timeIntervalSince(lastRefreshAt) >= Self.foregroundRefreshThrottle
    else { return }
    await refresh()
  }

  private func refresh() async {
    async let history: Void = historyStore.refreshFromRemote()
    await suggestionSync.refresh()
    await history
    lastRefreshAt = now()
  }
}
