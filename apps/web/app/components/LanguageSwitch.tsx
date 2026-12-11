'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname } from '../../i18n/navigation';
import { css, cx } from '../../styled-system/css';
import { appButton } from '../../styled-system/recipes';

interface Props {
  className?: string;
}

const linkClass = cx(
  appButton({ variant: 'text' }),
  css({ paddingInline: '3', textStyle: 'labelLarge' })
);

// The link also sets the locale cookie, so the next visit to `/` opens the
// chosen language.
export function LanguageSwitch({ className }: Props) {
  const locale = useLocale();
  const pathname = usePathname() ?? '/';
  const t = useTranslations('nav');
  const target = locale === 'ar' ? 'en' : 'ar';

  return (
    <Link
      href={pathname}
      locale={target}
      lang={target}
      hrefLang={target}
      className={cx(linkClass, className)}
    >
      {t('otherLanguage')}
    </Link>
  );
}
