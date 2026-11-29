'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '../../../../i18n/navigation';
import { updateProfileAction, type UserLevel } from '../../../actions';
import { AppDialog } from '../../../components/AppDialog';
import { SelectField, TextField } from '../../../components/AppField';
import { ErrorPanel } from '../../../components/ErrorPanel';
import { useProfileError } from './useProfileError';
import { appButton } from '../../../../styled-system/recipes';
import { actionsClass, bodyClass, footnoteClass, formClass } from './dialogStyles';

interface Props {
  displayName: string | null;
  email: string;
  level: UserLevel | null;
}

const LEVELS: readonly UserLevel[] = ['beginner', 'intermediate', 'advanced'];

// Inline "Edit profile" trigger + modal. Lives next to the header
// card so the modal can read the current `displayName` / `level` and
// pre-fill the fields — no extra fetch required. On save, we call
// `updateProfileAction` (PATCH /auth/me) and refresh the route so
// the Server Component re-fetches the latest profile.
export function EditProfileButton({ displayName, email, level }: Props) {
  const t = useTranslations('profile.edit');
  const errorMessage = useProfileError();
  const tDialog = useTranslations('profile.dialog');
  const tLevel = useTranslations('auth.level');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [nameValue, setNameValue] = useState(displayName ?? email);
  const [levelValue, setLevelValue] = useState<UserLevel>(level ?? 'beginner');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Reset modal state whenever it opens so a Cancel → re-open doesn't
  // carry over a stale draft.
  const openDialog = (): void => {
    setNameValue(displayName ?? email);
    setLevelValue(level ?? 'beginner');
    setError(null);
    setOpen(true);
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    setError(null);

    const trimmedName = nameValue.trim();
    if (trimmedName.length === 0) {
      setError(t('nameRequired'));
      return;
    }

    startTransition(async () => {
      try {
        // Send only the fields that actually changed so the BFF can
        // log accurate audit lines and we don't churn the updated_at
        // timestamp on a no-op edit.
        const payload: { displayName?: string; level?: UserLevel } = {};
        if (trimmedName !== (displayName ?? email)) payload.displayName = trimmedName;
        if (levelValue !== (level ?? 'beginner')) payload.level = levelValue;
        if (Object.keys(payload).length === 0) {
          setOpen(false);
          return;
        }
        const result = await updateProfileAction(payload);
        if (!result.ok) {
          setError(errorMessage(result.code, t('failed')));
          return;
        }
        setOpen(false);
        // The Server Component re-fetches `/auth/me` on the next paint
        // and re-renders the header card with the saved values.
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
        className={appButton({ variant: 'outlined' })}
        onClick={openDialog}
        aria-haspopup="dialog"
      >
        {t('trigger')}
      </button>
      {open && (
        <AppDialog title={t('title')} onClose={() => setOpen(false)}>
          <form className={formClass} onSubmit={onSubmit} noValidate>
            {error && <ErrorPanel>{error}</ErrorPanel>}

            <p className={bodyClass}>
              {t.rich('body', { strong: (chunks) => <strong>{chunks}</strong> })}
            </p>

            <TextField
              id="edit-display-name"
              label={t('nameLabel')}
              helper={t('nameHelper')}
              type="text"
              value={nameValue}
              onChange={(e) => setNameValue(e.target.value)}
              maxLength={64}
              autoComplete="name"
              disabled={pending}
              required
            />

            <SelectField
              id="edit-level"
              label={t('levelLabel')}
              helper={t('levelHelper')}
              value={levelValue}
              onChange={(e) => setLevelValue(e.target.value as UserLevel)}
              disabled={pending}
            >
              {LEVELS.map((value) => (
                <option key={value} value={value}>
                  {t('levelOption', {
                    label: tLevel(`${value}.label`),
                    description: tLevel(`${value}.description`)
                  })}
                </option>
              ))}
            </SelectField>

            <p className={footnoteClass}>{t('footnote')}</p>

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
