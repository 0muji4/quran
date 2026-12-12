import Foundation
import XCTest
@testable import QuranRecitationApp

final class TransportSpy: @unchecked Sendable {
  private let lock = NSLock()
  private var responses: [() throws -> (Data, HTTPURLResponse)]
  private var recordedRequests: [URLRequest] = []

  init(responses: [() throws -> (Data, HTTPURLResponse)]) {
    self.responses = responses
  }

  /// Locked, so tests can read after `await` without racing the transport
  /// closure.
  var requests: [URLRequest] {
    lock.lock()
    defer { lock.unlock() }
    return recordedRequests
  }

  var authorizationHeaders: [String?] {
    requests.map { $0.value(forHTTPHeaderField: "Authorization") }
  }

  func transport(file: StaticString = #filePath, line: UInt = #line) -> AuthHTTPClient.Transport {
    { [self] request in
      self.lock.lock()
      self.recordedRequests.append(request)
      guard !self.responses.isEmpty else {
        self.lock.unlock()
        XCTFail("TransportSpy called more times than canned responses", file: file, line: line)
        throw AppError.backendUnavailable(operation: "spy.exhausted")
      }
      let next = self.responses.removeFirst()
      self.lock.unlock()
      return try next()
    }
  }
}

func httpResponse(status: Int, url: URL = URL(string: "https://api.example.com")!) -> HTTPURLResponse {
  HTTPURLResponse(url: url, statusCode: status, httpVersion: nil, headerFields: nil)!
}
