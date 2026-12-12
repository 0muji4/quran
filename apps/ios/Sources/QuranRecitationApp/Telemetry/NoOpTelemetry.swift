import Foundation

struct NoOpTelemetry: Telemetry {
  func event(_ name: String, attributes: [String: String]) {}

  func measure<T>(_ name: String, _ block: () async throws -> T) async rethrows -> T {
    try await block()
  }

  func error(_ error: AppError, context: [String: String]) {}
}
