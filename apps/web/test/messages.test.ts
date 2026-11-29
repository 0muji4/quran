import { describe, expect, it } from 'vitest';
import { createTranslator } from 'next-intl';
import en from '../messages/en.json';
import ar from '../messages/ar.json';
import { formats } from '../i18n/formats';

// en.json is the source of truth; ar.json must say the same things in Arabic.
interface Catalog {
  [key: string]: string | Catalog;
}

const flatten = (catalog: Catalog, prefix = ''): Record<string, string> =>
  Object.entries(catalog).reduce<Record<string, string>>((all, [key, value]) => {
    const path = prefix + key;
    return typeof value === 'string'
      ? { ...all, [path]: value }
      : { ...all, ...flatten(value, `${path}.`) };
  }, {});

const english = flatten(en);
const arabic = flatten(ar);

// The names a message fills in ({count}, {count, plural, …}) and its tags (<strong>).
const ARGUMENT = /\{\s*([A-Za-z_]\w*)\s*[,}]/g;
const TAG = /<\/?([A-Za-z]\w*)>/g;
// The values the code fills in as numbers.
const NUMERIC = new Set(['ayah', 'best', 'count', 'days', 'next', 'score', 'seconds', 'total']);

const names = (message: string): string[] =>
  [...new Set([...message.matchAll(ARGUMENT), ...message.matchAll(TAG)].map((m) => m[1]))].sort();

describe('message catalogs', () => {
  it('have the same keys', () => {
    expect(Object.keys(arabic).sort()).toEqual(Object.keys(english).sort());
  });

  it('fill in the same values and tags in both languages', () => {
    const differing = Object.keys(english).filter(
      (key) => names(english[key]).join() !== names(arabic[key] ?? '').join()
    );
    expect(differing).toEqual([]);
  });

  it('format every Arabic message', () => {
    const t = createTranslator({ locale: 'ar', messages: ar, formats });
    const tags = (chunks: string) => chunks;
    for (const key of Object.keys(arabic)) {
      const values: Record<string, unknown> = Object.fromEntries(
        names(arabic[key]).map((name) => [name, NUMERIC.has(name) ? 3 : 'x'])
      );
      for (const tag of arabic[key].matchAll(TAG)) values[tag[1]] = tags;
      // @ts-expect-error -- every key, with values built from the message itself
      const text: string = t.markup(key, values);
      expect(text, key).not.toMatch(/[0-9]/);
    }
  });

  it('write every number in Arabic-Indic digits', () => {
    // A plain {count} prints Latin digits; {count, number, arab} or a plural does not.
    const plain = Object.entries(arabic).filter(([, message]) =>
      [...message.matchAll(/\{\s*([A-Za-z_]\w*)\s*\}/g)].some((m) => NUMERIC.has(m[1]))
    );
    expect(plain.map(([key]) => key)).toEqual([]);
  });
});
