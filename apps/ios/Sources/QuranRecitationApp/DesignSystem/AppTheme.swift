import CoreText
import SwiftUI

/// The only source file outside `DesignSystem/Generated/` that names a
/// generated type; components and views read tokens through `AppTheme`.
enum AppTheme {
  typealias Colors = TokenColor
  typealias Spacing = TokenSpacing
  typealias Shape = TokenShape

  /// Quran text scales with Dynamic Type by the factor of `body`. Call
  /// `registerFonts()` before the first view uses it.
  enum Typography {
    static let largeTitle = Font.largeTitle
    static let title = Font.title
    static let title2 = Font.title2
    static let title3 = Font.title3
    static let headline = Font.headline
    static let subheadline = Font.subheadline
    static let body = Font.body
    static let callout = Font.callout
    static let footnote = Font.footnote
    static let caption = Font.caption
    static let caption2 = Font.caption2

    static let ayah = Font.custom(quranFontName, size: 34, relativeTo: .body)
    /// An ayah too long for `ayah`, such as 2:255.
    static let ayahLong = Font.custom(quranFontName, size: 28, relativeTo: .body)
    static let ayahNumber = Font.custom(quranFontName, size: 20, relativeTo: .body)

    /// The subset's PostScript name, which `Font.custom` looks it up by.
    static let quranFontName = "TilawahAmiriQuranSubset-Regular"
  }

  /// A Swift package has no `Info.plist` font list, so the font is registered
  /// from `Bundle.module`. Safe to call more than once.
  static func registerFonts() {
    _ = fontRegistration
  }

  private static let fontRegistration: Void = {
    // `.process("Resources")` copies `Resources/Fonts/` to the bundle's top level.
    guard let url = Bundle.module.url(forResource: Typography.quranFontName, withExtension: "ttf")
    else {
      assertionFailure("\(Typography.quranFontName).ttf is missing from the bundle")
      return
    }
    var error: Unmanaged<CFError>?
    if !CTFontManagerRegisterFontsForURL(url as CFURL, .process, &error) {
      assertionFailure("Registering \(url.lastPathComponent) failed: \(String(describing: error?.takeRetainedValue()))")
    }
  }()
}
