import Foundation

@MainActor
protocol MeClient {
  // The wire types match apps/web/app/lib/storage-types.ts, so the Codable
  // structs in HistoryStore.swift round-trip without an adapter.

  func lastPracticed() async throws -> LastPracticed?
  func putLastPracticed(_ entry: LastPracticed) async throws -> LastPracticed

  func bestScores() async throws -> [String: BestScoreEntry]
  func putBestScore(surahId: String, ayahNumber: Int, entry: BestScoreEntry) async throws -> BestScoreEntry

  func attempts(limit: Int) async throws -> [Attempt]
  func recordAttempt(_ attempt: Attempt) async throws -> Attempt

  func preferences() async throws -> PracticePreferences
  func updatePreferences(_ patch: PracticePreferencesPatch) async throws -> PracticePreferences

  func suggestion() async throws -> SurahSuggestion
}

@MainActor
final class HTTPMeClient: MeClient {
  private let baseURL: URL
  private let http: AuthHTTPClient

  init(baseURL: URL = AppConfig.restBaseURL, http: AuthHTTPClient) {
    self.baseURL = baseURL
    self.http = http
  }

  // MARK: - Last practiced

  func lastPracticed() async throws -> LastPracticed? {
    var request = URLRequest(url: baseURL.appendingPathComponent("me/last-practiced"))
    request.httpMethod = "GET"
    request.setValue("application/json", forHTTPHeaderField: "Accept")

    let (data, response) = try await http.send(request)
    switch response.statusCode {
    case 200..<300:
      // BFF emits literal `null` when the user has no last-practiced
      // row yet. `JSONDecoder` rejects `null` as a top-level value
      // for non-Optional targets, so probe the bytes first.
      if Self.isJSONNull(data) { return nil }
      return try Self.decode(LastPracticed.self, from: data, operation: "me.last-practiced")
    default:
      throw AppError.backendUnavailable(operation: "me.last-practiced")
    }
  }

  func putLastPracticed(_ entry: LastPracticed) async throws -> LastPracticed {
    var request = URLRequest(url: baseURL.appendingPathComponent("me/last-practiced"))
    request.httpMethod = "PUT"
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.setValue("application/json", forHTTPHeaderField: "Accept")
    request.httpBody = try Self.encode(entry, operation: "me.last-practiced.put")

    let (data, response) = try await http.send(request)
    switch response.statusCode {
    case 200..<300:
      return try Self.decode(LastPracticed.self, from: data, operation: "me.last-practiced.put")
    default:
      throw AppError.backendUnavailable(operation: "me.last-practiced.put")
    }
  }

  // MARK: - Best scores

  func bestScores() async throws -> [String: BestScoreEntry] {
    var request = URLRequest(url: baseURL.appendingPathComponent("me/best-scores"))
    request.httpMethod = "GET"
    request.setValue("application/json", forHTTPHeaderField: "Accept")

    let (data, response) = try await http.send(request)
    switch response.statusCode {
    case 200..<300:
      return try Self.decode([String: BestScoreEntry].self, from: data, operation: "me.best-scores")
    default:
      throw AppError.backendUnavailable(operation: "me.best-scores")
    }
  }

  func putBestScore(
    surahId: String,
    ayahNumber: Int,
    entry: BestScoreEntry
  ) async throws -> BestScoreEntry {
    let key = "\(surahId):\(ayahNumber)"
    var request = URLRequest(url: baseURL.appendingPathComponent("me/best-scores/\(key)"))
    request.httpMethod = "PUT"
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.setValue("application/json", forHTTPHeaderField: "Accept")
    request.httpBody = try Self.encode(entry, operation: "me.best-scores.put")

    let (data, response) = try await http.send(request)
    switch response.statusCode {
    case 200..<300:
      // The server keeps the higher score, so the returned row may differ from
      // `entry`.
      return try Self.decode(BestScoreEntry.self, from: data, operation: "me.best-scores.put")
    default:
      throw AppError.backendUnavailable(operation: "me.best-scores.put")
    }
  }

  // MARK: - Attempts

  func attempts(limit: Int) async throws -> [Attempt] {
    var components = URLComponents(
      url: baseURL.appendingPathComponent("me/attempts"),
      resolvingAgainstBaseURL: false
    )
    components?.queryItems = [URLQueryItem(name: "limit", value: String(limit))]
    guard let url = components?.url else {
      throw AppError.backendUnavailable(operation: "me.attempts")
    }

    var request = URLRequest(url: url)
    request.httpMethod = "GET"
    request.setValue("application/json", forHTTPHeaderField: "Accept")

    let (data, response) = try await http.send(request)
    switch response.statusCode {
    case 200..<300:
      let payload = try Self.decode(AttemptsResponseBody.self, from: data, operation: "me.attempts")
      return payload.attempts
    default:
      throw AppError.backendUnavailable(operation: "me.attempts")
    }
  }

  func recordAttempt(_ attempt: Attempt) async throws -> Attempt {
    var request = URLRequest(url: baseURL.appendingPathComponent("me/attempts"))
    request.httpMethod = "POST"
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.setValue("application/json", forHTTPHeaderField: "Accept")
    request.httpBody = try Self.encode(attempt, operation: "me.attempts.post")

    let (data, response) = try await http.send(request)
    switch response.statusCode {
    case 200..<300:
      return try Self.decode(Attempt.self, from: data, operation: "me.attempts.post")
    default:
      throw AppError.backendUnavailable(operation: "me.attempts.post")
    }
  }

  // MARK: - Preferences

  func preferences() async throws -> PracticePreferences {
    var request = URLRequest(url: baseURL.appendingPathComponent("me/preferences"))
    request.httpMethod = "GET"
    request.setValue("application/json", forHTTPHeaderField: "Accept")

    let (data, response) = try await http.send(request)
    switch response.statusCode {
    case 200..<300:
      return try Self.decode(PreferencesResponseBody.self, from: data, operation: "me.preferences").preferences
    default:
      throw AppError.backendUnavailable(operation: "me.preferences")
    }
  }

  func updatePreferences(_ patch: PracticePreferencesPatch) async throws -> PracticePreferences {
    var request = URLRequest(url: baseURL.appendingPathComponent("me/preferences"))
    request.httpMethod = "PATCH"
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.setValue("application/json", forHTTPHeaderField: "Accept")
    request.httpBody = try Self.encode(patch, operation: "me.preferences.patch")

    let (data, response) = try await http.send(request)
    switch response.statusCode {
    case 200..<300:
      return try Self.decode(
        PreferencesResponseBody.self,
        from: data,
        operation: "me.preferences.patch"
      ).preferences
    default:
      throw AppError.backendUnavailable(operation: "me.preferences.patch")
    }
  }

  // MARK: - Suggestion

  func suggestion() async throws -> SurahSuggestion {
    var request = URLRequest(url: baseURL.appendingPathComponent("me/suggestions"))
    request.httpMethod = "GET"
    request.setValue("application/json", forHTTPHeaderField: "Accept")

    let (data, response) = try await http.send(request)
    switch response.statusCode {
    case 200..<300:
      return try Self.decode(SuggestionsResponseBody.self, from: data, operation: "me.suggestions").suggested
    default:
      throw AppError.backendUnavailable(operation: "me.suggestions")
    }
  }

  // MARK: - Codable helpers

  private static func encoder() -> JSONEncoder {
    let encoder = JSONEncoder()
    // With fractional seconds, as Node's `Date.toISOString()` emits.
    encoder.dateEncodingStrategy = .custom { date, encoder in
      var container = encoder.singleValueContainer()
      try container.encode(MeClientISO8601.fractional.string(from: date))
    }
    return encoder
  }

  private static func decoder() -> JSONDecoder {
    let decoder = JSONDecoder()
    // Accepts both `…00.000Z` (the BFF) and `…00Z` (UserDefaultsHistoryStore's
    // `.iso8601`).
    decoder.dateDecodingStrategy = .custom { decoder in
      let container = try decoder.singleValueContainer()
      let raw = try container.decode(String.self)
      if let date =
        MeClientISO8601.fractional.date(from: raw)
        ?? MeClientISO8601.plain.date(from: raw)
      {
        return date
      }
      throw DecodingError.dataCorruptedError(
        in: container,
        debugDescription: "invalid ISO 8601 timestamp: \(raw)"
      )
    }
    return decoder
  }

  private static func encode<T: Encodable>(_ value: T, operation: String) throws -> Data {
    do {
      return try encoder().encode(value)
    } catch {
      throw AppError.backendUnavailable(operation: "\(operation).encode")
    }
  }

  private static func decode<T: Decodable>(
    _ type: T.Type,
    from data: Data,
    operation: String
  ) throws -> T {
    do {
      return try decoder().decode(type, from: data)
    } catch {
      throw AppError.backendUnavailable(operation: "\(operation).parse")
    }
  }

  private static func isJSONNull(_ data: Data) -> Bool {
    let trimmed = data
      .drop(while: { $0 == 0x20 || $0 == 0x09 || $0 == 0x0A || $0 == 0x0D })
    return trimmed.starts(with: "null".utf8)
  }
}

// MARK: - Wire types

private struct AttemptsResponseBody: Decodable {
  let attempts: [Attempt]
}

private struct PreferencesResponseBody: Decodable {
  let preferences: PracticePreferences
}

private struct SuggestionsResponseBody: Decodable {
  let suggested: SurahSuggestion
}

/// File-scoped, so the nonisolated encoder and decoder closures reach them
/// without crossing `@MainActor`. `ISO8601DateFormatter` is thread-safe.
private enum MeClientISO8601 {
  static let fractional: ISO8601DateFormatter = {
    let f = ISO8601DateFormatter()
    f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    return f
  }()

  static let plain: ISO8601DateFormatter = {
    let f = ISO8601DateFormatter()
    f.formatOptions = [.withInternetDateTime]
    return f
  }()
}
