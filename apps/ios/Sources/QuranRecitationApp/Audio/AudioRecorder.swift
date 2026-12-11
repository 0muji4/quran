import AVFoundation

@MainActor
final class AudioRecorder {
  private(set) var meters: [Float] = []

  private(set) var duration: TimeInterval = 0

  private(set) var isRecording = false

  private var recorder: AVAudioRecorder?
  private var meterTimer: Timer?
  private let meterBufferSize = 64

  func startRecording() throws {
    try AudioSessionCoordinator.shared.ensureMode(.record)

    // LINEAR16 WAV, which Speech-to-Text v2 decodes: AVAudioRecorder has no
    // Opus encoder. 16 kHz mono is Speech v2's native rate.
    let settings: [String: Any] = [
      AVFormatIDKey: Int(kAudioFormatLinearPCM),
      AVSampleRateKey: 16_000,
      AVNumberOfChannelsKey: 1,
      AVLinearPCMBitDepthKey: 16,
      AVLinearPCMIsBigEndianKey: false,
      AVLinearPCMIsFloatKey: false
    ]

    let fileURL = FileManager.default.temporaryDirectory
      .appendingPathComponent("recitation-\(UUID().uuidString).wav")

    do {
      let recorder = try AVAudioRecorder(url: fileURL, settings: settings)
      recorder.isMeteringEnabled = true
      recorder.record()
      self.recorder = recorder
      self.isRecording = true
      self.meters = []
      self.duration = 0
      startMeterTimer()
    } catch {
      throw AppError.audioRecordingFailed(underlying: error)
    }
  }

  func stopRecording() throws -> URL {
    guard let recorder else {
      throw AppError.audioRecordingFailed(
        underlying: NSError(
          domain: "AudioRecorder",
          code: -1,
          userInfo: [NSLocalizedDescriptionKey: "No active recording"]
        )
      )
    }
    recorder.stop()
    let fileURL = recorder.url
    self.recorder = nil
    self.isRecording = false
    stopMeterTimer()
    return fileURL
  }

  static func requestMicrophonePermission() async -> Bool {
    switch AVAudioApplication.shared.recordPermission {
    case .granted:
      return true
    case .denied:
      return false
    case .undetermined:
      return await AVAudioApplication.requestRecordPermission()
    @unknown default:
      return false
    }
  }

  // MARK: - Metering

  private func startMeterTimer() {
    meterTimer?.invalidate()
    meterTimer = Timer.scheduledTimer(withTimeInterval: 0.05, repeats: true) { [weak self] _ in
      Task { @MainActor in
        guard let self, let recorder = self.recorder else { return }
        recorder.updateMeters()
        let raw = recorder.averagePower(forChannel: 0)
        let normalized = self.normalize(dBFS: raw)
        var next = self.meters
        next.append(normalized)
        if next.count > self.meterBufferSize {
          next.removeFirst(next.count - self.meterBufferSize)
        }
        self.meters = next
        self.duration = recorder.currentTime
      }
    }
  }

  private func stopMeterTimer() {
    meterTimer?.invalidate()
    meterTimer = nil
  }

  /// Maps dBFS (−160…0) to 0…1, with −60 dBFS as the noise floor.
  private func normalize(dBFS: Float) -> Float {
    let clamped = max(-60, min(0, dBFS))
    return (clamped + 60) / 60
  }
}
