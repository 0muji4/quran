import Foundation
import SwiftUI

/// One view model backs both screens, so typed input survives switching between
/// sign-in and sign-up.
@MainActor
@Observable
final class AuthViewModel {
  // Editing any text field clears a stale error.
  var email: String = "" { didSet { clearError() } }
  var password: String = "" { didSet { clearError() } }
  var displayName: String = "" { didSet { clearError() } }
  var isPasswordVisible: Bool = false
  var selectedLevel: PracticeLevel = .beginner
  var agreedToTerms: Bool = false {
    didSet { if agreedToTerms { termsError = false } }
  }

  private(set) var termsError: Bool = false
  private(set) var isSubmitting: Bool = false
  private(set) var error: AppError? = nil

  private let authService: AuthService
  private let session: SessionStore
  private let telemetry: Telemetry

  init(authService: AuthService, session: SessionStore, telemetry: Telemetry) {
    self.authService = authService
    self.session = session
    self.telemetry = telemetry
  }

  /// The BFF validates email format and password length; this only blocks an
  /// obviously empty request.
  var canSubmit: Bool {
    !email.trimmedForAuth.isEmpty && !password.isEmpty
  }

  /// Sign-up also requires 8+ characters, matching the BFF schema. Sign-in
  /// stays on `canSubmit`, so accounts created before the rule can still sign
  /// in.
  var canSubmitSignUp: Bool {
    canSubmit && password.count >= AuthViewModel.minSignUpPasswordLength
  }

  static let minSignUpPasswordLength = 8

  func signIn(onSuccess: @escaping () -> Void) async {
    guard !isSubmitting else { return }
    isSubmitting = true
    error = nil
    do {
      let success = try await telemetry.measure("auth.signin") {
        try await authService.signIn(email: email.trimmedForAuth, password: password)
      }
      session.completeAuthentication(success)
      isSubmitting = false
      onSuccess()
    } catch {
      handleFailure(error, screen: "sign_in")
    }
  }

  func signUp(onSuccess: @escaping () -> Void) async {
    guard !isSubmitting else { return }
    guard agreedToTerms else {
      termsError = true
      return
    }
    isSubmitting = true
    error = nil
    termsError = false
    let trimmedName = displayName.trimmedForAuth
    let name = trimmedName.isEmpty ? nil : trimmedName
    do {
      let success = try await telemetry.measure("auth.signup") {
        try await authService.signUp(
          email: email.trimmedForAuth,
          password: password,
          displayName: name,
          level: selectedLevel.rawValue
        )
      }
      session.completeAuthentication(success)
      isSubmitting = false
      onSuccess()
    } catch {
      handleFailure(error, screen: "sign_up")
    }
  }

  /// `getIdToken` returns nil when the user cancels.
  func signInWithGoogle(
    getIdToken: @escaping (_ nonce: String) async throws -> String?,
    onSuccess: @escaping () -> Void
  ) async {
    guard !isSubmitting else { return }
    isSubmitting = true
    error = nil
    do {
      let nonce = try await authService.requestGoogleNonce()
      guard let idToken = try await getIdToken(nonce) else {
        // User dismissed the Google sheet — not an error.
        isSubmitting = false
        return
      }
      let success = try await telemetry.measure("auth.google.signin") {
        try await authService.signInWithGoogle(idToken: idToken)
      }
      session.completeAuthentication(success)
      isSubmitting = false
      onSuccess()
    } catch {
      handleFailure(error, screen: "google_signin")
    }
  }

  // MARK: - Helpers

  private func handleFailure(_ error: Error, screen: String) {
    let appError = (error as? AppError) ?? AppError.network(underlying: error)
    telemetry.error(appError, context: ["screen": screen])
    isSubmitting = false
    self.error = appError
  }

  private func clearError() {
    if error != nil { error = nil }
  }
}

private extension String {
  var trimmedForAuth: String {
    trimmingCharacters(in: .whitespacesAndNewlines)
  }
}
