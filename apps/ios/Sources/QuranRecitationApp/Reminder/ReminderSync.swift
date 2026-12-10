import Foundation

/// Keeps the pending daily reminders in step with the account's reminder
/// setting and the last practice.
@MainActor
final class ReminderSync {
  private let me: MeClient
  private let historyStore: HistoryStore
  private let suggestions: SuggestionStore
  private let scheduler: ReminderScheduler
  private let telemetry: Telemetry
  private let now: () -> Date
  private let calendar: Calendar
  /// `nil` until the setting is first known, and again after sign-out.
  /// Without it the pending reminders are left as they are.
  private var preferences: PracticePreferences?
  private var applied: (reminders: [ScheduledReminder], content: ReminderContent)?
  private var lastOperation: Task<Void, Never>?

  init(
    me: MeClient,
    historyStore: HistoryStore,
    suggestions: SuggestionStore,
    scheduler: ReminderScheduler,
    telemetry: Telemetry,
    now: @escaping () -> Date = Date.init,
    calendar: Calendar = .autoupdatingCurrent
  ) {
    self.me = me
    self.historyStore = historyStore
    self.suggestions = suggestions
    self.scheduler = scheduler
    self.telemetry = telemetry
    self.now = now
    self.calendar = calendar
  }

  /// On failure the last known setting stays.
  func refreshPreferences() async {
    do {
      preferences = try await me.preferences()
    } catch let error as AppError {
      telemetry.error(error, context: ["operation": "reminder.preferences"])
    } catch {
      telemetry.error(
        AppError.backendUnavailable(operation: "me.preferences"),
        context: [
          "operation": "reminder.preferences",
          "raw_error": String(describing: error)
        ]
      )
    }
  }

  func preferencesSaved(_ preferences: PracticePreferences) async {
    self.preferences = preferences
    await reschedule()
  }

  func authorizationStatus() async -> ReminderAuthorization {
    await scheduler.authorizationStatus()
  }

  func requestAuthorization() async {
    await scheduler.requestAuthorization()
  }

  func reschedule() async {
    guard let preferences else { return }
    let reminders = ReminderCoordinator.reminders(
      preferences: preferences,
      lastPracticedAt: historyStore.lastPracticed()?.practicedAt,
      now: now(),
      calendar: calendar
    )
    let content = ReminderContent(suggestion: suggestions.suggestion())
    if let applied, applied.reminders == reminders, applied.content == content { return }
    applied = (reminders, content)
    await serially { [self] in
      do {
        try await scheduler.replacePending(with: reminders, content: content)
      } catch {
        applied = nil
        telemetry.event(
          TelemetryEvent.reminderScheduleFailed,
          attributes: ["raw_error": String(describing: error)]
        )
      }
    }
  }

  func clear() async {
    preferences = nil
    applied = nil
    await serially { [self] in await scheduler.removeAllPending() }
  }

  /// Runs OS operations one at a time, so an older replacement cannot
  /// finish after a newer one and leave its reminders behind.
  private func serially(_ operation: @escaping @MainActor () async -> Void) async {
    let previous = lastOperation
    let current = Task { @MainActor in
      await previous?.value
      await operation()
    }
    lastOperation = current
    await current.value
  }
}
