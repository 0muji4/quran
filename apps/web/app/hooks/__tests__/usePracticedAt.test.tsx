import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import messages from '../../../messages/en.json';
import { elapsedSince } from '../../lib/classify';
import { usePracticedAt } from '../usePracticedAt';

const NOW = new Date('2026-05-16T12:00:00Z');
const ago = (ms: number): Date => new Date(NOW.getTime() - ms);
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe('elapsedSince', () => {
  it.each([
    [30_000, { unit: 'justNow' }],
    [5 * MIN, { unit: 'minutesAgo', count: 5 }],
    [3 * HOUR, { unit: 'hoursAgo', count: 3 }],
    [DAY, { unit: 'yesterday' }],
    [3 * DAY, { unit: 'daysAgo', count: 3 }],
    [7 * DAY, { unit: 'date' }]
  ])('names %d ms ago', (ms, expected) => {
    expect(elapsedSince(ago(ms), NOW)).toEqual(expected);
  });
});

describe('usePracticedAt', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  const format = (locale: 'en' | 'ar') =>
    renderHook(() => usePracticedAt(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <NextIntlClientProvider locale={locale} messages={messages}>
          {children}
        </NextIntlClientProvider>
      )
    }).result.current;

  it('names a recent practice by the time since', () => {
    expect(format('en')(ago(5 * MIN).toISOString())).toBe('5 min ago');
  });

  it('gives the date of an older practice in the page language and its digits', () => {
    const date = ago(10 * DAY);
    expect(format('en')(date.toISOString())).toBe('5/6/2026');
    expect(format('ar')(date.toISOString())).toBe('٦‏/٥‏/٢٠٢٦');
  });

  it('is empty for a value that is not a date', () => {
    expect(format('en')('not a date')).toBe('');
  });
});
