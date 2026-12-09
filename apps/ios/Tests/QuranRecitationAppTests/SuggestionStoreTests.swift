import XCTest
@testable import QuranRecitationApp

final class SuggestionStoreTests: XCTestCase {
  private var defaults: UserDefaults!
  private let suiteName = "tests.tilawah.suggestion"

  override func setUp() {
    super.setUp()
    defaults = UserDefaults(suiteName: suiteName)!
    defaults.removePersistentDomain(forName: suiteName)
  }

  override func tearDown() {
    defaults.removePersistentDomain(forName: suiteName)
    defaults = nil
    super.tearDown()
  }

  func test_suggestion_isNilBeforeAnythingIsStored() {
    let store = UserDefaultsSuggestionStore(defaults: defaults)

    XCTAssertNil(store.suggestion())
  }

  func test_setSuggestion_survivesANewStoreOnTheSameDefaults() {
    UserDefaultsSuggestionStore(defaults: defaults).setSuggestion(SurahSuggestion(surahId: "112"))

    let reopened = UserDefaultsSuggestionStore(defaults: defaults)

    XCTAssertEqual(reopened.suggestion(), SurahSuggestion(surahId: "112"))
  }

  func test_clear_removesTheStoredSuggestion() {
    let store = UserDefaultsSuggestionStore(defaults: defaults)
    store.setSuggestion(SurahSuggestion(surahId: "112"))

    store.clear()

    XCTAssertNil(store.suggestion())
  }
}
