'use client';

import { useEffect, useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';

interface Props {
  id?: string;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

// Focus moves here after the redirect, so screen readers announce the new page.
export function AutoFocusHeading({ id, className, style, children }: Props) {
  const ref = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    node.focus({ preventScroll: true });
  }, []);

  return (
    <h1 ref={ref} id={id} className={className} style={style} tabIndex={-1}>
      {children}
    </h1>
  );
}
