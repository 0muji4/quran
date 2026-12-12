import Foundation

final class InMemoryTokenStore: TokenStore {
  private var tokens: AuthTokens?
  private var user: AuthenticatedUser?

  init(
    tokens: AuthTokens? = nil,
    user: AuthenticatedUser? = nil
  ) {
    self.tokens = tokens
    self.user = user
  }

  func loadTokens() -> AuthTokens? { tokens }
  func saveTokens(_ tokens: AuthTokens) { self.tokens = tokens }

  func loadUser() -> AuthenticatedUser? { user }
  func saveUser(_ user: AuthenticatedUser) { self.user = user }

  func clear() {
    tokens = nil
    user = nil
  }
}
