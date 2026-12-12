import SwiftUI

enum AppVerdict {
  case pass
  case warn
  case fail
}

enum AppVerdictEmphasis {
  case overall
  case rule
}

/// The icon repeats the verdict, so it does not rely on colour alone.
struct AppVerdictChip: View {
  let verdict: AppVerdict
  let label: String
  var emphasis: AppVerdictEmphasis = .rule

  var body: some View {
    let overall = emphasis == .overall
    HStack(spacing: 6) {
      Image(systemName: symbol)
        .font(.system(size: overall ? 13 : 11, weight: .bold))
      Text(verbatim: label)
        .font((overall ? AppTheme.Typography.subheadline : AppTheme.Typography.footnote).weight(.medium))
    }
    .foregroundStyle(content)
    .padding(.horizontal, overall ? AppTheme.Spacing.space3 : 10)
    .frame(minHeight: 32)
    .background(
      container,
      in: overall
        ? AnyShape(Capsule())
        : AnyShape(RoundedRectangle(cornerRadius: AppTheme.Shape.small, style: .continuous))
    )
    .accessibilityElement(children: .combine)
  }

  private var symbol: String {
    switch verdict {
    case .pass: "checkmark"
    case .warn: "exclamationmark"
    case .fail: "xmark"
    }
  }

  private var container: Color {
    switch verdict {
    case .pass: AppTheme.Colors.passContainer
    case .warn: AppTheme.Colors.warnContainer
    case .fail: AppTheme.Colors.failContainer
    }
  }

  private var content: Color {
    switch verdict {
    case .pass: AppTheme.Colors.onPassContainer
    case .warn: AppTheme.Colors.onWarnContainer
    case .fail: AppTheme.Colors.onFailContainer
    }
  }
}

struct AppVerdictChipSpecimen: View {
  var body: some View {
    AppVerdictChip(verdict: .pass, label: "Well recited", emphasis: .overall)
    AppVerdictChip(verdict: .warn, label: "Nearly there", emphasis: .overall)
    AppVerdictChip(verdict: .fail, label: "Try again", emphasis: .overall)
    HStack(spacing: AppTheme.Spacing.space2) {
      AppVerdictChip(verdict: .pass, label: "Madd · Good")
      AppVerdictChip(verdict: .warn, label: "Ghunnah · Check")
    }
    AppVerdictChip(verdict: .fail, label: "Qalqalah · Missed")
  }
}

#Preview("Light") {
  AppSpecimenSurface { AppVerdictChipSpecimen() }
}

#Preview("Dark") {
  AppSpecimenSurface { AppVerdictChipSpecimen() }
    .preferredColorScheme(.dark)
}
