import type { ReactNode } from 'react';
import { getTranslations } from 'next-intl/server';
import { AppShell } from '../../components/AppShell';
import { getCurrentSession } from '../../lib/session';

export default async function AppGroupLayout({ children }: { children: ReactNode }) {
  const [session, t] = await Promise.all([getCurrentSession(), getTranslations('nav')]);
  return (
    <AppShell session={session} skipLinkLabel={t('skipToContent')}>
      {children}
    </AppShell>
  );
}
