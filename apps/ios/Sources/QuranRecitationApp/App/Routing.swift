import Foundation

enum AppTab: String, Hashable {
  case library
  case practice
  case history
  case profile
}

enum LibraryRoute: Hashable {}

enum PracticeRoute: Hashable {
  case result(jobId: String, surahId: String, ayahNumber: Int, score: Int?)
}

enum HistoryRoute: Hashable {}

enum AuthRoute: Hashable {
  case signIn
  case signUp
}
