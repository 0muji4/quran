import { useLocale, useTranslations } from 'next-intl';
import { numberingSystemFor } from '../../../lib/numbers';
import { ChangeEmailButton } from './ChangeEmailButton';
import { UpdatePasswordButton } from './UpdatePasswordButton';
import { css, cx } from '../../../../styled-system/css';
import {
  cardTitleClass,
  dividedClass,
  filledCardClass,
  helperClass,
  primaryClass,
  rowClass,
  rowTextClass
} from './cardStyles';

interface Props {
  email: string;
  passwordChangedAt: string | null;
}

const itemClass = cx(rowClass, css({ minHeight: '[72px]', paddingBlock: '2' }));

const labelClass = css({ textStyle: 'labelMedium', color: 'onSurfaceVariant' });

const formatChangedDate = (iso: string, locale: string): string | null => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    numberingSystem: numberingSystemFor(locale)
  }).format(date);
};

// "Account & data": Email and Password rows, each with its own edit sheet.
export function AccountDataCard({ email, passwordChangedAt }: Props) {
  const t = useTranslations('profile.account');
  const locale = useLocale();
  const changedOn = passwordChangedAt ? formatChangedDate(passwordChangedAt, locale) : null;
  const passwordHelper = changedOn
    ? t('passwordChanged', { date: changedOn })
    : t('passwordHelper');
  return (
    <section className={filledCardClass} aria-labelledby="account-title">
      <h2 id="account-title" className={cardTitleClass}>
        {t('title')}
      </h2>

      <div className={itemClass}>
        <div className={rowTextClass}>
          <span className={labelClass}>{t('emailLabel')}</span>
          <span className={primaryClass}>{email}</span>
          <span className={helperClass}>{t('emailHelper')}</span>
        </div>
        <ChangeEmailButton currentEmail={email} />
      </div>

      <div className={cx(itemClass, dividedClass)}>
        <div className={rowTextClass}>
          <span className={labelClass}>{t('passwordLabel')}</span>
          <span className={primaryClass}>•••••••••••</span>
          <span className={helperClass}>{passwordHelper}</span>
        </div>
        <UpdatePasswordButton />
      </div>
    </section>
  );
}
