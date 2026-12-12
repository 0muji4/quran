'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { usePathname, useRouter } from '../../../../i18n/navigation';
import { Toast } from '../../../components/Toast';

// Strips ?completed= once the toast is gone, so a refresh does not show it
// again.
export function CompletionToast() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const completed = searchParams.get('completed');
  const [visible, setVisible] = useState(Boolean(completed));
  const [prevCompleted, setPrevCompleted] = useState(completed);
  const t = useTranslations('library.completion');

  // A later completion after a dismissal shows its toast again.
  if (completed !== prevCompleted) {
    setPrevCompleted(completed);
    setVisible(Boolean(completed));
  }

  useEffect(() => {
    if (!visible && completed) {
      const next = new URLSearchParams(searchParams);
      next.delete('completed');
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    }
  }, [visible, completed, pathname, router, searchParams]);

  const onDismiss = useCallback(() => setVisible(false), []);

  if (!completed || !visible) return null;

  return (
    <Toast
      id={completed}
      title={t('title', { surahName: decodeURIComponent(completed) })}
      body={t('body')}
      dismissLabel={t('dismiss')}
      onDismiss={onDismiss}
    />
  );
}
