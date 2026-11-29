import { getLocale, getTranslations } from 'next-intl/server';
import { getCurrentSession } from '../../../lib/session';
import { fetchSurahs } from '../../../actions';
import { PageFrame } from '../../../components/PageFrame';
import { ArabicSurahNames } from '../../../components/SurahNames';
import { HistoryList } from './HistoryList';

export const dynamic = 'force-dynamic';

// Saved attempts keep only the surah's transliteration, so the Arabic page
// reads the Arabic names from the surah list. Without it, the rows keep the
// transliteration.
const arabicSurahNames = async (locale: string): Promise<Record<string, string>> => {
  if (locale !== 'ar') return {};
  try {
    const surahs = await fetchSurahs();
    return Object.fromEntries(surahs.map((s) => [s.id, s.nameAr]));
  } catch {
    return {};
  }
};

export default async function HistoryPage() {
  const locale = await getLocale();
  const [session, t, names] = await Promise.all([
    getCurrentSession(),
    getTranslations('history'),
    arabicSurahNames(locale)
  ]);
  return (
    <PageFrame title={t('title')}>
      <ArabicSurahNames names={names}>
        <HistoryList signedIn={session !== null} />
      </ArabicSurahNames>
    </PageFrame>
  );
}
