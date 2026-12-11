import { getDatabasePool } from '../infra/storage.js';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type SuggestionReason = 'short_unpracticed' | 'short_low_score' | 'fallback';

export interface SuggestedSurah {
  surahId: string;
  reason: SuggestionReason;
}

export interface SuggestionResponse {
  suggested: SuggestedSurah;
  difficulties: Record<string, Difficulty>;
}

export const EASY_AVG_THRESHOLD = 85;
export const MEDIUM_AVG_THRESHOLD = 60;

export const RECENT_ATTEMPT_WINDOW_DAYS = 7;

// Al-Ikhlas: four ayahs and widely known.
export const FALLBACK_SURAH_ID = '112';

export interface AvgScoreRow {
  surahId: string;
  avgScore: number;
}

export interface LastAttemptRow {
  surahId: string;
  latestAt: Date;
}

export interface CandidateSurahRow {
  surahId: string;
  ayahCount: number;
}

export interface SuggestionInputs {
  avgScores: AvgScoreRow[];
  lastAttempts: LastAttemptRow[];
  shortMeccan: CandidateSurahRow[];
  now: Date;
}

const bucketDifficulty = (avg: number): Difficulty => {
  if (avg >= EASY_AVG_THRESHOLD) return 'easy';
  if (avg >= MEDIUM_AVG_THRESHOLD) return 'medium';
  return 'hard';
};

export const composeSuggestion = (inputs: SuggestionInputs): SuggestionResponse => {
  const { avgScores, lastAttempts, shortMeccan, now } = inputs;

  const avgBySurah = new Map<string, number>();
  for (const row of avgScores) {
    avgBySurah.set(row.surahId, row.avgScore);
  }

  const lastBySurah = new Map<string, Date>();
  for (const row of lastAttempts) {
    lastBySurah.set(row.surahId, row.latestAt);
  }

  const cutoff = new Date(now.getTime() - RECENT_ATTEMPT_WINDOW_DAYS * 24 * 60 * 60 * 1000);

  const unpracticed: CandidateSurahRow[] = [];
  const lapsed: CandidateSurahRow[] = [];

  for (const surah of shortMeccan) {
    const last = lastBySurah.get(surah.surahId);
    if (!last) {
      unpracticed.push(surah);
    } else if (last < cutoff) {
      lapsed.push(surah);
    }
  }

  const difficulties: Record<string, Difficulty> = {};
  for (const [surahId, avg] of avgBySurah) {
    difficulties[surahId] = bucketDifficulty(avg);
  }

  if (unpracticed.length > 0) {
    // So the same user gets the same suggestion on every load.
    unpracticed.sort((a, b) => Number(a.surahId) - Number(b.surahId));
    return {
      suggested: { surahId: unpracticed[0].surahId, reason: 'short_unpracticed' },
      difficulties
    };
  }

  if (lapsed.length > 0) {
    lapsed.sort((a, b) => {
      const aAvg = avgBySurah.get(a.surahId) ?? Number.POSITIVE_INFINITY;
      const bAvg = avgBySurah.get(b.surahId) ?? Number.POSITIVE_INFINITY;
      if (aAvg !== bAvg) return aAvg - bAvg;
      return Number(a.surahId) - Number(b.surahId);
    });
    return {
      suggested: { surahId: lapsed[0].surahId, reason: 'short_low_score' },
      difficulties
    };
  }

  return {
    suggested: { surahId: FALLBACK_SURAH_ID, reason: 'fallback' },
    difficulties
  };
};

const fetchAvgScores = async (userId: string): Promise<AvgScoreRow[]> => {
  const pool = getDatabasePool();
  if (!pool) return [];
  const result = await pool.query(
    `
    SELECT surah_id, AVG(score)::float8 AS avg_score
    FROM best_scores
    WHERE user_id = $1
    GROUP BY surah_id
    `,
    [userId]
  );
  return result.rows.map((row) => ({
    surahId: row.surah_id,
    avgScore: Number(row.avg_score)
  }));
};

const fetchLastAttempts = async (userId: string): Promise<LastAttemptRow[]> => {
  const pool = getDatabasePool();
  if (!pool) return [];
  const result = await pool.query(
    `
    SELECT surah_id, MAX(created_at) AS latest_at
    FROM practice_attempts
    WHERE user_id = $1
    GROUP BY surah_id
    `,
    [userId]
  );
  return result.rows.map((row) => ({
    surahId: row.surah_id,
    latestAt: new Date(row.latest_at)
  }));
};

const fetchShortMeccanSurahs = async (): Promise<CandidateSurahRow[]> => {
  const pool = getDatabasePool();
  if (!pool) return [];
  // best_scores and practice_attempts store surah_id as TEXT.
  const result = await pool.query(
    `
    SELECT id::text AS surah_id, ayah_count
    FROM surahs
    WHERE revelation_place = 'Mecca' AND ayah_count <= 10
    `
  );
  return result.rows.map((row) => ({
    surahId: row.surah_id,
    ayahCount: row.ayah_count
  }));
};

export const getSuggestion = async (userId: string): Promise<SuggestionResponse> => {
  const [avgScores, lastAttempts, shortMeccan] = await Promise.all([
    fetchAvgScores(userId),
    fetchLastAttempts(userId),
    fetchShortMeccanSurahs()
  ]);
  return composeSuggestion({
    avgScores,
    lastAttempts,
    shortMeccan,
    now: new Date()
  });
};
