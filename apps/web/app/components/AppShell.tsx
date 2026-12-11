import type { ReactNode } from 'react';
import type { Session } from '../lib/session';
import { css } from '../../styled-system/css';
import { AppNavigation } from './AppNavigation';
import { StorageSessionBridge } from './StorageSessionBridge';
import { WelcomeBackToast } from './WelcomeBackToast';

interface Props {
  children: ReactNode;
  session: Session | null;
  // From the async layout, so AppShell stays a sync component that tests can
  // render.
  skipLinkLabel: string;
}

const shellClass = css({ minHeight: '[100vh]', display: 'flex', flexDirection: 'column' });

const skipLinkClass = css({
  position: 'absolute',
  top: '[-100px]',
  insetInlineStart: '4',
  zIndex: 1000,
  display: 'inline-flex',
  alignItems: 'center',
  minHeight: '[40px]',
  paddingInline: '6',
  borderRadius: 'full',
  background: 'inverseSurface',
  color: 'inverseOnSurface',
  textStyle: 'labelLarge',
  textDecoration: 'none',
  _focus: { top: '4' }
});

const frameClass = css({
  flex: '1',
  display: 'flex',
  flexDirection: 'column',
  medium: { flexDirection: 'row' }
});

const mainClass = css({
  flex: '1',
  display: 'flex',
  flexDirection: 'column',
  _focus: { outline: 'none' }
});

const contentClass = css({
  flex: '1',
  minWidth: '[0]',
  display: 'flex',
  flexDirection: 'column'
});

export function AppShell({ children, session, skipLinkLabel }: Props) {
  return (
    <div className={shellClass}>
      {/* Before every storage reader, so the gate is set before their first read. */}
      <StorageSessionBridge signedIn={session !== null} />
      {/* tabIndex={-1} on <main> makes focus land there when the skip link is used. */}
      <a href="#main-content" className={skipLinkClass}>
        {skipLinkLabel}
      </a>
      <div className={frameClass}>
        <AppNavigation />
        <div className={contentClass}>
          <main id="main-content" tabIndex={-1} className={mainClass} role="main">
            {children}
          </main>
        </div>
      </div>
      {/* In the shell, so the toast shows on whichever page sign-in lands on. */}
      <WelcomeBackToast />
    </div>
  );
}
