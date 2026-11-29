import type { ReactNode } from 'react';
import { css } from '../../styled-system/css';
import { LanguageSwitch } from './LanguageSwitch';

interface Props {
  title: string;
  /** A form page: one column of readable width below the expanded size class. */
  narrow?: boolean;
  children: ReactNode;
}

const pageClass = css({ flex: '1', display: 'flex', flexDirection: 'column' });

// The header and the body share one column, centred in wide windows.
const columnClass = {
  width: '[100%]',
  maxWidth: '[720px]',
  marginInline: 'auto',
  paddingInline: '4',
  medium: { paddingInline: '6' },
  expanded: { maxWidth: '[1120px]' }
} as const;

// 480px of content plus the medium window's 24px gutters.
const narrowColumn = { maxWidth: '[528px]' } as const;

const headerStyles = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '2',
  minHeight: '[64px]',
  medium: { paddingTop: '5', paddingBottom: '3' }
} as const;

const headerClass = css(columnClass, headerStyles);
const narrowHeaderClass = css(columnClass, headerStyles, narrowColumn);

// From the medium size class the navigation rail carries the switch.
const languageClass = css({ marginInlineEnd: '[-12px]', medium: { display: 'none' } });

const titleClass = css({
  margin: '0',
  color: '[inherit]',
  textStyle: 'titleLarge',
  medium: { textStyle: 'headlineMedium' }
});

const bodyStyles = {
  display: 'flex',
  flexDirection: 'column',
  gap: '4',
  paddingTop: '1',
  paddingBottom: '4',
  medium: { paddingBottom: '6' }
} as const;

const bodyClass = css(columnClass, bodyStyles);
const narrowBodyClass = css(columnClass, bodyStyles, narrowColumn);

/** A top-level page's surface, title and content column. */
export function PageFrame({ title, narrow = false, children }: Props) {
  return (
    <div className={pageClass}>
      <header className={narrow ? narrowHeaderClass : headerClass}>
        <h1 className={titleClass}>{title}</h1>
        <LanguageSwitch className={languageClass} />
      </header>
      <div className={narrow ? narrowBodyClass : bodyClass}>{children}</div>
    </div>
  );
}
