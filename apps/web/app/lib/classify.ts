import type { SurahSummary } from './types';
import type { LastPracticed } from './storage';

// The BFF's difficulty values, which are also the message keys under
// `library.difficulty`.
export type Difficulty = 'easy' | 'medium' | 'hard';

// Must match apps/bff/src/me/suggestions.ts.
export type BffDifficulty = Difficulty;
export type BffSuggestionReason = 'short_unpracticed' | 'short_low_score' | 'fallback';
export interface BffSuggestionResponse {
  suggested: { surahId: string; reason: BffSuggestionReason };
  difficulties: Record<string, BffDifficulty>;
}

const SUGGESTED_FALLBACK_ID = '112'; // Al-Ikhlas

const isMeccan = (s: SurahSummary): boolean => /mecc/i.test(s.revelationPlace);

const heuristicDifficulty = (surah: SurahSummary): Difficulty => {
  if (surah.ayahCount <= 10) return 'easy';
  if (surah.ayahCount <= 30) return 'medium';
  return 'hard';
};

export const difficultyOf = (
  surah: SurahSummary,
  difficulties?: Record<string, BffDifficulty>
): Difficulty => {
  const bff = difficulties?.[surah.id];
  if (bff) return bff;
  return heuristicDifficulty(surah);
};

// Never null for a non-empty list.
export const pickSuggestion = (
  surahs: SurahSummary[],
  lastPracticed: LastPracticed | null,
  suggestedSurahId?: string
): SurahSummary | null => {
  if (surahs.length === 0) return null;

  if (suggestedSurahId) {
    const bffPick = surahs.find((s) => s.id === suggestedSurahId);
    if (bffPick) return bffPick;
  }

  const continuingId = lastPracticed?.surahId;
  const candidates = surahs.filter(
    (s) => s.id !== continuingId && isMeccan(s) && s.ayahCount <= 10
  );
  if (candidates.length > 0) {
    const fatihahFirst = candidates.find((s) => s.id === SUGGESTED_FALLBACK_ID);
    return fatihahFirst ?? candidates[0];
  }
  return surahs.find((s) => s.id === SUGGESTED_FALLBACK_ID) ?? surahs[0];
};

// How long ago a practice was, in the unit the UI names it by. A week or
// more is shown as a date.
export type Elapsed =
  | { unit: 'justNow' }
  | { unit: 'minutesAgo' | 'hoursAgo' | 'daysAgo'; count: number }
  | { unit: 'yesterday' }
  | { unit: 'date' };

export const elapsedSince = (date: Date, now: Date): Elapsed => {
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  const diffHour = Math.floor(diffMs / 3_600_000);
  const diffDay = Math.floor(diffMs / 86_400_000);
  if (diffMin < 1) return { unit: 'justNow' };
  if (diffMin < 60) return { unit: 'minutesAgo', count: diffMin };
  if (diffHour < 24) return { unit: 'hoursAgo', count: diffHour };
  if (diffDay === 1) return { unit: 'yesterday' };
  if (diffDay < 7) return { unit: 'daysAgo', count: diffDay };
  return { unit: 'date' };
};
