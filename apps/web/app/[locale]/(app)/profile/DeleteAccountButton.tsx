'use client';

import { useState, useTransition, type FormEvent, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '../../../../i18n/navigation';
import { deleteAccountAction } from '../../../actions';
import { clearLocalCache } from '../../../lib/storage';
import { AppDialog } from '../../../components/AppDialog';
import { TextField } from '../../../components/AppField';
import { ErrorPanel } from '../../../components/ErrorPanel';
import { useProfileError } from './useProfileError';
import { css, cx } from '../../../../styled-system/css';
import { appButton } from '../../../../styled-system/recipes';
import { actionsClass, bodyClass, formClass } from './dialogStyles';

const triggerClass = cx(appButton({ variant: 'text' }), css({ color: 'error' }));

const noticeClass = css({
  margin: '0',
  paddingBlock: '3',
  paddingInline: '4',
  borderRadius: 'medium',
  background: 'surfaceContainerHighest',
  textStyle: 'bodyMedium'
});

const CONFIRM_PHRASE = 'DELETE';

const strong = (chunks: ReactNode) => <strong>{chunks}</strong>;

// Type-to-confirm modal for account deletion per ADR-0024. The 30-day
// grace window message lives inline so the user can't miss it — and
// the same copy doubles as the reactivation promise (sign in again to
// restore).
export function DeleteAccountButton() {
  const t = useTranslations('profile.delete');
  const errorMessage = useProfileError();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const openDialog = (): void => {
    setConfirmText('');
    setError(null);
    setOpen(true);
  };

  const canConfirm = confirmText === CONFIRM_PHRASE && !pending;

  const onSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    setError(null);
    if (confirmText !== CONFIRM_PHRASE) {
      setError(t('confirmRequired', { phrase: CONFIRM_PHRASE }));
      return;
    }
    startTransition(async () => {
      try {
        const result = await deleteAccountAction();
        if (!result.ok) {
          setError(errorMessage(result.code, t('failed')));
          return;
        }
        // The auth cookies are gone server-side; the local cache still
        // holds the previous user's attempts / best scores. Drop it
        // before navigating so the signed-out shell does not render
        // stale data.
        clearLocalCache();
        router.replace('/');
        router.refresh();
      } catch {
        setError(t('failed'));
      }
    });
  };

  return (
    <>
      <button type="button" className={triggerClass} onClick={openDialog} aria-haspopup="dialog">
        {t('trigger')}
      </button>
      {open && (
        <AppDialog title={t('title')} onClose={() => setOpen(false)}>
          <form className={formClass} onSubmit={onSubmit} noValidate>
            <p className={bodyClass}>{t('body')}</p>

            <p className={noticeClass}>{t.rich('notice', { strong })}</p>

            {error && <ErrorPanel>{error}</ErrorPanel>}

            <TextField
              id="delete-confirm"
              label={t.rich('confirmLabel', { strong, phrase: CONFIRM_PHRASE })}
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              disabled={pending}
            />

            <div className={actionsClass}>
              <button
                type="button"
                className={appButton({ variant: 'text' })}
                onClick={() => setOpen(false)}
                disabled={pending}
              >
                {t('keep')}
              </button>
              <button
                type="submit"
                className={appButton({ variant: 'error' })}
                disabled={!canConfirm}
              >
                {pending ? t('submitting') : t('submit')}
              </button>
            </div>
          </form>
        </AppDialog>
      )}
    </>
  );
}
