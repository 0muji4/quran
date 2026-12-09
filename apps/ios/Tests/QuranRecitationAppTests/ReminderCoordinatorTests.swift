import XCTest
@testable import QuranRecitationApp

final class ReminderCoordinatorTests: XCTestCase {
  private let calendar: Calendar = {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "Asia/Tokyo")!
    return calendar
  }()

  func test_off_schedulesNothing() {
    let reminders = plan(enabled: false, now: date(2026, 12, 10, 7, 0))

    XCTAssertEqual(reminders, [])
  }

  func test_beforeTheTime_startsToday_andFillsTheLimit() {
    let reminders = plan(time: "08:30", now: date(2026, 12, 10, 7, 0))

    XCTAssertEqual(reminders.count, ReminderCoordinator.pendingLimit)
    XCTAssertEqual(reminders.first?.identifier, "daily-reminder-2026-12-10")
    XCTAssertEqual(reminders.first?.fireDate, components(2026, 12, 10, 8, 30))
    XCTAssertEqual(reminders.last?.identifier, "daily-reminder-2027-02-11")
  }

  func test_atOrAfterTheTime_startsTomorrow() {
    let reminders = plan(time: "08:30", now: date(2026, 12, 10, 8, 30))

    XCTAssertEqual(reminders.first?.identifier, "daily-reminder-2026-12-11")
  }

  func test_practicedToday_startsTomorrow() {
    let reminders = plan(
      time: "20:00",
      lastPracticedAt: date(2026, 12, 10, 0, 5),
      now: date(2026, 12, 10, 7, 0)
    )

    XCTAssertEqual(reminders.first?.identifier, "daily-reminder-2026-12-11")
  }

  func test_practicedYesterday_startsToday() {
    let reminders = plan(
      time: "20:00",
      lastPracticedAt: date(2026, 12, 9, 23, 59),
      now: date(2026, 12, 10, 7, 0)
    )

    XCTAssertEqual(reminders.first?.identifier, "daily-reminder-2026-12-10")
  }

  func test_daysAreConsecutiveAcrossTheYearEnd() {
    let reminders = plan(time: "08:00", now: date(2026, 12, 31, 9, 0))

    XCTAssertEqual(
      reminders.prefix(2).map(\.identifier),
      ["daily-reminder-2027-01-01", "daily-reminder-2027-01-02"]
    )
  }

  func test_fireDateCarriesNoTimeZone() {
    let reminders = plan(now: date(2026, 12, 10, 7, 0))

    XCTAssertNil(reminders.first?.fireDate.timeZone)
  }

  // MARK: - Helpers

  private func plan(
    enabled: Bool = true,
    time: String = "08:00",
    lastPracticedAt: Date? = nil,
    now: Date
  ) -> [ScheduledReminder] {
    ReminderCoordinator.reminders(
      preferences: PracticePreferences(
        referenceReciterId: ReciterOption.fallbackId,
        defaultPlaybackSpeed: 1,
        dailyReminderEnabled: enabled,
        dailyReminderTime: time
      ),
      lastPracticedAt: lastPracticedAt,
      now: now,
      calendar: calendar
    )
  }

  private func date(_ year: Int, _ month: Int, _ day: Int, _ hour: Int, _ minute: Int) -> Date {
    calendar.date(from: components(year, month, day, hour, minute))!
  }

  private func components(_ year: Int, _ month: Int, _ day: Int, _ hour: Int, _ minute: Int) -> DateComponents {
    DateComponents(year: year, month: month, day: day, hour: hour, minute: minute)
  }
}
