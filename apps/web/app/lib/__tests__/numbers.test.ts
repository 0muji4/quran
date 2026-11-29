import { describe, expect, it } from 'vitest';
import { numberFormats } from '../numbers';

describe('numberFormats', () => {
  const en = numberFormats('en');
  const ar = numberFormats('ar');

  it('writes English numbers in Latin digits', () => {
    expect(en.integer(86)).toBe('86');
    expect(en.integer(1234)).toBe('1234');
    expect(en.percent(0.8642)).toBe('86.4%');
    expect(en.decimal(1.25, 2)).toBe('1.25');
    expect(en.duration(65)).toBe('1:05');
  });

  it('writes Arabic numbers in Arabic-Indic digits', () => {
    expect(ar.integer(86)).toBe('٨٦');
    expect(ar.duration(65)).toBe('١:٠٥');
    expect(ar.percent(0.8642)).toMatch(/^٨٦٫٤/);
    expect(ar.decimal(1.25, 2)).toBe('١٫٢٥');
  });

  it('counts a negative duration as zero', () => {
    expect(en.duration(-3)).toBe('0:00');
  });
});
