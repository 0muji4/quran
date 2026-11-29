import { useLocale, useTranslations } from 'next-intl';
import { numberingSystemFor } from '../../../lib/numbers';
import { EditProfileButton } from './EditProfileButton';
import { StreakBadge } from './StreakBadge';
import { badgeClass } from './badgeStyles';
import type { UserLevel } from '../../../actions';
import { css, cx } from '../../../../styled-system/css';
import { appCard } from '../../../../styled-system/recipes';

interface Props {
  displayName: string | null;
  email: string;
  level: UserLevel | null;
  createdAt: string | null;
}

const cardClass = cx(
  appCard({ variant: 'elevated' }),
  css({ alignSelf: 'start', display: 'flex', flexDirection: 'column', gap: '4', padding: '4' })
);

const identityClass = css({ display: 'flex', alignItems: 'center', gap: '4', minWidth: '[0]' });

const avatarClass = css({
  flexShrink: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '[64px]',
  height: '[64px]',
  borderRadius: 'full',
  background: 'primaryContainer',
  color: 'onPrimaryContainer',
  textStyle: 'headlineSmall'
});

const nameClass = css({
  margin: '0',
  color: '[inherit]',
  textStyle: 'titleLarge',
  overflowWrap: 'anywhere'
});

const emailClass = css({
  margin: '0',
  textStyle: 'bodyMedium',
  color: 'onSurfaceVariant',
  overflowWrap: 'anywhere'
});

const badgeRowClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  gap: '2',
  _empty: { display: 'none' }
});

const actionsClass = css({ display: 'flex', justifyContent: 'flex-end' });

const initialFor = (displayName: string | null, email: string): string => {
  const source = (displayName ?? email).trim();
  return source.length > 0 ? source.charAt(0).toUpperCase() : '·';
};

const LEVELS: readonly UserLevel[] = ['beginner', 'intermediate', 'advanced'];

const isLevel = (level: string | null): level is UserLevel => LEVELS.includes(level as UserLevel);

// Month and year only: the exact day has no use here.
const formatJoined = (iso: string | null, locale: string): string | null => {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    numberingSystem: numberingSystemFor(locale)
  }).format(date);
};

export function ProfileHeader({ displayName, email, level, createdAt }: Props) {
  const t = useTranslations('profile.header');
  const tLevel = useTranslations('auth.level');
  const locale = useLocale();
  const initial = initialFor(displayName, email);
  const levelText = isLevel(level) ? tLevel(`${level}.label`) : null;
  const joinedOn = formatJoined(createdAt, locale);
  const joinedText = joinedOn ? t('joined', { date: joinedOn }) : null;

  return (
    <section className={cardClass} aria-label={t('ariaLabel')}>
      <div className={identityClass}>
        <div className={avatarClass} aria-hidden="true">
          {initial}
        </div>
        <div>
          <h2 className={nameClass}>{displayName ?? email}</h2>
          {displayName && <p className={emailClass}>{email}</p>}
        </div>
      </div>
      <div className={badgeRowClass}>
        {levelText && <span className={badgeClass}>{levelText}</span>}
        {joinedText && <span className={badgeClass}>{joinedText}</span>}
        <StreakBadge />
      </div>
      <div className={actionsClass}>
        <EditProfileButton displayName={displayName} email={email} level={level} />
      </div>
    </section>
  );
}
