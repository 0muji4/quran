import { useCallback } from 'react';
import { useTranslations } from 'next-intl';
import type { ApiErrorCode } from '@quran-project/shared-ts';

// The BFF error codes a profile dialog names on its own. Any other code gets
// the dialog's own "failed" message.
const NAMED = [
  'authentication_required',
  'current_password_incorrect',
  'email_in_use',
  'invalid_request',
  'too_many_requests',
  'user_not_found'
] as const satisfies readonly ApiErrorCode[];

type NamedCode = (typeof NAMED)[number];

const isNamed = (code: ApiErrorCode): code is NamedCode =>
  (NAMED as readonly ApiErrorCode[]).includes(code);

/** Names a BFF error code in the page's language, or returns the fallback. */
export function useProfileError(): (code: ApiErrorCode, fallback: string) => string {
  const t = useTranslations('profile.errors');
  return useCallback(
    (code: ApiErrorCode, fallback: string) => (isNamed(code) ? t(code) : fallback),
    [t]
  );
}
