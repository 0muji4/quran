import { getLocale } from 'next-intl/server';
import { redirect } from '../../../../../../i18n/navigation';

interface SearchParams {
  surah?: string;
  ayah?: string;
}

interface RouteParams {
  jobId: string;
}

// Redirects /practice/result/<jobId>?surah=1&ayah=2. Without surah and ayah
// there is no way back to the canonical path, so it goes to the library.
export default async function LegacyResultRedirect({
  params,
  searchParams
}: {
  params: Promise<RouteParams>;
  searchParams: Promise<SearchParams>;
}) {
  const locale = await getLocale();
  const { jobId } = await params;
  const { surah, ayah } = await searchParams;
  const ayahNumber = Number(ayah ?? '');
  if (!surah || !Number.isFinite(ayahNumber) || ayahNumber <= 0) {
    redirect({ href: '/', locale });
  }
  redirect({ href: `/practice/${surah}/${ayahNumber}/result/${jobId}`, locale });
}
