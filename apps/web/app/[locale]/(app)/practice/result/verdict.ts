export type VerdictKind = 'awaiting' | 'mastered' | 'great' | 'midway' | 'beginner';

export const verdictForScore = (score: number | null): VerdictKind => {
  if (score === null || Number.isNaN(score)) return 'awaiting';
  if (score >= 90) return 'mastered';
  if (score >= 70) return 'great';
  if (score >= 40) return 'midway';
  return 'beginner';
};

export type VerdictTone = 'pass' | 'warn' | 'fail' | 'neutral';

export const toneForVerdict = (verdict: VerdictKind): VerdictTone => {
  switch (verdict) {
    case 'mastered':
    case 'great':
      return 'pass';
    case 'midway':
      return 'warn';
    case 'beginner':
      return 'fail';
    case 'awaiting':
      return 'neutral';
  }
};
