'use client';

import { useTranslations } from 'next-intl';
import { GoogleIcon } from './icons/GoogleIcon';
import { AppleIcon } from './icons/AppleIcon';
import { GoogleSignInButton } from './GoogleSignInButton';
import type { SignInWithGoogleResult } from '../../../actions';
import { css, cx } from '../../../../styled-system/css';
import { appButton } from '../../../../styled-system/recipes';

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_OAUTH_CLIENT_ID;

interface Props {
  onGoogleResult: (result: SignInWithGoogleResult) => void;
  onGoogleError: () => void;
}

const listClass = css({ display: 'flex', flexDirection: 'column', gap: '3' });

// In the text colour rather than the primary colour, so the provider's mark
// leads.
const buttonClass = cx(
  appButton({ variant: 'outlined' }),
  css({ width: '[100%]', color: 'onSurface' })
);

// Google falls back to a disabled placeholder when no client ID is configured.
export function OAuthButtons({ onGoogleResult, onGoogleError }: Props) {
  const t = useTranslations('auth.social');
  const comingSoon = t('comingSoonSuffix');

  return (
    <div className={listClass}>
      {GOOGLE_CLIENT_ID ? (
        <GoogleSignInButton
          clientId={GOOGLE_CLIENT_ID}
          label={t('google')}
          className={buttonClass}
          onResult={onGoogleResult}
          onError={onGoogleError}
        />
      ) : (
        <button
          type="button"
          className={buttonClass}
          disabled
          aria-label={`${t('google')} ${comingSoon}`}
        >
          <GoogleIcon />
          <span>{t('google')}</span>
        </button>
      )}
      <button
        type="button"
        className={buttonClass}
        disabled
        aria-label={`${t('apple')} ${comingSoon}`}
      >
        <AppleIcon />
        <span>{t('apple')}</span>
      </button>
    </div>
  );
}
