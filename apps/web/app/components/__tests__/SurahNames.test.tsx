import { describe, expect, it } from 'vitest';
import type { ReactNode } from 'react';
import { renderHook } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { ArabicSurahNames, useSurahName } from '../SurahNames';
import messages from '../../../messages/en.json';

const nameIn = (locale: 'en' | 'ar', names: Record<string, string> = {}) =>
  renderHook(() => useSurahName(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <NextIntlClientProvider locale={locale} messages={messages}>
        <ArabicSurahNames names={names}>{children}</ArabicSurahNames>
      </NextIntlClientProvider>
    )
  }).result.current;

describe('useSurahName', () => {
  const fatihah = { id: '1', nameEn: 'Al-Fatihah', nameAr: 'الفاتحة' };

  it('names a surah by its transliteration on the English pages', () => {
    expect(nameIn('en')(fatihah)).toBe('Al-Fatihah');
  });

  it('names a surah by its Arabic name on the Arabic pages', () => {
    expect(nameIn('ar')(fatihah)).toBe('الفاتحة');
  });

  it('finds the Arabic name of a saved attempt by its surah id', () => {
    expect(nameIn('ar', { '1': 'الفاتحة' })({ id: '1', nameEn: 'Al-Fatihah' })).toBe('الفاتحة');
  });

  it('keeps the transliteration when no Arabic name is known', () => {
    expect(nameIn('ar')({ id: '1', nameEn: 'Al-Fatihah' })).toBe('Al-Fatihah');
  });
});
