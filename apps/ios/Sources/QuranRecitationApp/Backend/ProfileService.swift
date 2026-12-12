import Foundation

@MainActor
protocol ProfileService {
  func fetchCurrentUser() async throws -> AuthenticatedUser

  /// `nil` leaves a field unchanged. An all-nil call fetches the current user
  /// instead.
  func updateProfile(displayName: String?, level: String?) async throws -> AuthenticatedUser

  /// Throws `.invalidCredentials` on a wrong current password and `.emailInUse`
  /// when another account has the address.
  func updateEmail(currentPassword: String, newEmail: String) async throws -> AuthenticatedUser

  /// Other devices stay signed in.
  func updatePassword(currentPassword: String, newPassword: String) async throws

  /// Signing in within 30 days restores the account. The caller clears the
  /// local session.
  func deleteAccount() async throws
}

@MainActor
final class HTTPProfileService: ProfileService {
  private let baseURL: URL
  private let http: AuthHTTPClient

  init(baseURL: URL = AppConfig.restBaseURL, http: AuthHTTPClient) {
    self.baseURL = baseURL
    self.http = http
  }

  // MARK: - Read

  func fetchCurrentUser() async throws -> AuthenticatedUser {
    var request = URLRequest(url: baseURL.appendingPathComponent("auth/me"))
    request.httpMethod = "GET"
    request.setValue("application/json", forHTTPHeaderField: "Accept")

    let (data, response) = try await http.send(request)
    return try Self.decodeUserResponse(
      data: data,
      response: response,
      operation: "profile.fetch"
    )
  }

  // MARK: - Profile

  func updateProfile(displayName: String?, level: String?) async throws -> AuthenticatedUser {
    if displayName == nil && level == nil {
      // No-op: fall back to the read endpoint so the caller still gets
      // a fresh snapshot to repaint with rather than an arbitrary
      // local copy.
      return try await fetchCurrentUser()
    }

    var request = URLRequest(url: baseURL.appendingPathComponent("auth/me"))
    request.httpMethod = "PATCH"
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.setValue("application/json", forHTTPHeaderField: "Accept")
    request.httpBody = try Self.encodeBody(
      PatchProfileBody(displayName: displayName, level: level),
      operation: "profile.update"
    )

    let (data, response) = try await http.send(request)
    return try Self.decodeUserResponse(
      data: data,
      response: response,
      operation: "profile.update"
    )
  }

  // MARK: - Email

  func updateEmail(currentPassword: String, newEmail: String) async throws -> AuthenticatedUser {
    var request = URLRequest(url: baseURL.appendingPathComponent("auth/me/email"))
    request.httpMethod = "POST"
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.setValue("application/json", forHTTPHeaderField: "Accept")
    request.httpBody = try Self.encodeBody(
      ChangeEmailBody(currentPassword: currentPassword, newEmail: newEmail),
      operation: "profile.email"
    )

    let (data, response) = try await http.send(request)
    switch response.statusCode {
    case 200..<300:
      return try Self.decodeUser(from: data, operation: "profile.email")
    case 400:
      throw AppError.validationFailed
    case 409:
      throw AppError.emailInUse
    case 422:
      // 422, not 401, so AuthHTTPClient does not treat a wrong password as an
      // expired session.
      throw AppError.invalidCredentials
    case 429:
      throw AppError.tooManyRequests
    default:
      throw AppError.backendUnavailable(operation: "profile.email")
    }
  }

  // MARK: - Password

  func updatePassword(currentPassword: String, newPassword: String) async throws {
    var request = URLRequest(url: baseURL.appendingPathComponent("auth/me/password"))
    request.httpMethod = "POST"
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.setValue("application/json", forHTTPHeaderField: "Accept")
    request.httpBody = try Self.encodeBody(
      ChangePasswordBody(currentPassword: currentPassword, newPassword: newPassword),
      operation: "profile.password"
    )

    let (_, response) = try await http.send(request)
    switch response.statusCode {
    case 200..<300:
      return
    case 400:
      throw AppError.validationFailed
    case 422:
      throw AppError.invalidCredentials
    case 429:
      throw AppError.tooManyRequests
    default:
      throw AppError.backendUnavailable(operation: "profile.password")
    }
  }

  // MARK: - Delete

  func deleteAccount() async throws {
    var request = URLRequest(url: baseURL.appendingPathComponent("auth/me"))
    request.httpMethod = "DELETE"
    request.setValue("application/json", forHTTPHeaderField: "Accept")

    let (_, response) = try await http.send(request)
    switch response.statusCode {
    case 200..<300:
      return
    default:
      throw AppError.backendUnavailable(operation: "profile.delete")
    }
  }

  // MARK: - Decode helpers

  private static func decodeUserResponse(
    data: Data,
    response: HTTPURLResponse,
    operation: String
  ) throws -> AuthenticatedUser {
    switch response.statusCode {
    case 200..<300:
      return try decodeUser(from: data, operation: operation)
    case 400:
      throw AppError.validationFailed
    default:
      throw AppError.backendUnavailable(operation: operation)
    }
  }

  private static func decodeUser(from data: Data, operation: String) throws -> AuthenticatedUser {
    guard let payload = try? JSONDecoder().decode(MeResponseBody.self, from: data) else {
      throw AppError.backendUnavailable(operation: "\(operation).parse")
    }
    return AuthenticatedUser(
      id: payload.user.id,
      email: payload.user.email,
      displayName: payload.user.displayName,
      createdAt: payload.user.createdAt,
      level: payload.user.level
    )
  }

  private static func encodeBody<Body: Encodable>(_ body: Body, operation: String) throws -> Data {
    do {
      return try JSONEncoder().encode(body)
    } catch {
      throw AppError.backendUnavailable(operation: "\(operation).encode")
    }
  }
}

// MARK: - Wire types

private struct MeResponseBody: Decodable {
  let user: UserBody

  struct UserBody: Decodable {
    let id: String
    let email: String
    let displayName: String?
    let createdAt: String?
    let level: String?
  }
}

private struct PatchProfileBody: Encodable {
  let displayName: String?
  let level: String?
}

private struct ChangeEmailBody: Encodable {
  let currentPassword: String
  let newEmail: String
}

private struct ChangePasswordBody: Encodable {
  let currentPassword: String
  let newPassword: String
}
