import XCTest
@testable import QuranRecitationApp

@MainActor
final class SuggestionSyncTests: XCTestCase {
  func test_refresh_storesTheFetchedSuggestion() async {
    let me = MockMeClient()
    me.suggestionResult = .success(SurahSuggestion(surahId: "103"))
    let store = InMemorySuggestionStore(suggestion: SurahSuggestion(surahId: "112"))
    let telemetry = TelemetrySpy()
    let sync = SuggestionSync(me: me, store: store, telemetry: telemetry)

    await sync.refresh()

    XCTAssertEqual(store.suggestion(), SurahSuggestion(surahId: "103"))
    XCTAssertTrue(telemetry.records.isEmpty)
  }

  func test_refresh_whenFetchFails_keepsTheStoredSuggestionAndReportsTelemetry() async {
    let me = MockMeClient()
    me.suggestionResult = .failure(.network(underlying: URLError(.notConnectedToInternet)))
    let store = InMemorySuggestionStore(suggestion: SurahSuggestion(surahId: "112"))
    let telemetry = TelemetrySpy()
    let sync = SuggestionSync(me: me, store: store, telemetry: telemetry)

    await sync.refresh()

    XCTAssertEqual(store.suggestion(), SurahSuggestion(surahId: "112"))
    if case let .error(code, context) = telemetry.records.first {
      XCTAssertEqual(code, "network")
      XCTAssertEqual(context["operation"], "suggestion.refresh")
    } else {
      XCTFail("expected an .error record")
    }
  }

  func test_clear_removesTheStoredSuggestion() {
    let store = InMemorySuggestionStore(suggestion: SurahSuggestion(surahId: "112"))
    let sync = SuggestionSync(me: MockMeClient(), store: store, telemetry: TelemetrySpy())

    sync.clear()

    XCTAssertNil(store.suggestion())
  }
}
