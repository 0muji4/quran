import Foundation
import Observation

@MainActor
@Observable
final class ChangeEmailViewModel: Identifiable {
  /// Lets `.sheet(item:)` create a fresh view model per presentation.
  let id = UUID()

  var currentPassword: String = ""
  var newEmail: String = ""
  private(set) var status: Status = .idle

  enum Status: Equatable {
    case idle
    case submitting
    case error(String)
  }

  private let initialEmail: String
  private let profileService: ProfileService
  private let session: SessionStore

  init(currentEmail: String, profileService: ProfileService, session: SessionStore) {
    self.initialEmail = currentEmail
    self.profileService = profileService
    self.session = session
  }

  var isSubmitting: Bool {
    if case .submitting = status { return true }
    return false
  }

  /// `submit()` re-runs the preflight, so a programmatic call cannot bypass it.
  var canSubmit: Bool {
    !isSubmitting && preflightError() == nil
  }

  func submit() async -> Bool {
    if let validation = preflightError() {
      status = .error(validation)
      return false
    }
    status = .submitting
    let trimmedEmail = newEmail.trimmingCharacters(in: .whitespacesAndNewlines)
    do {
      let user = try await profileService.updateEmail(
        currentPassword: currentPassword,
        newEmail: trimmedEmail
      )
      session.updateUser(user)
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

  // MARK: - Preflight

  func preflightError() -> String? {
    if currentPassword.isEmpty {
      return "Enter your current password."
    }
    let trimmed = newEmail.trimmingCharacters(in: .whitespacesAndNewlines)
    if trimmed.isEmpty {
      return "Enter a new email address."
    }
    if !Self.isPlausibleEmail(trimmed) {
      return "Enter a valid email address."
    }
    if trimmed.caseInsensitiveCompare(initialEmail) == .orderedSame {
      return "New email must be different from your current one."
    }
    return nil
  }

  /// Catches typos before a round trip; the BFF validates for real.
  static func isPlausibleEmail(_ value: String) -> Bool {
    let pattern = #"^[^\s@]+@[^\s@]+\.[^\s@]+$"#
    return value.range(of: pattern, options: .regularExpression) != nil
  }

  // MARK: - Error copy

  static func message(for error: AppError) -> String {
    switch error {
    case .invalidCredentials:
      // ProfileService maps the BFF's 422 to `.invalidCredentials`;
      // AuthHTTPClient handles an expired session before this.
      return "Current password is incorrect."
    case .emailInUse:
      return "An account with this email already exists."
    case .validationFailed:
      return "Please check the form and try again."
    case .tooManyRequests:
      return "Too many attempts. Wait a while and try again."
    case .network:
      return "Network error. Check your connection and try again."
    default:
      return fallbackMessage
    }
  }

  static let fallbackMessage = "Couldn't update email. Try again."
}
