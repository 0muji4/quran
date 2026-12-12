import Foundation
import Observation

@MainActor
@Observable
final class EditProfileViewModel: Identifiable {
  /// Lets `.sheet(item:)` own the view model's lifetime, so SwiftUI rebuilding
  /// the sheet view does not rebuild it.
  let id = UUID()

  /// Must match VALID_LEVELS in apps/bff/src/auth/users.ts.
  static let levelOptions: [String] = ["beginner", "intermediate", "advanced"]

  var displayName: String
  /// Saving `nil` clears the column.
  var level: String?
  private(set) var status: Status = .idle

  enum Status: Equatable {
    case idle
    case submitting
    case error(String)
  }

  private let initialDisplayName: String
  private let initialLevel: String?
  private let profileService: ProfileService
  private let session: SessionStore

  init(user: AuthenticatedUser, profileService: ProfileService, session: SessionStore) {
    let trimmed = (user.displayName ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
    self.displayName = trimmed
    self.level = user.level
    self.initialDisplayName = trimmed
    self.initialLevel = user.level
    self.profileService = profileService
    self.session = session
  }

  var hasChanges: Bool {
    let trimmed = displayName.trimmingCharacters(in: .whitespacesAndNewlines)
    return trimmed != initialDisplayName || level != initialLevel
  }

  var isSubmitting: Bool {
    if case .submitting = status { return true }
    return false
  }

  /// Clearing a non-empty name is blocked: the BFF rejects an empty string and
  /// there is no flow to remove a name.
  var canSubmit: Bool {
    if isSubmitting { return false }
    guard hasChanges else { return false }
    let trimmed = displayName.trimmingCharacters(in: .whitespacesAndNewlines)
    if !initialDisplayName.isEmpty && trimmed.isEmpty {
      return false
    }
    return true
  }

  func submit() async -> Bool {
    status = .submitting
    let trimmed = displayName.trimmingCharacters(in: .whitespacesAndNewlines)
    // `nil` leaves the column alone, so an unchanged value is never sent.
    let displayDelta = trimmed != initialDisplayName ? trimmed : nil
    let levelDelta = level != initialLevel ? level : nil
    do {
      let user = try await profileService.updateProfile(
        displayName: displayDelta,
        level: levelDelta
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
    if case .error = status {
      status = .idle
    }
  }

  // MARK: - Error copy

  static func message(for error: AppError) -> String {
    switch error {
    case .validationFailed:
      return "Please check the form and try again."
    case .network:
      return "Network error. Check your connection and try again."
    case .invalidCredentials:
      return "Your session has expired. Sign in again."
    default:
      return fallbackMessage
    }
  }

  static let fallbackMessage = "Couldn't save changes. Try again."
}
