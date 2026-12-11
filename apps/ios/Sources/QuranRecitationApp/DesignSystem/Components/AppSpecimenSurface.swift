import SwiftUI

/// The capsule is set rather than left to `.automatic`, whose shape differs
/// between OS versions. No foreground style: on a container it also recolours
/// the labels of system buttons.
struct AppSpecimenSurface<Content: View>: View {
  private let content: Content

  init(@ViewBuilder content: () -> Content) {
    self.content = content()
  }

  var body: some View {
    VStack(alignment: .leading, spacing: AppTheme.Spacing.space4) {
      content
    }
    .controlSize(.large)
    .buttonBorderShape(.capsule)
    .tint(AppTheme.Colors.primary)
    .padding(AppTheme.Spacing.space4)
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    .background(AppTheme.Colors.surface)
  }
}
