import Foundation
import Observation
import UserNotifications

/// Where a tap on a daily reminder takes the user.
enum ReminderDestination: Equatable {
  /// The suggested surah from its first ayah.
  case practice(surahId: String)
  /// A reminder without a suggestion.
  case library
}

/// Holds the destination of a tapped daily reminder until `AppRoot`
/// opens it. The tap can arrive before `AppRoot` exists, when it is what
/// launched the app.
@MainActor
@Observable
final class ReminderTapRouter {
  private(set) var pending: ReminderDestination?

  /// Ignores notifications other than the daily reminder.
  func notificationTapped(identifier: String, userInfo: [AnyHashable: Any]) {
    guard identifier.hasPrefix(ReminderCoordinator.identifierPrefix) else { return }
    pending = (userInfo[ReminderContent.surahIdKey] as? String).map { .practice(surahId: $0) } ?? .library
  }

  /// Returns the pending destination once.
  func take() -> ReminderDestination? {
    defer { pending = nil }
    return pending
  }
}

/// Passes taps on notifications to `ReminderTapRouter`. iOS holds the
/// delegate weakly, so the app keeps this object alive.
final class ReminderNotificationDelegate: NSObject, UNUserNotificationCenterDelegate {
  private let router: ReminderTapRouter

  init(router: ReminderTapRouter) {
    self.router = router
  }

  func userNotificationCenter(
    _ center: UNUserNotificationCenter,
    didReceive response: UNNotificationResponse
  ) async {
    guard response.actionIdentifier == UNNotificationDefaultActionIdentifier else { return }
    let request = response.notification.request
    let identifier = request.identifier
    let userInfo = request.content.userInfo
    await router.notificationTapped(identifier: identifier, userInfo: userInfo)
  }
}
