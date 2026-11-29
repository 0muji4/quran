import type { SurahSummary } from './types';
import type { LastPracticed } from './storage';

// The BFF's difficulty values, which are also the message keys under
// `library.difficulty`.
export type Difficulty = 'easy' | 'medium' | 'hard';

// BFF wire types — mirror apps/bff/src/me/suggestions.ts. Kept here
// rather than imported from a shared package so the Web layer stays
// decoupled from the BFF build graph; the shape is small enough that
// duplicating it is cheaper than threading another workspace dep.
export type BffDifficulty = Difficulty;
export type BffSuggestionReason = 'short_unpracticed' | 'short_low_score' | 'fallback';
export interface BffSuggestionResponse {
  suggested: { surahId: string; reason: BffSuggestionReason };
  difficulties: Record<string, BffDifficulty>;
}

const SUGGESTED_FALLBACK_ID = '112'; // Al-Ikhlas

const isMeccan = (s: SurahSummary): boolean => /mecc/i.test(s.revelationPlace);

// Placeholder bucketing on ayah_count for surahs the BFF has no data on
// (unauthenticated users, or surahs the user has not scored yet).
const heuristicDifficulty = (surah: SurahSummary): Difficulty => {
  if (surah.ayahCount <= 10) return 'easy';
  if (surah.ayahCount <= 30) return 'medium';
  return 'hard';
};

// Per-surah difficulty resolver. Prefer the BFF's per-user signal when
// the user has scored this surah; otherwise fall back to the ayah-count
// placeholder so the UI is never blank.
export const difficultyOf = (
  surah: SurahSummary,
  difficulties?: Record<string, BffDifficulty>
): Difficulty => {
  const bff = difficulties?.[surah.id];
  if (bff) return bff;
  return heuristicDifficulty(surah);
};

// Suggestion resolver.
//
// 1. Prefer the BFF's suggestion when present and resolvable to a surah
//    in `surahs` — the server already knows the user's recent history.
// 2. Otherwise fall back to the deterministic Meccan-short heuristic
//    (filtered by what the user is currently continuing) so guests and
//    BFF-failure modes still see something useful.
// 3. As a last resort return Al-Ikhlas or the first surah, matching
//    the pre-3.3 contract that this function never returns null when
//    the list is non-empty.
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
