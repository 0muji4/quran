import { defineRouting } from 'next-intl/routing';

// A path without a locale goes to the language the user last chose (the locale
// cookie), or to `en`. The proxy hides Accept-Language, so the browser's
// language is never guessed from. `en` is the source of truth for messages.
export const routing = defineRouting({
  locales: ['en', 'ar'],
  defaultLocale: 'en',
  localePrefix: 'always'
});
