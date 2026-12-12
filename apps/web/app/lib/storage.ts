'use client';

import {
  fetchAttemptsFromBff,
  fetchBestScoresFromBff,
  fetchLastPracticedFromBff,
  postAttemptToBff,
  putBestScoreToBff,
  putLastPracticedToBff
} from '../actions';
import type { Attempt, BestScoreEntry, BestScores, LastPracticed } from './storage-types';

export type { Attempt, BestScoreEntry, BestScores, LastPracticed };

const KEY_LAST = 'tilawah:last-practiced';
const KEY_BEST = 'tilawah:best-scores';
const KEY_HIST = 'tilawah:recent-attempts';

const HISTORY_LIMIT = 50;

// Getters run on render, so refreshes are throttled per key.
const REFRESH_INTERVAL_MS = 30_000;
const lastRefreshedAt = new Map<string, number>();

// Logged, so a BFF that rejects every write is visible.
const logBffFailure =
  (operation: string) =>
  (error: unknown): void => {
    console.error(`[storage] ${operation} BFF write failed`, error);
  };

// While false, reads return empty and writes are dropped. refreshAllFromBff and
// clearLocalCache bypass it.
let _signedIn = false;

export const setSignedInGate = (signedIn: boolean): void => {
  _signedIn = signedIn;
};

const isBrowser = (): boolean =>
  typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';

const readJson = <T>(key: string): T | null => {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
};

const writeJson = (key: string, value: unknown): void => {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota exceeded / privacy mode — fail silently */
  }
};

const removeKey = (key: string): void => {
  if (!isBrowser()) return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
};

const shouldRefresh = (key: string): boolean => {
  const last = lastRefreshedAt.get(key) ?? 0;
  return Date.now() - last >= REFRESH_INTERVAL_MS;
};

const markRefreshed = (key: string): void => {
  lastRefreshedAt.set(key, Date.now());
};

// Errors are ignored: the cache is the fallback and the next call retries.
const refreshLastPracticed = async (): Promise<void> => {
  if (!_signedIn) return;
  if (!shouldRefresh(KEY_LAST)) return;
  markRefreshed(KEY_LAST);
  try {
    const value = await fetchLastPracticedFromBff();
    if (value) writeJson(KEY_LAST, value);
    else removeKey(KEY_LAST);
  } catch {
    /* ignore; cache stays as the fallback */
  }
};

const refreshBestScores = async (): Promise<void> => {
  if (!_signedIn) return;
  if (!shouldRefresh(KEY_BEST)) return;
  markRefreshed(KEY_BEST);
  try {
    const value = await fetchBestScoresFromBff();
    writeJson(KEY_BEST, value);
  } catch {
    /* ignore */
  }
};

const refreshRecentAttempts = async (): Promise<void> => {
  if (!_signedIn) return;
  if (!shouldRefresh(KEY_HIST)) return;
  markRefreshed(KEY_HIST);
  try {
    const attempts = await fetchAttemptsFromBff(HISTORY_LIMIT);
    writeJson(KEY_HIST, { attempts });
  } catch {
    /* ignore */
  }
};

// Sets the gate before the React tree re-renders and skips the throttle, so the
// first paint after sign-in has fresh data.
export const refreshAllFromBff = async (): Promise<void> => {
  setSignedInGate(true);
  lastRefreshedAt.clear();
  await Promise.allSettled([refreshLastPracticed(), refreshBestScores(), refreshRecentAttempts()]);
};

// So one account's data never shows in the next session.
export const clearLocalCache = (): void => {
  removeKey(KEY_LAST);
  removeKey(KEY_BEST);
  removeKey(KEY_HIST);
  lastRefreshedAt.clear();
};

export const getLastPracticed = (): LastPracticed | null => {
  if (!_signedIn) return null;
  void refreshLastPracticed();
  return readJson<LastPracticed>(KEY_LAST);
};

export const setLastPracticed = (entry: LastPracticed): void => {
  if (!_signedIn) return;
  writeJson(KEY_LAST, entry);
  markRefreshed(KEY_LAST);
  void putLastPracticedToBff(entry).catch(logBffFailure('setLastPracticed'));
};

export const getBestScores = (): BestScores => {
  if (!_signedIn) return {};
  void refreshBestScores();
  return readJson<BestScores>(KEY_BEST) ?? {};
};

const bestScoreKey = (surahId: string, ayahNumber: number): string => `${surahId}:${ayahNumber}`;

export const getBestScore = (surahId: string, ayahNumber: number): BestScoreEntry | null => {
  const all = getBestScores();
  return all[bestScoreKey(surahId, ayahNumber)] ?? null;
};

export const getBestScoreForSurah = (surahId: string): number | null => {
  const all = getBestScores();
  const prefix = `${surahId}:`;
  let max: number | null = null;
  for (const [k, v] of Object.entries(all)) {
    if (k.startsWith(prefix)) {
      max = max === null ? v.score : Math.max(max, v.score);
    }
  }
  return max;
};

export const recordBestScore = (surahId: string, ayahNumber: number, score: number): void => {
  if (!_signedIn) return;
  const all = readJson<BestScores>(KEY_BEST) ?? {};
  const key = bestScoreKey(surahId, ayahNumber);
  const existing = all[key];
  if (existing && existing.score >= score) return;

  const entry: BestScoreEntry = { score, achievedAt: new Date().toISOString() };
  all[key] = entry;
  writeJson(KEY_BEST, all);
  markRefreshed(KEY_BEST);
  void putBestScoreToBff(surahId, ayahNumber, entry).catch(logBffFailure('recordBestScore'));
};

export const getRecentAttempts = (limit = HISTORY_LIMIT): Attempt[] => {
  if (!_signedIn) return [];
  void refreshRecentAttempts();
  const log = readJson<{ attempts: Attempt[] }>(KEY_HIST);
  if (!log?.attempts) return [];
  return log.attempts.slice(0, limit);
};

export const recordAttempt = (attempt: Attempt): void => {
  if (!_signedIn) return;
  const existing = readJson<{ attempts: Attempt[] }>(KEY_HIST)?.attempts ?? [];
  const next = [attempt, ...existing].slice(0, HISTORY_LIMIT);
  writeJson(KEY_HIST, { attempts: next });
  markRefreshed(KEY_HIST);
  void postAttemptToBff(attempt).catch(logBffFailure('recordAttempt'));
};

export const getAttemptsForToday = (surahId: string, ayahNumber: number): Attempt[] => {
  const todayKey = new Date().toDateString();
  return getRecentAttempts(HISTORY_LIMIT).filter((a) => {
    if (a.surahId !== surahId || a.ayahNumber !== ayahNumber) return false;
    const at = new Date(a.createdAt);
    if (Number.isNaN(at.getTime())) return false;
    return at.toDateString() === todayKey;
  });
};
