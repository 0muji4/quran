'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { updatePasswordAction } from '../../../actions';
import { AppDialog } from '../../../components/AppDialog';
import { TextField } from '../../../components/AppField';
import { ErrorPanel } from '../../../components/ErrorPanel';
import { useProfileError } from './useProfileError';
import { css, cx } from '../../../../styled-system/css';
import { appButton } from '../../../../styled-system/recipes';
import { actionsClass, formClass } from './dialogStyles';

// Its label lines up with the card's edge.
const triggerClass = cx(
  appButton({ variant: 'text' }),
  css({ flexShrink: 0, marginInlineEnd: '[-12px]' })
);

// "Update" link in the Account & data card. Opens a modal with three
// fields: current password, new password, confirm new password.
// Submits via `updatePasswordAction` → POST /auth/me/password (BFF
// re-verifies the current password server-side; the client checks
// here are UX guards, not security boundaries).
export function UpdatePasswordButton() {
  const t = useTranslations('profile.password');
  const errorMessage = useProfileError();
  const tDialog = useTranslations('profile.dialog');
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Wipe drafts on every open so a Cancel → reopen never leaves a
  // stale current/new password sitting in component state.
  const openDialog = (): void => {
    setCurrent('');
    setNext('');
    setConfirm('');
    setError(null);
    setOpen(true);
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    setError(null);

    if (current.length === 0) {
      setError(t('currentRequired'));
      return;
    }
    if (next.length < 8) {
      setError(t('tooShort'));
      return;
    }
    if (next !== confirm) {
      setError(t('mismatch'));
      return;
    }
    if (next === current) {
      setError(t('same'));
      return;
    }

    startTransition(async () => {
      try {
        const result = await updatePasswordAction({ currentPassword: current, newPassword: next });
        if (!result.ok) {
          setError(errorMessage(result.code, t('failed')));
          return;
        }
        setOpen(false);
      } catch {
        setError(t('failed'));
      }
    });
  };

  return (
    <>
      <button
        type="button"
        className={triggerClass}
        onClick={openDialog}
        aria-haspopup="dialog"
        aria-label={t('triggerAriaLabel')}
      >
        {t('trigger')}
      </button>
      {open && (
        <AppDialog title={t('title')} onClose={() => setOpen(false)}>
          <form className={formClass} onSubmit={onSubmit} noValidate>
            {error && <ErrorPanel>{error}</ErrorPanel>}

            <TextField
              id="pw-current"
              label={t('currentLabel')}
              type="password"
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              disabled={pending}
              required
            />

            <TextField
              id="pw-new"
              label={t('newLabel')}
              helper={t('newHelper')}
              type="password"
              autoComplete="new-password"
              minLength={8}
              value={next}
              onChange={(e) => setNext(e.target.value)}
              disabled={pending}
              required
            />

            <TextField
              id="pw-confirm"
              label={t('confirmLabel')}
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              disabled={pending}
              required
            />

            <div className={actionsClass}>
              <button
                type="button"
                className={appButton({ variant: 'text' })}
                onClick={() => setOpen(false)}
                disabled={pending}
              >
                {tDialog('cancel')}
              </button>
              <button type="submit" className={appButton({ variant: 'filled' })} disabled={pending}>
                {pending ? t('submitting') : t('submit')}
              </button>
            </div>
          </form>
        </AppDialog>
      )}
    </>
  );
}
