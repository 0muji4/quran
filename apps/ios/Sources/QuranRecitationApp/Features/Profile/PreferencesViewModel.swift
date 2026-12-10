import Foundation
import Observation

/// Drives the Practice Preferences card with an optimistic-write model:
/// each edit applies locally at once, fires a single-field `PATCH`, and
/// rolls back with an error banner if the server rejects it.
@MainActor
@Observable
final class PreferencesViewModel {
  private(set) var preferences: PracticePreferences
  /// Tracks whether the first GET has resolved so the card can show a
  /// spinner instead of flashing the optimistic defaults as if loaded.
  private(set) var isLoaded = false
  var errorMessage: String?
  /// `nil` until first read, and without `ReminderSync`.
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

  /// Loads once per instance. A failed load keeps the defaults rather
  /// than blocking the card — the user has no row yet is the common
  /// case, and the BFF itself returns defaults for that, so a transient
  /// fetch error degrades to the same place.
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

  /// Shown when the reminder is on for the account but this device will
  /// not show it.
  var reminderPermissionNotice: ReminderPermissionNotice? {
    guard preferences.dailyReminderEnabled else { return nil }
    switch reminderAuthorization {
    case .notDetermined: return .notAsked
    case .denied: return .denied
    case .authorized, nil: return nil
    }
  }

  /// Read again whenever the screen shows, since the user can change it
  /// in the Settings app at any time.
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

  /// Apply `optimistic` locally, PATCH `patch`, and reconcile against
  /// the server's echo — or roll back to the pre-edit snapshot on
  /// failure. The echo (not the local guess) becomes the source of
  /// truth so a server-side normalisation (e.g. `1` → `1.00`) sticks.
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

/// Why a reminder that is on will not show on this device.
enum ReminderPermissionNotice: Equatable {
  /// Not asked yet on this device, so the app can show the system prompt.
  case notAsked
  /// Declined; only the Settings app can change it.
  case denied
}
