import Foundation

// MARK: - DTOs

struct AuthTokens: Equatable {
  let accessToken: String
  let refreshToken: String
}

/// Matches the web `AuthSessionUser` shape.
struct AuthenticatedUser: Codable, Equatable {
  let id: String
  let email: String
  let displayName: String?
  /// Optional, so sessions saved without it still decode from the Keychain.
  let createdAt: String?
  /// Optional for the same reason as `createdAt`.
  let level: String?
  let passwordChangedAt: String?

  init(
    id: String,
    email: String,
    displayName: String?,
    createdAt: String? = nil,
    level: String? = nil,
    passwordChangedAt: String? = nil
  ) {
    self.id = id
    self.email = email
    self.displayName = displayName
    self.createdAt = createdAt
    self.level = level
    self.passwordChangedAt = passwordChangedAt
  }
}

// MARK: - Protocol

protocol TokenStore {
  func loadTokens() -> AuthTokens?
  func saveTokens(_ tokens: AuthTokens)

  func loadUser() -> AuthenticatedUser?
  func saveUser(_ user: AuthenticatedUser)

  func clear()
}

enum TokenStoreConstants {
  static let service = "com.tilawah.ios.auth"

  enum Account {
    static let accessToken = "accessToken"
    static let refreshToken = "refreshToken"
    static let user = "user"
  }
}
