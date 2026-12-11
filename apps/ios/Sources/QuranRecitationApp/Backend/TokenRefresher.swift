import Foundation

/// Coalesces concurrent refreshes: the BFF treats a refresh token presented
/// twice as a replay and revokes all the user's tokens.
@MainActor
final class TokenRefresher {
  private let authService: AuthService
  private let tokenStore: TokenStore
  private var inFlight: Task<AuthTokens, Error>?

  init(authService: AuthService, tokenStore: TokenStore) {
    self.authService = authService
    self.tokenStore = tokenStore
  }

  /// Throws `AppError.invalidCredentials` when no refresh token is stored or
  /// the BFF rejects it.
  func refresh() async throws -> AuthTokens {
    if let task = inFlight {
      return try await task.value
    }
    let task = Task { @MainActor in
      try await self.performRefresh()
    }
    inFlight = task
    defer { inFlight = nil }
    return try await task.value
  }

  private func performRefresh() async throws -> AuthTokens {
    guard let current = tokenStore.loadTokens() else {
      throw AppError.invalidCredentials
    }
    let rotated = try await authService.refresh(refreshToken: current.refreshToken)
    tokenStore.saveTokens(rotated)
    return rotated
  }
}
