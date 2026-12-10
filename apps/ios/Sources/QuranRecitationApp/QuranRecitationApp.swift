import SwiftUI
import UserNotifications

/// The app: builds the services once and shows `AppRoot` with them. It lives in the
/// `QuranRecitationApp` library so tests can link everything the app is made of;
/// the `QuranRecitationAppMain` executable only marks it as the entry point.
public struct QuranRecitationApp: App {
  @State private var session: SessionStore
  private let backend: QuranBackend
  private let authService: AuthService
  private let meClient: MeClient
  private let profileService: ProfileService
  private let historyStore: HistoryStore
  private let accountDataSync: AccountDataSync
  private let reminderSync: ReminderSync
  private let reminderTapRouter: ReminderTapRouter
  private let notificationDelegate: ReminderNotificationDelegate
  private let telemetry: Telemetry

  public init() {
    AppTheme.registerFonts()
    let telemetry = OSLogTelemetry()
    let authService = URLSessionAuthService()
    let tokenStore = KeychainTokenStore()
    let session = SessionStore(tokenStore: tokenStore)
    let refresher = TokenRefresher(authService: authService, tokenStore: tokenStore)
    // Share `refresher` and `onSignOut` between Apollo and the REST
    // HTTP client so concurrent 401s on the two transports coalesce
    // into a single `POST /auth/refresh` and route through the same
    // sign-out destination.
    let backend = ApolloBackend(
      tokenStore: tokenStore,
      refresher: refresher,
      onSignOut: { session.signOut() }
    )
    let http = AuthHTTPClient(
      tokenStore: tokenStore,
      refresher: refresher,
      onSignOut: { session.signOut() }
    )
    let meClient = HTTPMeClient(http: http)
    let profileService = HTTPProfileService(http: http)
    let historyStore = SignInGatedHistoryStore(
      base: RemoteSyncedHistoryStore(
        cache: UserDefaultsHistoryStore(),
        me: meClient,
        telemetry: telemetry
      ),
      isSignedIn: { session.isSignedIn }
    )
    let suggestionStore = UserDefaultsSuggestionStore()
    let reminderSync = ReminderSync(
      me: meClient,
      historyStore: historyStore,
      suggestions: suggestionStore,
      scheduler: UserNotificationReminderScheduler(),
      telemetry: telemetry
    )
    let accountDataSync = AccountDataSync(
      historyStore: historyStore,
      suggestionSync: SuggestionSync(
        me: meClient,
        surahs: backend,
        store: suggestionStore,
        telemetry: telemetry
      ),
      reminderSync: reminderSync
    )

    self.telemetry = telemetry
    self.backend = backend
    self.authService = authService
    self.meClient = meClient
    self.profileService = profileService
    self.historyStore = historyStore
    self.accountDataSync = accountDataSync
    self.reminderSync = reminderSync
    // Set before launch finishes, so a tap that launched the app is
    // delivered.
    let reminderTapRouter = ReminderTapRouter()
    let notificationDelegate = ReminderNotificationDelegate(router: reminderTapRouter)
    UNUserNotificationCenter.current().delegate = notificationDelegate
    self.reminderTapRouter = reminderTapRouter
    self.notificationDelegate = notificationDelegate
    self._session = State(initialValue: session)
  }

  public var body: some Scene {
    WindowGroup {
      AppRoot(
        session: session,
        backend: backend,
        authService: authService,
        telemetry: telemetry,
        historyStore: historyStore,
        accountDataSync: accountDataSync,
        meClient: meClient,
        profileService: profileService,
        reminderSync: reminderSync,
        reminderTapRouter: reminderTapRouter
      )
    }
  }
}
