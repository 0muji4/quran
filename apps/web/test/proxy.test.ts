import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { proxy } from '../proxy';

const visit = (path: string, headers: Record<string, string> = {}) =>
  proxy(new NextRequest(new URL(path, 'http://localhost:3000'), { headers }));

describe('proxy', () => {
  it('sends a path without a locale to the language the user chose', async () => {
    const response = await visit('/history', { cookie: 'NEXT_LOCALE=ar' });
    expect(response.headers.get('location')).toBe('http://localhost:3000/ar/history');
  });

  it('sends a path without a locale to English when nothing was chosen', async () => {
    const response = await visit('/history');
    expect(response.headers.get('location')).toBe('http://localhost:3000/en/history');
  });

  it('does not guess the language from the browser', async () => {
    const response = await visit('/history', { 'accept-language': 'ar' });
    expect(response.headers.get('location')).toBe('http://localhost:3000/en/history');
  });

  it('keeps the locale a path names', async () => {
    const response = await visit('/ar/history', { cookie: 'NEXT_LOCALE=en' });
    expect(response.headers.get('location')).toBeNull();
  });
});
