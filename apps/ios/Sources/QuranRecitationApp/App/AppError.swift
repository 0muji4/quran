import Foundation

enum AppError: LocalizedError {
  case network(underlying: Error)
  case backendUnavailable(operation: String)
  case audioPermissionDenied
  case audioRecordingFailed(underlying: Error)
  case audioPlaybackFailed(underlying: Error)
  case referenceUnavailable(surahId: String, ayah: Int)
  case scoringTimeout
  /// BFF 429 on `createScoringJob` — the user's hourly scoring limit is used up.
  case scoringLimitReached
  case storageUnavailable
  case invalidCredentials
  case emailInUse
  /// BFF 409 on `/auth/google` — the email already has an account that
  /// must be linked by signing in with the password first.
  case googleLinkRequired
  /// BFF 429 on sign-up, sign-in or a credential change — too many attempts
  /// from this address or account. The limit lifts within the hour.
  case tooManyRequests
  case validationFailed

  // MARK: - LocalizedError

  var errorDescription: String? {
    AppErrorStrings.title(for: self)
  }

  var recoverySuggestion: String? {
    AppErrorStrings.recovery(for: self)
  }

  /// Drives the choice between "Replay" and "Record again" in the Practice
  /// error panel.
  var isRetriable: Bool {
    switch self {
    case .network, .backendUnavailable, .scoringTimeout:
      return true
    case .audioPermissionDenied, .audioRecordingFailed, .audioPlaybackFailed,
         .referenceUnavailable, .scoringLimitReached, .storageUnavailable,
         .invalidCredentials, .emailInUse, .googleLinkRequired, .tooManyRequests,
         .validationFailed:
      // Auth failures need the user to change their input (wrong
      // password, taken email, malformed field) — not a bare retry.
      return false
    }
  }

  /// The `error_code` attribute on telemetry events such as
  /// `practice.scoring.failed`.
  var telemetryCode: String {
    switch self {
    case .network:               return "network"
    case .backendUnavailable:    return "backend_unavailable"
    case .audioPermissionDenied: return "audio_permission_denied"
    case .audioRecordingFailed:  return "audio_recording_failed"
    case .audioPlaybackFailed:   return "audio_playback_failed"
    case .referenceUnavailable:  return "reference_unavailable"
    case .scoringTimeout:        return "scoring_timeout"
    case .scoringLimitReached:   return "scoring_limit_reached"
    case .storageUnavailable:    return "storage_unavailable"
    case .invalidCredentials:    return "invalid_credentials"
    case .emailInUse:            return "email_in_use"
    case .googleLinkRequired:    return "google_link_required"
    case .tooManyRequests:       return "too_many_requests"
    case .validationFailed:      return "validation_failed"
    }
  }
}

private enum AppErrorStrings {
  static func title(for error: AppError) -> String {
    localized(key(for: error) + ".title")
  }

  static func recovery(for error: AppError) -> String {
    localized(key(for: error) + ".recovery")
  }

  private static func key(for error: AppError) -> String {
    switch error {
    case .network:               return "error.network"
    case .backendUnavailable:    return "error.backendUnavailable"
    case .audioPermissionDenied: return "error.audioPermissionDenied"
    case .audioRecordingFailed:  return "error.audioRecordingFailed"
    case .audioPlaybackFailed:   return "error.audioPlaybackFailed"
    case .referenceUnavailable:  return "error.referenceUnavailable"
    case .scoringTimeout:        return "error.scoringTimeout"
    case .scoringLimitReached:   return "error.scoringLimitReached"
    case .storageUnavailable:    return "error.storageUnavailable"
    case .invalidCredentials:    return "error.invalidCredentials"
    case .emailInUse:            return "error.emailInUse"
    case .googleLinkRequired:    return "error.googleLinkRequired"
    case .tooManyRequests:       return "error.tooManyRequests"
    case .validationFailed:      return "error.validationFailed"
    }
  }

  private static func localized(_ key: String) -> String {
    NSLocalizedString(key, bundle: .module, comment: "")
  }
}
