import AVFoundation

@MainActor
final class AudioPlayer: NSObject {
  private(set) var isPlaying = false
  private(set) var currentTime: TimeInterval = 0
  private(set) var duration: TimeInterval = 0

  private var player: AVAudioPlayer?
  private var progressTimer: Timer?

  func load(url: URL) throws {
    try AudioSessionCoordinator.shared.ensureMode(.playback)
    do {
      let player = try AVAudioPlayer(contentsOf: url)
      player.enableRate = true
      player.delegate = self
      player.prepareToPlay()
      self.player = player
      self.duration = player.duration
      self.currentTime = 0
      self.isPlaying = false
    } catch {
      throw AppError.audioPlaybackFailed(underlying: error)
    }
  }

  func play(rate: Float = 1.0) {
    guard let player else { return }
    player.rate = rate
    player.play()
    isPlaying = true
    startProgressTimer()
  }

  func pause() {
    player?.pause()
    isPlaying = false
    stopProgressTimer()
  }

  func stop() {
    player?.stop()
    player?.currentTime = 0
    isPlaying = false
    currentTime = 0
    stopProgressTimer()
  }

  func setLoopEnabled(_ enabled: Bool) {
    player?.numberOfLoops = enabled ? -1 : 0
  }

  private func startProgressTimer() {
    progressTimer?.invalidate()
    progressTimer = Timer.scheduledTimer(withTimeInterval: 0.05, repeats: true) { [weak self] _ in
      Task { @MainActor in
        guard let self, let player = self.player else { return }
        self.currentTime = player.currentTime
      }
    }
  }

  private func stopProgressTimer() {
    progressTimer?.invalidate()
    progressTimer = nil
  }
}

extension AudioPlayer: AVAudioPlayerDelegate {
  nonisolated func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
    Task { @MainActor [weak self] in
      guard let self else { return }
      self.isPlaying = false
      self.currentTime = 0
      self.stopProgressTimer()
    }
  }

  nonisolated func audioPlayerDecodeErrorDidOccur(_ player: AVAudioPlayer, error: Error?) {
    Task { @MainActor [weak self] in
      self?.stop()
    }
  }
}
