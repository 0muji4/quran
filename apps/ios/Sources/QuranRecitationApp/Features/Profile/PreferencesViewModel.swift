import Foundation
import Observation

/// Edits apply at once and roll back if the PATCH fails.
@MainActor
@Observable
final class PreferencesViewModel {
  private(set) var preferences: PracticePreferences
  /// Lets the card show a spinner instead of the defaults as if loaded.
  private(set) var isLoaded = false
  var errorMessage: String?
  private(set) var reminderAuthorization: ReminderAuthorization?

  private let meClient: MeClient
  private let reminders: ReminderSync?

  init(
    meClient: MeClient,
    reminders: ReminderSync? = nil,
    preferences: PracticePreferences = .default
  ) {
    self.meClient = meClient
    self.reminders = reminders
    self.preferences = preferences
  }

  /// A failed load keeps the defaults, which the BFF would return for a user
  /// without a row anyway.
  func loadIfNeeded() async {
    guard !isLoaded else { return }
    if let loaded = try? await meClient.preferences() {
      preferences = loaded
    }
    isLoaded = true
  }

  func setReciter(_ id: String) async {
    await apply(PracticePreferencesPatch(referenceReciterId: id)) { $0.referenceReciterId = id }
  }

  func setPlaybackSpeed(_ speed: Double) async {
    await apply(PracticePreferencesPatch(defaultPlaybackSpeed: speed)) { $0.defaultPlaybackSpeed = speed }
  }

  var reminderPermissionNotice: ReminderPermissionNotice? {
    guard preferences.dailyReminderEnabled else { return nil }
    switch reminderAuthorization {
    case .notDetermined: return .notAsked
    case .denied: return .denied
    case .authorized, nil: return nil
    }
  }

  /// Read on every appearance: the user can change it in the Settings app.
  func refreshReminderAuthorization() async {
    reminderAuthorization = await reminders?.authorizationStatus()
  }

  func allowNotifications() async {
    await reminders?.requestAuthorization()
    await refreshReminderAuthorization()
  }

  func setReminderEnabled(_ isOn: Bool) async {
    guard await apply(PracticePreferencesPatch(dailyReminderEnabled: isOn), { $0.dailyReminderEnabled = isOn })
    else { return }
    // Asked here, where the user has just chosen reminders on this
    // device, and not when the setting arrives from another device.
    if isOn { await allowNotifications() }
    await reminders?.preferencesSaved(preferences)
  }

  func setReminderTime(_ time: String) async {
    guard await apply(PracticePreferencesPatch(dailyReminderTime: time), { $0.dailyReminderTime = time })
    else { return }
    await reminders?.preferencesSaved(preferences)
  }

  /// The server's echo wins over the local guess, so its normalisation sticks.
  @discardableResult
  private func apply(
    _ patch: PracticePreferencesPatch,
    _ optimistic: (inout PracticePreferences) -> Void
  ) async -> Bool {
    let previous = preferences
    optimistic(&preferences)
    errorMessage = nil
    do {
      preferences = try await meClient.updatePreferences(patch)
      return true
    } catch {
      preferences = previous
      errorMessage = Self.saveFailedMessage
      return false
    }
  }

  static let saveFailedMessage = "Couldn't save preference. Try again."
}

enum ReminderPermissionNotice: Equatable {
  case notAsked
  case denied
}
