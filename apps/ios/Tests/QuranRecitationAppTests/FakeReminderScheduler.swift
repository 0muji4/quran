import Foundation
@testable import QuranRecitationApp

/// `ReminderScheduler` that keeps the pending reminders in memory.
final class FakeReminderScheduler: ReminderScheduler {
  private(set) var pending: [ScheduledReminder] = []
  private(set) var content: ReminderContent?
  private(set) var replaceCount = 0
  private(set) var authorizationRequestCount = 0
  var authorization = ReminderAuthorization.authorized
  /// What the user answers when `requestAuthorization()` shows the prompt.
  var answerToPrompt = ReminderAuthorization.authorized
  var replaceError: Error?

  func authorizationStatus() async -> ReminderAuthorization {
    authorization
  }

  func requestAuthorization() async {
    authorizationRequestCount += 1
    if authorization == .notDetermined { authorization = answerToPrompt }
  }

  func replacePending(with reminders: [ScheduledReminder], content: ReminderContent) async throws {
    replaceCount += 1
    if let replaceError { throw replaceError }
    pending = reminders
    self.content = content
  }

  func removeAllPending() async {
    pending = []
  }
}
