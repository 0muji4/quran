import { useMemo } from 'react';
import { useLocale } from 'next-intl';
import { numberFormats, type NumberFormats } from '../lib/numbers';

/** Number formatters for the page's language and digits. */
export function useNumbers(): NumberFormats {
  const locale = useLocale();
  return useMemo(() => numberFormats(locale), [locale]);
}
