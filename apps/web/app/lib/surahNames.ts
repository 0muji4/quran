// The Arabic pages name a surah by its Arabic name; the others by its
// transliteration (#694).
export interface SurahNames {
  nameEn: string;
  nameAr: string;
}

export const surahNameFor = (surah: SurahNames, locale: string): string =>
  locale === 'ar' ? surah.nameAr : surah.nameEn;
