'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { css, cx } from '../../styled-system/css';
import { appIconButton } from '../../styled-system/recipes';
import { CloseIcon } from './icons/ArrowRightIcon';

// `assertive` is for errors and blocking issues.
export type ToastUrgency = 'polite' | 'assertive';

interface Props {
  // A new id resets the dismiss timer.
  id?: string;
  title: ReactNode;
  body?: ReactNode;
  dismissLabel: string;
  onDismiss: () => void;
  urgency?: ToastUrgency;
  // 0 or undefined disables the timer.
  autoDismissMs?: number;
}

const containerClass = css({
  position: 'fixed',
  bottom: '[calc(96px + env(safe-area-inset-bottom))]',
  insetInline: '4',
  zIndex: '[100]',
  display: 'flex',
  alignItems: 'center',
  gap: '3',
  maxWidth: '[560px]',
  minHeight: '[68px]',
  marginInline: 'auto',
  paddingBlock: '2',
  paddingInlineStart: '4',
  paddingInlineEnd: '1',
  borderRadius: 'extraSmall',
  background: 'inverseSurface',
  color: 'inverseOnSurface',
  fontFamily: 'ui',
  boxShadow: 'level3',
  animation: '[completionToastIn 220ms ease-out]',
  '@media (prefers-reduced-motion: reduce)': { animation: '[none]' },
  medium: { bottom: '6', insetInlineStart: '[104px]', insetInlineEnd: '6' }
});

const textClass = css({ flex: '1', minWidth: '[0]' });

const titleClass = css({ display: 'block', textStyle: 'titleSmall' });

const bodyClass = css({ margin: '0', textStyle: 'bodyMedium' });

const closeClass = cx(
  appIconButton({ variant: 'standard' }),
  css({ color: 'inverseOnSurface', _focusVisible: { outlineColor: 'inversePrimary' } })
);

/**
 * Focus stays on the page: the toast is announced through role="status" and
 * never takes focus. Hover and keyboard focus pause the auto-dismiss timer.
 */
export function Toast({
  id,
  title,
  body,
  dismissLabel,
  onDismiss,
  urgency = 'polite',
  autoDismissMs = 6_000
}: Props) {
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const onDismissRef = useRef(onDismiss);
  useEffect(() => {
    onDismissRef.current = onDismiss;
  });

  const dismiss = useCallback(() => {
    onDismissRef.current();
  }, []);

  useEffect(() => {
    if (autoDismissMs <= 0) return;
    if (isHovered || isFocused) return;
    const handle = setTimeout(dismiss, autoDismissMs);
    return () => clearTimeout(handle);
    // `id` resets the timer when the same toast shows new content.
  }, [autoDismissMs, isHovered, isFocused, dismiss, id]);

  // On the document, so Escape works without focusing the toast.
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') dismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dismiss]);

  return (
    <div
      className={containerClass}
      role="status"
      aria-live={urgency}
      aria-atomic="true"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
    >
      <div className={textClass}>
        <strong className={titleClass}>{title}</strong>
        {body !== undefined && body !== null && <p className={bodyClass}>{body}</p>}
      </div>
      <button type="button" className={closeClass} onClick={dismiss} aria-label={dismissLabel}>
        <CloseIcon />
      </button>
    </div>
  );
}
