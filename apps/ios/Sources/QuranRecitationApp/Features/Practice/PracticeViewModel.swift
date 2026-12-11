import Foundation
import SwiftUI

@MainActor
@Observable
final class PracticeViewModel {
  private(set) var state: PracticeRecordingState = .idle
  private(set) var ayah: AyahDetail?
  private(set) var surah: SurahSummary?
  private(set) var teacherState: TeacherReferencePanel.State = .idle

  private(set) var isLoopEnabled: Bool = false

  /// Fixed until the BFF returns reciter metadata.
  let reciterName: String = "Husary Mu'allim"

  let surahId: String
  let initialAyahNumber: Int

  private let backend: QuranBackend
  private let referenceClient: ReferenceAudioClient
  let recorder: AudioRecorder
  let player: AudioPlayer
  private let historyStore: HistoryStore
  private let telemetry: Telemetry
  private var playbackRate: Float = 1.0

  init(
    surahId: String,
    ayahNumber: Int,
    backend: QuranBackend,
    referenceClient: ReferenceAudioClient,
    recorder: AudioRecorder,
    player: AudioPlayer,
    historyStore: HistoryStore,
    telemetry: Telemetry
  ) {
    self.surahId = surahId
    self.initialAyahNumber = ayahNumber
    self.currentAyahNumber = ayahNumber
    self.backend = backend
    self.referenceClient = referenceClient
    self.recorder = recorder
    self.player = player
    self.historyStore = historyStore
    self.telemetry = telemetry
  }

  func load() async {
    do {
      async let surah = backend.surah(id: surahId)
      async let ayah = backend.ayah(surahId: surahId, ayahNumber: currentAyahNumber)
      self.surah = try await surah
      self.ayah = try await ayah
      if self.ayah == nil {
        let error = AppError.backendUnavailable(operation: "ayah")
        telemetry.error(error, context: ["screen": "practice"])
        state = .error(error)
      }
    } catch let error as AppError {
      telemetry.error(error, context: ["screen": "practice"])
      state = .error(error)
    } catch {
      let appError = AppError.network(underlying: error)
      telemetry.error(appError, context: ["screen": "practice"])
      state = .error(appError)
    }
  }

  private(set) var currentAyahNumber: Int

  var canGoToPreviousAyah: Bool { currentAyahNumber > 1 }

  /// Disabled until the surah header has loaded.
  var canGoToNextAyah: Bool {
    guard let count = surah?.ayahCount else { return false }
    return currentAyahNumber < count
  }

  /// Stops the teacher player first, so the previous ayah's reference cannot
  /// play over the new one.
  func goToPreviousAyah() async {
    guard canGoToPreviousAyah else { return }
    await moveTo(ayahNumber: currentAyahNumber - 1, direction: "prev")
  }

  func goToNextAyah() async {
    guard canGoToNextAyah else { return }
    await moveTo(ayahNumber: currentAyahNumber + 1, direction: "next")
  }

  private func moveTo(ayahNumber: Int, direction: String) async {
    player.stop()
    if case let .ready(_, _, _, rate) = teacherState {
      // Step out of `.ready` so the panel shows the loading state
      // until the new reference resolves.
      teacherState = .loading
      _ = rate
    } else {
      teacherState = .loading
    }
    currentAyahNumber = ayahNumber
    telemetry.event(
      TelemetryEvent.practiceAyahNavigated,
      attributes: [
        "surah_id": surahId,
        "ayah": String(ayahNumber),
        "direction": direction
      ]
    )
    do {
      let nextAyah = try await backend.ayah(surahId: surahId, ayahNumber: ayahNumber)
      self.ayah = nextAyah
    } catch let error as AppError {
      telemetry.error(error, context: ["screen": "practice", "scope": "ayah-nav"])
      state = .error(error)
    } catch {
      let appError = AppError.network(underlying: error)
      telemetry.error(appError, context: ["screen": "practice", "scope": "ayah-nav"])
      state = .error(appError)
    }
    await loadReference()
  }

  // MARK: - Teacher reference

  /// A failure leaves the panel unavailable; the user can still record.
  func loadReference() async {
    teacherState = .loading
    do {
      let reference = try await referenceClient.referenceAudio(
        surahId: surahId,
        ayahNumber: currentAyahNumber
      )
      try player.load(url: reference.url)
      // `load()` builds a new AVAudioPlayer, which loses the loop flag.
      player.setLoopEnabled(isLoopEnabled)
      teacherState = .ready(
        duration: player.duration,
        isPlaying: false,
        currentTime: 0,
        rate: playbackRate
      )
    } catch let error as AppError {
      telemetry.error(error, context: ["screen": "practice", "scope": "reference"])
      teacherState = .unavailable
    } catch {
      let appError = AppError.network(underlying: error)
      telemetry.error(appError, context: ["screen": "practice", "scope": "reference"])
      teacherState = .unavailable
    }
  }

  func toggleReferencePlayback() {
    guard case let .ready(duration, isPlaying, currentTime, rate) = teacherState else { return }
    if isPlaying {
      player.pause()
    } else {
      player.play(rate: rate)
      telemetry.event(
        TelemetryEvent.practiceReferencePlayed,
        attributes: ["surah_id": surahId, "ayah": String(currentAyahNumber)]
      )
    }
    teacherState = .ready(
      duration: duration,
      isPlaying: !isPlaying,
      currentTime: currentTime,
      rate: rate
    )
  }

  /// Clamps to the nearest supported rate.
  func setReferenceRate(_ rate: Float) {
    let clamped = Self.snapToSupportedRate(rate)
    if clamped == playbackRate { return }
    playbackRate = clamped
    if case let .ready(duration, isPlaying, currentTime, _) = teacherState {
      teacherState = .ready(
        duration: duration,
        isPlaying: isPlaying,
        currentTime: currentTime,
        rate: clamped
      )
      if isPlaying {
        player.play(rate: clamped)
      }
    }
    telemetry.event(
      TelemetryEvent.practiceRateChanged,
      attributes: ["rate": String(format: "%.2f", clamped)]
    )
  }

  static let supportedReferenceRates: [Float] = [0.75, 1.0, 1.25]

  func toggleLoop() {
    isLoopEnabled.toggle()
    player.setLoopEnabled(isLoopEnabled)
    telemetry.event(
      TelemetryEvent.practiceLoopToggled,
      attributes: ["enabled": String(isLoopEnabled)]
    )
  }

  private static func snapToSupportedRate(_ rate: Float) -> Float {
    supportedReferenceRates.min(by: { abs($0 - rate) < abs($1 - rate) }) ?? 1.0
  }

  // MARK: - Recording

  func toggleRecording() {
    switch state {
    case .idle, .error, .done:
      startRecording()
    case .recording:
      stopRecording()
    case .uploading, .analysing:
      // Ignore taps while a job is in flight; the View should also
      // disable the button via PracticeRecordingState.isBusy.
      return
    }
  }

  private func startRecording() {
    do {
      try recorder.startRecording()
      state = .recording(meters: [], duration: 0)
      observeRecorder()
      telemetry.event(
        TelemetryEvent.practiceRecordingStarted,
        attributes: ["surah_id": surahId, "ayah": String(currentAyahNumber)]
      )
    } catch let error as AppError {
      telemetry.error(error, context: ["screen": "practice"])
      state = .error(error)
    } catch {
      let appError = AppError.audioRecordingFailed(underlying: error)
      telemetry.error(appError, context: ["screen": "practice"])
      state = .error(appError)
    }
  }

  private func stopRecording() {
    let durationMs = Int(recorder.duration * 1000)
    do {
      let recordingURL = try recorder.stopRecording()
      telemetry.event(
        TelemetryEvent.practiceRecordingStopped,
        attributes: ["duration_ms": String(durationMs)]
      )
      Task { await processRecording(at: recordingURL, durationMs: durationMs) }
    } catch let error as AppError {
      telemetry.error(error, context: ["screen": "practice"])
      state = .error(error)
    } catch {
      let appError = AppError.audioRecordingFailed(underlying: error)
      telemetry.error(appError, context: ["screen": "practice"])
      state = .error(appError)
    }
  }

  var route: [PracticeRoute] = []

  /// For tests: runs the upload and scoring without a real recording.
  func testProcessRecording(at fileURL: URL, durationMs: Int) async {
    await processRecording(at: fileURL, durationMs: durationMs)
  }

  private func processRecording(at fileURL: URL, durationMs: Int) async {
    state = .uploading
    do {
      let signedUpload = try await telemetry.measure(TelemetryEvent.practiceUploadCompleted) {
        try await backend.requestSignedUploadUrl(
          filename: fileURL.lastPathComponent,
          contentType: "audio/wav"
        )
      }
      try await backend.uploadAudio(fileURL: fileURL, to: signedUpload.url)

      state = .analysing(step: .transcribing)
      let job = try await backend.createScoringJob(
        uploadKey: signedUpload.uploadKey,
        surahId: surahId,
        ayahNumber: currentAyahNumber
      )
      state = .analysing(step: .comparing)

      let result = try await telemetry.measure(TelemetryEvent.practiceScoringCompleted) {
        try await backend.pollScoringResult(jobId: job.jobId)
      }
      state = .analysing(step: .calculating)

      let appError: AppError? = result.status == .failed
        ? .backendUnavailable(operation: "scoring")
        : nil
      if let appError {
        telemetry.error(appError, context: ["screen": "practice"])
        state = .error(appError)
        return
      }

      recordAttempt(jobId: job.jobId, score: result.score, durationMs: durationMs, status: .completed)
      state = .done(score: result.score, jobId: job.jobId)
      route.append(.result(
        jobId: job.jobId,
        surahId: surahId,
        ayahNumber: currentAyahNumber,
        score: result.score
      ))
    } catch let error as AppError {
      telemetry.error(error, context: ["screen": "practice"])
      recordAttempt(jobId: "", score: nil, durationMs: durationMs, status: .failed)
      state = .error(error)
      telemetry.event(
        TelemetryEvent.practiceScoringFailed,
        attributes: ["error_code": error.telemetryCode]
      )
    } catch {
      let appError = AppError.network(underlying: error)
      telemetry.error(appError, context: ["screen": "practice"])
      state = .error(appError)
    }
  }

  func resetForRetry() {
    state = .idle
  }

  func replayLastRecording() {
    if case .ready = teacherState {
      toggleReferencePlayback()
    }
  }

  private func recordAttempt(
    jobId: String,
    score: Int?,
    durationMs: Int,
    status: AttemptStatus
  ) {
    let now = Date()
    historyStore.recordAttempt(Attempt(
      id: UUID().uuidString,
      surahId: surahId,
      surahNameEn: surah?.nameEn ?? surahId,
      ayahNumber: currentAyahNumber,
      score: score,
      jobId: jobId,
      createdAt: now,
      status: status,
      durationMs: durationMs
    ))
    if status == .completed, let score {
      historyStore.recordBestScore(
        surahId: surahId,
        ayahNumber: currentAyahNumber,
        score: score,
        achievedAt: now
      )
    }
    historyStore.setLastPracticed(LastPracticed(
      surahId: surahId,
      ayahNumber: currentAyahNumber,
      surahNameEn: surah?.nameEn ?? surahId,
      surahNameAr: surah?.nameAr ?? "",
      ayahCount: surah?.ayahCount ?? 0,
      practicedAt: now
    ))
  }

  private func observeRecorder() {
    Task { @MainActor [weak self] in
      guard let self else { return }
      while case .recording = self.state {
        if self.recorder.isRecording {
          self.state = .recording(
            meters: self.recorder.meters,
            duration: self.recorder.duration
          )
        }
        try? await Task.sleep(nanoseconds: 50_000_000)
      }
    }
  }
}
