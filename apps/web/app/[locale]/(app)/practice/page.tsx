import { getLocale } from 'next-intl/server';
import { redirect } from '../../../../i18n/navigation';

interface SearchParams {
  surah?: string;
  ayah?: string;
}

// Redirects /practice?surah=1&ayah=2 links to /practice/1/2. Bare /practice
// opens Al-Fatihah 1:1, as on iOS.
export default async function LegacyPracticeRedirect({
  searchParams
}: {
  searchParams: Promise<SearchParams>;
}) {
  const locale = await getLocale();
  const { surah, ayah } = await searchParams;
  const ayahNumber = Number(ayah ?? '1');
  if (!surah || !Number.isFinite(ayahNumber) || ayahNumber <= 0) {
    redirect({ href: '/practice/1/1', locale });
  }
  redirect({ href: `/practice/${surah}/${ayahNumber}`, locale });
}
