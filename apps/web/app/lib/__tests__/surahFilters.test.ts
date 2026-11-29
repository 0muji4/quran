import { describe, it, expect } from 'vitest';
import type { SurahSummary } from '../types';
import { SHORT_AYAH_CUTOFF, countByRevelation, matchesRevelationFilter } from '../surahFilters';

const surah = (ayahCount: number): SurahSummary => ({
  id: String(ayahCount),
  nameAr: '',
  nameEn: `Surah ${ayahCount}`,
  ayahCount,
  revelationPlace: 'Meccan'
});

describe('the Short filter', () => {
  it('uses the same cutoff as Android', () => {
    expect(SHORT_AYAH_CUTOFF).toBe(20);
  });

  it('includes a surah of exactly the cutoff', () => {
    expect(matchesRevelationFilter(surah(20), 'short')).toBe(true);
  });

  it('excludes a surah one ayah longer than the cutoff', () => {
    expect(matchesRevelationFilter(surah(21), 'short')).toBe(false);
  });

  it('counts the surahs the chip lists', () => {
    expect(countByRevelation([surah(4), surah(19), surah(20), surah(21)]).short).toBe(3);
  });
});
