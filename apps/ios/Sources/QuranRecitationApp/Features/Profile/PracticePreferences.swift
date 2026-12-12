import Foundation

/// Field names match the server JSON.
struct PracticePreferences: Codable, Equatable {
  var referenceReciterId: String
  /// In [0.5, 2.0], the BFF validation and the column CHECK.
  var defaultPlaybackSpeed: Double
  var dailyReminderEnabled: Bool
  /// Matches the BFF regex and the Postgres `TIME` column.
  var dailyReminderTime: String

  /// Server-side defaults; the optimistic baseline before the first GET
  /// resolves.
  static let `default` = PracticePreferences(
    referenceReciterId: ReciterOption.fallbackId,
    defaultPlaybackSpeed: 1,
    dailyReminderEnabled: false,
    dailyReminderTime: "08:00"
  )
}

/// `encodeIfPresent` drops the nils, so an unsent field never overwrites its
/// column.
struct PracticePreferencesPatch: Encodable {
  var referenceReciterId: String?
  var defaultPlaybackSpeed: Double?
  var dailyReminderEnabled: Bool?
  var dailyReminderTime: String?

  func encode(to encoder: Encoder) throws {
    var container = encoder.container(keyedBy: CodingKeys.self)
    try container.encodeIfPresent(referenceReciterId, forKey: .referenceReciterId)
    try container.encodeIfPresent(defaultPlaybackSpeed, forKey: .defaultPlaybackSpeed)
    try container.encodeIfPresent(dailyReminderEnabled, forKey: .dailyReminderEnabled)
    try container.encodeIfPresent(dailyReminderTime, forKey: .dailyReminderTime)
  }

  enum CodingKeys: String, CodingKey {
    case referenceReciterId
    case defaultPlaybackSpeed
    case dailyReminderEnabled
    case dailyReminderTime
  }
}

struct ReciterOption: Identifiable, Equatable {
  let id: String
  let label: String
  let helper: String

  static let fallbackId = "husary-muallim"

  static let all: [ReciterOption] = [
    ReciterOption(id: "husary-muallim", label: "Husary Mu'allim", helper: "Slow teaching pace")
  ]

  /// Falls back to the first option, so an unknown stored id still renders.
  static func option(for id: String) -> ReciterOption {
    all.first { $0.id == id } ?? all[0]
  }
}

/// Bounds match the BFF validation, [0.5, 2.0].
enum PlaybackSpeedOption {
  static let all: [Double] = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]

  static func label(_ speed: Double) -> String {
    let formatted = speed.truncatingRemainder(dividingBy: 1) == 0
      ? String(format: "%.0f", speed)
      : String(format: "%g", speed)
    return "\(formatted)×"
  }
}

enum ReminderClock {
  /// Falls back to 08:00, the column default, for a malformed value: the picker
  /// needs a time.
  static func parse(_ hhmm: String) -> (hour: Int, minute: Int) {
    let parts = hhmm.split(separator: ":")
    guard parts.count == 2,
      let hour = Int(parts[0]), let minute = Int(parts[1]),
      (0...23).contains(hour), (0...59).contains(minute)
    else { return (8, 0) }
    return (hour, minute)
  }

  /// Matches the BFF regex and the `TIME` column.
  static func format(hour: Int, minute: Int) -> String {
    String(format: "%02d:%02d", hour, minute)
  }
}
