import Foundation
@testable import QuranRecitationApp

extension SuggestedSurah {
  static let ikhlas = SuggestedSurah(surahId: "112", nameEn: "Al-Ikhlas", ayahCount: 4)
  static let asr = SuggestedSurah(surahId: "103", nameEn: "Al-Asr", ayahCount: 3)
}

extension MockBackend {
  /// A backend that knows the surahs of `SuggestedSurah.ikhlas` and `.asr`.
  static func knowingSuggestedSurahs() -> MockBackend {
    let backend = MockBackend()
    backend.surahLookup = { id in
      [SuggestedSurah.ikhlas, .asr].first { $0.surahId == id }.map {
        SurahSummary(id: $0.surahId, nameAr: "", nameEn: $0.nameEn, ayahCount: $0.ayahCount, revelationPlace: "makkah")
      }
    }
    return backend
  }
}
