import SwiftUI

/// No foreground style: on a container it also recolours the labels of system
/// buttons inside, so text sets its own colour.
struct AppCard<Content: View>: View {
  private let alignment: HorizontalAlignment
  private let spacing: CGFloat
  private let content: Content

  init(
    alignment: HorizontalAlignment = .leading,
    spacing: CGFloat = AppTheme.Spacing.space2,
    @ViewBuilder content: () -> Content
  ) {
    self.alignment = alignment
    self.spacing = spacing
    self.content = content()
  }

  var body: some View {
    VStack(alignment: alignment, spacing: spacing) {
      content
    }
    .padding(AppTheme.Spacing.space4)
    .frame(maxWidth: .infinity, alignment: Alignment(horizontal: alignment, vertical: .center))
    .background(
      AppTheme.Colors.surfaceContainerLow,
      in: RoundedRectangle(cornerRadius: AppTheme.Shape.large, style: .continuous)
    )
  }
}

enum AppPanelTone {
  case neutral
  case error
}

struct AppPanel<Content: View>: View {
  private let tone: AppPanelTone
  private let padding: CGFloat
  private let spacing: CGFloat
  private let content: Content

  init(
    tone: AppPanelTone = .neutral,
    padding: CGFloat = AppTheme.Spacing.space4,
    spacing: CGFloat = AppTheme.Spacing.space3,
    @ViewBuilder content: () -> Content
  ) {
    self.tone = tone
    self.padding = padding
    self.spacing = spacing
    self.content = content()
  }

  var body: some View {
    VStack(alignment: .leading, spacing: spacing) {
      content
    }
    .padding(padding)
    .frame(maxWidth: .infinity, alignment: .leading)
    .background(
      tone == .error ? AppTheme.Colors.errorContainer : AppTheme.Colors.surfaceContainer,
      in: RoundedRectangle(cornerRadius: AppTheme.Shape.medium, style: .continuous)
    )
  }
}

struct AppSurfacesSpecimen: View {
  var body: some View {
    AppCard {
      Text(verbatim: "Card").font(AppTheme.Typography.headline)
        .foregroundStyle(AppTheme.Colors.onSurface)
      Text(verbatim: "The main card of a screen.").font(AppTheme.Typography.subheadline)
        .foregroundStyle(AppTheme.Colors.onSurface)
    }
    AppPanel {
      Text(verbatim: "Panel").font(AppTheme.Typography.headline)
        .foregroundStyle(AppTheme.Colors.onSurface)
      Text(verbatim: "A row or status panel.").font(AppTheme.Typography.subheadline)
        .foregroundStyle(AppTheme.Colors.onSurface)
    }
    AppPanel(tone: .error) {
      Text(verbatim: "Error panel").font(AppTheme.Typography.headline)
        .foregroundStyle(AppTheme.Colors.onErrorContainer)
      Text(verbatim: "What went wrong and what to do next.").font(AppTheme.Typography.subheadline)
        .foregroundStyle(AppTheme.Colors.onErrorContainer)
    }
  }
}

#Preview("Light") {
  AppSpecimenSurface { AppSurfacesSpecimen() }
}

#Preview("Dark") {
  AppSpecimenSurface { AppSurfacesSpecimen() }
    .preferredColorScheme(.dark)
}
