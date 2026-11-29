import { useCallback } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { elapsedSince } from '../lib/classify';
import { numberingSystemFor } from '../lib/numbers';

// Formats when a practice happened, such as "5 min ago" or "yesterday",
// in the page's language. Empty for a value that is not a date.
export function usePracticedAt(): (iso: string) => string {
  const t = useTranslations('time');
  const locale = useLocale();
  return useCallback(
    (iso: string) => {
      const date = new Date(iso);
      if (Number.isNaN(date.getTime())) return '';
      const elapsed = elapsedSince(date, new Date());
      switch (elapsed.unit) {
        case 'justNow':
        case 'yesterday':
          return t(elapsed.unit);
        case 'minutesAgo':
        case 'hoursAgo':
        case 'daysAgo':
          return t(elapsed.unit, { count: elapsed.count });
        case 'date':
          return new Intl.DateTimeFormat(locale, {
            numberingSystem: numberingSystemFor(locale)
          }).format(date);
      }
    },
    [t, locale]
  );
}
