import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { LanguageSwitch } from '../LanguageSwitch';
import en from '../../../messages/en.json';
import ar from '../../../messages/ar.json';

vi.mock('../../../i18n/navigation', () => ({
  // The real Link prefixes the href with the locale.
  Link: ({
    children,
    href,
    locale,
    ...props
  }: {
    children: ReactNode;
    href: string;
    locale: string;
  }) => (
    <a href={`/${locale}${href}`} {...props}>
      {children}
    </a>
  ),
  usePathname: () => '/history'
}));

afterEach(cleanup);

describe('LanguageSwitch', () => {
  it('links an English page to the same page in Arabic, named in Arabic', () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <LanguageSwitch />
      </NextIntlClientProvider>
    );

    const link = screen.getByRole('link', { name: 'العربية' });
    expect(link).toHaveAttribute('href', '/ar/history');
    expect(link).toHaveAttribute('lang', 'ar');
  });

  it('links an Arabic page to the same page in English, named in English', () => {
    render(
      <NextIntlClientProvider locale="ar" messages={ar}>
        <LanguageSwitch />
      </NextIntlClientProvider>
    );

    const link = screen.getByRole('link', { name: 'English' });
    expect(link).toHaveAttribute('href', '/en/history');
    expect(link).toHaveAttribute('lang', 'en');
  });
});
