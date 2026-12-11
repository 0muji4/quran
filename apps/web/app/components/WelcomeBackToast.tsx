'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { usePathname, useRouter } from '../../i18n/navigation';
import { Toast } from './Toast';

// The caller wraps this in <Suspense>: useSearchParams makes the component
// client-rendered, and the boundary keeps the rest of AppShell on the server.
function WelcomeBackToastInner() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const welcomeBack = searchParams.get('welcome-back') === '1';
  const [visible, setVisible] = useState(welcomeBack);
  const [prevWelcomeBack, setPrevWelcomeBack] = useState(welcomeBack);
  const t = useTranslations('auth.welcomeBack');

  if (welcomeBack !== prevWelcomeBack) {
    setPrevWelcomeBack(welcomeBack);
    setVisible(welcomeBack);
  }

  useEffect(() => {
    if (!visible && welcomeBack) {
      const next = new URLSearchParams(searchParams);
      next.delete('welcome-back');
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    }
  }, [visible, welcomeBack, pathname, router, searchParams]);

  const onDismiss = useCallback(() => setVisible(false), []);

  if (!welcomeBack || !visible) return null;

  return (
    <Toast
      id="welcome-back"
      title={t('title')}
      body={t('body')}
      dismissLabel={t('dismiss')}
      onDismiss={onDismiss}
    />
  );
}

export function WelcomeBackToast() {
  return (
    <Suspense fallback={null}>
      <WelcomeBackToastInner />
    </Suspense>
  );
}
