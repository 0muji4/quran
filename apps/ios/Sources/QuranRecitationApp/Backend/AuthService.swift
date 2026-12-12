import Foundation

/// `reactivated` is true when sign-in restored a soft-deleted account. Sign-up
/// never sets it.
struct AuthSuccess: Equatable {
  let tokens: AuthTokens
  let user: AuthenticatedUser
  let reactivated: Bool

  init(tokens: AuthTokens, user: AuthenticatedUser, reactivated: Bool = false) {
    self.tokens = tokens
    self.user = user
    self.reactivated = reactivated
  }
}

protocol AuthService {
  func signIn(email: String, password: String) async throws -> AuthSuccess

  /// `displayName` and `level` are omitted from the body when nil.
  func signUp(email: String, password: String, displayName: String?, level: String?) async throws -> AuthSuccess

  /// Throws `AppError.invalidCredentials` on 401: the refresh token is unknown,
  /// revoked or replayed, and the user must sign in again.
  func refresh(refreshToken: String) async throws -> AuthTokens

  /// `POST /auth/google/nonce`. Returns a single-use nonce to hand to the
  /// GoogleSignIn SDK; the BFF consumes it when verifying the ID token.
  func requestGoogleNonce() async throws -> String

  /// Throws `AppError.googleLinkRequired` on 409: the email has an account that
  /// must be linked by password sign-in first.
  func signInWithGoogle(idToken: String) async throws -> AuthSuccess
}

final class URLSessionAuthService: AuthService {
  private let baseURL: URL
  private let session: URLSession

  init(baseURL: URL = AppConfig.restBaseURL, session: URLSession = .shared) {
    self.baseURL = baseURL
    self.session = session
  }

  // MARK: - AuthService

  func signIn(email: String, password: String) async throws -> AuthSuccess {
    try await perform(
      path: "auth/login",
      body: SignInRequestBody(email: email, password: password),
      operation: "auth.signin"
    )
  }

  func signUp(email: String, password: String, displayName: String?, level: String?) async throws -> AuthSuccess {
    try await perform(
      path: "auth/signup",
      body: SignUpRequestBody(email: email, password: password, displayName: displayName, level: level),
      operation: "auth.signup"
    )
  }

  func refresh(refreshToken: String) async throws -> AuthTokens {
    var request = URLRequest(url: baseURL.appendingPathComponent("auth/refresh"))
    request.httpMethod = "POST"
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.setValue("application/json", forHTTPHeaderField: "Accept")

    do {
      request.httpBody = try JSONEncoder().encode(RefreshRequestBody(refreshToken: refreshToken))
      let (data, response) = try await session.data(for: request)
      guard let http = response as? HTTPURLResponse else {
        throw AppError.network(underlying: URLError(.badServerResponse))
      }
      switch http.statusCode {
      case 200..<300:
        guard let payload = try? JSONDecoder().decode(RefreshResponseBody.self, from: data) else {
          throw AppError.backendUnavailable(operation: "auth.refresh.parse")
        }
        return AuthTokens(accessToken: payload.accessToken, refreshToken: payload.refreshToken)
      case 400:
        throw AppError.validationFailed
      case 401:
        throw AppError.invalidCredentials
      default:
        throw AppError.backendUnavailable(operation: "auth.refresh")
      }
    } catch let error as AppError {
      throw error
    } catch {
      throw AppError.network(underlying: error)
    }
  }

  func requestGoogleNonce() async throws -> String {
    var request = URLRequest(url: baseURL.appendingPathComponent("auth/google/nonce"))
    request.httpMethod = "POST"
    request.setValue("application/json", forHTTPHeaderField: "Accept")
    do {
      let (data, response) = try await session.data(for: request)
      guard let http = response as? HTTPURLResponse else {
        throw AppError.network(underlying: URLError(.badServerResponse))
      }
      guard 200..<300 ~= http.statusCode,
        let payload = try? JSONDecoder().decode(NonceResponseBody.self, from: data)
      else {
        throw AppError.backendUnavailable(operation: "auth.google.nonce")
      }
      return payload.nonce
    } catch let error as AppError {
      throw error
    } catch {
      throw AppError.network(underlying: error)
    }
  }

  func signInWithGoogle(idToken: String) async throws -> AuthSuccess {
    try await perform(
      path: "auth/google",
      body: GoogleSignInRequestBody(idToken: idToken),
      operation: "auth.google",
      // 409 here means the email already has an account, not the signup
      // "email in use" — steer the user to password linking.
      conflict: .googleLinkRequired
    )
  }

  // MARK: - Request plumbing

  private func perform<Body: Encodable>(
    path: String,
    body: Body,
    operation: String,
    conflict: AppError = .emailInUse
  ) async throws -> AuthSuccess {
    var request = URLRequest(url: baseURL.appendingPathComponent(path))
    request.httpMethod = "POST"
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.setValue("application/json", forHTTPHeaderField: "Accept")

    do {
      request.httpBody = try JSONEncoder().encode(body)
      let (data, response) = try await session.data(for: request)
      guard let http = response as? HTTPURLResponse else {
        throw AppError.network(underlying: URLError(.badServerResponse))
      }
      switch http.statusCode {
      case 200..<300:
        return try Self.decodeSuccess(data, operation: operation)
      case 400:
        throw AppError.validationFailed
      case 401:
        throw AppError.invalidCredentials
      case 409:
        throw conflict
      case 429:
        throw AppError.tooManyRequests
      default:
        throw AppError.backendUnavailable(operation: operation)
      }
    } catch let error as AppError {
      throw error
    } catch {
      throw AppError.network(underlying: error)
    }
  }

  private static func decodeSuccess(_ data: Data, operation: String) throws -> AuthSuccess {
    guard let payload = try? JSONDecoder().decode(AuthSuccessResponse.self, from: data) else {
      throw AppError.backendUnavailable(operation: "\(operation).parse")
    }
    return AuthSuccess(
      tokens: AuthTokens(
        accessToken: payload.accessToken,
        refreshToken: payload.refreshToken
      ),
      user: AuthenticatedUser(
        id: payload.user.id,
        email: payload.user.email,
        displayName: payload.user.displayName,
        createdAt: payload.user.createdAt,
        level: payload.user.level
      ),
      reactivated: payload.reactivated == true
    )
  }
}

// MARK: - Wire types

private struct SignUpRequestBody: Encodable {
  let email: String
  let password: String
  let displayName: String?
  let level: String?
}

private struct SignInRequestBody: Encodable {
  let email: String
  let password: String
}

private struct AuthSuccessResponse: Decodable {
  let accessToken: String
  let refreshToken: String
  let user: UserBody
  // True only when sign-in restored a soft-deleted account.
  let reactivated: Bool?

  struct UserBody: Decodable {
    let id: String
    let email: String
    let displayName: String?
    let createdAt: String?
    let level: String?
  }
}

private struct RefreshRequestBody: Encodable {
  let refreshToken: String
}

private struct GoogleSignInRequestBody: Encodable {
  let idToken: String
}

private struct NonceResponseBody: Decodable {
  let nonce: String
}

private struct RefreshResponseBody: Decodable {
  let accessToken: String
  let refreshToken: String
}
