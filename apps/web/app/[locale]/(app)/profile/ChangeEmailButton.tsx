'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '../../../../i18n/navigation';
import { updateEmailAction } from '../../../actions';
import { AppDialog } from '../../../components/AppDialog';
import { TextField } from '../../../components/AppField';
import { ErrorPanel } from '../../../components/ErrorPanel';
import { useProfileError } from './useProfileError';
import { css, cx } from '../../../../styled-system/css';
import { appButton } from '../../../../styled-system/recipes';
import { actionsClass, formClass } from './dialogStyles';

interface Props {
  currentEmail: string;
}

// Its label lines up with the card's edge.
const triggerClass = cx(
  appButton({ variant: 'text' }),
  css({ flexShrink: 0, marginInlineEnd: '[-12px]' })
);

// Phase 2.C-lite: change email without a confirmation-email round-trip.
// Two fields — new email + current password — submitted to
// `updateEmailAction` → POST /auth/me/email. The BFF re-verifies the
// current password server-side; client-side checks here are UX
// guards, not security boundaries.
//
// No confirmation email is sent today. A future PR adds the
// verification-link loop when the transactional-email infra lands.
export function ChangeEmailButton({ currentEmail }: Props) {
  const t = useTranslations('profile.email');
  const errorMessage = useProfileError();
  const tDialog = useTranslations('profile.dialog');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const openDialog = (): void => {
    setNewEmail('');
    setCurrentPassword('');
    setError(null);
    setOpen(true);
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    setError(null);

    const trimmedEmail = newEmail.trim();
    if (trimmedEmail.length === 0) {
      setError(t('required'));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError(t('invalid'));
      return;
    }
    if (trimmedEmail.toLowerCase() === currentEmail.toLowerCase()) {
      setError(t('same'));
      return;
    }
    if (currentPassword.length === 0) {
      setError(t('passwordRequired'));
      return;
    }

    startTransition(async () => {
      try {
        const result = await updateEmailAction({ currentPassword, newEmail: trimmedEmail });
        if (!result.ok) {
          setError(errorMessage(result.code, t('failed')));
          return;
        }
        setOpen(false);
        // Server Component re-fetches `/auth/me` on the next paint
        // and the header card / Account & data row show the new
        // email.
        router.refresh();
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
              id="email-new"
              label={t('newLabel')}
              helper={t('newHelper', { email: currentEmail })}
              type="email"
              autoComplete="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              disabled={pending}
              required
            />

            <TextField
              id="email-current-pw"
              label={t('passwordLabel')}
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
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
