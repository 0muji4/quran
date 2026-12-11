import { useMemo } from 'react';
import { useLocale } from 'next-intl';
import { numberFormats, type NumberFormats } from '../lib/numbers';

export function useNumbers(): NumberFormats {
  const locale = useLocale();
  return useMemo(() => numberFormats(locale), [locale]);
}
