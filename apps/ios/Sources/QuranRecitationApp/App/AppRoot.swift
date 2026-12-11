import SwiftUI

/// Each tab owns its own `NavigationStack`, so drilling into one does not reset
/// the others.
struct AppRoot: View {
  private let backend: QuranBackend
  private let authService: AuthService
  private let referenceClient: ReferenceAudioClient
  private let meClient: MeClient?
  private let profileService: ProfileService?
  private let telemetry: Telemetry
  private let historyStore: HistoryStore
  private let accountDataSync: AccountDataSync
  private let reminderSync: ReminderSync?
  private let reminderTapRouter: ReminderTapRouter?
  private let session: SessionStore
  @Environment(\.scenePhase) private var scenePhase
  @State private var selectedTab: AppTab = .library
  @State private var practiceContext: PracticeContext

  init(
    session: SessionStore,
    backend: QuranBackend,
    authService: AuthService,
    telemetry: Telemetry,
    historyStore: HistoryStore,
    accountDataSync: AccountDataSync,
    referenceClient: ReferenceAudioClient? = nil,
    meClient: MeClient? = nil,
    profileService: ProfileService? = nil,
    reminderSync: ReminderSync? = nil,
    reminderTapRouter: ReminderTapRouter? = nil
  ) {
    self.session = session
    self.backend = backend
    self.authService = authService
    self.telemetry = telemetry
    self.historyStore = historyStore
    self.accountDataSync = accountDataSync
    self.referenceClient = referenceClient ?? HTTPReferenceAudioClient()
    self.meClient = meClient
    self.profileService = profileService
    self.reminderSync = reminderSync
    self.reminderTapRouter = reminderTapRouter
    self._practiceContext = State(initialValue: PracticeContext(surahId: "1", ayahNumber: 1))
  }

  var body: some View {
    TabView(selection: $selectedTab) {
      libraryTab
      practiceTab
      historyTab
      profileTab
    }
    .tint(AppTheme.Colors.primary)
    .onChange(of: selectedTab) { _, newValue in
      if newValue == .library {
        telemetry.event(TelemetryEvent.libraryTabSelected)
      }
    }
    .task(id: session.currentUser?.id) {
      await accountDataSync.sessionChanged(isSignedIn: session.isSignedIn)
    }
    .onChange(of: reminderTapRouter?.pending, initial: true) {
      switch reminderTapRouter?.take() {
      case let .practice(surahId):
        practiceContext = PracticeContext(surahId: surahId, ayahNumber: 1)
        selectedTab = .practice
      case .library:
        selectedTab = .library
      case nil:
        break
      }
    }
    .onReceive(historyStore.changes) {
      Task { await accountDataSync.historyChanged(isSignedIn: session.isSignedIn) }
    }
    .onChange(of: scenePhase) { _, newPhase in
      guard newPhase == .active else { return }
      Task { @MainActor in
        await accountDataSync.didBecomeActive(isSignedIn: session.isSignedIn)
      }
    }
  }

  private var libraryTab: some View {
    NavigationStack {
      LibraryView(
        viewModel: LibraryViewModel(
          backend: backend,
          telemetry: telemetry,
          historyStore: historyStore
        ),
        onResume: { entry in
          practiceContext = PracticeContext(
            surahId: entry.surahId,
            ayahNumber: entry.ayahNumber
          )
          selectedTab = .practice
        },
        onSurahOpened: { surah in
          practiceContext = PracticeContext(surahId: surah.id, ayahNumber: 1)
          selectedTab = .practice
        }
      )
    }
    .tabItem { Label("Library", systemImage: "books.vertical") }
    .tag(AppTab.library)
  }

  private var practiceTab: some View {
    PracticeNavigationStack(
      practiceContext: $practiceContext,
      backend: backend,
      referenceClient: referenceClient,
      historyStore: historyStore,
      telemetry: telemetry,
      onCloseToLibrary: { selectedTab = .library }
    )
    .tabItem { Label("Practice", systemImage: "mic") }
    .tag(AppTab.practice)
  }

  private var historyTab: some View {
    NavigationStack {
      HistoryView(
        viewModel: HistoryViewModel(historyStore: historyStore, telemetry: telemetry),
        session: session
      )
    }
    .tabItem { Label("History", systemImage: "clock") }
    .tag(AppTab.history)
  }

  private var profileTab: some View {
    ProfileView(
      session: session,
      authService: authService,
      telemetry: telemetry,
      profileService: profileService,
      meClient: meClient,
      reminderSync: reminderSync,
      historyStore: historyStore
    )
    .tabItem { Label("Profile", systemImage: "person.crop.circle") }
    .tag(AppTab.profile)
  }
}

private struct PracticeContext: Equatable {
  var surahId: String
  var ayahNumber: Int
}

private struct PracticeNavigationStack: View {
  @Binding var practiceContext: PracticeContext
  let backend: QuranBackend
  let referenceClient: ReferenceAudioClient
  let historyStore: HistoryStore
  let telemetry: Telemetry
  let onCloseToLibrary: () -> Void
  @State private var path: [PracticeRoute] = []

  var body: some View {
    NavigationStack(path: $path) {
      PracticeView(
        viewModel: PracticeViewModel(
          surahId: practiceContext.surahId,
          ayahNumber: practiceContext.ayahNumber,
          backend: backend,
          referenceClient: referenceClient,
          recorder: AudioRecorder(),
          player: AudioPlayer(),
          historyStore: historyStore,
          telemetry: telemetry
        ),
        onClose: onCloseToLibrary
      )
      .id("\(practiceContext.surahId):\(practiceContext.ayahNumber)")
      .navigationDestination(for: PracticeRoute.self) { route in
        switch route {
        case let .result(jobId, surahId, ayahNumber, _):
          ResultDetailView(
            viewModel: ResultDetailViewModel(
              jobId: jobId,
              surahId: surahId,
              ayahNumber: ayahNumber,
              backend: backend,
              telemetry: telemetry
            ),
            onClose: { path.removeLast() }
          )
        }
      }
    }
  }
}
