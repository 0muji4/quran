// Apart from actions.ts ('use server') and storage.ts ('use client') to avoid
// an import cycle.

export interface LastPracticed {
  surahId: string;
  ayahNumber: number;
  surahNameEn: string;
  surahNameAr: string;
  ayahCount: number;
  practicedAt: string;
}

export interface BestScoreEntry {
  score: number;
  achievedAt: string;
}

export type BestScores = Record<string, BestScoreEntry>;

export interface Attempt {
  id: string;
  surahId: string;
  surahNameEn: string;
  ayahNumber: number;
  score: number | null;
  jobId: string;
  createdAt: string;
  status: 'COMPLETED' | 'FAILED';
  durationMs?: number | null;
}
