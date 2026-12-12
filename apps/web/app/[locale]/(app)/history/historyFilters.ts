import type { Attempt } from '../../../lib/storage';

export type HistoryFilter = { kind: 'all' } | { kind: 'surah'; id: string; nameEn: string };

export const ALL_FILTER: HistoryFilter = { kind: 'all' };

// Fits the chip row on narrow phones. Matches iOS
// HistoryViewModel.filterOptions.
const MAX_SURAH_CHIPS = 4;

export const filterKey = (filter: HistoryFilter): string =>
  filter.kind === 'all' ? 'all' : `surah:${filter.id}`;

// `attempts` must be newest first, as getRecentAttempts returns them. Matches
// iOS HistoryViewModel.filterOptions.
export const historyFilterOptions = (attempts: Attempt[]): HistoryFilter[] => {
  const seen = new Set<string>();
  const result: HistoryFilter[] = [ALL_FILTER];
  for (const attempt of attempts) {
    if (!seen.has(attempt.surahId)) {
      seen.add(attempt.surahId);
      result.push({ kind: 'surah', id: attempt.surahId, nameEn: attempt.surahNameEn });
      if (result.length >= MAX_SURAH_CHIPS + 1) break;
    }
  }
  return result;
};

export const filterAttempts = (attempts: Attempt[], filter: HistoryFilter): Attempt[] => {
  if (filter.kind === 'all') return attempts;
  return attempts.filter((a) => a.surahId === filter.id);
};
