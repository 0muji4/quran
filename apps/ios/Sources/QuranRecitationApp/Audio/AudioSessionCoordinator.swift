import AVFoundation

/// One owner for the session, so switching between record and playback never
/// leaves audio routed to the wrong output.
@MainActor
final class AudioSessionCoordinator {
  static let shared = AudioSessionCoordinator()

  enum Mode {
    case idle
    case playback
    case record
  }

  private let session = AVAudioSession.sharedInstance()
  private var activeMode: Mode = .idle

  private init() {}

  func ensureMode(_ mode: Mode) throws {
    guard mode != activeMode else { return }
    do {
      switch mode {
      case .idle:
        try session.setActive(false, options: .notifyOthersOnDeactivation)
      case .playback:
        try session.setCategory(.playback, mode: .default)
        try session.setActive(true)
      case .record:
        try session.setCategory(.playAndRecord, mode: .default, options: .defaultToSpeaker)
        try session.setActive(true)
      }
      activeMode = mode
    } catch {
      switch mode {
      case .record:
        throw AppError.audioRecordingFailed(underlying: error)
      case .playback, .idle:
        throw AppError.audioPlaybackFailed(underlying: error)
      }
    }
  }
}
