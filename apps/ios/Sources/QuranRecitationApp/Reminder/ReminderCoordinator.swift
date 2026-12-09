import Foundation

/// One daily reminder, registered with the OS as its own request so the
/// reminder for a single day can be removed once the user has practiced.
struct ScheduledReminder: Equatable {
  let identifier: String
  /// Year, month, day, hour and minute, with no time zone, so the
  /// reminder fires at the set local time wherever the device is.
  let fireDate: DateComponents
}

/// Decides which daily reminders should be pending with the OS.
enum ReminderCoordinator {
  static let identifierPrefix = "daily-reminder-"
  /// iOS keeps at most 64 pending notification requests per app, and
  /// the daily reminder is the app's only local notification.
  static let pendingLimit = 64

  /// One reminder per day at `preferences.dailyReminderTime`, starting
  /// today unless that time has passed or the user has already practiced
  /// today. Empty when the reminder is off.
  static func reminders(
    preferences: PracticePreferences,
    lastPracticedAt: Date?,
    now: Date,
    calendar: Calendar
  ) -> [ScheduledReminder] {
    guard preferences.dailyReminderEnabled else { return [] }
    let (hour, minute) = ReminderClock.parse(preferences.dailyReminderTime)
    let today = calendar.startOfDay(for: now)
    let practicedToday = lastPracticedAt.map { calendar.isDate($0, inSameDayAs: now) } ?? false
    let todaysTime = calendar.date(bySettingHour: hour, minute: minute, second: 0, of: today)
    let startsToday = !practicedToday && todaysTime.map { now < $0 } == true
    let firstDay = startsToday ? 0 : 1

    return (firstDay..<firstDay + pendingLimit).compactMap { offset in
      guard let day = calendar.date(byAdding: .day, value: offset, to: today) else { return nil }
      let ymd = calendar.dateComponents([.year, .month, .day], from: day)
      let fireDate = DateComponents(year: ymd.year, month: ymd.month, day: ymd.day, hour: hour, minute: minute)
      return ScheduledReminder(identifier: identifier(for: fireDate), fireDate: fireDate)
    }
  }

  private static func identifier(for date: DateComponents) -> String {
    identifierPrefix + String(format: "%04d-%02d-%02d", date.year ?? 0, date.month ?? 0, date.day ?? 0)
  }
}
