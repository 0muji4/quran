import XCTest
@testable import QuranRecitationApp

@MainActor
final class ReminderSyncTests: XCTestCase {
  func test_refreshPreferences_thenReschedule_registersRemindersWithTheGeneralBody() async {
    let f = ReminderFixture()
    f.me.preferencesResult = .success(ReminderFixture.preferences(enabled: true))

    await f.sync.refreshPreferences()
    await f.sync.reschedule()

    XCTAssertEqual(f.scheduler.pending.count, ReminderCoordinator.pendingLimit)
    XCTAssertEqual(f.scheduler.pending.first?.identifier, "daily-reminder-2026-12-10")
    XCTAssertEqual(f.scheduler.content?.body, "A gentle nudge to practise each day.")
    XCTAssertNil(f.scheduler.content?.surahId)
  }

  func test_reschedule_withAStoredSuggestion_namesTheSurahInTheBody() async {
    let f = ReminderFixture()
    f.suggestions.setSuggestion(.ikhlas)

    await f.sync.preferencesSaved(ReminderFixture.preferences(enabled: true))

    XCTAssertEqual(f.scheduler.content?.body, "Today's suggestion: Al-Ikhlas (4 ayahs)")
    XCTAssertEqual(f.scheduler.content?.surahId, "112")
  }

  func test_reschedule_afterTheSuggestionChanges_replacesTheReminders() async {
    let f = ReminderFixture()
    f.suggestions.setSuggestion(.ikhlas)
    await f.sync.preferencesSaved(ReminderFixture.preferences(enabled: true))

    f.suggestions.setSuggestion(.asr)
    await f.sync.reschedule()

    XCTAssertEqual(f.scheduler.replaceCount, 2)
    XCTAssertEqual(f.scheduler.content?.body, "Today's suggestion: Al-Asr (3 ayahs)")
  }

  func test_reschedule_beforeTheSettingIsKnown_leavesTheRemindersAlone() async {
    let f = ReminderFixture()

    await f.sync.reschedule()

    XCTAssertEqual(f.scheduler.replaceCount, 0)
  }

  func test_reschedule_withAnUnchangedPlan_doesNotReplaceAgain() async {
    let f = ReminderFixture()

    await f.sync.preferencesSaved(ReminderFixture.preferences(enabled: true))
    await f.sync.reschedule()

    XCTAssertEqual(f.scheduler.replaceCount, 1)
  }

  func test_practiceRecordedToday_removesTodaysReminder() async {
    let f = ReminderFixture()
    await f.sync.preferencesSaved(ReminderFixture.preferences(enabled: true))

    f.history.setLastPracticed(LastPracticed(
      surahId: "112",
      ayahNumber: 1,
      surahNameEn: "Al-Ikhlas",
      surahNameAr: "الإخلاص",
      ayahCount: 4,
      practicedAt: f.now
    ))
    await f.sync.reschedule()

    XCTAssertEqual(f.scheduler.pending.first?.identifier, "daily-reminder-2026-12-11")
  }

  func test_turningTheReminderOff_removesThePendingReminders() async {
    let f = ReminderFixture()
    await f.sync.preferencesSaved(ReminderFixture.preferences(enabled: true))

    await f.sync.preferencesSaved(ReminderFixture.preferences(enabled: false))

    XCTAssertEqual(f.scheduler.pending, [])
  }

  func test_refreshPreferences_whenFetchFails_keepsTheLastSettingAndReportsTelemetry() async {
    let f = ReminderFixture()
    await f.sync.preferencesSaved(ReminderFixture.preferences(enabled: true))
    f.me.preferencesResult = .failure(.network(underlying: URLError(.notConnectedToInternet)))

    await f.sync.refreshPreferences()
    await f.sync.reschedule()

    XCTAssertEqual(f.scheduler.pending.count, ReminderCoordinator.pendingLimit)
    if case let .error(code, context) = f.telemetry.records.first {
      XCTAssertEqual(code, "network")
      XCTAssertEqual(context["operation"], "reminder.preferences")
    } else {
      XCTFail("expected an .error record")
    }
  }

  func test_replaceFailure_isReportedAndRetriedOnTheNextReschedule() async {
    let f = ReminderFixture()
    f.scheduler.replaceError = URLError(.unknown)

    await f.sync.preferencesSaved(ReminderFixture.preferences(enabled: true))
    f.scheduler.replaceError = nil
    await f.sync.reschedule()

    XCTAssertEqual(f.telemetry.eventNames(), [TelemetryEvent.reminderScheduleFailed])
    XCTAssertEqual(f.scheduler.replaceCount, 2)
    XCTAssertEqual(f.scheduler.pending.count, ReminderCoordinator.pendingLimit)
  }

  func test_clear_removesThePendingRemindersAndForgetsTheSetting() async {
    let f = ReminderFixture()
    await f.sync.preferencesSaved(ReminderFixture.preferences(enabled: true))

    await f.sync.clear()
    await f.sync.reschedule()

    XCTAssertEqual(f.scheduler.pending, [])
    XCTAssertEqual(f.scheduler.replaceCount, 1)
  }
}

/// A `ReminderSync` at 07:00 on 2026-12-10 in Tokyo, with fakes around it.
@MainActor
struct ReminderFixture {
  let me = MockMeClient()
  let history = InMemoryHistoryStore()
  let suggestions = InMemorySuggestionStore()
  let scheduler = FakeReminderScheduler()
  let telemetry = TelemetrySpy()
  let now: Date
  let sync: ReminderSync

  init() {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "Asia/Tokyo")!
    let now = calendar.date(from: DateComponents(year: 2026, month: 12, day: 10, hour: 7))!
    self.now = now
    sync = ReminderSync(
      me: me,
      historyStore: history,
      suggestions: suggestions,
      scheduler: scheduler,
      telemetry: telemetry,
      now: { now },
      calendar: calendar
    )
  }

  static func preferences(enabled: Bool, time: String = "08:00") -> PracticePreferences {
    PracticePreferences(
      referenceReciterId: ReciterOption.fallbackId,
      defaultPlaybackSpeed: 1,
      dailyReminderEnabled: enabled,
      dailyReminderTime: time
    )
  }
}
