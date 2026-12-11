import Foundation
import Observation

@MainActor
@Observable
final class DeleteAccountViewModel: Identifiable {
  /// Lets `.sheet(item:)` create a fresh view model per presentation.
  let id = UUID()

  static let confirmationPhrase = "DELETE"

  var confirmText: String = ""
  private(set) var status: Status = .idle

  enum Status: Equatable {
    case idle
    case submitting
    case error(String)
  }

  private let profileService: ProfileService
  private let session: SessionStore

  init(profileService: ProfileService, session: SessionStore) {
    self.profileService = profileService
    self.session = session
  }

  var isSubmitting: Bool {
    if case .submitting = status { return true }
    return false
  }

  /// Exact match, case-sensitive and untrimmed.
  var canSubmit: Bool {
    !isSubmitting && confirmText == Self.confirmationPhrase
  }

  /// Signs out here, not in the caller, so no UI path can leave the user signed
  /// in to a deleted account.
  func submit() async -> Bool {
    guard confirmText == Self.confirmationPhrase else {
      status = .error(Self.preflightMessage)
      return false
    }
    status = .submitting
    do {
      try await profileService.deleteAccount()
      session.signOut()
      status = .idle
      return true
    } catch let error as AppError {
      status = .error(Self.message(for: error))
      return false
    } catch {
      status = .error(Self.fallbackMessage)
      return false
    }
  }

  func clearError() {
    if case .error = status { status = .idle }
  }

  // MARK: - Error copy

  static let preflightMessage = "Type DELETE to confirm."

  static func message(for error: AppError) -> String {
    switch error {
    case .network:
      return "Network error. Check your connection and try again."
    case .invalidCredentials:
      // DELETE never returns 422, so this is an expired session; the parent's
      // session observer closes the sheet.
      return "Your session has expired. Sign in again."
    default:
      return fallbackMessage
    }
  }

  static let fallbackMessage = "Couldn't delete your account. Try again."
}
