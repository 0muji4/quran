import Foundation
import Observation

@MainActor
@Observable
final class SessionStore {
  private(set) var currentUser: AuthenticatedUser? = nil

  /// Not persisted, and reset on sign-out, so the banner shows once per
  /// sign-in.
  private(set) var pendingReactivationNotice: Bool = false

  private let tokenStore: TokenStore

  init(tokenStore: TokenStore) {
    self.tokenStore = tokenStore
    // Load any persisted session synchronously at construction — the
    // Keychain read is fast and lets the Profile tab render the right
    // state on first appearance without a loading flash.
    if tokenStore.loadTokens() != nil {
      self.currentUser = tokenStore.loadUser()
    }
  }

  var isSignedIn: Bool {
    currentUser != nil
  }

  /// Clears first, so a re-auth never leaves a half-written session.
  func completeAuthentication(_ success: AuthSuccess) {
    tokenStore.clear()
    tokenStore.saveTokens(success.tokens)
    tokenStore.saveUser(success.user)
    currentUser = success.user
    pendingReactivationNotice = success.reactivated
  }

  func acknowledgeReactivationNotice() {
    pendingReactivationNotice = false
  }

  /// Keeps the tokens: the profile endpoints return none.
  func updateUser(_ user: AuthenticatedUser) {
    tokenStore.saveUser(user)
    currentUser = user
  }

  func signOut() {
    tokenStore.clear()
    currentUser = nil
    pendingReactivationNotice = false
  }
}
