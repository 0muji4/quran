import Foundation

protocol QuranBackend {
  func requestSignedUploadUrl(filename: String, contentType: String) async throws -> SignedUploadPayload

  func uploadAudio(fileURL: URL, to signedUrl: String) async throws

  /// With a nil `ayahNumber` the BFF scores the whole surah.
  func createScoringJob(uploadKey: String, surahId: String, ayahNumber: Int?) async throws -> ScoringResultPayload

  /// Throws `AppError.scoringTimeout` once the retry budget is spent.
  func pollScoringResult(jobId: String) async throws -> ScoringResultPayload

  func surahs(limit: Int?, offset: Int?) async throws -> [SurahSummary]

  func surah(id: String) async throws -> SurahSummary?

  func ayah(surahId: String, ayahNumber: Int) async throws -> AyahDetail?
}
