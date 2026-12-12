'use client';

import { useTranslations } from 'next-intl';
import { useStoredValue } from '../../../hooks/useLocalStorageState';
import { getRecentAttempts } from '../../../lib/storage';
import { computeHistoryStats } from '../history/historyStats';
import { badgeClass } from './badgeStyles';

const readStreakDays = (): number => computeHistoryStats(getRecentAttempts()).streakDays;

// Computed from localStorage with computeHistoryStats, so it matches the
// History tile. Empty on first paint to avoid a hydration mismatch.
export function StreakBadge() {
  const t = useTranslations('profile.header');
  const [days] = useStoredValue<number | null>(readStreakDays, null);

  if (days === null || days <= 0) return null;

  return (
    <span className={badgeClass}>
      {/* Isolated, so it keeps its order in right-to-left text. */}
      <bdi>{t('streak', { days })}</bdi>
    </span>
  );
}
