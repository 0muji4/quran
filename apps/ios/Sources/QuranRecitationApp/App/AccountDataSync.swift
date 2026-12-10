import Foundation

/// Decides when the signed-in account's data (history, suggestion and
/// reminder setting) is pulled from BFF into the device, and wipes it on
/// sign-out so the previous account's data never shows up for the next
/// one.
@MainActor
final class AccountDataSync {
  /// Matches the web client's `REFRESH_INTERVAL_MS`, so both surfaces
  /// converge at the same rate when the user switches between them.
  static let foregroundRefreshThrottle: TimeInterval = 30

  private let historyStore: HistoryStore
  private let suggestionSync: SuggestionSync
  private let reminderSync: ReminderSync
  private let now: () -> Date
  private var lastRefreshAt: Date?
  private var lastSeenPracticedAt: Date?

  init(
    historyStore: HistoryStore,
    suggestionSync: SuggestionSync,
    reminderSync: ReminderSync,
    now: @escaping () -> Date = Date.init
  ) {
    self.historyStore = historyStore
    self.suggestionSync = suggestionSync
    self.reminderSync = reminderSync
    self.now = now
  }

  func sessionChanged(isSignedIn: Bool) async {
    if isSignedIn {
      await refresh()
    } else {
      historyStore.clear()
      suggestionSync.clear()
      lastRefreshAt = nil
      lastSeenPracticedAt = nil
      await reminderSync.clear()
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

  /// A new practice changes what the BFF suggests next, and removes
  /// today's reminder.
  func historyChanged(isSignedIn: Bool) async {
    let practicedAt = historyStore.lastPracticed()?.practicedAt
    if isSignedIn, let practicedAt, practicedAt != lastSeenPracticedAt {
      lastSeenPracticedAt = practicedAt
      await suggestionSync.refresh()
    }
    await reminderSync.reschedule()
  }

  private func refresh() async {
    // This refresh fetches the suggestion itself; only a practice newer
    // than the one already on the device makes `historyChanged` fetch
    // it again.
    lastSeenPracticedAt = historyStore.lastPracticed()?.practicedAt
    async let history: Void = historyStore.refreshFromRemote()
    async let suggestion: Void = suggestionSync.refresh()
    await reminderSync.refreshPreferences()
    await history
    await suggestion
    await reminderSync.reschedule()
    lastRefreshAt = now()
  }
}
