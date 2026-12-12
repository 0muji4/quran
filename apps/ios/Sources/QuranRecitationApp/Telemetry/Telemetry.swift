import Foundation

protocol Telemetry {
  /// `name` must be one of `TelemetryEvent`.
  func event(_ name: String, attributes: [String: String])

  /// Emits `<name>.succeeded` or `<name>.failed` with `duration_ms`.
  func measure<T>(_ name: String, _ block: () async throws -> T) async rethrows -> T

  func error(_ error: AppError, context: [String: String])
}

extension Telemetry {
  func event(_ name: String) {
    event(name, attributes: [:])
  }

  func error(_ error: AppError) {
    self.error(error, context: [:])
  }
}

/// Must match docs/telemetry.md and the web and Android names.
enum TelemetryEvent {
  static let libraryTabSelected   = "library.tab.selected"
  static let librarySurahOpened   = "library.surah.opened"

  static let practiceReferencePlayed = "practice.reference.played"
  static let practiceRateChanged      = "practice.rate.changed"
  static let practiceLoopToggled      = "practice.loop.toggled"
  static let practiceAyahNavigated    = "practice.ayah.navigated"
  static let practiceRecordingStarted = "practice.recording.started"
  static let practiceRecordingStopped = "practice.recording.stopped"
  static let practiceUploadCompleted  = "practice.upload.completed"
  static let practiceScoringCompleted = "practice.scoring.completed"
  static let practiceScoringFailed    = "practice.scoring.failed"

  static let resultTryAgainTapped  = "result.try_again.tapped"
  static let resultContinueTapped  = "result.continue.tapped"

  static let reminderScheduleFailed = "reminder.schedule.failed"

  // Auth success and failure come from `measure("auth.signin")` and
  // `measure("auth.signup")`.
}
