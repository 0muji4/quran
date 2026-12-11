import Foundation

/// SwiftPM has no `Info.plist` for build settings, so endpoints switch on
/// `#if DEBUG`, with an environment override.
enum AppConfig {
  static let graphqlURL: URL = makeURL(
    environmentKey: "BFF_GRAPHQL_URL",
    debugDefault: "http://localhost:4000/graphql"
  )

  static let restBaseURL: URL = makeURL(
    environmentKey: "BFF_REST_URL",
    debugDefault: "http://localhost:4000"
  )

  static let telemetrySubsystem: String = "com.tilawah.ios"

  /// Blank disables the Google button.
  static let googleIOSClientID: String = optionalString(environmentKey: "GOOGLE_IOS_CLIENT_ID")

  /// Passed as `serverClientID`, so the ID token's `aud` is the client ID the
  /// BFF verifies. Blank disables the button.
  static let googleServerClientID: String =
    optionalString(environmentKey: "GOOGLE_SERVER_CLIENT_ID")

  // MARK: - Helpers

  /// Never fatal, unlike `makeURL`: a missing value turns the feature off.
  private static func optionalString(environmentKey: String) -> String {
    ProcessInfo.processInfo.environment[environmentKey] ?? ""
  }

  private static func makeURL(environmentKey: String, debugDefault: String) -> URL {
    if let override = ProcessInfo.processInfo.environment[environmentKey],
       let url = URL(string: override) {
      return url
    }
    #if DEBUG
    guard let url = URL(string: debugDefault) else {
      fatalError("AppConfig: invalid debug URL \(debugDefault)")
    }
    return url
    #else
    fatalError(
      "AppConfig: \(environmentKey) must be provided for release builds. "
      + "No production endpoint is wired yet (see ADR 0001)."
    )
    #endif
  }
}
