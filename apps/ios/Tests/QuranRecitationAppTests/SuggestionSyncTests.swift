import XCTest
@testable import QuranRecitationApp

@MainActor
final class SuggestionSyncTests: XCTestCase {
  func test_refresh_storesTheSuggestedSurahWithItsNameAndAyahCount() async {
    let me = MockMeClient()
    me.suggestionResult = .success(SurahSuggestion(surahId: "103"))
    let store = InMemorySuggestionStore(suggestion: .ikhlas)
    let telemetry = TelemetrySpy()
    let sync = makeSync(me: me, store: store, telemetry: telemetry)

    await sync.refresh()

    XCTAssertEqual(store.suggestion(), .asr)
    XCTAssertTrue(telemetry.records.isEmpty)
  }

  func test_refresh_whenFetchFails_keepsTheStoredSuggestionAndReportsTelemetry() async {
    let me = MockMeClient()
    me.suggestionResult = .failure(.network(underlying: URLError(.notConnectedToInternet)))
    let store = InMemorySuggestionStore(suggestion: .ikhlas)
    let telemetry = TelemetrySpy()
    let sync = makeSync(me: me, store: store, telemetry: telemetry)

    await sync.refresh()

    XCTAssertEqual(store.suggestion(), .ikhlas)
    if case let .error(code, context) = telemetry.records.first {
      XCTAssertEqual(code, "network")
      XCTAssertEqual(context["operation"], "suggestion.refresh")
    } else {
      XCTFail("expected an .error record")
    }
  }

  func test_refresh_whenTheSurahIsUnknown_keepsTheStoredSuggestionAndReportsTelemetry() async {
    let me = MockMeClient()
    me.suggestionResult = .success(SurahSuggestion(surahId: "999"))
    let store = InMemorySuggestionStore(suggestion: .ikhlas)
    let telemetry = TelemetrySpy()
    let sync = makeSync(me: me, store: store, telemetry: telemetry)

    await sync.refresh()

    XCTAssertEqual(store.suggestion(), .ikhlas)
    if case let .error(code, _) = telemetry.records.first {
      XCTAssertEqual(code, "backend_unavailable")
    } else {
      XCTFail("expected an .error record")
    }
  }

  func test_clear_removesTheStoredSuggestion() {
    let store = InMemorySuggestionStore(suggestion: .ikhlas)
    let sync = makeSync(me: MockMeClient(), store: store, telemetry: TelemetrySpy())

    sync.clear()

    XCTAssertNil(store.suggestion())
  }

  private func makeSync(me: MockMeClient, store: SuggestionStore, telemetry: Telemetry) -> SuggestionSync {
    SuggestionSync(me: me, surahs: MockBackend.knowingSuggestedSurahs(), store: store, telemetry: telemetry)
  }
}
