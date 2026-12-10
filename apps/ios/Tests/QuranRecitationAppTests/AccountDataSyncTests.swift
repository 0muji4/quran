import Combine
import XCTest
@testable import QuranRecitationApp

@MainActor
final class AccountDataSyncTests: XCTestCase {
  // MARK: - Session changes

  func test_signIn_refreshesHistoryAndSuggestion() async {
    let f = Fixture()

    await f.sync.sessionChanged(isSignedIn: true)

    XCTAssertEqual(f.history.refreshCount, 1)
    XCTAssertEqual(f.suggestions.suggestion(), .ikhlas)
  }

  func test_signIn_schedulesRemindersFromTheFetchedSetting() async {
    let f = Fixture()

    await f.sync.sessionChanged(isSignedIn: true)

    XCTAssertEqual(f.me.preferencesCallCount, 1)
    XCTAssertEqual(f.scheduler.pending.count, ReminderCoordinator.pendingLimit)
  }

  func test_signOut_clearsHistoryAndSuggestionWithoutFetching() async {
    let f = Fixture()
    f.suggestions.setSuggestion(.asr)

    await f.sync.sessionChanged(isSignedIn: false)

    XCTAssertEqual(f.history.clearCount, 1)
    XCTAssertNil(f.suggestions.suggestion())
    XCTAssertEqual(f.history.refreshCount, 0)
    XCTAssertEqual(f.me.suggestionCallCount, 0)
  }

  func test_signOut_removesThePendingReminders() async {
    let f = Fixture()
    await f.sync.sessionChanged(isSignedIn: true)

    await f.sync.sessionChanged(isSignedIn: false)

    XCTAssertEqual(f.scheduler.pending, [])
  }

  // MARK: - History changes

  func test_historyChanged_withANewPractice_refetchesTheSuggestionForTheReminder() async {
    let f = Fixture()
    await f.sync.sessionChanged(isSignedIn: true)
    f.me.suggestionResult = .success(SurahSuggestion(surahId: "103"))

    f.history.setLastPracticed(practice(at: f.clock.now))
    await f.sync.historyChanged(isSignedIn: true)

    XCTAssertEqual(f.me.suggestionCallCount, 2)
    XCTAssertEqual(f.scheduler.content, ReminderContent(suggestion: .asr))
  }

  func test_historyChanged_withThePracticeTheRefreshAlreadySaw_doesNotRefetch() async {
    let f = Fixture()
    f.history.setLastPracticed(practice(at: f.clock.now - 3600))
    await f.sync.sessionChanged(isSignedIn: true)

    await f.sync.historyChanged(isSignedIn: true)

    XCTAssertEqual(f.me.suggestionCallCount, 1)
  }

  func test_historyChanged_whileSignedOut_doesNotFetch() async {
    let f = Fixture()

    f.history.setLastPracticed(practice(at: f.clock.now))
    await f.sync.historyChanged(isSignedIn: false)

    XCTAssertEqual(f.me.suggestionCallCount, 0)
  }

  // MARK: - Return to the foreground

  func test_foreground_beforeTheFirstRefresh_doesNothing() async {
    let f = Fixture()

    await f.sync.didBecomeActive(isSignedIn: true)

    XCTAssertEqual(f.history.refreshCount, 0)
    XCTAssertEqual(f.me.suggestionCallCount, 0)
  }

  func test_foreground_withinTheThrottle_doesNotRefreshAgain() async {
    let f = Fixture()
    await f.sync.sessionChanged(isSignedIn: true)
    f.clock.now += AccountDataSync.foregroundRefreshThrottle - 1

    await f.sync.didBecomeActive(isSignedIn: true)

    XCTAssertEqual(f.history.refreshCount, 1)
    XCTAssertEqual(f.me.suggestionCallCount, 1)
  }

  func test_foreground_afterTheThrottle_refreshesHistoryAndSuggestion() async {
    let f = Fixture()
    await f.sync.sessionChanged(isSignedIn: true)
    f.clock.now += AccountDataSync.foregroundRefreshThrottle

    await f.sync.didBecomeActive(isSignedIn: true)

    XCTAssertEqual(f.history.refreshCount, 2)
    XCTAssertEqual(f.me.suggestionCallCount, 2)
  }

  func test_foreground_whileSignedOut_doesNothing() async {
    let f = Fixture()
    await f.sync.sessionChanged(isSignedIn: true)
    f.clock.now += AccountDataSync.foregroundRefreshThrottle

    await f.sync.didBecomeActive(isSignedIn: false)

    XCTAssertEqual(f.history.refreshCount, 1)
  }

  func test_foreground_afterSignOutAndBackIn_waitsForTheSignInRefresh() async {
    let f = Fixture()
    await f.sync.sessionChanged(isSignedIn: true)
    await f.sync.sessionChanged(isSignedIn: false)
    f.clock.now += AccountDataSync.foregroundRefreshThrottle

    // The session flag flips before the sign-in refresh runs.
    await f.sync.didBecomeActive(isSignedIn: true)

    XCTAssertEqual(f.history.refreshCount, 1)
  }
}

private func practice(at date: Date) -> LastPracticed {
  LastPracticed(
    surahId: "112",
    ayahNumber: 1,
    surahNameEn: "Al-Ikhlas",
    surahNameAr: "الإخلاص",
    ayahCount: 4,
    practicedAt: date
  )
}

@MainActor
private struct Fixture {
  let history = CountingHistoryStore()
  let me = MockMeClient()
  let suggestions = InMemorySuggestionStore()
  let scheduler = FakeReminderScheduler()
  let clock = TestClock()
  let sync: AccountDataSync

  init() {
    me.suggestionResult = .success(SurahSuggestion(surahId: "112"))
    me.preferencesResult = .success(ReminderFixture.preferences(enabled: true))
    sync = AccountDataSync(
      historyStore: history,
      suggestionSync: SuggestionSync(
        me: me,
        surahs: MockBackend.knowingSuggestedSurahs(),
        store: suggestions,
        telemetry: TelemetrySpy()
      ),
      reminderSync: ReminderSync(
        me: me,
        historyStore: history,
        suggestions: suggestions,
        scheduler: scheduler,
        telemetry: TelemetrySpy(),
        now: { [clock] in clock.now }
      ),
      now: { [clock] in clock.now }
    )
  }
}

private final class TestClock {
  var now = Date(timeIntervalSince1970: 1_765_000_000)
}

/// `HistoryStore` that counts the calls `AccountDataSync` makes and
/// keeps its data in an `InMemoryHistoryStore`.
private final class CountingHistoryStore: HistoryStore {
  private let base = InMemoryHistoryStore()
  private(set) var refreshCount = 0
  private(set) var clearCount = 0

  var changes: AnyPublisher<Void, Never> { base.changes }

  func lastPracticed() -> LastPracticed? { base.lastPracticed() }
  func setLastPracticed(_ entry: LastPracticed) { base.setLastPracticed(entry) }
  func bestScore(surahId: String, ayahNumber: Int) -> BestScoreEntry? {
    base.bestScore(surahId: surahId, ayahNumber: ayahNumber)
  }
  func bestScoresBySurah() -> [String: Int] { base.bestScoresBySurah() }
  func recordBestScore(surahId: String, ayahNumber: Int, score: Int, achievedAt: Date) {
    base.recordBestScore(surahId: surahId, ayahNumber: ayahNumber, score: score, achievedAt: achievedAt)
  }
  func recentAttempts(limit: Int) -> [Attempt] { base.recentAttempts(limit: limit) }
  func recordAttempt(_ attempt: Attempt) { base.recordAttempt(attempt) }

  func clear() {
    clearCount += 1
    base.clear()
  }

  @MainActor
  func refreshFromRemote() async {
    refreshCount += 1
  }
}
