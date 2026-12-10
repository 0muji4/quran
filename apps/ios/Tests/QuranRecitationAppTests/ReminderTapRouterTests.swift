import XCTest
@testable import QuranRecitationApp

@MainActor
final class ReminderTapRouterTests: XCTestCase {
  func test_reminderWithASurah_opensThatSurahInPractice() {
    let router = ReminderTapRouter()

    router.notificationTapped(identifier: "daily-reminder-2026-12-10", userInfo: ["surahId": "112"])

    XCTAssertEqual(router.take(), .practice(surahId: "112"))
  }

  func test_reminderWithoutASurah_opensTheLibrary() {
    let router = ReminderTapRouter()

    router.notificationTapped(identifier: "daily-reminder-2026-12-10", userInfo: [:])

    XCTAssertEqual(router.take(), .library)
  }

  func test_otherNotifications_areIgnored() {
    let router = ReminderTapRouter()

    router.notificationTapped(identifier: "something-else", userInfo: ["surahId": "112"])

    XCTAssertNil(router.take())
  }

  func test_take_returnsTheDestinationOnce() {
    let router = ReminderTapRouter()
    router.notificationTapped(identifier: "daily-reminder-2026-12-10", userInfo: [:])

    _ = router.take()

    XCTAssertNil(router.take())
  }
}
