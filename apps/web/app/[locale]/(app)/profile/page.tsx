import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from '../../../../i18n/navigation';
import { getCurrentSession } from '../../../lib/session';
import { fetchCurrentUserProfile, getPreferencesAction } from '../../../actions';
import { PageFrame } from '../../../components/PageFrame';
import { ProfileHeader } from './ProfileHeader';
import { PracticePreferencesCard } from './PracticePreferencesCard';
import { AccountDataCard } from './AccountDataCard';
import { SignOutSection } from './SignOutSection';
import { css } from '../../../../styled-system/css';

const layoutClass = css({
  display: 'grid',
  gridTemplateColumns: '[minmax(0, 1fr)]',
  gap: '4',
  expanded: { gridTemplateColumns: '[336px minmax(0, 1fr)]', columnGap: '8' }
});

const settingsClass = css({ display: 'flex', flexDirection: 'column', gap: '4', minWidth: '[0]' });

export default async function ProfilePage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect({ href: '/sign-in', locale: await getLocale() });
  }

  const [profile, preferences, t] = await Promise.all([
    fetchCurrentUserProfile(),
    getPreferencesAction(),
    getTranslations('profile')
  ]);
  // Without /auth/me, the session from the JWT still names the user.
  const view = profile ?? { ...session, createdAt: null, level: null, passwordChangedAt: null };

  return (
    <PageFrame title={t('title')}>
      <div className={layoutClass}>
        <ProfileHeader
          displayName={view.displayName}
          email={view.email}
          level={view.level ?? null}
          createdAt={view.createdAt ?? null}
        />
        <div className={settingsClass}>
          <PracticePreferencesCard preferences={preferences} />
          <AccountDataCard email={view.email} passwordChangedAt={view.passwordChangedAt ?? null} />
          <SignOutSection />
        </div>
      </div>
    </PageFrame>
  );
}
