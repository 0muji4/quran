'use client';

import { useTranslations } from 'next-intl';
import { Link } from '../../../../../i18n/navigation';
import { css, cx } from '../../../../../styled-system/css';
import { appButton } from '../../../../../styled-system/recipes';
import { fullRowClass } from './ResultFrame';

interface Props {
  surahId: string;
  surahName: string;
  ayahNumber: number;
  totalAyahs: number;
}

const rowClass = cx(
  fullRowClass,
  css({ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '2' })
);

const actionClass = css({ flex: '[1 1 100%]', medium: { flex: '[0 0 auto]' } });

export function ActionRow({ surahId, surahName, ayahNumber, totalAyahs }: Props) {
  const t = useTranslations('result.action');
  const tryAgainHref = `/practice/${surahId}/${ayahNumber}`;
  const isLastAyah = ayahNumber >= totalAyahs;
  // The surah name travels in the URL, so the toast needs no surah list.
  const continueHref = isLastAyah
    ? `/?completed=${encodeURIComponent(surahName)}`
    : `/practice/${surahId}/${ayahNumber + 1}`;
  const continueLabel = isLastAyah ? t('finish') : t('continue', { next: ayahNumber + 1 });

  return (
    <div className={rowClass}>
      <Link href={tryAgainHref} className={cx(appButton({ variant: 'outlined' }), actionClass)}>
        {t('tryAgain')}
      </Link>
      <Link href={continueHref} className={cx(appButton({ variant: 'filled' }), actionClass)}>
        {continueLabel}
      </Link>
    </div>
  );
}
