import { hasLocale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { routing } from '../../i18n/routing';

// The `meta` messages in the page's language, for a generateMetadata.
export const getMetaTranslations = async (params: Promise<{ locale: string }>) => {
  const { locale } = await params;
  return getTranslations({
    locale: hasLocale(routing.locales, locale) ? locale : routing.defaultLocale,
    namespace: 'meta'
  });
};
