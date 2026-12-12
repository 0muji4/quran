import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import localFont from 'next/font/local';
import { notFound } from 'next/navigation';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { routing } from '../../i18n/routing';
import { WebTelemetryInit } from '../telemetry/WebTelemetryInit';
import { getMetaTranslations } from '../lib/metadata';
// Panda's stylesheet declares the cascade layers, so it comes first.
import '../../styled-system/styles.css';
import '../globals.css';

// Self-hosted, subset to the Quran corpus and renamed per the OFL Reserved Font
// Name. UI text uses the system font.
const amiri = localFont({
  src: [
    { path: '../fonts/amiri-quran-subset-regular.woff2', weight: '400', style: 'normal' },
    { path: '../fonts/amiri-quran-subset-bold.woff2', weight: '700', style: 'normal' }
  ],
  variable: '--font-amiri',
  display: 'swap'
});

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const t = await getMetaTranslations(params);
  return { title: t('title'), description: t('description') };
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  return (
    <html lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'} className={amiri.variable}>
      <body suppressHydrationWarning>
        <WebTelemetryInit />
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
