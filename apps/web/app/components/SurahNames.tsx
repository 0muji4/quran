'use client';

import { createContext, use, useCallback, type ReactNode } from 'react';
import { useLocale } from 'next-intl';

// Saved attempts keep only the surah's transliteration. A page that lists
// them on the Arabic pages provides the Arabic names, keyed by surah id.
const ArabicNamesContext = createContext<Readonly<Record<string, string>>>({});

export function ArabicSurahNames({
  names,
  children
}: {
  names: Readonly<Record<string, string>>;
  children: ReactNode;
}) {
  return <ArabicNamesContext value={names}>{children}</ArabicNamesContext>;
}

interface NamedSurah {
  id: string;
  nameEn: string;
  nameAr?: string;
}

/**
 * Names a surah in the page's language: the Arabic name on the Arabic pages,
 * the transliteration elsewhere. Without an Arabic name it falls back to the
 * transliteration.
 */
export function useSurahName(): (surah: NamedSurah) => string {
  const locale = useLocale();
  const arabicNames = use(ArabicNamesContext);
  return useCallback(
    (surah: NamedSurah) =>
      locale === 'ar' ? (surah.nameAr ?? arabicNames[surah.id] ?? surah.nameEn) : surah.nameEn,
    [locale, arabicNames]
  );
}
