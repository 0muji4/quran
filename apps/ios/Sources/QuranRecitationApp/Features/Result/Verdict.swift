import Foundation

/// Computed here because the server never sets `verdict`. Must match
/// `verdictForScore` in apps/web/app/(app)/practice/result/verdict.ts.
struct VerdictBand: Equatable {
  let badge: String
  let headline: String
  let subhead: String
  let verdict: AppVerdict?
}

func verdictForScore(_ score: Int?) -> VerdictBand {
  guard let score else {
    return VerdictBand(
      badge: localized("result.verdict.awaiting.badge"),
      headline: localized("result.verdict.awaiting.headline"),
      subhead: localized("result.verdict.awaiting.subhead"),
      verdict: nil
    )
  }
  if score >= 90 {
    return VerdictBand(
      badge: localized("result.verdict.mastered.badge"),
      headline: localized("result.verdict.mastered.headline"),
      subhead: localized("result.verdict.mastered.subhead"),
      verdict: .pass
    )
  }
  if score >= 70 {
    return VerdictBand(
      badge: localized("result.verdict.great.badge"),
      headline: localized("result.verdict.great.headline"),
      subhead: localized("result.verdict.great.subhead"),
      verdict: .pass
    )
  }
  if score >= 40 {
    return VerdictBand(
      badge: localized("result.verdict.midway.badge"),
      headline: localized("result.verdict.midway.headline"),
      subhead: localized("result.verdict.midway.subhead"),
      verdict: .warn
    )
  }
  return VerdictBand(
    badge: localized("result.verdict.beginner.badge"),
    headline: localized("result.verdict.beginner.headline"),
    subhead: localized("result.verdict.beginner.subhead"),
    verdict: .fail
  )
}

private func localized(_ key: String) -> String {
  NSLocalizedString(key, bundle: .module, comment: "")
}
