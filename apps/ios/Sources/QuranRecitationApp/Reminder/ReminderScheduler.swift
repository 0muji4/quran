import Foundation
import UserNotifications

/// What a daily reminder says.
struct ReminderContent: Equatable {
  static let surahIdKey = "surahId"

  let body: String
  /// The surah a tap opens; `nil` opens the Library.
  let surahId: String?

  /// Names the suggested surah, or nudges in general before the first
  /// suggestion has been fetched.
  init(suggestion: SuggestedSurah?) {
    surahId = suggestion?.surahId
    guard let suggestion else {
      body = NSLocalizedString("reminder.notification.body", bundle: .module, comment: "")
      return
    }
    body = String(
      format: NSLocalizedString("reminder.notification.body.suggested", bundle: .module, comment: ""),
      suggestion.nameEn,
      suggestion.ayahCount
    )
  }
}

/// Whether this device shows the app's notifications.
enum ReminderAuthorization: Equatable {
  case notDetermined
  case denied
  case authorized
}

/// Registers daily reminders with the OS.
protocol ReminderScheduler {
  func authorizationStatus() async -> ReminderAuthorization
  /// Shows the system prompt the first time; later calls return at once.
  func requestAuthorization() async
  /// Replaces every pending daily reminder with `reminders`.
  func replacePending(with reminders: [ScheduledReminder], content: ReminderContent) async throws
  func removeAllPending() async
}

final class UserNotificationReminderScheduler: ReminderScheduler {
  private let center: UNUserNotificationCenter

  init(center: UNUserNotificationCenter = .current()) {
    self.center = center
  }

  func authorizationStatus() async -> ReminderAuthorization {
    switch await center.notificationSettings().authorizationStatus {
    case .notDetermined: return .notDetermined
    case .denied: return .denied
    case .authorized, .provisional, .ephemeral: return .authorized
    @unknown default: return .authorized
    }
  }

  func requestAuthorization() async {
    // A denial is not an error: the setting stays on as the user's
    // intent, and the OS simply does not show the reminders.
    _ = try? await center.requestAuthorization(options: [.alert, .sound])
  }

  func replacePending(with reminders: [ScheduledReminder], content: ReminderContent) async throws {
    await removeAllPending()
    for reminder in reminders {
      let notification = UNMutableNotificationContent()
      notification.body = content.body
      notification.sound = .default
      if let surahId = content.surahId {
        notification.userInfo = [ReminderContent.surahIdKey: surahId]
      }
      try await center.add(UNNotificationRequest(
        identifier: reminder.identifier,
        content: notification,
        trigger: UNCalendarNotificationTrigger(dateMatching: reminder.fireDate, repeats: false)
      ))
    }
  }

  func removeAllPending() async {
    let identifiers = await center.pendingNotificationRequests()
      .map(\.identifier)
      .filter { $0.hasPrefix(ReminderCoordinator.identifierPrefix) }
    center.removePendingNotificationRequests(withIdentifiers: identifiers)
  }
}
