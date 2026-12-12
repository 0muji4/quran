import SwiftUI
import UIKit

struct ProfileView: View {
  private let session: SessionStore
  @State private var authViewModel: AuthViewModel
  @State private var path: [AuthRoute] = []
  private let profileService: ProfileService?
  private let meClient: MeClient?
  private let reminderSync: ReminderSync?
  private let historyStore: HistoryStore?

  /// `profileService: nil` disables the sheets, and `meClient: nil` hides
  /// practice preferences.
  init(
    session: SessionStore,
    authService: AuthService,
    telemetry: Telemetry,
    profileService: ProfileService? = nil,
    meClient: MeClient? = nil,
    reminderSync: ReminderSync? = nil,
    historyStore: HistoryStore? = nil
  ) {
    self.session = session
    self._authViewModel = State(
      initialValue: AuthViewModel(
        authService: authService,
        session: session,
        telemetry: telemetry
      )
    )
    self.profileService = profileService
    self.meClient = meClient
    self.reminderSync = reminderSync
    self.historyStore = historyStore
  }

  var body: some View {
    NavigationStack(path: $path) {
      content
        .navigationDestination(for: AuthRoute.self) { route in
          switch route {
          case .signIn:
            SignInView(
              viewModel: authViewModel,
              onNavigateToSignUp: { path = [.signUp] },
              onAuthenticated: { path = [] }
            )
          case .signUp:
            SignUpView(
              viewModel: authViewModel,
              onNavigateToSignIn: { path = [.signIn] },
              onAuthenticated: { path = [] }
            )
          }
        }
    }
  }

  @ViewBuilder
  private var content: some View {
    if let user = session.currentUser {
      ProfileSignedInScreen(
        user: user,
        session: session,
        profileService: profileService,
        meClient: meClient,
        reminderSync: reminderSync,
        streakDays: Self.streakDays(historyStore),
        onSignOut: { session.signOut() }
      )
    } else {
      ProfileContent(
        user: nil,
        preferences: nil,
        preferencesError: nil,
        streakDays: 0,
        showReactivationBanner: false,
        actions: ProfileActions(onSignIn: { path = [.signIn] }, onSignUp: { path = [.signUp] })
      )
    }
  }

  /// Uses `HistoryStats`, so the count matches the History tab.
  private static func streakDays(_ store: HistoryStore?) -> Int {
    guard let store else { return 0 }
    return HistoryStats.compute(from: store.recentAttempts(limit: 365)).streakDays
  }
}

struct ProfileActions {
  var onSignIn: () -> Void = {}
  var onSignUp: () -> Void = {}
  var onSignOut: () -> Void = {}
  var onEditProfile: (() -> Void)?
  var onChangeEmail: (() -> Void)?
  var onUpdatePassword: (() -> Void)?
  var onDeleteAccount: (() -> Void)?
  var onDismissReactivation: () -> Void = {}
  var onReciterChange: (String) -> Void = { _ in }
  var onPlaybackSpeedChange: (Double) -> Void = { _ in }
  var onReminderEnabledChange: (Bool) -> Void = { _ in }
  var onReminderTimeChange: (String) -> Void = { _ in }
  var onAllowNotifications: () -> Void = {}
  var onOpenNotificationSettings: () -> Void = {}
}

private struct ProfileSignedInScreen: View {
  let user: AuthenticatedUser
  /// Observed so the welcome-back message re-renders.
  let session: SessionStore
  let profileService: ProfileService?
  let streakDays: Int
  let onSignOut: () -> Void
  @Environment(\.scenePhase) private var scenePhase
  @Environment(\.openURL) private var openURL
  @State private var preferencesViewModel: PreferencesViewModel?
  @State private var editViewModel: EditProfileViewModel?
  @State private var updatePasswordViewModel: UpdatePasswordViewModel?
  @State private var changeEmailViewModel: ChangeEmailViewModel?
  @State private var deleteAccountViewModel: DeleteAccountViewModel?

  init(
    user: AuthenticatedUser,
    session: SessionStore,
    profileService: ProfileService?,
    meClient: MeClient?,
    reminderSync: ReminderSync?,
    streakDays: Int,
    onSignOut: @escaping () -> Void
  ) {
    self.user = user
    self.session = session
    self.profileService = profileService
    self.streakDays = streakDays
    self.onSignOut = onSignOut
    self._preferencesViewModel = State(
      initialValue: meClient.map { PreferencesViewModel(meClient: $0, reminders: reminderSync) }
    )
  }

  var body: some View {
    ProfileContent(
      user: user,
      preferences: preferencesViewModel?.preferences,
      preferencesError: preferencesViewModel?.errorMessage,
      streakDays: streakDays,
      showReactivationBanner: session.pendingReactivationNotice,
      reminderPermissionNotice: preferencesViewModel?.reminderPermissionNotice,
      actions: actions
    )
    .task {
      await preferencesViewModel?.loadIfNeeded()
      await preferencesViewModel?.refreshReminderAuthorization()
    }
    .onChange(of: scenePhase) { _, newPhase in
      // The user may be back from turning notifications on in Settings.
      guard newPhase == .active else { return }
      Task { await preferencesViewModel?.refreshReminderAuthorization() }
    }
    .sheet(item: $editViewModel) { viewModel in
      EditProfileSheet(viewModel: viewModel, onDismiss: { editViewModel = nil })
    }
    .sheet(item: $updatePasswordViewModel) { viewModel in
      UpdatePasswordSheet(viewModel: viewModel, onDismiss: { updatePasswordViewModel = nil })
    }
    .sheet(item: $changeEmailViewModel) { viewModel in
      ChangeEmailSheet(viewModel: viewModel, onDismiss: { changeEmailViewModel = nil })
    }
    .sheet(item: $deleteAccountViewModel) { viewModel in
      DeleteAccountSheet(viewModel: viewModel, onDismiss: { deleteAccountViewModel = nil })
    }
  }

  private var actions: ProfileActions {
    var actions = ProfileActions(onSignOut: onSignOut, onDismissReactivation: session.acknowledgeReactivationNotice)
    let preferences = preferencesViewModel
    actions.onReciterChange = { id in Task { await preferences?.setReciter(id) } }
    actions.onPlaybackSpeedChange = { speed in Task { await preferences?.setPlaybackSpeed(speed) } }
    actions.onReminderEnabledChange = { isOn in Task { await preferences?.setReminderEnabled(isOn) } }
    actions.onReminderTimeChange = { time in Task { await preferences?.setReminderTime(time) } }
    actions.onAllowNotifications = { Task { await preferences?.allowNotifications() } }
    actions.onOpenNotificationSettings = {
      if let url = URL(string: UIApplication.openNotificationSettingsURLString) { openURL(url) }
    }
    guard let profileService else { return actions }
    actions.onEditProfile = {
      editViewModel = EditProfileViewModel(user: user, profileService: profileService, session: session)
    }
    actions.onUpdatePassword = {
      updatePasswordViewModel = UpdatePasswordViewModel(profileService: profileService)
    }
    actions.onChangeEmail = {
      changeEmailViewModel = ChangeEmailViewModel(
        currentEmail: user.email, profileService: profileService, session: session)
    }
    actions.onDeleteAccount = {
      deleteAccountViewModel = DeleteAccountViewModel(profileService: profileService, session: session)
    }
    return actions
  }
}

struct ProfileContent: View {
  let user: AuthenticatedUser?
  let preferences: PracticePreferences?
  let preferencesError: String?
  let streakDays: Int
  let showReactivationBanner: Bool
  var reminderPermissionNotice: ReminderPermissionNotice?
  var actions = ProfileActions()

  var body: some View {
    content
      .background(AppTheme.Colors.surface.ignoresSafeArea())
      .tint(AppTheme.Colors.primary)
      .navigationTitle(Text("profile.page.title", bundle: .module))
  }

  @ViewBuilder
  private var content: some View {
    if let user {
      signedIn(user)
    } else {
      signedOut
    }
  }

  private var signedOut: some View {
    ContentUnavailableView {
      Label {
        Text("profile.signedOut.title", bundle: .module)
      } icon: {
        Image(systemName: "person.crop.circle")
      }
    } description: {
      Text("profile.signedOut.subtitle", bundle: .module)
    } actions: {
      Button(action: actions.onSignIn) {
        Text("profile.action.signIn", bundle: .module)
          .frame(maxWidth: .infinity)
      }
      .buttonStyle(.appProminent)
      Button(action: actions.onSignUp) {
        Text("profile.action.createAccount", bundle: .module)
          .frame(maxWidth: .infinity)
      }
      .buttonStyle(.bordered)
    }
    .controlSize(.large)
    .buttonBorderShape(.capsule)
  }

  private func signedIn(_ user: AuthenticatedUser) -> some View {
    List {
      if showReactivationBanner {
        Section {
          ReactivationBanner(onDismiss: actions.onDismissReactivation)
            .listRowBackground(AppTheme.Colors.passContainer)
        }
      }
      Section {
        ProfileHeader(user: user, streakDays: streakDays, onEdit: actions.onEditProfile)
          .listRowBackground(AppTheme.Colors.surfaceContainer)
      }
      if let preferences {
        preferencesSection(preferences)
      }
      Section {
        accountRow(
          label: "profile.section.email.eyebrow",
          value: user.email,
          helper: Text("profile.section.email.helper", bundle: .module),
          action: "profile.section.email.cta",
          onAction: actions.onChangeEmail
        )
        accountRow(
          label: "profile.section.password.eyebrow",
          value: "••••••••••",
          helper: Self.passwordHelper(user.passwordChangedAt),
          action: "profile.section.password.cta",
          onAction: actions.onUpdatePassword
        )
      } header: {
        Text("profile.section.account", bundle: .module)
      }
      .listRowBackground(AppTheme.Colors.surfaceContainer)
      Section {
        Button(action: actions.onSignOut) {
          Text("profile.action.signOut", bundle: .module)
            .frame(maxWidth: .infinity)
        }
      }
      .listRowBackground(AppTheme.Colors.surfaceContainer)
      Section {
        Button(role: .destructive) {
          actions.onDeleteAccount?()
        } label: {
          Text("profile.dangerZone.cta", bundle: .module)
            .frame(maxWidth: .infinity)
        }
        .disabled(actions.onDeleteAccount == nil)
      } footer: {
        Text("profile.dangerZone.helper", bundle: .module)
      }
      .listRowBackground(AppTheme.Colors.surfaceContainer)
    }
    .listStyle(.insetGrouped)
    .listSectionSpacing(AppTheme.Spacing.space4)
    .scrollContentBackground(.hidden)
  }

  private func preferencesSection(_ preferences: PracticePreferences) -> some View {
    Section {
      Picker(
        selection: Binding(
          get: { preferences.referenceReciterId },
          set: { actions.onReciterChange($0) }
        )
      ) {
        ForEach(ReciterOption.all) { option in
          Text(verbatim: option.label).tag(option.id)
        }
      } label: {
        Text("profile.preferences.reciter.label", bundle: .module)
      }
      Picker(
        selection: Binding(
          get: { preferences.defaultPlaybackSpeed },
          set: { actions.onPlaybackSpeedChange($0) }
        )
      ) {
        ForEach(PlaybackSpeedOption.all, id: \.self) { speed in
          Text(verbatim: PlaybackSpeedOption.label(speed)).tag(speed)
        }
      } label: {
        Text("profile.preferences.speed.label", bundle: .module)
      }
      Toggle(
        isOn: Binding(
          get: { preferences.dailyReminderEnabled },
          set: { actions.onReminderEnabledChange($0) }
        )
      ) {
        VStack(alignment: .leading, spacing: 2) {
          Text("profile.preferences.reminder.label", bundle: .module)
          Text("profile.preferences.reminder.helper", bundle: .module)
            .font(AppTheme.Typography.footnote)
            .foregroundStyle(AppTheme.Colors.onSurfaceVariant)
        }
      }
      if preferences.dailyReminderEnabled {
        DatePicker(
          selection: reminderTime(preferences.dailyReminderTime),
          displayedComponents: .hourAndMinute
        ) {
          Text("profile.preferences.reminderTime.label", bundle: .module)
        }
        if let reminderPermissionNotice {
          reminderPermissionRow(reminderPermissionNotice)
        }
      }
    } header: {
      Text("profile.section.preferences", bundle: .module)
    } footer: {
      if let preferencesError {
        Text(verbatim: preferencesError)
          .foregroundStyle(AppTheme.Colors.error)
      }
    }
    .listRowBackground(AppTheme.Colors.surfaceContainer)
  }

  private func reminderPermissionRow(_ notice: ReminderPermissionNotice) -> some View {
    VStack(alignment: .leading, spacing: AppTheme.Spacing.space2) {
      Label {
        Text("profile.preferences.reminderPermission.message", bundle: .module)
      } icon: {
        Image(systemName: "bell.slash")
      }
      .font(AppTheme.Typography.footnote)
      .foregroundStyle(AppTheme.Colors.onSurfaceVariant)
      switch notice {
      case .notAsked:
        Button(action: actions.onAllowNotifications) {
          Text("profile.preferences.reminderPermission.allow", bundle: .module)
        }
      case .denied:
        Button(action: actions.onOpenNotificationSettings) {
          Text("profile.preferences.reminderPermission.openSettings", bundle: .module)
        }
      }
    }
    // Only the button reacts to a tap, not the whole row.
    .buttonStyle(.borderless)
  }

  /// Only the hour and minute matter, so the date is anchored to today.
  private func reminderTime(_ hhmm: String) -> Binding<Date> {
    Binding(
      get: {
        let (hour, minute) = ReminderClock.parse(hhmm)
        return Calendar.current.date(bySettingHour: hour, minute: minute, second: 0, of: Date()) ?? Date()
      },
      set: { date in
        let components = Calendar.current.dateComponents([.hour, .minute], from: date)
        actions.onReminderTimeChange(
          ReminderClock.format(hour: components.hour ?? 8, minute: components.minute ?? 0))
      }
    )
  }

  private func accountRow(
    label: LocalizedStringKey,
    value: String,
    helper: Text,
    action: LocalizedStringKey,
    onAction: (() -> Void)?
  ) -> some View {
    HStack(spacing: AppTheme.Spacing.space2) {
      VStack(alignment: .leading, spacing: 2) {
        Text(label, bundle: .module)
          .font(AppTheme.Typography.footnote)
          .foregroundStyle(AppTheme.Colors.onSurfaceVariant)
        Text(verbatim: value)
          .font(AppTheme.Typography.body)
          .foregroundStyle(AppTheme.Colors.onSurface)
          .lineLimit(1)
        helper
          .font(AppTheme.Typography.footnote)
          .foregroundStyle(AppTheme.Colors.onSurfaceVariant)
      }
      Spacer(minLength: AppTheme.Spacing.space2)
      Button {
        onAction?()
      } label: {
        Text(action, bundle: .module)
      }
      .buttonStyle(.borderless)
      .disabled(onAction == nil)
    }
  }

  static func passwordHelper(_ iso: String?) -> Text {
    guard let iso, let date = parseISO(iso) else {
      return Text("profile.section.password.helper", bundle: .module)
    }
    let formatter = DateFormatter()
    formatter.locale = Locale.current
    formatter.setLocalizedDateFormatFromTemplate("MMM d, y")
    let template = Bundle.module.localizedString(
      forKey: "profile.section.password.lastChanged", value: "Last changed %@", table: nil)
    return Text(verbatim: String(format: template, formatter.string(from: date)))
  }

  private static func parseISO(_ value: String) -> Date? {
    let fractional = ISO8601DateFormatter()
    fractional.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    if let date = fractional.date(from: value) { return date }
    let plain = ISO8601DateFormatter()
    plain.formatOptions = [.withInternetDateTime]
    return plain.date(from: value)
  }
}
